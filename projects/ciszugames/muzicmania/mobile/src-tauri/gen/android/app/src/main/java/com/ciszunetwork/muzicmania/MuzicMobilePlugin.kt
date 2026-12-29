package com.ciszunetwork.muzicmania

import android.Manifest
import android.app.Activity
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.HapticFeedbackConstants
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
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
import org.json.JSONObject

@TauriPlugin
class MuzicMobilePlugin(private val activity: Activity) : Plugin(activity) {
  private var webView: WebView? = null
  private val scope = CoroutineScope(Dispatchers.Main)
  private var installReceiver: BroadcastReceiver? = null

  companion object {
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
      info.versionName ?: "1.0.1-beta"
    } catch (_: Throwable) {
      "1.0.1-beta"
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
      10001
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

  @Command
  fun installUpdate(invoke: Invoke) {
    val url = invoke.getArgs().optString("url", "")
    if (url.isEmpty() || !url.startsWith("https://")) {
      invoke.reject("invalid_url", "invalid_url")
      return
    }
    try {
      val dm = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
      val request = DownloadManager.Request(Uri.parse(url))
        .setTitle("MuzicMania update")
        .setDescription("Descargando nueva versión de MuzicMania")
        .setMimeType("application/vnd.android.package-archive")
        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        .setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, "muzicmania-update.apk")
      val id = dm.enqueue(request)
      try { installReceiver?.let { activity.unregisterReceiver(it) } } catch (_: Throwable) {}
      val receiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
          if (intent?.action != DownloadManager.ACTION_DOWNLOAD_COMPLETE) return
          val doneId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
          if (doneId != id) return
          try {
            val uri = dm.getUriForDownloadedFile(id)
            val install = Intent(Intent.ACTION_VIEW).apply {
              setDataAndType(uri, "application/vnd.android.package-archive")
              addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(install)
          } catch (_: Throwable) { /* el usuario puede reintentar */ }
          try { activity.unregisterReceiver(this) } catch (_: Throwable) {}
        }
      }
      installReceiver = receiver
      val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        activity.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
      } else {
        activity.registerReceiver(receiver, filter)
      }
      resolveFields(invoke, "started" to true, "downloadId" to id, "via" to "apk")
    } catch (error: Throwable) {
      invoke.reject(error.message ?: "update_download_failed", "update_download_failed")
    }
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
