package com.eliseo.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class EliseoCallServiceModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    override fun getName() = "EliseoCallService"

    @ReactMethod
    fun start(title: String?, promise: Promise) {
        try {
            check(context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                "Permissão de microfone necessária."
            }
            val intent = Intent(context, EliseoCallForegroundService::class.java)
                .putExtra("title", title ?: "Chamada do Elíseo")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent)
            else context.startService(intent)
            promise.resolve(null)
        } catch (failure: Exception) {
            promise.reject("ELISEO_CALL_SERVICE_START", failure)
        }
    }

    @ReactMethod
    fun stop(promise: Promise) {
        try {
            context.stopService(Intent(context, EliseoCallForegroundService::class.java))
            promise.resolve(null)
        } catch (failure: Exception) {
            promise.reject("ELISEO_CALL_SERVICE_STOP", failure)
        }
    }

    @Suppress("DEPRECATION")
    @ReactMethod
    fun setSpeakerphone(enabled: Boolean, promise: Promise) {
        try {
            val manager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            // The foreground service owns the change to MODE_IN_COMMUNICATION and its cleanup.
            check(manager.mode == AudioManager.MODE_IN_COMMUNICATION) { "Chamada de áudio ainda não iniciada." }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val type = if (enabled) AudioDeviceInfo.TYPE_BUILTIN_SPEAKER else AudioDeviceInfo.TYPE_BUILTIN_EARPIECE
                val device = manager.availableCommunicationDevices.firstOrNull { it.type == type }
                if (device != null) {
                    check(manager.setCommunicationDevice(device)) { "Saída de áudio indisponível." }
                } else if (enabled) {
                    throw IllegalStateException("Alto-falante do aparelho indisponível.")
                } else {
                    manager.clearCommunicationDevice()
                }
            } else {
                manager.isSpeakerphoneOn = enabled
            }
            promise.resolve(enabled)
        } catch (failure: Exception) {
            promise.reject("ELISEO_CALL_SPEAKERPHONE", failure)
        }
    }
}
