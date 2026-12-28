package com.ciszunetwork.muzicmania

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/**
 * Servicio FCM de MuzicMania Mobile.
 * Guarda el token en SharedPreferences para que el plugin nativo lo entregue al
 * shell web (que lo registra en el backend) y muestra las notificaciones que
 * llegan con la app cerrada o en segundo plano.
 */
class MuzicFirebaseMessagingService : FirebaseMessagingService() {
  companion object {
    const val PREFS = "muzic_mobile_push"
    const val KEY_TOKEN = "fcm_token"
    const val CHANNEL_ID = "muzicmania"

    fun saveToken(context: Context, token: String) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY_TOKEN, token)
        .apply()
    }

    fun cachedToken(context: Context): String {
      return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getString(KEY_TOKEN, "")
        ?.trim()
        ?: ""
    }
  }

  override fun onNewToken(token: String) {
    super.onNewToken(token)
    if (token.isNotBlank()) saveToken(applicationContext, token)
  }

  override fun onMessageReceived(message: RemoteMessage) {
    super.onMessageReceived(message)
    val title = message.notification?.title
      ?: message.data["title"]
      ?: "MuzicMania"
    val body = message.notification?.body
      ?: message.data["body"]
      ?: ""
    if (body.isBlank()) return
    val id = message.messageId ?: message.data["id"] ?: System.currentTimeMillis().toString()
    val href = message.data["href"] ?: ""
    postNotification(applicationContext, id, title, body, href)
  }

  private fun postNotification(context: Context, id: String, title: String, body: String, href: String) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "MuzicMania",
        NotificationManager.IMPORTANCE_DEFAULT
      ).apply { description = "Logros, amigos y avisos de MuzicMania" }
      notificationManager.createNotificationChannel(channel)
    }
    val intent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra("muzic_href", href)
    }
    val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val pendingIntent = PendingIntent.getActivity(context, id.hashCode(), intent, pendingFlags)
    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setContentIntent(pendingIntent)
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .build()
    try {
      manager.notify(id.hashCode(), notification)
    } catch (_: SecurityException) {
      /* permiso revocado entre la comprobación y el envío */
    }
  }
}
