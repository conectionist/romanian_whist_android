package io.github.conectionist.romanianwhist.link

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.Timeout

class TableStatesTest {
    @get:Rule
    val timeout: Timeout = Timeout.seconds(60)

    // The submodule may have moved without the states being imported again.
    @Test
    fun theImportedTableStatesAreTheServersOwn() {
        val states = protocolFile("look").listFiles { it.extension == "json" }.orEmpty()
        assertTrue("The server's repository has no table state", states.isNotEmpty())
        for (state in states) {
            val imported = javaClass.getResourceAsStream("/look/server/${state.name}")
            // By lines, as git may end those of the submodule in its own way.
            assertEquals(state.name, state.readLines(), imported?.reader()?.readLines())
        }
    }
}
