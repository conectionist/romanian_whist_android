package io.github.conectionist.romanianwhist.window

import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.min
import io.github.conectionist.romanianwhist.R

/** What a window shows: the app, or one of the two pages that ask for another window. */
enum class Page { APP, TURN, TOO_SMALL }

// The table is laid out in 640 by 360, and isn't drawn under this share of that.
private const val SCALE_FLOOR = 0.6f
private val tabletSide = 600.dp

fun pageFor(window: DpSize): Page = when {
    window.height > window.width -> Page.TURN
    minOf(window.width / 640.dp, window.height / 360.dp) < SCALE_FLOOR -> Page.TOO_SMALL
    else -> Page.APP
}

/** The sentences of the page shown in a window that is taller than wide, on the given display. */
fun turnWords(display: DpSize, multiWindow: Boolean): List<Int> {
    // Turned already, as a small phone held sideways is in split screen.
    if (display.width > display.height) return listOf(R.string.turn_widen)
    val turn =
        if (min(display.width, display.height) >= tabletSide) {
            R.string.hint_turn_your_tablet_sideways_the_table_needs_the_room
        } else {
            R.string.hint_turn_your_phone_sideways_the_table_needs_the_room
        }
    return listOfNotNull(turn, R.string.turn_split_screen.takeIf { multiWindow })
}
