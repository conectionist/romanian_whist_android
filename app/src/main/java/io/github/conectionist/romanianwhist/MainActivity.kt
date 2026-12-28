package io.github.conectionist.romanianwhist

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import io.github.conectionist.romanianwhist.theme.WhistTheme
import io.github.conectionist.romanianwhist.window.Page

class MainActivity : ComponentActivity() {
    // The two pages keep the bars: they ask for something to be done outside the app.
    private var barsHidden = true

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        // Light icons on the bars: the app is dark whatever the system's theme.
        val bars = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
        hideSystemBarsWhenTheyComeBack()
        setContent { WhistTheme { WhistApp(::onPage) } }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        // Android may bring the bars back while the window is out of focus.
        if (hasFocus) setSystemBars()
    }

    private fun onPage(page: Page) {
        barsHidden = page == Page.APP
        setSystemBars()
    }

    // Until Android 11 the system may take the hiding back while the app keeps the focus, as when
    // it was killed in front of the player and started again at once. Only this listener is told.
    @Suppress("DEPRECATION")
    private fun hideSystemBarsWhenTheyComeBack() {
        window.decorView.setOnSystemUiVisibilityChangeListener { visibility ->
            val shown = visibility and View.SYSTEM_UI_FLAG_FULLSCREEN == 0
            if (shown && hasWindowFocus()) setSystemBars()
        }
    }

    private fun setSystemBars() {
        val bars = WindowInsetsCompat.Type.systemBars()
        WindowCompat.getInsetsController(window, window.decorView).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            if (barsHidden) hide(bars) else show(bars)
        }
    }
}
