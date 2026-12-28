package io.github.conectionist.romanianwhist

import androidx.activity.compose.LocalActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.DpSize
import androidx.window.layout.WindowMetrics
import androidx.window.layout.WindowMetricsCalculator
import io.github.conectionist.romanianwhist.window.Page
import io.github.conectionist.romanianwhist.window.TooSmallPage
import io.github.conectionist.romanianwhist.window.TurnPage
import io.github.conectionist.romanianwhist.window.pageFor
import io.github.conectionist.romanianwhist.window.turnWords

/** What the window calls for, kept up to date while the window changes. */
@Composable
fun WhistApp(onPage: (Page) -> Unit) {
    val activity = checkNotNull(LocalActivity.current)
    val density = LocalDensity.current
    // A change of the window arrives as a change of the configuration.
    val configuration = LocalConfiguration.current
    val (window, display) =
        remember(configuration, density) {
            val calculator = WindowMetricsCalculator.getOrCreate()

            fun WindowMetrics.size() =
                with(density) { DpSize(bounds.width().toDp(), bounds.height().toDp()) }
            calculator.computeCurrentWindowMetrics(activity).size() to
                calculator.computeMaximumWindowMetrics(activity).size()
        }
    val page = pageFor(window)
    LaunchedEffect(page) { onPage(page) }
    when (page) {
        Page.APP -> NameScreen()
        Page.TURN -> TurnPage(turnWords(display, activity.isInMultiWindowMode))
        Page.TOO_SMALL -> TooSmallPage()
    }
}
