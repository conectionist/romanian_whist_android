package io.github.conectionist.romanianwhist

import android.accessibilityservice.AccessibilityServiceInfo
import android.content.res.Configuration
import android.graphics.Rect
import android.view.View
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performScrollTo
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.junit.rules.TimeoutRule

private const val TOO_SMALL = "This window is too small for the table"
private const val TURN_PHONE = "Turn your phone sideways: the table needs the room."

@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w640dp-h360dp-land")
class WindowTest {
    @get:Rule(order = 0)
    val timeout: TimeoutRule = TimeoutRule.seconds(60)

    @get:Rule(order = 1)
    val app = createEmptyComposeRule()

    private fun start(): ActivityController<MainActivity> {
        val controller = Robolectric.buildActivity(MainActivity::class.java)
        controller.setup().windowFocusChanged(true)
        app.waitForIdle()
        return controller
    }

    private fun ActivityController<MainActivity>.resize(qualifiers: String) {
        RuntimeEnvironment.setQualifiers(qualifiers)
        configurationChange()
        app.waitForIdle()
    }

    private fun MainActivity.barsShown(): Boolean {
        val insets = checkNotNull(ViewCompat.getRootWindowInsets(window.decorView))
        return insets.isVisible(WindowInsetsCompat.Type.statusBars())
    }

    @Test
    fun theWindowsSizeChoosesThePageWithoutStartingTheActivityAgain() {
        val controller = start()
        val activity = controller.get()
        assertTrue(!activity.barsShown())

        controller.resize("w360dp-h640dp-port")
        app.onNodeWithText(TURN_PHONE).assertIsDisplayed()
        // How Android 10 and earlier say that the bars are back, which on this page they may be.
        @Suppress("DEPRECATION")
        activity.window.decorView.dispatchSystemUiVisibilityChanged(View.SYSTEM_UI_FLAG_VISIBLE)
        app.waitForIdle()
        assertTrue(activity.hasWindowFocus())
        assertTrue(activity.barsShown())

        controller.resize("w320dp-h220dp-land")
        app.onNodeWithText(TOO_SMALL).assertIsDisplayed()

        controller.resize("w640dp-h360dp-land")
        app.onNodeWithText("Romanian Whist").assertIsDisplayed()
        assertTrue(!activity.barsShown())
        assertSame(activity, controller.get())
    }

    @Test
    @Config(qualifiers = "w800dp-h1280dp-port")
    fun aTabletIsCalledATablet() {
        start()
        app.onNodeWithText(
            "Turn your tablet sideways: the table needs the room.",
        ).assertIsDisplayed()
    }

    @Test
    fun aScreenOfAnotherDensityDoesNotStartTheActivityAgain() {
        val controller = start()
        val activity = controller.get()
        controller.resize("+xhdpi")
        app.onNodeWithText("Romanian Whist").assertIsDisplayed()
        assertSame(activity, controller.get())
    }

    @Test
    @Config(qualifiers = "w220dp-h220dp", fontScale = 2f)
    // Robolectric's other way of measuring text makes every letter a pixel wide.
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    fun theSmallestWindowScrollsToTheLastWords() {
        start()
        val last = app.onNodeWithText("Make the window bigger.")
        last.assertIsNotDisplayed()
        last.performScrollTo().assertIsDisplayed()
    }

    // Split screen on a phone held sideways: a narrow window on a display that is wide already.
    @Test
    fun aNarrowWindowOnASidewaysDisplayAsksForAWiderOne() {
        val controller = start()
        val activity = controller.get()
        val narrow = Configuration(activity.resources.configuration)
        val density = activity.resources.displayMetrics.density
        narrow.setWindowBounds(Rect(0, 0, (320 * density).toInt(), (360 * density).toInt()))
        narrow.screenWidthDp = 320
        controller.configurationChange(narrow)
        app.waitForIdle()
        app.onNodeWithText("Make this window wider: the table needs the room.").assertIsDisplayed()
    }

    // The bounds of a window are not public, so a test reaches them by name.
    private fun Configuration.setWindowBounds(bounds: Rect) {
        val held = Configuration::class.java.getField("windowConfiguration").get(this)
        held.javaClass.getMethod("setBounds", Rect::class.java).invoke(held, bounds)
    }

    @Test
    fun aScreenReaderIsToldOnceOfEachPage() {
        val manager = RuntimeEnvironment.getApplication().getSystemService(
            AccessibilityManager::class.java,
        )
        shadowOf(manager).setEnabledAccessibilityServiceList(listOf(AccessibilityServiceInfo()))
        shadowOf(manager).setEnabled(true)
        val controller = start()

        for (window in listOf("w360dp-h640dp-port", "w360dp-h600dp-port", "w320dp-h220dp-land")) {
            controller.resize(window)
            app.mainClock.advanceTimeBy(1_000)
        }
        controller.resize("w300dp-h220dp-land")
        app.mainClock.advanceTimeBy(1_000)

        val announced =
            shadowOf(manager).sentAccessibilityEvents.filter {
                it.contentChangeTypes and AccessibilityEvent.CONTENT_CHANGE_TYPE_PANE_APPEARED != 0
            }
        assertEquals(listOf(TURN_PHONE, TOO_SMALL), announced.map { it.text.joinToString() })
    }
}
