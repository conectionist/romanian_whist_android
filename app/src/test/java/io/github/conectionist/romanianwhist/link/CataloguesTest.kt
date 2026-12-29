package io.github.conectionist.romanianwhist.link

import android.app.Application
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.junit.rules.TimeoutRule

@RunWith(RobolectricTestRunner::class)
class CataloguesTest {
    @get:Rule
    val timeout: TimeoutRule = TimeoutRule.seconds(60)

    @Test
    fun theAppHoldsTheServersListsOfNamesAndPortraits() {
        val catalogues = protocolFile("catalogues").listFiles().orEmpty()
        // The build takes the whole folder, so a third file would ship unnoticed.
        assertEquals(
            setOf("avatars.json", "player_names.json"),
            catalogues.map { it.name }.toSet(),
        )
        val assets = ApplicationProvider.getApplicationContext<Application>().assets
        for (file in catalogues) {
            assertEquals(file.readText(), assets.open(file.name).reader().use { it.readText() })
        }
    }
}
