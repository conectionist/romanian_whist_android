package io.github.conectionist.romanianwhist.window

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import io.github.conectionist.romanianwhist.R
import io.github.conectionist.romanianwhist.theme.Cream
import io.github.conectionist.romanianwhist.theme.Muted
import io.github.conectionist.romanianwhist.theme.Panel
import io.github.conectionist.romanianwhist.theme.WhistTheme
import io.github.conectionist.romanianwhist.theme.room

/** A panel in the middle of the room, clear of the cutout and the bars, which scrolls if it must. */
@Composable
private fun PanelPage(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Column(
        modifier =
        modifier
            .fillMaxSize()
            .room()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .verticalScroll(rememberScrollState())
            .padding(12.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Panel(Modifier.widthIn(max = 420.dp)) { content() }
    }
}

@Composable
private fun Words(
    text: Int,
    style: TextStyle,
    modifier: Modifier = Modifier,
    color: Color = Cream,
) {
    Text(
        text = stringResource(text),
        modifier = modifier,
        color = color,
        textAlign = TextAlign.Center,
        style = style,
    )
}

@Composable
fun TurnPage(sentences: List<Int>) {
    PanelPage {
        Words(sentences.first(), MaterialTheme.typography.titleLarge)
        sentences.drop(1).forEach {
            Words(it, MaterialTheme.typography.bodyLarge, Modifier.padding(top = 8.dp), Muted)
        }
    }
}

@Composable
fun TooSmallPage() {
    val title = stringResource(R.string.toosmall_this_window_is_too_small_for_the_table)
    // A pane that appears is announced by its title, and only when it appears.
    PanelPage(Modifier.semantics { paneTitle = title }) {
        val type = MaterialTheme.typography
        Words(R.string.toosmall_this_window_is_too_small_for_the_table, type.titleLarge)
        Words(R.string.toosmall_text, type.bodyLarge, Modifier.padding(top = 8.dp))
        Words(
            R.string.toosmall_make_the_window_bigger,
            type.bodyMedium,
            Modifier.padding(top = 8.dp),
            Muted,
        )
    }
}

private val phone = DpSize(360.dp, 800.dp)
private val tablet = DpSize(800.dp, 1280.dp)

@Preview(name = "360x640-en", widthDp = 360, heightDp = 640, locale = "en")
@Preview(name = "360x640-ro", widthDp = 360, heightDp = 640, locale = "ro")
@Composable
private fun TurnPhonePreview() {
    WhistTheme { TurnPage(turnWords(phone, multiWindow = false)) }
}

@Preview(name = "360x390-en", widthDp = 360, heightDp = 390, locale = "en")
@Preview(name = "360x390-ro", widthDp = 360, heightDp = 390, locale = "ro")
@Preview(name = "220x240-ro-large", widthDp = 220, heightDp = 240, locale = "ro", fontScale = 2f)
@Composable
private fun TurnPhoneSplitPreview() {
    WhistTheme { TurnPage(turnWords(phone, multiWindow = true)) }
}

@Preview(name = "800x1280-en", device = "spec:width=800dp,height=1280dp,dpi=160", locale = "en")
@Preview(name = "800x1280-ro", device = "spec:width=800dp,height=1280dp,dpi=160", locale = "ro")
@Composable
private fun TurnTabletPreview() {
    WhistTheme { TurnPage(turnWords(tablet, multiWindow = false)) }
}

@Preview(name = "800x900-en", device = "spec:width=800dp,height=900dp,dpi=160", locale = "en")
@Preview(name = "800x900-ro", device = "spec:width=800dp,height=900dp,dpi=160", locale = "ro")
@Composable
private fun TurnTabletSplitPreview() {
    WhistTheme { TurnPage(turnWords(tablet, multiWindow = true)) }
}

@Preview(name = "320x360-en", widthDp = 320, heightDp = 360, locale = "en")
@Preview(name = "320x360-ro", widthDp = 320, heightDp = 360, locale = "ro")
@Composable
private fun WidenPreview() {
    WhistTheme { TurnPage(turnWords(DpSize(640.dp, 360.dp), multiWindow = true)) }
}

@Preview(name = "320x220-en", widthDp = 320, heightDp = 220, locale = "en")
@Preview(name = "320x220-ro", widthDp = 320, heightDp = 220, locale = "ro")
@Preview(name = "220x220-en-large", widthDp = 220, heightDp = 220, locale = "en", fontScale = 2f)
@Preview(name = "220x220-ro-large", widthDp = 220, heightDp = 220, locale = "ro", fontScale = 2f)
@Composable
private fun TooSmallPreview() {
    WhistTheme { TooSmallPage() }
}
