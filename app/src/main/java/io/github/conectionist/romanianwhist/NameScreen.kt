package io.github.conectionist.romanianwhist

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.sp

internal val warned = "a"!!

@Composable
fun NameScreen() {
    Box(
        modifier = Modifier.fillMaxSize().background(colorResource(R.color.room_middle)),
        contentAlignment = Alignment.Center,
    ) {
        BasicText(
            text = stringResource(R.string.game_name),
            style = TextStyle(color = colorResource(R.color.cream), fontSize = 40.sp),
        )
    }
}

@PhonePreviews
@Composable
private fun NameScreenPreview() {
    NameScreen()
}
