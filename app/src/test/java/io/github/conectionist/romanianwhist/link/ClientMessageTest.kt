package io.github.conectionist.romanianwhist.link

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Rule
import org.junit.Test
import org.junit.rules.Timeout

class ClientMessageTest {
    @get:Rule
    val timeout: Timeout = Timeout.seconds(60)

    private val ana = Profile("Ana", Gender.FEMALE, "woman-long-red-hair")
    private val anaJson = """"name":"Ana","gender":"female","avatar":"woman-long-red-hair""""
    private val solo = Settings(
        seats = listOf(
            SettingsSeat.Human(ana.name, ana.gender, ana.avatar),
            SettingsSeat.Computer(Level.CYBORG, "Bo", Gender.MALE, "cyborg-man-eye"),
            SettingsSeat.Open,
        ),
        structure = Structure.ONE_EIGHT_ONE,
    )
    private val soloJson = """{"seats":[{"kind":"human",$anaJson},""" +
        """{"kind":"computer","level":"cyborg","name":"Bo","gender":"male",""" +
        """"avatar":"cyborg-man-eye"},{"kind":"open"}],"structure":"1-8-1",""" +
        """"foreheadAndHidden":true,"allOneCardForehead":false,"botSpeed":2,""" +
        """"waitAfterRound":false}"""

    /** Each message with every field it may have, and what goes on the wire. */
    private val messages = listOf(
        ClientMessage.Hello(Lang.RO, token = "abc") to
            """{"type":"hello","lang":"ro","token":"abc","protocol":2}""",
        ClientMessage.CreateSolo(solo) to """{"type":"createSolo","settings":$soloJson}""",
        ClientMessage.CreateTable(solo, ana) to
            """{"type":"createTable","settings":$soloJson,"profile":{$anaJson}}""",
        ClientMessage.JoinTable("AB12CD", ana) to
            """{"type":"joinTable","code":"AB12CD","profile":{$anaJson}}""",
        ClientMessage.UpdateProfile(ana.name, ana.gender, ana.avatar) to
            """{"type":"updateProfile",$anaJson}""",
        ClientMessage.TakeSeat(2) to """{"type":"takeSeat","seat":2}""",
        ClientMessage.SetSeat(1, SeatKind.COMPUTER, Level.DUCKING) to
            """{"type":"setSeat","seat":1,"kind":"computer","level":"ducking"}""",
        ClientMessage.UpdateSettings(Json.parseToJsonElement("""{"new":1}""").jsonObject) to
            """{"type":"updateSettings","settings":{"new":1}}""",
        ClientMessage.StartGame to """{"type":"startGame"}""",
        ClientMessage.Bet(57, 3) to """{"type":"bet","prompt":57,"value":3}""",
        ClientMessage.Play(58, 0) to """{"type":"play","prompt":58,"index":0}""",
        ClientMessage.Continue(4) to """{"type":"continue","round":4}""",
        ClientMessage.Pause to """{"type":"pause"}""",
        ClientMessage.Resume to """{"type":"resume"}""",
        ClientMessage.LeaveTable to """{"type":"leaveTable"}""",
        ClientMessage.Back to """{"type":"back"}""",
    )

    @Test
    fun eachMessageIsWrittenAsTheProtocolHasIt() {
        for ((message, wire) in messages) {
            assertEquals(wire, message.encode())
        }
    }

    @Test
    fun theMessagesAndTheirFieldsAreTheDocumentedOnes() {
        // What a row says in brackets describes a field and names none.
        val documented = protocolTable("## Client to server").flatMap { row ->
            val fields = backticked(row[1].replace(Regex("\\([^)]*\\)"), "")).toSet()
            backticked(row[0]).map { type -> type to fields }
        }.toMap()

        val sent = messages.associate { (message, _) ->
            val written = Json.parseToJsonElement(message.encode()).jsonObject
            written.getValue("type").jsonPrimitive.content to written.keys - "type"
        }

        assertEquals(documented, sent)
    }

    @Test
    fun whatIsAbsentIsLeftOut() {
        assertEquals(
            """{"type":"hello","lang":"en","protocol":2}""",
            ClientMessage.Hello(Lang.EN).encode(),
        )
        assertEquals(
            """{"type":"setSeat","seat":1,"kind":"open"}""",
            ClientMessage.SetSeat(1, SeatKind.OPEN).encode(),
        )
    }

    @Test
    fun aSeatTheServerWouldRefuseCannotBeBuilt() {
        assertThrows(IllegalArgumentException::class.java) {
            ClientMessage.SetSeat(1, SeatKind.COMPUTER)
        }
        assertThrows(IllegalArgumentException::class.java) {
            ClientMessage.SetSeat(1, SeatKind.OPEN, Level.DUCKING)
        }
    }
}
