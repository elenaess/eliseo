package com.eliseo.app

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.google.android.play.agesignals.AgeSignalsAccessRequest
import com.google.android.play.agesignals.AgeSignalsException
import com.google.android.play.agesignals.AgeSignalsManager
import com.google.android.play.agesignals.AgeSignalsManagerFactory
import com.google.android.play.agesignals.AgeSignalsRequest

/** Uses actual Google Play responses; no locally inferred or manufactured age result. */
class PsiuAgeSignalsModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    override fun getName() = "PsiuAgeSignals"

    @ReactMethod
    fun requestAndCheck(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            val activity = context.currentActivity
            if (activity == null || activity.isFinishing) {
                promise.reject("PRESENTATION_CONTEXT_UNAVAILABLE", "Não há uma tela ativa para solicitar a faixa etária.")
                return@runOnUiThread
            }
            try {
                val manager = AgeSignalsManagerFactory.create(context.applicationContext)
                val request = AgeSignalsAccessRequest.builder().setActivity(activity).build()
                manager.requestAgeSignalsAccess(request)
                    .addOnSuccessListener { result ->
                        when (result.ageSignalsStatus()) {
                            1 -> checkShared(manager, promise) // SHARED
                            2 -> promise.resolve(signal("NOT_SHARED"))
                            3 -> promise.resolve(signal("VERIFICATION_REQUIRED"))
                            else -> promise.reject("AGE_SIGNALS_STATUS_UNKNOWN", "O Google Play retornou um estado de idade desconhecido.")
                        }
                    }
                    .addOnFailureListener { failure -> rejectAgeSignals(failure, promise) }
            } catch (failure: Exception) {
                promise.reject("API_NOT_AVAILABLE", "Google Play Age Signals não está disponível.", failure)
            }
        }
    }

    private fun checkShared(manager: AgeSignalsManager, promise: Promise) {
        try {
            manager.checkAgeSignals(AgeSignalsRequest.builder().build())
                .addOnSuccessListener { result ->
                    promise.resolve(signal("SHARED", result.ageLower(), result.ageUpper(), result.ageRangeSource()?.toString()))
                }
                .addOnFailureListener { failure -> rejectAgeSignals(failure, promise) }
        } catch (failure: Exception) {
            rejectAgeSignals(failure, promise)
        }
    }

    private fun signal(status: String, lower: Int? = null, upper: Int? = null, source: String? = null): WritableMap =
        Arguments.createMap().apply {
            putString("status", status)
            if (lower == null) putNull("ageLower") else putInt("ageLower", lower)
            if (upper == null) putNull("ageUpper") else putInt("ageUpper", upper)
            if (source == null) putNull("ageRangeSource") else putString("ageRangeSource", source)
        }

    private fun rejectAgeSignals(failure: Exception, promise: Promise) {
        val code = when ((failure as? AgeSignalsException)?.getErrorCode()) {
            -1 -> "API_NOT_AVAILABLE"
            -2 -> "PLAY_STORE_NOT_FOUND"
            -3 -> "NETWORK_ERROR"
            -4 -> "PLAY_SERVICES_NOT_FOUND"
            -5 -> "CANNOT_BIND_TO_SERVICE"
            -6 -> "PLAY_STORE_VERSION_OUTDATED"
            -7 -> "PLAY_SERVICES_VERSION_OUTDATED"
            -8 -> "CLIENT_TRANSIENT_ERROR"
            -9 -> "APP_NOT_OWNED"
            -10 -> "SDK_VERSION_OUTDATED"
            -100 -> "INTERNAL_ERROR"
            else -> "AGE_SIGNALS_ERROR"
        }
        promise.reject(code, failure.message ?: "Não foi possível consultar a faixa etária no Google Play.", failure)
    }
}
