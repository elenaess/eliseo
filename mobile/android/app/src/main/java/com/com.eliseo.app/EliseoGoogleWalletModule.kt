package com.eliseo.app

import android.app.Activity
import android.content.Intent
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.gms.pay.Pay
import com.google.android.gms.pay.PayApiAvailabilityStatus
import com.google.android.gms.pay.PayClient

/** APK 36 bridge, reconstructed using the same Wallet SDK version. */
class EliseoGoogleWalletModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val walletClient by lazy { Pay.getClient(context) }
    private var pendingSavePromise: Promise? = null
    private val activityListener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != SAVE_PASSES_REQUEST_CODE) return
            val promise = pendingSavePromise ?: return
            pendingSavePromise = null
            when (resultCode) {
                Activity.RESULT_OK -> promise.resolve(true)
                Activity.RESULT_CANCELED -> promise.reject("ELISEO_WALLET_CANCELLED", "Operação cancelada.")
                PayClient.SavePassesResult.SAVE_ERROR -> promise.reject(
                    "ELISEO_WALLET_SAVE_ERROR",
                    data?.getStringExtra(PayClient.EXTRA_API_ERROR_MESSAGE) ?: "O Google Wallet recusou o passe."
                )
                else -> promise.reject("ELISEO_WALLET_UNKNOWN_RESULT", "Resultado inesperado do Google Wallet: $resultCode")
            }
        }
    }

    init { context.addActivityEventListener(activityListener) }
    override fun getName() = "EliseoGoogleWallet"

    @ReactMethod
    fun isAvailable(promise: Promise) {
        try {
            walletClient.getPayApiAvailabilityStatus(PayClient.RequestType.SAVE_PASSES)
                .addOnSuccessListener { status -> promise.resolve(status == PayApiAvailabilityStatus.AVAILABLE) }
                .addOnFailureListener { failure -> promise.reject("ELISEO_WALLET_AVAILABILITY", failure) }
        } catch (failure: Exception) {
            promise.reject("ELISEO_WALLET_AVAILABILITY", failure)
        }
    }

    @ReactMethod
    fun savePass(passJson: String, promise: Promise) {
        // Serialize launch/result handling on the UI thread.
        UiThread.run {
            if (pendingSavePromise != null) {
                promise.reject("ELISEO_WALLET_BUSY", "Já existe uma operação do Google Wallet em andamento.")
                return@run
            }
            val activity = context.currentActivity
            if (activity == null || activity.isFinishing) {
                promise.reject("ELISEO_WALLET_NO_ACTIVITY", "Abra o Elíseo para adicionar o ingresso à carteira.")
                return@run
            }
            pendingSavePromise = promise
            try {
                // Hermes calls JSON.stringify on the pass before calling this bridge, so use
                // savePasses, not the signed-JWT-only overload. Never sign or mint credentials locally.
                walletClient.savePasses(passJson, activity, SAVE_PASSES_REQUEST_CODE)
            } catch (failure: Exception) {
                pendingSavePromise = null
                promise.reject("ELISEO_WALLET_START", failure)
            }
        }
    }

    override fun invalidate() {
        context.removeActivityEventListener(activityListener)
        UiThread.run {
            pendingSavePromise?.reject("ELISEO_WALLET_CANCELLED", "Operação interrompida.")
            pendingSavePromise = null
        }
        super.invalidate()
    }

    private object UiThread {
        fun run(block: () -> Unit) = com.facebook.react.bridge.UiThreadUtil.runOnUiThread { block() }
    }

    companion object { private const val SAVE_PASSES_REQUEST_CODE = 6407 }
}
