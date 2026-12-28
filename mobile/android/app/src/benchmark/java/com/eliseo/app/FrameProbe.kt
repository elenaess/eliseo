package com.eliseo.app

import android.app.Activity
import android.app.Application
import android.content.Context
import android.os.Bundle
import android.util.Log
import androidx.metrics.performance.JankStats
import androidx.startup.Initializer
import java.util.concurrent.atomic.AtomicInteger

/** Benchmark-only. Never record usernames, route params, input, list items or frame state. */
class FrameProbe : Initializer<Unit> {
    override fun dependencies(): List<Class<out Initializer<*>>> = emptyList()

    override fun create(context: Context) {
        val app = context.applicationContext as Application
        app.registerActivityLifecycleCallbacks(object : Application.ActivityLifecycleCallbacks {
            private var tracker: JankStats? = null
            private val count = AtomicInteger()
            private val slow = AtomicInteger()

            override fun onActivityResumed(activity: Activity) {
                if (activity !is MainActivity) return
                if (tracker == null) {
                    tracker = JankStats.createAndTrack(activity.window) { frame ->
                        if (frame.isJank) slow.incrementAndGet()
                        val n = count.incrementAndGet()
                        if (n % 120 == 0) Log.i("PlumsFrames", "frames=$n jank=" + slow.get())
                    }
                } else tracker?.isTrackingEnabled = true
            }

            override fun onActivityPaused(activity: Activity) {
                if (activity !is MainActivity) return
                tracker?.isTrackingEnabled = false
                Log.i("PlumsFrames", "frames=" + count.get() + " jank=" + slow.get())
            }

            override fun onActivityDestroyed(activity: Activity) {
                if (activity is MainActivity) tracker = null
            }
            override fun onActivityStarted(activity: Activity) {}
            override fun onActivityStopped(activity: Activity) {}
            override fun onActivityCreated(activity: Activity, state: Bundle?) {}
            override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) {}
        })
    }
}
