package com.ciszunetwork.muzicmania

import android.Manifest
import android.app.Activity
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import android.view.HapticFeedbackConstants
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialException
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability
import com.google.android.play.core.review.ReviewManagerFactory
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@TauriPlugin
class MuzicMobilePlugin(private val activity: Activity) : Plugin(activity) {
  private var webView: WebView? = null
  private val scope = CoroutineScope(Dispatchers.Main)
  private var installReceiver: BroadcastReceiver? = null
  private var activeDownloadId: Long = -1L
  private var activeDownloadSha256: String = ""
  private var pendingUpdateUrl: String? = null
  private var pendingUpdateSha256: String = ""
  private var awaitingInstallPermission: Boolean = false
  private var pendingInstallAfterPermission: File? = null
  private var installerLaunched: Boolean = false
  private var handlingDownloadId: Long = -1L
  private var lastCompletedDownloadId: Long = -1L
  private var downloadPolling: Boolean = false
  private val mainHandler = Handler(Looper.getMainLooper())
  private val downloadPollRunnable = object : Runnable {
    override fun run() {
      if (!downloadPolling) return
      val id = activeDownloadId
      if (id <= 0L) {
        downloadPolling = false
        return
      }
      val status = downloadStatus(id)
      if (status == DownloadManager.STATUS_SUCCESSFUL) {
        downloadPolling = false
        handleDownloadComplete(id, activeDownloadSha256)
        return
      }
      if (status == DownloadManager.STATUS_FAILED) {
        downloadPolling = false
        val reason = downloadReason(id)
        activeDownloadId = -1L
        activeDownloadSha256 = ""
        persistUpdateState()
        unregisterInstallReceiver()
        notifyUpdateEvent("error", "La descarga falló (código $reason).")
        return
      }
      if (status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PAUSED) {
        mainHandler.postDelayed(this, 1500L)
        return
      }
      downloadPolling = false
    }
  }

  companion object {
    private const val TAG = "MuzicMobile"
    private const val UPDATE_FILE_NAME = "muzicmania-update.apk"
    private const val UPDATE_PREFS = "muzic_mobile_update"
    private const val SECURE_PREFS = "muzic_mobile_secure"
    private const val SECURE_KEY_ALIAS = "muzic_mobile_session"
    private val UPDATE_ALLOWED_HOSTS = setOf(
      "github.com",
      "objects.githubusercontent.com",
      "release-assets.githubusercontent.com",
      "muzicmania.ciszu.run.place",
      "muzicmania.ciszu.work.gd",
      "muzicmania.ciszu.linkpc.net",
      "muzicmania.ciszu.com",
      "muzicmania.vercel.app",
      "muzicmania.ciszuko-antony.workers.dev",
    )
    private val SEASON_ALIASES = mapOf(
      "new_year" to "SeasonNewYear",
      "valentine" to "SeasonValentine",
      "spring" to "SeasonSpring",
      "easter" to "SeasonEaster",
      "flowers" to "SeasonFlowers",
      "summer" to "SeasonSummer",
      "beach" to "SeasonBeach",
      "festival" to "SeasonFestival",
      "school" to "SeasonSchool",
      "halloween" to "SeasonHalloween",
      "autumn" to "SeasonAutumn",
      "christmas" to "SeasonChristmas",
    )
    @Volatile private var activeInstance: MuzicMobilePlugin? = null

    fun handleDeepLink(intent: Intent?) {
      val data = intent?.data?.toString() ?: return
      if (!data.startsWith("muzicmania://")) return
      val plugin = activeInstance ?: return
      val quoted = JSONObject.quote(data)
      plugin.webView?.post {
        plugin.webView?.evaluateJavascript("window.__muzicOAuthCallback && window.__muzicOAuthCallback($quoted)", null)
      }
    }
  }

  override fun load(webView: WebView) {
    this.webView = webView
    activeInstance = this
    restoreUpdateState()
    if (installerLaunched) {
      installerLaunched = false
      persistUpdateState()
      cleanupUpdateApks()
    }
    if (activeDownloadId > 0L) {
      val status = downloadStatus(activeDownloadId)
      if (status == DownloadManager.STATUS_SUCCESSFUL) {
        handleDownloadComplete(activeDownloadId, activeDownloadSha256)
      } else if (status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_PAUSED) {
        startDownloadPolling()
      } else if (status == DownloadManager.STATUS_FAILED || status == -1) {
        activeDownloadId = -1L
        activeDownloadSha256 = ""
        persistUpdateState()
        if (pendingInstallAfterPermission == null && pendingUpdateUrl == null && !awaitingInstallPermission) {
          cleanupUpdateApks()
        }
      }
    } else if (!awaitingInstallPermission && pendingInstallAfterPermission == null && pendingUpdateUrl == null) {
      cleanupUpdateApks()
    }
  }

