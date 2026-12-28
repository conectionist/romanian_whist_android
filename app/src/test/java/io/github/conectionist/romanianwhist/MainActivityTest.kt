package io.github.conectionist.romanianwhist

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.junit.rules.TimeoutRule

@RunWith(RobolectricTestRunner::class)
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
    @Config(qualifiers = "ro")
    fun opensOnTheShorterNameInRomanian() {
        app.onNodeWithText("Whist").assertIsDisplayed()
    }
}
