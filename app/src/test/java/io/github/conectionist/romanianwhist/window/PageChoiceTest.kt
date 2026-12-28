package io.github.conectionist.romanianwhist.window

import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import io.github.conectionist.romanianwhist.R
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.rules.Timeout

private const val PHONE = R.string.hint_turn_your_phone_sideways_the_table_needs_the_room
private const val TABLET = R.string.hint_turn_your_tablet_sideways_the_table_needs_the_room

class PageChoiceTest {
    @get:Rule
    val timeout: Timeout = Timeout.seconds(60)

    private fun size(width: Float, height: Float) = DpSize(width.dp, height.dp)

    @Test
    fun aWindowTallerThanWideAsksToBeTurned() {
        assertEquals(Page.TURN, pageFor(size(360f, 361f)))
        assertEquals(Page.TURN, pageFor(size(200f, 220f)))
        assertEquals(Page.APP, pageFor(size(500f, 500f)))
        assertEquals(Page.TOO_SMALL, pageFor(size(300f, 300f)))
    }

    @Test
    fun aWindowUnderSixTenthsOfTheViewIsTooSmall() {
        assertEquals(Page.APP, pageFor(size(640f, 360f)))
        assertEquals(Page.APP, pageFor(size(384f, 216f)))
        assertEquals(Page.TOO_SMALL, pageFor(size(383.5f, 216f)))
        assertEquals(Page.TOO_SMALL, pageFor(size(384f, 215.5f)))
        assertEquals(Page.TOO_SMALL, pageFor(size(2000f, 200f)))
        assertEquals(Page.TOO_SMALL, pageFor(size(300f, 290f)))
    }

    @Test
    fun aDisplayWithAShorterSideOf600IsATablet() {
        assertEquals(listOf(PHONE), turnWords(size(599f, 960f), multiWindow = false))
        assertEquals(listOf(TABLET), turnWords(size(600f, 960f), multiWindow = false))
        assertEquals(listOf(TABLET), turnWords(size(800f, 800f), multiWindow = false))
    }

    @Test
    fun splitScreenAddsItsSentence() {
        val split = R.string.turn_split_screen
        assertEquals(listOf(PHONE, split), turnWords(size(360f, 800f), multiWindow = true))
        assertEquals(listOf(TABLET, split), turnWords(size(800f, 1280f), multiWindow = true))
    }

    @Test
    fun aDisplayAlreadySidewaysAsksForAWiderWindowOnly() {
        val widen = listOf(R.string.turn_widen)
        assertEquals(widen, turnWords(size(640f, 360f), multiWindow = true))
        assertEquals(widen, turnWords(size(1280f, 800f), multiWindow = true))
        assertEquals(widen, turnWords(size(640f, 360f), multiWindow = false))
    }
}
