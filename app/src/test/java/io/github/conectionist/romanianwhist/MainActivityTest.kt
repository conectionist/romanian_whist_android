package io.github.conectionist.romanianwhist

import android.view.View
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.junit.rules.TimeoutRule

// Sideways, as a phone holds the app. Robolectric's own window is upright.
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w640dp-h360dp-land")
class MainActivityTest {
    // JUnit's own Timeout would run the test off the main thread, which Robolectric refuses.
    @get:Rule(order = 0)
    val timeout: TimeoutRule = TimeoutRule.seconds(60)

    @get:Rule(order = 1)
    val app = createAndroidComposeRule<MainActivity>()

    @Test
    fun opensOnTheGamesName() {
        app.onNodeWithText("Romanian Whist").assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "ro-w640dp-h360dp-land")
    fun opensOnTheShorterNameInRomanian() {
        app.onNodeWithText("Whist").assertIsDisplayed()
    }

    @Test
    fun hidesTheSystemBarsAgainWhenAndroidBringsThemBack() {
        val window = app.activity.window
        // Focus, which hides them too, has to have arrived before they are brought back.
        app.waitForIdle()
        app.runOnUiThread {
            WindowCompat
                .getInsetsController(window, window.decorView)
                .show(WindowInsetsCompat.Type.systemBars())
            // How Android 10 and earlier say that the bars are back.
            @Suppress("DEPRECATION")
            window.decorView.dispatchSystemUiVisibilityChanged(View.SYSTEM_UI_FLAG_VISIBLE)
        }
        app.waitForIdle()
        val insets = checkNotNull(ViewCompat.getRootWindowInsets(window.decorView))
        assertFalse(insets.isVisible(WindowInsetsCompat.Type.statusBars()))
        assertFalse(insets.isVisible(WindowInsetsCompat.Type.navigationBars()))
    }
}
