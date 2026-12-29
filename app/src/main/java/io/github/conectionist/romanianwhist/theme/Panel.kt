package io.github.conectionist.romanianwhist.theme

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import kotlin.math.sqrt

// Where the web app's light is centred, down the room, and where it turns to the middle colour.
private const val LIGHT_DOWN = 0.42f
private const val LIGHT_MIDDLE = 0.58f

// The room behind everything, as the web app draws it: an ellipse of light a little above the
// middle, which reaches the farthest corner.
fun Modifier.room(): Modifier = drawBehind {
    if (size.isEmpty()) return@drawBehind
    val centre = Offset(size.width / 2, size.height * LIGHT_DOWN)
    val across = centre.x * sqrt(2f)
    val down = (size.height - centre.y) * sqrt(2f)
    val light =
        Brush.radialGradient(
            0f to RoomCentre,
            LIGHT_MIDDLE to RoomMiddle,
            1f to RoomEdge,
            center = centre,
            radius = across,
        )
    // A round gradient, pressed flat. The rectangle is grown so that it still covers all.
    val grown = across / down
    scale(scaleX = 1f, scaleY = 1 / grown, pivot = centre) {
        drawRect(
            light,
            Offset(0f, centre.y * (1 - grown)),
            Size(size.width, size.height * grown),
        )
    }
}

/** The web app's panel: a gradient, a gold hairline, a dark inset ring and a faint gold one. */
@Composable
fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val outer = RoundedCornerShape(9.dp)
    Column(
        modifier =
        modifier
            .dropShadow(outer, Shadow(26.dp, PanelShadow, offset = DpOffset(0.dp, 12.dp)))
            .background(Brush.verticalGradient(listOf(PanelTop, PanelBottom)), outer)
            .border(1.dp, PanelBorder, outer)
            .padding(1.dp)
            .border(3.dp, PanelInnerShadow, RoundedCornerShape(8.dp))
            .padding(3.dp)
            .border(1.dp, PanelInnerLine, RoundedCornerShape(5.dp))
            .padding(start = 18.dp, top = 14.dp, end = 18.dp, bottom = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        content = content,
    )
}
