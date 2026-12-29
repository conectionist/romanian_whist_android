package io.github.conectionist.romanianwhist.link

import android.app.Application
import androidx.test.core.app.ApplicationProvider
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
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

    @Test
    fun everyPortraitOfTheServersListHasItsPicture() {
        val app = ApplicationProvider.getApplicationContext<Application>()
        val list = protocolFile("catalogues/avatars.json").readText()
        val ids =
            Json.parseToJsonElement(list).jsonArray.map {
                it.jsonObject.getValue("id").jsonPrimitive.content
            }
        assertTrue("No portrait was found in the list", ids.isNotEmpty())
        for (id in ids) {
            val name = "portrait_" + id.replace('-', '_')
            val picture = app.resources.getIdentifier(name, "drawable", app.packageName)
            // Loading it also reads the vector drawables through.
            assertNotNull(id, picture.takeIf { it != 0 }?.let(app::getDrawable))
        }
    }
}
