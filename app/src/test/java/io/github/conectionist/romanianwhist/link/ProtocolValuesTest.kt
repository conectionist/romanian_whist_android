package io.github.conectionist.romanianwhist.link

import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.rules.Timeout

/** What the app knows by name is what the document lists, so that a new value shows up here. */
class ProtocolValuesTest {
    @get:Rule
    val timeout: Timeout = Timeout.seconds(60)

    @Test
    fun theVersionIsTheDocumentedOne() {
        val documented = Regex("""Version \*\*(\d+)\*\*""")
            .find(protocolFile("PROTOCOL.md").readText())

        assertEquals(documented?.groupValues?.get(1), PROTOCOL_VERSION.toString())
    }

    @Test
    fun theLevels() = same(valuesRow("Level"), Level.known.map { it.text })

    @Test
    fun theRoundTypes() = same(valuesRow("Round type"), RoundType.known.map { it.text })

    @Test
    fun thePresences() =
        same(backticked(protocolBullet("presence")), Presence.known.map { it.text })

    @Test
    fun theGenders() = same(backticked(protocolBullet("gender")), Gender.known.map { it.text })

    @Test
    fun theStructures() {
        val row = protocolTable("### Settings").single { backticked(it[0]) == listOf("structure") }

        same(backticked(row[2]).map { it.trim('"') }, Structure.known.map { it.text })
    }

    @Test
    fun theEventKinds() = same(
        protocolTable("### game").flatMap { backticked(it[0]) },
        EventKind.known.map { it.text },
    )

    @Test
    fun theErrorCodes() = same(
        protocolTable("## Errors").flatMap { backticked(it[0]) },
        ErrorCode.known.map { it.text },
    )

    @Test
    fun whoClosesAPrompt() {
        val row = protocolTable("## Server to client")
            .single { backticked(it[0]) == listOf("promptClosed") }
        val values = row[1].substringAfter("`by` (").substringBefore(")")

        same(backticked(values), ClosedBy.known.map { it.text })
    }

    @Test
    fun theKindsOfPrompt() {
        // The document shows them in its examples and lists them nowhere else.
        val shown = protocolSection("### Prompts")
            .mapNotNull { Regex(""""kind": "(\w+)"""").find(it)?.groupValues?.get(1) }

        same(shown, PromptKind.known.map { it.text })
    }

    private fun valuesRow(name: String) =
        backticked(protocolTable("## Values").single { it[0].trim() == name }[1])

    private fun same(documented: List<String>, known: List<String>) =
        assertEquals(documented.toSet(), known.toSet())
}
