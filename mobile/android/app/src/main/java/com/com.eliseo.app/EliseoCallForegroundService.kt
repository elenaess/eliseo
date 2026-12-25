package com.eliseo.app

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/** Reconstructed from the v36 DEX. Does not open or record the microphone itself. */
class EliseoCallForegroundService : Service() {
    private var previousMode: Int? = null
    private val audio: AudioManager get() = getSystemService(AUDIO_SERVICE) as AudioManager

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        previousMode = audio.mode
        audio.mode = AudioManager.MODE_IN_COMMUNICATION
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL, "Chamadas do Elíseo", NotificationManager.IMPORTANCE_LOW)
            channel.description = "Mantém o áudio da chamada ativo em segundo plano."
            channel.setShowBadge(false)
            (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(channel)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Never resume microphone work after a process restart or without permission.
        if (intent == null || checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            stopSelf(startId)
            return START_NOT_STICKY
        }
        val title = intent.getStringExtra("title")?.takeIf { it.isNotBlank() } ?: "Chamada do Elíseo"
        val notification = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_phone_call)
            .setContentTitle(title)
            .setContentText("Chamada em andamento")
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
        try {
            startForeground(NOTIFICATION_ID, notification)
        } catch (failure: SecurityException) {
            stopSelf(startId)
        }
        return START_NOT_STICKY
    }

    @Suppress("DEPRECATION")
    override fun onDestroy() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) audio.clearCommunicationDevice()
            else audio.isSpeakerphoneOn = false
            previousMode?.let { audio.mode = it }
        } finally {
            super.onDestroy()
        }
    }

    companion object {
        const val CHANNEL = "eliseo-call"
        const val NOTIFICATION_ID = 6406
    }
}
