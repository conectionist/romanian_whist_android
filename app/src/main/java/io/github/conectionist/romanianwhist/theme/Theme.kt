// The numbers in this file are the palette.
@file:Suppress("MagicNumber")

package io.github.conectionist.romanianwhist.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import io.github.conectionist.romanianwhist.R

// The web app's table palette, src/table/styles/theme.css: one dark look.
val RoomCentre = Color(0xFF3B2414)
val RoomMiddle = Color(0xFF1C110A)
val RoomEdge = Color(0xFF0B0704)
val PanelTop = Color(0xF2281D13)
val PanelBottom = Color(0xF2130D08)
val PanelBorder = Color(0xFF806137)
val PanelInnerShadow = Color(0xE6120C07)
val PanelInnerLine = Color(0x4DC9A45C)
val PanelShadow = Color(0x8C000000)
val Gold = Color(0xFFC9A45C)
val GoldBright = Color(0xFFF2D38C)
val Cream = Color(0xFFF1E6CC)
val Muted = Color(0xFFBBA783)
private val Bad = Color(0xFFE5806D)
private val ButtonTop = Color(0xFF2A6142)
private val ButtonBottom = Color(0xFF17402A)
private val MenuTop = Color(0xFF2E1C10)
private val MenuBottom = Color(0xFF1A1009)
private val Scrim = Color(0x9E080503)

// The game's name, as the web app's logo shades it.
val NameShade =
    Brush.verticalGradient(listOf(Color(0xFFFBE7B2), Color(0xFFE2B866), Color(0xFFA77A35)))

val Belleza = FontFamily(Font(R.font.belleza_regular))
val AlegreyaSans =
    FontFamily(
        Font(R.font.alegreya_sans_regular, FontWeight.Normal),
        Font(R.font.alegreya_sans_medium, FontWeight.Medium),
        Font(R.font.alegreya_sans_bold, FontWeight.Bold),
    )
val CinzelDecorative = FontFamily(Font(R.font.cinzel_decorative_bold, FontWeight.Bold))

// Every role is named: one left out would be Material's own purple.
private val colours =
    darkColorScheme(
        primary = Gold,
        onPrimary = RoomEdge,
        primaryContainer = ButtonTop,
        onPrimaryContainer = Cream,
        inversePrimary = ButtonBottom,
        secondary = GoldBright,
        onSecondary = RoomEdge,
        secondaryContainer = ButtonBottom,
        onSecondaryContainer = Cream,
        tertiary = GoldBright,
        onTertiary = RoomEdge,
        tertiaryContainer = MenuTop,
        onTertiaryContainer = Cream,
        background = RoomMiddle,
        onBackground = Cream,
        surface = RoomMiddle,
        onSurface = Cream,
        surfaceVariant = MenuTop,
        onSurfaceVariant = Muted,
        surfaceTint = Gold,
        inverseSurface = Cream,
        inverseOnSurface = RoomMiddle,
        error = Bad,
        onError = RoomEdge,
        errorContainer = MenuTop,
        onErrorContainer = Bad,
        outline = PanelBorder,
        outlineVariant = PanelInnerLine,
        scrim = Scrim,
        surfaceBright = RoomCentre,
        surfaceDim = RoomEdge,
        surfaceContainerLowest = RoomEdge,
        surfaceContainerLow = MenuBottom,
        surfaceContainer = MenuBottom,
        surfaceContainerHigh = MenuTop,
        surfaceContainerHighest = MenuTop,
        primaryFixed = GoldBright,
        primaryFixedDim = Gold,
        onPrimaryFixed = RoomEdge,
        onPrimaryFixedVariant = RoomMiddle,
        secondaryFixed = GoldBright,
        secondaryFixedDim = Gold,
        onSecondaryFixed = RoomEdge,
        onSecondaryFixedVariant = RoomMiddle,
        tertiaryFixed = GoldBright,
        tertiaryFixedDim = Gold,
        onTertiaryFixed = RoomEdge,
        onTertiaryFixedVariant = RoomMiddle,
    )

private fun TextStyle.head() = copy(fontFamily = Belleza)

private fun TextStyle.body() = copy(fontFamily = AlegreyaSans)

private val type =
    Typography().run {
        copy(
            displayLarge = displayLarge.head(),
            displayMedium = displayMedium.head(),
            displaySmall = displaySmall.head(),
            headlineLarge = headlineLarge.head(),
            headlineMedium = headlineMedium.head(),
            headlineSmall = headlineSmall.head(),
            titleLarge = titleLarge.head(),
            titleMedium = titleMedium.head(),
            titleSmall = titleSmall.head(),
            bodyLarge = bodyLarge.body(),
            bodyMedium = bodyMedium.body(),
            bodySmall = bodySmall.body(),
            labelLarge = labelLarge.body(),
            labelMedium = labelMedium.body(),
            labelSmall = labelSmall.body(),
        )
    }

@Composable
fun WhistTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colours, typography = type, content = content)
}
