package com.eliseo.app

import android.app.Application
import android.media.AudioAttributes
import android.util.Log
import com.oney.WebRTCModule.WebRTCModuleOptions
import org.webrtc.audio.JavaAudioDeviceModule
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      jsMainModulePath = "index",
      jsBundleAssetPath = "index.android.bundle",
      useDevSupport = BuildConfig.DEBUG,
      packageList =
        PackageList(this).packages.apply {
        add(EliseoMediaSessionPackage())
        add(EliseoCallTonePackage())
        add(PsiuV36NativePackage())
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
        val options = WebRTCModuleOptions.getInstance()
        options.enableMediaProjectionService = true
    super.onCreate()

    // APK 36 uses the voice communication stream (usage 2), not media (usage 1).
    val webRtcOptions =
      WebRTCModuleOptions.getInstance()

    val webRtcAudioAttributes =
      AudioAttributes.Builder()
        .setUsage(
          AudioAttributes.USAGE_VOICE_COMMUNICATION,
        )
        .setContentType(
          AudioAttributes.CONTENT_TYPE_SPEECH,
        )
        .build()

    webRtcOptions.audioDeviceModule =
      JavaAudioDeviceModule
        .builder(this)
        .setAudioAttributes(
          webRtcAudioAttributes,
        )
        .createAudioDeviceModule()

    if (!BuildConfig.DEBUG) {
      // Confirm Android itself can open the asset before creating the JS runtime.
      // The CI checks its contents and exercises the login screen offline.
      assets.open("index.android.bundle").use { stream ->
        check(stream.read() != -1) { "Embedded React Native bundle is empty" }
      }
      Log.i("PsiuStartup", "Embedded JavaScript asset is readable; versionCode=${BuildConfig.VERSION_CODE}")
    }
    loadReactNative(this)
  }
}