  override fun onResume(activity: AppCompatActivity) {
    super.onResume(activity)
    if (installerLaunched) {
      installerLaunched = false
      persistUpdateState()
      cleanupUpdateApks()
    }
    if (awaitingInstallPermission) {
      if (canInstallPackages()) {
        awaitingInstallPermission = false
        val pendingFile = pendingInstallAfterPermission
        pendingInstallAfterPermission = null
        val url = pendingUpdateUrl
        val sha256 = pendingUpdateSha256
        pendingUpdateUrl = null
        pendingUpdateSha256 = ""
        persistUpdateState()
        if (pendingFile != null && pendingFile.exists()) {
          launchInstaller(pendingFile)
          return
        }
        if (!url.isNullOrEmpty()) {
          try {
            enqueueUpdateDownload(url, sha256)
            notifyUpdateEvent("downloading", "Descargando la nueva versión…")
          } catch (error: Throwable) {
            notifyUpdateEvent("error", error.message ?: "No se pudo iniciar la descarga.")
          }
        }
      } else {
        awaitingInstallPermission = false
        val hadFile = pendingInstallAfterPermission != null
        pendingInstallAfterPermission = null
        pendingUpdateUrl = null
        pendingUpdateSha256 = ""
        persistUpdateState()
        if (hadFile) cleanupUpdateApks()
        notifyUpdateEvent("error", "Permiso denegado: activa «Instalar apps desconocidas» para MuzicMania.")
      }
      return
    }
    if (activeDownloadId > 0L) {
      val status = downloadStatus(activeDownloadId)
      if (status == DownloadManager.STATUS_SUCCESSFUL) {
        handleDownloadComplete(activeDownloadId, activeDownloadSha256)
      } else if (status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_PAUSED) {
        startDownloadPolling()
      }
    }
  }

  override fun onDestroy(activity: AppCompatActivity) {
    stopDownloadPolling()
    unregisterInstallReceiver()
    super.onDestroy(activity)
  }

