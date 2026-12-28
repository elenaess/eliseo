package com.eliseo.performance

import androidx.benchmark.macro.CompilationMode
import androidx.benchmark.macro.FrameTimingMetric
import androidx.benchmark.macro.MacrobenchmarkScope
import androidx.benchmark.macro.StartupMode
import androidx.benchmark.macro.StartupTimingMetric
import androidx.benchmark.macro.junit4.MacrobenchmarkRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import androidx.test.uiautomator.Until
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PlumsBenchmark {
    @get:Rule val benchmark = MacrobenchmarkRule()
    private val app = "com.eliseo.app"

    private fun MacrobenchmarkScope.tab(label: String) {
        val target = device.wait(Until.findObject(By.pkg(app).desc(label)), 5000)
            ?: error("Aba ausente. Use uma conta de teste em português (Brasil).")
        target.click()
        // Allow the native slide to settle. This is not a latency measurement.
        Thread.sleep(350)
    }

    @Test fun coldStart() = benchmark.measureRepeated(
        packageName = app, metrics = listOf(StartupTimingMetric()),
        compilationMode = CompilationMode.Ignore(), iterations = 30,
        startupMode = StartupMode.COLD, setupBlock = { pressHome() }
    ) { startActivityAndWait() }

    @Test fun warmTabs() = benchmark.measureRepeated(
        packageName = app, metrics = listOf(FrameTimingMetric()),
        compilationMode = CompilationMode.Ignore(), iterations = 30,
        setupBlock = {
            startActivityAndWait()
            for (label in listOf("Comunidades","Pluma","Mensagens","Perfil","Início")) tab(label)
        }
    ) {
        for (label in listOf("Mensagens","Pluma","Comunidades","Perfil","Início")) tab(label)
    }

    @Test fun feed() = benchmark.measureRepeated(
        packageName = app, metrics = listOf(FrameTimingMetric()),
        compilationMode = CompilationMode.Ignore(), iterations = 30,
        setupBlock = { startActivityAndWait(); tab("Início"); tab("Início") }
    ) {
        val x = device.displayWidth / 2
        val y = device.displayHeight / 4
        repeat(4) { device.swipe(x, 3*y, x, y, 16) }
        device.waitForIdle(1500)
        repeat(4) { device.swipe(x, y, x, 3*y, 16) }
        device.waitForIdle(1500)
    }
}
