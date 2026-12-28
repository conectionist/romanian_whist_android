package io.github.conectionist.romanianwhist.link

import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.Timeout

class ProtocolDecoderTest {
    @get:Rule
    val timeout: Timeout = Timeout.seconds(60)

    private val log = mutableListOf<String>()
    private val decoder = ProtocolDecoder(log::add)

    @Test
    fun everySampleReadsStrictlyAndWritesBackTheSame() {
        val samples = protocolFile("fixtures").listFiles().orEmpty()
        assertTrue("No sample messages", samples.isNotEmpty())
        val writer = Json { encodeDefaults = true }
        val seen = samples.map { file ->
            val received = Json.parseToJsonElement(file.readText()).jsonObject
            val type = received.getValue("type").jsonPrimitive.content

            @Suppress("UNCHECKED_CAST")
            val serializer = serverMessages.getValue(type) as KSerializer<ServerMessage>
            val body = JsonObject(received - "type" - "seq")
            val message = Json.decodeFromJsonElement(serializer, body)

            assertEquals(file.name, body, writer.encodeToJsonElement(serializer, message))
            assertEquals(file.name, message, decoder.decode(file.readText()))
            // Settings are written as they arrived, which says nothing about what was read.
            val settings = when (message) {
                is TableState -> message.settings
                is Sync -> message.table?.settings
                else -> null
            }
            settings?.let {
                val read = writer.encodeToJsonElement(Settings.serializer(), it.values)
                assertEquals(file.name, it.json, read)
            }
            type
        }

        val documented = protocolTable("## Server to client").map { backticked(it[0]).single() }
        assertEquals(documented.toSet(), seen.toSet())
        assertEquals(documented.toSet(), serverMessages.keys)
        assertEquals(emptyList<String>(), log)
    }

    @Test
    fun aSampleSaysWhatItHolds() {
        val played = read(sample("game.cardPlayed")) as GameUpdate
        val event = played.event as GameEvent.CardPlayed
        assertEquals(0 to Card("JS"), event.seat to event.card)
        assertEquals(listOf(emptyList<Card>(), null, null), played.snapshot?.seats?.map { it.hand })

        val table = read(sample("tableState")) as TableState
        assertEquals(7L, table.settings.values.seed)
        assertEquals(JsonPrimitive(7), table.settings.json["seed"])

        val prompt = read(sample("prompt.bet-blind")) as Prompt.Bet
        assertEquals(1 to null, prompt.handSize to prompt.hand)
    }

    @Test
    fun aSeatNobodyHasTakenIsRead() {
        // No sample has one.
        val open = JsonObject(mapOf("kind" to JsonPrimitive("open")))
        val changed = sample("tableState")
            .changed("seats.1", open)
            .changed("settings.seats.1", open)

        val table = read(changed) as TableState

        assertEquals(TableSeat.Open, table.seats[1])
        assertEquals(SettingsSeat.Open, table.settings.values.seats[1])
        assertEquals(emptyList<String>(), log)
    }

    @Test
    fun anUnknownFieldIsLoggedAndIgnored() {
        val newer = sample("game.cardPlayed")
            .changed("snapshot.round.sky", JsonPrimitive("blue"))
            .changed("event.sound", JsonPrimitive(1))

        assertEquals(read(sample("game.cardPlayed")), read(newer))
        assertTrue(log.toString(), log.single().contains("unknown key"))
    }

    @Test
    fun anAbsentFieldThatMayBeNullReadsAsNull() {
        val table = JsonObject(sample("tableState").jsonObject - "host")
        assertNull((keptAfterRefusal(table) as TableState).host)

        val bet = JsonObject(sample("prompt.bet").jsonObject - "forbidden")
        assertNull((keptAfterRefusal(bet) as Prompt.Bet).forbidden)
    }

    @Test
    fun anUnknownMessageIsIgnored() {
        assertNull(decoder.decode("""{"type":"chat","seq":9,"text":"hello"}"""))
        assertTrue(log.single().contains("chat"))
        assertEquals(Restarting(900000), decoder.decode(protocolFile(RESTARTING).readText()))
    }

    @Test
    fun anUnknownLevelIsKept() {
        val newer = sample("tableState.online")
            .changed("seats.2.level", JsonPrimitive("reckoner-epsilon"))
            .changed("settings.replacement", JsonPrimitive("reckoner-zeta"))

        val table = keptFrom(newer) as TableState

        val computer = table.seats[2] as TableSeat.Computer
        assertEquals(Level("reckoner-epsilon"), computer.level)
        assertEquals(Level("reckoner-zeta"), table.settings.values.replacement)
    }

    @Test
    fun anUnknownPresenceIsKept() {
        val newer = sample("tableState.online").changed("seats.1.presence", JsonPrimitive("asleep"))

        val table = keptFrom(newer) as TableState

        assertEquals(Presence("asleep"), (table.seats[1] as TableSeat.Human).presence)
    }

    @Test
    fun anUnknownRoundTypeIsKept() {
        val newer = sample("prompt.bet").changed("roundType", JsonPrimitive("mirror"))

        assertEquals(RoundType("mirror"), (keptFrom(newer) as Prompt.Bet).roundType)
    }

    @Test
    fun anUnknownStructureIsKept() {
        val newer = sample("tableState").changed("settings.structure", JsonPrimitive("8-8"))

        assertEquals(Structure("8-8"), (keptFrom(newer) as TableState).settings.values.structure)
    }