  init {
    val callback = object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val view = this@MuzicMobilePlugin.webView
        if (view != null && view.canGoBack()) {
          view.goBack()
        } else {
          this.isEnabled = false
          this@MuzicMobilePlugin.activity.onBackPressed()
          this.isEnabled = true
        }
      }
    }
    if (activity is AppCompatActivity) {
      activity.onBackPressedDispatcher.addCallback(activity, callback)
    }
  }

  private fun resolveFields(invoke: Invoke, vararg fields: Pair<String, Any?>) {
    val info = JSObject()
    for ((key, value) in fields) {
      when (value) {
        null -> info.put(key, JSONObject.NULL)
        is Boolean -> info.put(key, value)
        is Int -> info.put(key, value)
        is Long -> info.put(key, value)
        is Double -> info.put(key, value)
        is Float -> info.put(key, value.toDouble())
        else -> info.put(key, value.toString())
      }
    }
    invoke.resolve(info)
  }

  private fun configString(name: String): String {
    val id = activity.resources.getIdentifier(name, "string", activity.packageName)
    return if (id != 0) activity.getString(id).trim() else ""
  }

  private fun playGamesConfigured(): Boolean {
    val id = configString("play_games_app_id")
    return id.isNotEmpty() && id != "0"
  }

  private fun googleClientId(): String = configString("google_server_client_id")

  private fun screenMetrics(): Pair<Int, Int> {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val bounds = activity.windowManager.currentWindowMetrics.bounds
        bounds.width() to bounds.height()
      } else {
        @Suppress("DEPRECATION")
        val metrics = android.util.DisplayMetrics()
        @Suppress("DEPRECATION")
        activity.windowManager.defaultDisplay.getRealMetrics(metrics)
        metrics.widthPixels to metrics.heightPixels
      }
    } catch (_: Throwable) {
      0 to 0
    }
  }

  private fun packageVersion(): String {
    return try {
      val info = activity.packageManager.getPackageInfo(activity.packageName, 0)
      info.versionName ?: "1.0.2-beta"
    } catch (_: Throwable) {
      "1.0.2-beta"
    }
  }

  private fun packageVersionCode(): Int {
    return try {
      val info = activity.packageManager.getPackageInfo(activity.packageName, 0)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.longVersionCode.toInt()
      } else {
        @Suppress("DEPRECATION")
        info.versionCode
      }
    } catch (_: Throwable) {
      10002
    }
  }

  @Command
  fun deviceInfo(invoke: Invoke) {
    try {
      val (width, height) = screenMetrics()
      val config = activity.resources.configuration
      val metrics = activity.resources.displayMetrics
      val info = JSObject()
      info.put("platform", "android")
      info.put("osVersion", Build.VERSION.RELEASE ?: "")
      info.put("sdkInt", Build.VERSION.SDK_INT)
      info.put("model", Build.MODEL ?: "")
      info.put("manufacturer", Build.MANUFACTURER ?: "")
      info.put("brand", Build.BRAND ?: "")
      info.put("device", Build.DEVICE ?: "")
      info.put("product", Build.PRODUCT ?: "")
      info.put("isTablet", config.smallestScreenWidthDp >= 600)
      info.put("screenWidthPx", width)
      info.put("screenHeightPx", height)
      info.put("screenWidthDp", config.screenWidthDp)
      info.put("screenHeightDp", config.screenHeightDp)
      info.put("smallestWidthDp", config.smallestScreenWidthDp)
      info.put("densityDpi", metrics.densityDpi)
      info.put("density", metrics.density)
      val abis = JSArray()
      Build.SUPPORTED_ABIS.forEach { abis.put(it) }
      info.put("abis", abis)
      info.put("versionName", packageVersion())
      info.put("versionCode", packageVersionCode())
      val installer = activity.packageManager.getInstallerPackageName(activity.packageName) ?: "sideload"
      info.put("installer", installer)
      info.put("storeInstalled", installer == "com.android.vending")
      info.put("playGamesConfigured", playGamesConfigured())
      info.put("googleSignInConfigured", googleClientId().isNotEmpty())
      val notificationsEnabled = NotificationManagerCompat.from(activity).areNotificationsEnabled()
      info.put("notificationsEnabled", notificationsEnabled)
      val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
      } else true
      info.put("notificationPermissionGranted", permission)
      invoke.resolve(info)
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "device_info_failed", "device_info_failed")
    }
  }

  @Command
  fun permissionStatus(invoke: Invoke) {
    val info = JSObject()
    val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    } else true
    info.put("notifications", granted)
    info.put("channel", "muzicmania")
    invoke.resolve(info)
  }

  @Command
  fun requestAppPermissions(invoke: Invoke) {
    val args = invoke.getArgs()
    val wantsNotifications = args.optBoolean("notifications", true)
    if (wantsNotifications && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted = ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
      if (!granted) {
        ActivityCompat.requestPermissions(activity, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 9101)
      }
    }
    val info = JSObject()
    val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    } else true
    info.put("notifications", granted)
    info.put("requested", true)
    invoke.resolve(info)
  }

  @Command
  fun fcmToken(invoke: Invoke) {
    val info = JSObject()
    try {
      val apps = FirebaseApp.getApps(activity)
      val cached = MuzicFirebaseMessagingService.cachedToken(activity)
      if (apps.isEmpty()) {
        info.put("configured", false)
        info.put("token", cached)
        invoke.resolve(info)
        return
      }
      FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
        try {
          if (task.isSuccessful) {
            val token = task.result?.trim().orEmpty()
            if (token.isNotEmpty()) MuzicFirebaseMessagingService.saveToken(activity, token)
            info.put("configured", true)
            info.put("token", token.ifEmpty { cached })
          } else {
            info.put("configured", cached.isNotEmpty())
            info.put("token", cached)
            info.put("error", task.exception?.message ?: "fcm_token_failed")
          }
        } catch (error: Throwable) {
          info.put("configured", cached.isNotEmpty())
          info.put("token", cached)
          info.put("error", error.message ?: "fcm_token_failed")
        }
        invoke.resolve(info)
      }
    } catch (error: Throwable) {
      info.put("configured", false)
      info.put("token", "")
      info.put("error", error.message ?: "fcm_unavailable")
      invoke.resolve(info)
    }
  }

  @Command
  fun googleSignIn(invoke: Invoke) {
    val clientId = googleClientId()
    if (clientId.isEmpty()) {
      val info = JSObject()
      info.put("configured", false)
      info.put("cancelled", false)
      info.put("idToken", "")
      invoke.resolve(info)
      return
    }
    scope.launch {
      try {
        val option = GetGoogleIdOption.Builder()
          .setFilterByAuthorizedAccounts(false)
          .setServerClientId(clientId)
          .setAutoSelectEnabled(false)
          .build()
        val request = GetCredentialRequest.Builder()
          .addCredentialOption(option)
          .build()
        val credentialManager = CredentialManager.create(activity)
        val response = credentialManager.getCredential(context = activity, request = request)
        val credential = response.credential
        if (credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
          val googleCredential = try {
            GoogleIdTokenCredential.createFrom(credential.data)
          } catch (error: GoogleIdTokenParsingException) {
            invoke.reject(error.message ?: "google_token_parse_failed", "google_token_parse_failed")
            return@launch
          }
          val info = JSObject()
          info.put("configured", true)
          info.put("cancelled", false)
          info.put("idToken", googleCredential.idToken)
          info.put("email", googleCredential.id)
          info.put("displayName", googleCredential.displayName ?: "")
          info.put("avatarUrl", googleCredential.profilePictureUri?.toString() ?: "")
          invoke.resolve(info)
          return@launch
        }
        val info = JSObject()
        info.put("configured", true)
        info.put("cancelled", false)
        info.put("idToken", "")
        info.put("unsupportedCredential", true)
        invoke.resolve(info)
      } catch (error: GetCredentialException) {
        val message = error.message ?: "google_sign_in_failed"
        val info = JSObject()
        info.put("configured", true)
        info.put("cancelled", message.lowercase().contains("cancel"))
        info.put("idToken", "")
        info.put("error", message)
        invoke.resolve(info)
      } catch (error: Throwable) {
        invoke.reject(error.message ?: "google_sign_in_failed", "google_sign_in_failed")
      }
    }
  }

  private fun ensurePlayGames(): Boolean {
    if (!playGamesConfigured()) return false
    try {
      PlayGamesSdk.initialize(activity.applicationContext)
      return true
    } catch (_: Throwable) {
      return false
    }
  }

  @Command
  fun playGamesSignIn(invoke: Invoke) {
    if (!ensurePlayGames()) {
      val info = JSObject()
      info.put("configured", false)
      info.put("authenticated", false)
      invoke.resolve(info)
      return
    }
    try {
      val client = PlayGames.getGamesSignInClient(activity)
      client.isAuthenticated.addOnCompleteListener { task ->
        if (task.isSuccessful && task.result.isAuthenticated) {
          val info = JSObject()
          info.put("configured", true)
          info.put("authenticated", true)
          invoke.resolve(info)
        } else {
          client.signIn().addOnCompleteListener { signInTask ->
            val info = JSObject()
            info.put("configured", true)
            info.put("authenticated", signInTask.isSuccessful && signInTask.result.isAuthenticated)
            invoke.resolve(info)
          }
        }
      }
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "play_games_failed", "play_games_failed")
    }
  }

  @Command
  fun unlockAchievement(invoke: Invoke) {
    val id = invoke.getArgs().optString("achievementId", "")
    if (!ensurePlayGames() || id.isEmpty()) {
      val info = JSObject()
      info.put("ok", false)
      info.put("configured", playGamesConfigured())
      invoke.resolve(info)
      return
    }
    try {
      PlayGames.getAchievementsClient(activity).unlock(id)
      val info = JSObject()
      info.put("ok", true)
      info.put("configured", true)
      invoke.resolve(info)
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "achievement_failed", "achievement_failed")
    }
  }

  @Command
  fun submitScore(invoke: Invoke) {
    val args = invoke.getArgs()
    val id = args.optString("leaderboardId", "")
    val score = args.optLong("score", 0L)
    if (!ensurePlayGames() || id.isEmpty()) {
      val info = JSObject()
      info.put("ok", false)
      info.put("configured", playGamesConfigured())
      invoke.resolve(info)
      return
    }
    try {
      PlayGames.getLeaderboardsClient(activity).submitScore(id, score)
      val info = JSObject()
      info.put("ok", true)
      info.put("configured", true)
      invoke.resolve(info)
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "score_failed", "score_failed")
    }
  }

  @Command
  fun showAchievements(invoke: Invoke) {
    if (!ensurePlayGames()) {
      val info = JSObject()
      info.put("shown", false)
      info.put("configured", false)
      invoke.resolve(info)
      return
    }
    try {
      PlayGames.getAchievementsClient(activity).achievementsIntent.addOnCompleteListener { task ->
        if (task.isSuccessful) {
          activity.startActivityForResult(task.result, 9102)
          val info = JSObject()
          info.put("shown", true)
          info.put("configured", true)
          invoke.resolve(info)
        } else {
          val info = JSObject()
          info.put("shown", false)
          info.put("configured", true)
          invoke.resolve(info)
        }
      }
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "achievements_ui_failed", "achievements_ui_failed")
    }
  }

  @Command
  fun share(invoke: Invoke) {
    try {
      val args = invoke.getArgs()
      val title = args.optString("title", "")
      val text = args.optString("text", "")
      val url = args.optString("url", "")
      val body = listOf(text, url).filter { it.isNotEmpty() }.joinToString("\n")
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, title)
        putExtra(Intent.EXTRA_TEXT, body)
      }
      activity.startActivity(Intent.createChooser(intent, title.ifEmpty { "Compartir" }))
      val info = JSObject()
      info.put("shared", true)
      invoke.resolve(info)
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "share_failed", "share_failed")
    }
  }

  @Command
  fun openInAppBrowser(invoke: Invoke) {
    val url = invoke.getArgs().optString("url", "")
    if (url.isEmpty()) {
      invoke.reject("invalid_url", "invalid_url")
      return
    }
    try {
      val customTab = CustomTabsIntent.Builder()
        .setShowTitle(true)
        .setUrlBarHidingEnabled(true)
        .build()
      customTab.launchUrl(activity, Uri.parse(url))
      val info = JSObject()
      info.put("opened", true)
      invoke.resolve(info)
    } catch (error: Throwable) {
      try {
        activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        val info = JSObject()
        info.put("opened", true)
        invoke.resolve(info)
      } catch (fallbackError: Throwable) {
        invoke.reject(fallbackError.message ?: "browser_failed", "browser_failed")
      }
    }
  }

  @Command
  fun requestReview(invoke: Invoke) {
    try {
      val manager = ReviewManagerFactory.create(activity)
      manager.requestReviewFlow().addOnCompleteListener { task ->
        if (task.isSuccessful) {
          manager.launchReviewFlow(activity, task.result).addOnCompleteListener {
            val info = JSObject()
            info.put("requested", true)
            invoke.resolve(info)
          }
        } else {
          val info = JSObject()
          info.put("requested", false)
          invoke.resolve(info)
        }
      }
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "review_failed", "review_failed")
    }
  }

  @Command
  fun openStoreListing(invoke: Invoke) {
    val pkg = activity.packageName
    val info = JSObject()
    try {
      val market = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg"))
      activity.startActivity(market)
      info.put("opened", true)
      info.put("target", "play_store")
      invoke.resolve(info)
    } catch (_: Throwable) {
      try {
        activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$pkg")))
        info.put("opened", true)
        info.put("target", "play_store")
        invoke.resolve(info)
      } catch (error: Throwable) {
        invoke.reject(error.message ?: "store_failed", "store_failed")
      }
    }
  }

  @Command
  fun syncNotifications(invoke: Invoke) {
    try {
      val items = invoke.getArgs().optJSONArray("items")
      val manager = NotificationManagerCompat.from(activity)
      val notificationManager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val channel = NotificationChannel(
          "muzicmania",
          "MuzicMania",
          NotificationManager.IMPORTANCE_DEFAULT
        ).apply { description = "Logros, amigos y avisos de MuzicMania" }
        notificationManager.createNotificationChannel(channel)
      }
      var posted = 0
      if (items != null && manager.areNotificationsEnabled()) {
        for (index in 0 until items.length()) {
          val item = items.optJSONObject(index) ?: continue
          val id = item.optString("id", "")
          val title = item.optString("title", "MuzicMania")
          val body = item.optString("body", "")
          if (id.isEmpty() || body.isEmpty()) continue
          val notification = NotificationCompat.Builder(activity, "muzicmania")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .build()
          manager.notify(id.hashCode(), notification)
          posted += 1
        }
      }
      val info = JSObject()
      info.put("posted", posted)
      info.put("enabled", manager.areNotificationsEnabled())
      invoke.resolve(info)
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "notifications_failed", "notifications_failed")
    }
  }

  @Command
  fun haptic(invoke: Invoke) {
    val kind = invoke.getArgs().optString("kind", "light")
    val constant = when (kind) {
      "heavy" -> HapticFeedbackConstants.LONG_PRESS
      "medium" -> HapticFeedbackConstants.CONTEXT_CLICK
      else -> HapticFeedbackConstants.KEYBOARD_TAP
    }
    activity.window.decorView.performHapticFeedback(constant)
    invoke.resolve()
  }

  @Command
  fun setSeasonIcon(invoke: Invoke) {
    val slug = invoke.getArgs().optString("slug", "")
    val aliasName = SEASON_ALIASES[slug]
    if (aliasName == null) {
      resolveFields(invoke, "supported" to false, "applied" to false)
      return
    }
    try {
      val pm = activity.packageManager
      val pkg = activity.packageName
      for ((key, name) in SEASON_ALIASES) {
        val component = ComponentName(pkg, "$pkg.$name")
        val state = if (key == slug) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
        pm.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
      }
      val info = JSObject()
      info.put("supported", true)
      info.put("applied", true)
      info.put("slug", slug)
      invoke.resolve(info)
    } catch (error: Throwable) {
      val info = JSObject()
      info.put("supported", true)
      info.put("applied", false)
      info.put("error", error.message ?: "icon_switch_failed")
      invoke.resolve(info)
    }
  }

  @Command
  fun openAuthBrowser(invoke: Invoke) {
    val url = invoke.getArgs().optString("url", "")
    if (url.isEmpty() || !url.startsWith("https://")) {
      invoke.reject("invalid_url", "invalid_url")
      return
    }
    try {
      val intent = CustomTabsIntent.Builder().setShowTitle(true).setUrlBarHidingEnabled(true).build()
      intent.launchUrl(activity, Uri.parse(url))
      resolveFields(invoke, "opened" to true)
    } catch (_: Throwable) {
      try {
        activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE))
        resolveFields(invoke, "opened" to true)
      } catch (error: Throwable) {
        invoke.reject(error.message ?: "browser_failed", "browser_failed")
      }
    }
  }

  @Command
  fun storeUpdate(invoke: Invoke) {
    try {
      val manager = AppUpdateManagerFactory.create(activity)
      manager.appUpdateInfo.addOnCompleteListener { task ->
        try {
          if (task.isSuccessful) {
            val info = task.result
            val availability = info.updateAvailability()
            if (availability == UpdateAvailability.UPDATE_AVAILABLE || availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
              manager.startUpdateFlowForResult(
                info,
                activity,
                AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(),
                9103
              )
              resolveFields(invoke, "started" to true, "via" to "play")
              return@addOnCompleteListener
            }
          }
        } catch (_: Throwable) { /* fallback a tienda */ }
        try {
          val pkg = activity.packageName
          activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg")))
        } catch (_: Throwable) {
          try { activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=${activity.packageName}"))) } catch (_: Throwable) {}
        }
        resolveFields(invoke, "started" to false, "via" to "store")
      }
    } catch (_: Throwable) {
      try {
        val pkg = activity.packageName
        activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg")))
        resolveFields(invoke, "started" to false, "via" to "store")
      } catch (error: Throwable) {
        invoke.reject(error.message ?: "store_update_failed", "store_update_failed")
      }
    }
  }

  private fun updatePreferences(): SharedPreferences =
    activity.getSharedPreferences(UPDATE_PREFS, Context.MODE_PRIVATE)

  private fun persistUpdateState() {
    try {
      updatePreferences().edit()
        .putLong("active_download_id", activeDownloadId)
        .putString("active_download_sha256", activeDownloadSha256)
        .putString("pending_update_url", pendingUpdateUrl ?: "")
        .putString("pending_update_sha256", pendingUpdateSha256)
        .putBoolean("awaiting_install_permission", awaitingInstallPermission)
        .putString("pending_install_path", pendingInstallAfterPermission?.absolutePath ?: "")
        .putBoolean("installer_launched", installerLaunched)
        .apply()
    } catch (_: Throwable) { /* persistencia best-effort */ }
  }

  private fun restoreUpdateState() {
    try {
      val prefs = updatePreferences()
      activeDownloadId = prefs.getLong("active_download_id", -1L)
      activeDownloadSha256 = prefs.getString("active_download_sha256", "") ?: ""
      pendingUpdateSha256 = prefs.getString("pending_update_sha256", "") ?: ""
      val pendingUrl = prefs.getString("pending_update_url", "") ?: ""
      pendingUpdateUrl = pendingUrl.takeIf { it.isNotEmpty() }
      awaitingInstallPermission = prefs.getBoolean("awaiting_install_permission", false)
      val path = prefs.getString("pending_install_path", "") ?: ""
      pendingInstallAfterPermission = if (path.isNotEmpty()) {
        val file = File(path)
        if (file.exists() && file.length() > 0L) file else null
      } else null
      installerLaunched = prefs.getBoolean("installer_launched", false)
    } catch (_: Throwable) { /* sin estado previo */ }
  }

  private fun updateDownloadsDir(): File {
    val base = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: activity.filesDir
    if (!base.exists()) base.mkdirs()
    return base
  }

  private fun updateApkFile(): File = File(updateDownloadsDir(), UPDATE_FILE_NAME)

  private fun cleanupUpdateApks() {
    try {
      if (activeDownloadId > 0L && isDownloadActive(activeDownloadId)) return
      val base = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
      val dirs = listOfNotNull(base, activity.filesDir, File(activity.filesDir, "updates"))
      for (dir in dirs) {
        if (!dir.isDirectory) continue
        dir.listFiles()?.forEach { file ->
          if (file.isFile && file.name.endsWith(".apk") && (file.name == UPDATE_FILE_NAME || file.name.startsWith("muzicmania-update"))) {
            file.delete()
          }
        }
      }
      File(activity.filesDir, "updates").delete()
    } catch (_: Throwable) { /* limpieza best-effort */ }
  }

  private fun canInstallPackages(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      activity.packageManager.canRequestPackageInstalls()
    } else true
  }

  private fun requestInstallPermission(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    awaitingInstallPermission = true
    persistUpdateState()
    val packageUri = Uri.parse("package:${activity.packageName}")
    val intents = listOf(
      Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, packageUri),
      Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES),
    )
    for (intent in intents) {
      try {
        activity.startActivity(intent)
        return true
      } catch (_: Throwable) { /* siguiente intent */ }
    }
    awaitingInstallPermission = false
    persistUpdateState()
    return false
  }

  private fun unregisterInstallReceiver() {
    try {
      installReceiver?.let { activity.applicationContext.unregisterReceiver(it) }
    } catch (_: Throwable) { /* ya desregistrado */ }
    installReceiver = null
  }

  private fun downloadStatus(id: Long): Int {
    if (id <= 0L) return -1
    return try {
      val dm = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
      dm.query(DownloadManager.Query().setFilterById(id)).use { cursor ->
        if (!cursor.moveToFirst()) -1 else cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
      }
    } catch (_: Throwable) { -1 }
  }

  private fun downloadReason(id: Long): Int {
    if (id <= 0L) return -1
    return try {
      val dm = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
      dm.query(DownloadManager.Query().setFilterById(id)).use { cursor ->
        if (!cursor.moveToFirst()) -1 else cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON))
      }
    } catch (_: Throwable) { -1 }
  }

  private fun isDownloadActive(id: Long): Boolean {
    val status = downloadStatus(id)
    return status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PAUSED
  }

  private fun startDownloadPolling() {
    if (activeDownloadId <= 0L) return
    if (downloadPolling) return
    downloadPolling = true
    mainHandler.removeCallbacks(downloadPollRunnable)
    mainHandler.postDelayed(downloadPollRunnable, 1500L)
  }

  private fun stopDownloadPolling() {
    downloadPolling = false
    mainHandler.removeCallbacks(downloadPollRunnable)
  }

  private fun notifyUpdateEvent(state: String, message: String = "") {
    val view = webView ?: return
    val payload = JSONObject().put("state", state).put("message", message).toString()
    view.post {
      try {
        view.evaluateJavascript("window.__muzicUpdateEvent && window.__muzicUpdateEvent($payload)", null)
      } catch (_: Throwable) { /* webview no disponible */ }
    }
  }

  private fun sha256Matches(file: File, expected: String): Boolean {
    return try {
      val digest = MessageDigest.getInstance("SHA-256")
      file.inputStream().use { input ->
        val buffer = ByteArray(64 * 1024)
        while (true) {
          val read = input.read(buffer)
          if (read <= 0) break
          digest.update(buffer, 0, read)
        }
      }
      val actual = digest.digest().joinToString("") { "%02x".format(it) }
      actual.equals(expected.lowercase(), ignoreCase = true)
    } catch (_: Throwable) { false }
  }

  private fun validateUpdateApk(file: File): String? {
    return try {
      val pm = activity.packageManager
      val archive = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.getPackageArchiveInfo(file.absolutePath, PackageManager.PackageInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        pm.getPackageArchiveInfo(file.absolutePath, 0)
      } ?: return "El archivo descargado no es un APK válido."
      if (archive.packageName != activity.packageName) {
        return "El APK descargado no pertenece a MuzicMania."
      }
      val archiveCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        archive.longVersionCode
      } else {
        @Suppress("DEPRECATION")
        archive.versionCode.toLong()
      }
      if (archiveCode <= packageVersionCode().toLong()) {
        return "El APK descargado no es una versión más reciente."
      }
      null
    } catch (_: Throwable) {
      "No se pudo validar el APK descargado."
    }
  }

  private fun launchInstaller(file: File) {
    try {
      val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
      val install = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, "application/vnd.android.package-archive")
        clipData = ClipData.newRawUri("apk", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      for (installerPackage in listOf("com.android.packageinstaller", "com.google.android.packageinstaller")) {
        try {
          activity.grantUriPermission(installerPackage, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } catch (_: Throwable) { /* instalador alternativo */ }
      }
      installerLaunched = true
      persistUpdateState()
      activity.startActivity(install)
      Log.d(TAG, "launchInstaller started for ${file.absolutePath}")
      notifyUpdateEvent("installing", "Confirma la instalación en el diálogo del sistema.")
    } catch (error: Throwable) {
      installerLaunched = false
      persistUpdateState()
      Log.w(TAG, "launchInstaller failed", error)
      notifyUpdateEvent("error", "No se pudo abrir el instalador: ${error.message ?: "error desconocido"}")
    }
  }

  private fun handleDownloadComplete(id: Long, expectedSha256: String) {
    if (id <= 0L) return
    if (handlingDownloadId == id || lastCompletedDownloadId == id) return
    if (activeDownloadId > 0L && activeDownloadId != id) return
    handlingDownloadId = id
    lastCompletedDownloadId = id
    activeDownloadId = -1L
    activeDownloadSha256 = ""
    stopDownloadPolling()
    unregisterInstallReceiver()
    persistUpdateState()
    Log.d(TAG, "handleDownloadComplete id=$id")
    scope.launch {
      try {
        val result = withContext(Dispatchers.IO) {
          val dm = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
          var failure: String? = null
          dm.query(DownloadManager.Query().setFilterById(id)).use { cursor ->
            if (!cursor.moveToFirst()) {
              failure = "La descarga ya no está disponible."
            } else {
              val status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
              if (status != DownloadManager.STATUS_SUCCESSFUL) {
                val reason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON))
                failure = "La descarga falló (código $reason)."
              }
            }
          }
          if (failure != null) return@withContext failure
          val file = updateApkFile()
          if (!file.exists() || file.length() <= 0L) {
            return@withContext "El APK descargado está vacío o no existe."
          }
          if (expectedSha256.isNotEmpty() && !sha256Matches(file, expectedSha256)) {
            return@withContext "El APK descargado no coincide con el SHA-256 esperado."
          }
          validateUpdateApk(file)
        }
        if (result != null) {
          cleanupUpdateApks()
          notifyUpdateEvent("error", result)
          return@launch
        }
        val file = updateApkFile()
        if (!file.exists() || file.length() <= 0L) {
          cleanupUpdateApks()
          notifyUpdateEvent("error", "El APK descargado está vacío o no existe.")
          return@launch
        }
        if (!canInstallPackages()) {
          pendingInstallAfterPermission = file
          persistUpdateState()
          if (requestInstallPermission()) {
            notifyUpdateEvent("permission", "Activa «Instalar apps desconocidas» para instalar la actualización.")
          } else {
            pendingInstallAfterPermission = null
            persistUpdateState()
            cleanupUpdateApks()
            notifyUpdateEvent("error", "No se pudo solicitar permiso para instalar apps desconocidas.")
          }
          return@launch
        }
        launchInstaller(file)
      } catch (error: Throwable) {
        Log.w(TAG, "handleDownloadComplete failed", error)
        cleanupUpdateApks()
        notifyUpdateEvent("error", error.message ?: "No se pudo instalar la actualización.")
      } finally {
        handlingDownloadId = -1L
      }
    }
  }

  private fun enqueueUpdateDownload(url: String, sha256: String): Long {
    cleanupUpdateApks()
    val dm = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
    val file = updateApkFile()
    if (file.exists()) file.delete()
    val request = DownloadManager.Request(Uri.parse(url))
      .setTitle("MuzicMania update")
      .setDescription("Descargando nueva versión de MuzicMania")
      .setMimeType("application/vnd.android.package-archive")
      .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
      .setAllowedOverMetered(true)
      .setAllowedOverRoaming(true)
      .setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, UPDATE_FILE_NAME)
    val id = dm.enqueue(request)
    activeDownloadId = id
    activeDownloadSha256 = sha256
    pendingUpdateUrl = null
    pendingUpdateSha256 = sha256
    handlingDownloadId = -1L
    lastCompletedDownloadId = -1L
    persistUpdateState()
    Log.d(TAG, "enqueueUpdateDownload id=$id")
    unregisterInstallReceiver()
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(ctx: Context?, intent: Intent?) {
        if (intent?.action != DownloadManager.ACTION_DOWNLOAD_COMPLETE) return
        val doneId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
        if (doneId != id) return
        handleDownloadComplete(doneId, sha256)
      }
    }
    installReceiver = receiver
    val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
    try {
      ContextCompat.registerReceiver(activity.applicationContext, receiver, filter, ContextCompat.RECEIVER_EXPORTED)
    } catch (_: Throwable) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          activity.applicationContext.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
        } else {
          activity.applicationContext.registerReceiver(receiver, filter)
        }
      } catch (_: Throwable) { /* sin receptor: el sondeo por DownloadManager reintenta */ }
    }
    startDownloadPolling()
    return id
  }

  @Command
  fun installUpdate(invoke: Invoke) {
    val url = invoke.getArgs().optString("url", "").trim()
    val sha256 = invoke.getArgs().optString("sha256", "").trim().lowercase()
    val uri = try { Uri.parse(url) } catch (_: Throwable) { null }
    val host = uri?.host?.lowercase() ?: ""
    if (uri?.scheme != "https" || host.isEmpty() || host !in UPDATE_ALLOWED_HOSTS) {
      invoke.reject("URL de actualización no válida.", "invalid_url")
      return
    }
    if (activeDownloadId > 0L) {
      val status = downloadStatus(activeDownloadId)
      if (status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_PAUSED) {
        startDownloadPolling()
        resolveFields(invoke, "started" to true, "resumed" to true, "downloadId" to activeDownloadId, "via" to "apk")
        return
      }
      if (status == DownloadManager.STATUS_SUCCESSFUL) {
        val id = activeDownloadId
        val sha = activeDownloadSha256
        resolveFields(invoke, "started" to true, "installing" to true, "downloadId" to id, "via" to "apk")
        handleDownloadComplete(id, sha)
        return
      }
      activeDownloadId = -1L
      activeDownloadSha256 = ""
      persistUpdateState()
    }
    if (!canInstallPackages()) {
      pendingUpdateUrl = url
      pendingUpdateSha256 = sha256
      persistUpdateState()
      if (awaitingInstallPermission) {
        resolveFields(invoke, "started" to false, "needsPermission" to true, "via" to "apk")
        return
      }
      if (requestInstallPermission()) {
        notifyUpdateEvent("permission", "Activa «Instalar apps desconocidas» para MuzicMania.")
        resolveFields(invoke, "started" to false, "needsPermission" to true, "via" to "apk")
      } else {
        pendingUpdateUrl = null
        pendingUpdateSha256 = ""
        persistUpdateState()
        invoke.reject("No se pudo abrir los permisos de instalación.", "permission_failed")
      }
      return
    }
    try {
      val id = enqueueUpdateDownload(url, sha256)
      resolveFields(invoke, "started" to true, "downloadId" to id, "via" to "apk")
    } catch (error: Throwable) {
      Log.w(TAG, "installUpdate enqueue failed", error)
      invoke.reject(error.message ?: "No se pudo iniciar la descarga.", "update_download_failed")
    }
  }

  private fun validSecretKey(key: String): Boolean =
    key.isNotEmpty() && key.length <= 64 && key.all { it.isLetterOrDigit() || it == '_' || it == '-' }

  private fun secretPreferences() = activity.getSharedPreferences(SECURE_PREFS, Context.MODE_PRIVATE)

  private fun secretCipherKey(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (store.getKey(SECURE_KEY_ALIAS, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    generator.init(
      KeyGenParameterSpec.Builder(
        SECURE_KEY_ALIAS,
        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
      )
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .build(),
    )
    return generator.generateKey()
  }

  private fun encryptSecret(value: String): String {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, secretCipherKey())
    val ciphertext = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
    val payload = cipher.iv + ciphertext
    return Base64.encodeToString(payload, Base64.NO_WRAP)
  }

  private fun decryptSecret(encoded: String): String {
    val payload = Base64.decode(encoded, Base64.NO_WRAP)
    if (payload.size <= 12) throw IllegalArgumentException("invalid_secret")
    val iv = payload.copyOfRange(0, 12)
    val ciphertext = payload.copyOfRange(12, payload.size)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, secretCipherKey(), GCMParameterSpec(128, iv))
    return String(cipher.doFinal(ciphertext), Charsets.UTF_8)
  }

  @Command
  fun secureStore(invoke: Invoke) {
    val args = invoke.getArgs()
    val key = args.optString("key", "").trim()
    val value = args.optString("value", "")
    if (!validSecretKey(key)) {
      invoke.reject("Clave de almacén inválida.", "invalid_secret_key")
      return
    }
    try {
      if (value.isEmpty()) {
        secretPreferences().edit().remove(key).apply()
      } else {
        secretPreferences().edit().putString(key, encryptSecret(value)).apply()
      }
      resolveFields(invoke, "stored" to true)
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "No se pudo guardar el secreto.", "secure_store_failed")
    }
  }

  @Command
  fun secureLoad(invoke: Invoke) {
    val key = invoke.getArgs().optString("key", "").trim()
    if (!validSecretKey(key)) {
      invoke.reject("Clave de almacén inválida.", "invalid_secret_key")
      return
    }
    try {
      val raw = secretPreferences().getString(key, "") ?: ""
      val value = if (raw.isEmpty()) "" else try { decryptSecret(raw) } catch (_: Throwable) {
        secretPreferences().edit().remove(key).apply()
        ""
      }
      resolveFields(invoke, "value" to value)
    } catch (_: Throwable) {
      resolveFields(invoke, "value" to "")
    }
  }

  @Command
  fun secureClear(invoke: Invoke) {
    val key = invoke.getArgs().optString("key", "").trim()
    if (validSecretKey(key)) {
      try { secretPreferences().edit().remove(key).apply() } catch (_: Throwable) {}
    }
    resolveFields(invoke, "cleared" to true)
  }

  @Command
  fun clearCache(invoke: Invoke) {
    try {
      webView?.clearCache(true)
      webView?.clearFormData()
    } catch (_: Throwable) { /* cache no disponible */ }
    resolveFields(invoke, "cleared" to true)
  }

  @Command
  fun clearData(invoke: Invoke) {
    try {
      stopDownloadPolling()
      val view = webView
      try { view?.stopLoading() } catch (_: Throwable) {}
      try {
        view?.clearCache(true)
        view?.clearHistory()
        view?.clearFormData()
      } catch (_: Throwable) {}
      try {
        val cookies = CookieManager.getInstance()
        cookies.removeAllCookies(null)
        cookies.removeSessionCookies(null)
        cookies.flush()
      } catch (_: Throwable) {}
      try { WebStorage.getInstance().deleteAllData() } catch (_: Throwable) {}
      try { secretPreferences().edit().clear().apply() } catch (_: Throwable) {}
      try { updatePreferences().edit().clear().apply() } catch (_: Throwable) {}
      activeDownloadId = -1L
      activeDownloadSha256 = ""
      pendingUpdateUrl = null
      pendingUpdateSha256 = ""
      awaitingInstallPermission = false
      pendingInstallAfterPermission = null
      installerLaunched = false
      cleanupUpdateApks()
    } catch (_: Throwable) { /* limpieza best-effort */ }
    resolveFields(invoke, "cleared" to true)
  }

  @Command
  fun restartApp(invoke: Invoke) {
    try {
      var intent = activity.packageManager.getLaunchIntentForPackage(activity.packageName)
      if (intent == null) intent = Intent(activity, MainActivity::class.java)
      intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
      activity.startActivity(intent)
    } catch (_: Throwable) {}
    try { resolveFields(invoke, "restarting" to true) } catch (_: Throwable) {}
    activity.finishAffinity()
    Runtime.getRuntime().exit(0)
  }

}
