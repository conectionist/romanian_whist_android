package io.github.conectionist.romanianwhist

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.conectionist.romanianwhist.theme.CinzelDecorative
import io.github.conectionist.romanianwhist.theme.NameShade
import io.github.conectionist.romanianwhist.theme.WhistTheme
import io.github.conectionist.romanianwhist.theme.room

@Composable
fun NameScreen() {
    Box(
        modifier = Modifier.fillMaxSize().room().padding(16.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = stringResource(R.string.mainwindow_romanian_whist),
            textAlign = TextAlign.Center,
            style =
            TextStyle(
                brush = NameShade,
                fontFamily = CinzelDecorative,
                fontWeight = FontWeight.Bold,
                fontSize = 40.sp,
            ),
        )
    }
}

@PhonePreviews
@Preview(name = "640x360-ro-large", widthDp = 640, heightDp = 360, locale = "ro", fontScale = 2f)
@Composable
private fun NameScreenPreview() {
    WhistTheme { NameScreen() }
}
