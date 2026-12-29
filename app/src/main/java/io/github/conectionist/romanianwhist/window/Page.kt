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

/** The sentence of the page shown in a window that is taller than wide, on the given display. */
fun turnWords(display: DpSize): Int = when {
    // Turned already, as a small phone held sideways is in split screen.
    display.width > display.height -> R.string.turn_widen

    min(display.width, display.height) >= tabletSide ->
        R.string.hint_turn_your_tablet_sideways_the_table_needs_the_room

    else -> R.string.hint_turn_your_phone_sideways_the_table_needs_the_room
}
