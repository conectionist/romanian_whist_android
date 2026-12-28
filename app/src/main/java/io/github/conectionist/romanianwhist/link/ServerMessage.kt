@file:OptIn(ExperimentalSerializationApi::class)

package io.github.conectionist.romanianwhist.link

import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonClassDiscriminator
import kotlinx.serialization.json.JsonContentPolymorphicSerializer
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonIgnoreUnknownKeys
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject

/** A message from the server, without its `type` and `seq`. */
sealed interface ServerMessage

@Serializable
data class Welcome(val token: String, val member: Int, val server: ServerInfo) : ServerMessage

@Serializable
data class ServerInfo(val version: String, val commit: String)

@Serializable
data class TableState(
    val code: String,
    val mode: TableMode,
    val state: TableStatus,
    val host: Int?,
    val settings: TableSettings,
    val seats: List<TableSeat>,
    val paused: Boolean,
    @EncodeDefault(EncodeDefault.Mode.NEVER) val waitingFor: Waiting? = null,
) : ServerMessage

@Serializable
data class Waiting(val seat: Int, val deadline: Long)

// A table's settings, read and as received. A host's change goes back to the server as the
// received object with that change, so that what the app does not know is not lost.
@Serializable(with = TableSettingsSerializer::class)
data class TableSettings(val values: Settings, val json: JsonObject)

internal object TableSettingsSerializer : KSerializer<TableSettings> {
    override val descriptor =
        SerialDescriptor("TableSettings", Settings.serializer().descriptor)

    override fun deserialize(decoder: Decoder): TableSettings {
        val input = decoder as JsonDecoder
        val json = input.decodeJsonElement().jsonObject
        return TableSettings(input.json.decodeFromJsonElement(Settings.serializer(), json), json)
    }

    override fun serialize(encoder: Encoder, value: TableSettings) =
        (encoder as JsonEncoder).encodeJsonElement(value.json)
}

/** The defaults are the protocol's. */
@Serializable
data class Settings(
    val seats: List<SettingsSeat>,
    val structure: Structure,
    val foreheadAndHidden: Boolean = true,
    val allOneCardForehead: Boolean = false,
    val botSpeed: Int = 2,
    val waitAfterRound: Boolean = false,
    @EncodeDefault(EncodeDefault.Mode.NEVER) val seed: Long? = null,
    @EncodeDefault(EncodeDefault.Mode.NEVER) val replacement: Level? = null,
    @EncodeDefault(EncodeDefault.Mode.NEVER) val turnTimer: Int? = null,
)

@Serializable
@JsonClassDiscriminator("kind")
sealed interface SettingsSeat {
    @Serializable
    @SerialName("human")
    data class Human(val name: String, val gender: Gender, val avatar: String) : SettingsSeat

    @Serializable
    @SerialName("computer")
    data class Computer(
        val level: Level,
        val name: String,
        val gender: Gender,
        val avatar: String,
    ) : SettingsSeat

    @Serializable
    @SerialName("open")
    data object Open : SettingsSeat
}

@Serializable
@JsonClassDiscriminator("kind")
sealed interface TableSeat {
    @Serializable
    @SerialName("human")
    data class Human(
        val name: String,
        val gender: Gender,
        val avatar: String,
        val presence: Presence,
        val you: Boolean,
    ) : TableSeat

    @Serializable
    @SerialName("computer")
    data class Computer(
        val level: Level,
        val name: String,
        val gender: Gender,
        val avatar: String,
    ) : TableSeat

    @Serializable
    @SerialName("open")
    data object Open : TableSeat
}

@Serializable
data class GameUpdate(val game: Int, val event: GameEvent, val snapshot: Snapshot?) : ServerMessage

@Serializable
data class Snapshot(
    val you: Int?,
    val status: GameStatus,
    val phase: Phase,
    val round: Round,
    val active: Int?,
    val forbiddenBet: Int?,
    val bets: Bets,
    val table: Trick,
    val seats: List<Seat>,
)