    @Test
    fun anUnknownGenderIsKept() {
        val newer = sample("tableState.online").changed("seats.1.gender", JsonPrimitive("neutral"))

        val table = keptFrom(newer) as TableState

        assertEquals(Gender("neutral"), (table.seats[1] as TableSeat.Human).gender)
    }

    @Test
    fun anUnknownCloserOfAPromptIsKept() {
        val newer = sample("promptClosed.you").changed("by", JsonPrimitive("host"))

        assertEquals(ClosedBy("host"), (keptFrom(newer) as PromptClosed).by)
    }

    @Test
    fun aPromptOfAnUnknownKindIsKept() {
        val newer = sample("prompt.play").changed("kind", JsonPrimitive("swap"))
        val id = newer.jsonObject.getValue("id").jsonPrimitive.int
        val expected = Prompt.Unknown(PromptKind("swap"), id, deadline = null)

        assertEquals(expected, keptFrom(newer))

        val sync = keptFrom(sample("sync").changed("prompt", newer)) as Sync
        assertEquals(expected, sync.prompt)
        assertEquals((read(sample("sync")) as Sync).table, sync.table)
    }

    @Test
    fun anUnknownEventKeepsItsSnapshot() {
        val newer = sample("game.cardPlayed").changed("event.kind", JsonPrimitive("cardsShuffled"))

        val update = keptFrom(newer) as GameUpdate

        assertEquals(GameEvent.Unknown(EventKind("cardsShuffled")), update.event)
        assertEquals((read(sample("game.cardPlayed")) as GameUpdate).snapshot, update.snapshot)
    }

    @Test
    fun anUnknownErrorCodeAndDetailAreKept() {
        val newer = sample("error.rateLimited")
            .changed("code", JsonPrimitive("moonPhase"))
            .changed("detail", JsonPrimitive("tides"))

        assertEquals(Refusal(ErrorCode("moonPhase"), "tides"), keptFrom(newer))
    }

    @Test
    fun anUnknownPortraitIsKept() {
        val newer = sample("tableState").changed("seats.1.avatar", JsonPrimitive("man-in-the-moon"))

        val table = read(newer) as TableState

        assertEquals("man-in-the-moon", (table.seats[1] as TableSeat.Computer).avatar)
    }

    @Test
    fun aTablesSettingsKeepWhatTheAppDoesNotKnow() {
        val newer = sample("tableState")
            .changed("settings.houseRules", JsonPrimitive(true))
            .changed("settings.seats.1.handicap", JsonPrimitive(3))

        val table = read(newer) as TableState

        val settings = table.settings.json
        assertEquals(JsonPrimitive(true), settings["houseRules"])
        val seat = settings.getValue("seats").jsonArray[1].jsonObject
        assertEquals(JsonPrimitive(3), seat["handicap"])
        val written = Json.encodeToJsonElement(TableState.serializer(), table).jsonObject
        assertEquals(newer.jsonObject["settings"], written["settings"])
    }

    @Test
    fun aBrokenMessageIsDroppedAndLogged() {
        val broken = listOf(
            "not JSON",
            "[1]",
            """{"seq":1}""",
            """{"type":"game","seq":1}""",
            sample("game.cardPlayed").changed("event.card", JsonPrimitive("ZZ")).toString(),
            sample("sync").changed("snapshot.phase", JsonPrimitive("auction")).toString(),
            sample("tableState").changed("settings", JsonPrimitive(1)).toString(),
        )
        for (message in broken) {
            log.clear()
            assertNull(message, decoder.decode(message))
            assertTrue(message, log.isNotEmpty())
        }
    }

    @Test
    fun theLogNeverHoldsThePlayersToken() {
        val token = sample("welcome").jsonObject.getValue("token").jsonPrimitive.content

        read(sample("welcome").changed("motd", JsonPrimitive("hello")))
        decoder.decode(sample("welcome").changed("member", JsonPrimitive("one")).toString())

        assertTrue(log.size >= 2)
        assertTrue(log.toString(), log.none { token in it })
    }

    private fun sample(name: String): JsonElement =
        Json.parseToJsonElement(protocolFile("fixtures/$name.json").readText())

    private fun read(message: JsonElement) = decoder.decode(message.toString())

    /** Reads a message with a new value, which the strict read must have refused and logged. */
    private fun keptFrom(message: JsonElement) = keptAfterRefusal(message, "unknown")

    private fun keptAfterRefusal(message: JsonElement, reason: String = ""): ServerMessage? {
        log.clear()
        val read = read(message)
        assertTrue(log.toString(), log.single().contains("leniently: $reason"))
        return read
    }

    /** A copy with the value at a path of keys and indices, such as `seats.1.level`. */
    private fun JsonElement.changed(path: String, value: JsonElement): JsonElement {
        val key = path.substringBefore('.')
        val rest = path.substringAfter('.', "")
        fun next(old: JsonElement) = if (rest.isEmpty()) value else old.changed(rest, value)
        return if (this is JsonArray) {
            JsonArray(mapIndexed { index, old -> if (index == key.toInt()) next(old) else old })
        } else {
            JsonObject(jsonObject + (key to next(jsonObject[key] ?: JsonNull)))
        }
    }

    private companion object {
        const val RESTARTING = "fixtures/restarting.json"
    }
}