@Serializable
data class Round(
    val index: Int,
    val count: Int,
    val type: RoundType,
    val tricks: Int,
    val trick: Int,
    val trump: Card?,
    val leader: Int?,
)

@Serializable
data class Bets(val placed: Int, val sum: Int)

/** The cards on the felt. */
@Serializable
data class Trick(val ledBy: Int?, val leadSuit: Suit?, val cards: List<PlayedCard>)

@Serializable
data class PlayedCard(val seat: Int, val card: Card, val winning: Boolean)

@Serializable
data class Seat(
    val name: String,
    val bidOrder: Int,
    val bet: Int?,
    val won: Int,
    val cards: Int,
    val roundScore: Int,
    val total: Int,
    val wins: Int,
    val losses: Int,
    @EncodeDefault(EncodeDefault.Mode.NEVER) val hand: List<Card>? = null,
)

@Serializable
data class RoundResult(
    val index: Int,
    val count: Int,
    val tricks: Int,
    val type: RoundType,
    val trump: Card?,
    val nextCountsForStreaks: Boolean,
    val seats: List<SeatResult>,
)

@Serializable
data class SeatResult(
    val bet: Int?,
    val won: Int,
    val roundScore: Int,
    val total: Int,
    val wins: Int,
    val losses: Int,
)

@Serializable
data class LastTrick(val round: Int, val ledBy: Int, val cards: List<PlayedCard>)

@Serializable
data class Standing(val seat: Int, val name: String, val score: Int, val place: Int)

@Serializable(with = PromptSerializer::class)
sealed interface Prompt : ServerMessage {
    val kind: PromptKind
    val id: Int
    val deadline: Long?

    @Serializable
    data class Bet(
        override val kind: PromptKind,
        override val id: Int,
        override val deadline: Long?,
        @EncodeDefault(EncodeDefault.Mode.NEVER) val hand: List<Card>? = null,
        @EncodeDefault(EncodeDefault.Mode.NEVER) val handSize: Int? = null,
        val max: Int,
        val forbidden: Int?,
        val first: Boolean,
        val roundType: RoundType,
    ) : Prompt

    @Serializable
    data class Play(
        override val kind: PromptKind,
        override val id: Int,
        override val deadline: Long?,
        @EncodeDefault(EncodeDefault.Mode.NEVER) val hand: List<Card>? = null,
        @EncodeDefault(EncodeDefault.Mode.NEVER) val handSize: Int? = null,
        val legal: List<Int>,
        val blind: Boolean,
    ) : Prompt

    /** A kind the app does not know, so it cannot be answered. */
    @Serializable
    // So that a strict read says that the kind is new, and not only that its fields are.
    @JsonIgnoreUnknownKeys
    data class Unknown(
        override val kind: PromptKind,
        override val id: Int,
        override val deadline: Long?,
    ) : Prompt
}

internal object PromptSerializer : JsonContentPolymorphicSerializer<Prompt>(Prompt::class) {
    override fun selectDeserializer(element: JsonElement) =
        when (PromptKind((element.jsonObject["kind"] as? JsonPrimitive)?.content.orEmpty())) {
            PromptKind.BET -> Prompt.Bet.serializer()
            PromptKind.PLAY -> Prompt.Play.serializer()
            else -> Prompt.Unknown.serializer()
        }
}

@Serializable
data class PromptClosed(val id: Int, val by: ClosedBy) : ServerMessage

@Serializable
data class Hold(val round: Int, val waitingFor: List<Int>, val deadline: Long?) : ServerMessage

@Serializable
data class Sync(
    val table: TableState?,
    val game: Int?,
    val snapshot: Snapshot?,
    val history: List<RoundResult>,
    val lastTrick: LastTrick?,
    val prompt: Prompt?,
    val held: Hold?,
) : ServerMessage

@Serializable
data class Restarting(val deadline: Long) : ServerMessage

@Serializable
data class StillHere(val deadline: Long) : ServerMessage

@Serializable
data class Refusal(
    val code: ErrorCode,
    @EncodeDefault(EncodeDefault.Mode.NEVER) val detail: String? = null,
) : ServerMessage
