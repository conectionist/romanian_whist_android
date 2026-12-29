package io.github.conectionist.romanianwhist.link

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder

/** A string of the protocol with a type of its own. */
internal abstract class TextSerializer<T>(
    private val what: String,
    private val wrap: (String) -> T,
    private val text: (T) -> String,
) : KSerializer<T> {
    override val descriptor = PrimitiveSerialDescriptor(what, PrimitiveKind.STRING)

    override fun deserialize(decoder: Decoder): T {
        val read = decoder.decodeString()
        val strict = (decoder as? JsonDecoder)?.json?.configuration?.ignoreUnknownKeys == false
        if (!accepts(read, strict)) throw SerializationException("unknown $what \"$read\"")
        return wrap(read)
    }

    override fun serialize(encoder: Encoder, value: T) = encoder.encodeString(text(value))

    protected abstract fun accepts(read: String, strict: Boolean): Boolean
}

/** A value of a list the server may add to: only a strict read refuses one that is new. */
internal abstract class GrowingSerializer<T>(
    what: String,
    known: List<T>,
    wrap: (String) -> T,
    text: (T) -> String,
) : TextSerializer<T>(what, wrap, text) {
    private val knownText = known.map(text).toSet()

    override fun accepts(read: String, strict: Boolean) = !strict || read in knownText
}

/** Rank and suit, such as "TH" for the ten of hearts. */
@Serializable(with = CardSerializer::class)
@JvmInline
value class Card(val text: String)

internal object CardSerializer : TextSerializer<Card>("card", ::Card, Card::text) {
    private val form = Regex("[2-9TJQKA][HDSC]")

    // A card that is none has no picture to draw, so even a lenient read refuses it.
    override fun accepts(read: String, strict: Boolean) = form.matches(read)
}

@Serializable(with = LevelSerializer::class)
@JvmInline
value class Level(val text: String) {
    companion object {
        val RANDOM = Level("random")
        val FIRST_CARD = Level("first-card")
        val LOW_RISK = Level("low-risk")
        val DUCKING = Level("ducking")
        val CYBORG = Level("cyborg")
        val RECKONER_ALPHA = Level("reckoner-alpha")
        val RECKONER_BETA = Level("reckoner-beta")
        val RECKONER_GAMMA = Level("reckoner-gamma")
        val RECKONER_DELTA = Level("reckoner-delta")
        val known = listOf(
            RANDOM,
            FIRST_CARD,
            LOW_RISK,
            DUCKING,
            CYBORG,
            RECKONER_ALPHA,
            RECKONER_BETA,
            RECKONER_GAMMA,
            RECKONER_DELTA,
        )
    }
}

internal object LevelSerializer :
    GrowingSerializer<Level>("level", Level.known, ::Level, Level::text)

@Serializable(with = PresenceSerializer::class)
@JvmInline
value class Presence(val text: String) {
    companion object {
        val HERE = Presence("here")
        val AWAY = Presence("away")
        val REPLACED = Presence("replaced")
        val known = listOf(HERE, AWAY, REPLACED)
    }
}

internal object PresenceSerializer :
    GrowingSerializer<Presence>("presence", Presence.known, ::Presence, Presence::text)

@Serializable(with = RoundTypeSerializer::class)
@JvmInline
value class RoundType(val text: String) {
    companion object {
        val NORMAL = RoundType("normal")
        val FOREHEAD = RoundType("forehead")
        val HIDDEN = RoundType("hidden")
        val known = listOf(NORMAL, FOREHEAD, HIDDEN)
    }
}

internal object RoundTypeSerializer :
    GrowingSerializer<RoundType>("roundType", RoundType.known, ::RoundType, RoundType::text)

@Serializable(with = StructureSerializer::class)
@JvmInline
value class Structure(val text: String) {
    companion object {
        val ONE_EIGHT_ONE = Structure("1-8-1")
        val EIGHT_ONE_EIGHT = Structure("8-1-8")
        val known = listOf(ONE_EIGHT_ONE, EIGHT_ONE_EIGHT)
    }
}

internal object StructureSerializer :
    GrowingSerializer<Structure>("structure", Structure.known, ::Structure, Structure::text)

@Serializable(with = EventKindSerializer::class)
@JvmInline
value class EventKind(val text: String) {
    companion object {
        val GAME_STARTED = EventKind("gameStarted")
        val ROUND_STARTED = EventKind("roundStarted")
        val BET_REQUESTED = EventKind("betRequested")
        val BET_PLACED = EventKind("betPlaced")
        val BETTING_COMPLETE = EventKind("bettingComplete")
        val TRICK_STARTED = EventKind("trickStarted")
        val CARD_REQUESTED = EventKind("cardRequested")
        val CARD_PLAYED = EventKind("cardPlayed")
        val TRICK_WON = EventKind("trickWon")
        val ROUND_SCORED = EventKind("roundScored")
        val ROUND_COMPLETE = EventKind("roundComplete")
        val GAME_OVER = EventKind("gameOver")
        val GAME_STOPPED = EventKind("gameStopped")
        val known = listOf(
            GAME_STARTED,
            ROUND_STARTED,
            BET_REQUESTED,
            BET_PLACED,
            BETTING_COMPLETE,
            TRICK_STARTED,
            CARD_REQUESTED,
            CARD_PLAYED,
            TRICK_WON,
            ROUND_SCORED,
            ROUND_COMPLETE,
            GAME_OVER,
            GAME_STOPPED,
        )
    }
}

internal object EventKindSerializer :
    GrowingSerializer<EventKind>("event kind", EventKind.known, ::EventKind, EventKind::text)

@Serializable(with = ErrorCodeSerializer::class)
@JvmInline
value class ErrorCode(val text: String) {
    companion object {
        val BAD_MESSAGE = ErrorCode("badMessage")
        val VERSION = ErrorCode("version")
        val NOT_FOUND = ErrorCode("notFound")
        val TABLE_FULL = ErrorCode("tableFull")
        val NAME_TAKEN = ErrorCode("nameTaken")
        val NOT_HOST = ErrorCode("notHost")
        val NOT_YOUR_TURN = ErrorCode("notYourTurn")
        val STALE_PROMPT = ErrorCode("stalePrompt")
        val ILLEGAL = ErrorCode("illegal")
        val RATE_LIMITED = ErrorCode("rateLimited")
        val DRAINING = ErrorCode("draining")
        val BUSY = ErrorCode("busy")
        val OPEN_ELSEWHERE = ErrorCode("openElsewhere")
        val known = listOf(
            BAD_MESSAGE,
            VERSION,
            NOT_FOUND,
            TABLE_FULL,
            NAME_TAKEN,
            NOT_HOST,
            NOT_YOUR_TURN,
            STALE_PROMPT,
            ILLEGAL,
            RATE_LIMITED,
            DRAINING,
            BUSY,
            OPEN_ELSEWHERE,
        )
    }
}

internal object ErrorCodeSerializer :
    GrowingSerializer<ErrorCode>("error code", ErrorCode.known, ::ErrorCode, ErrorCode::text)

@Serializable(with = GenderSerializer::class)
@JvmInline
value class Gender(val text: String) {
    companion object {
        val FEMALE = Gender("female")
        val MALE = Gender("male")
        val known = listOf(FEMALE, MALE)
    }
}

internal object GenderSerializer :
    GrowingSerializer<Gender>("gender", Gender.known, ::Gender, Gender::text)

/** Who settled a prompt. */
@Serializable(with = ClosedBySerializer::class)
@JvmInline
value class ClosedBy(val text: String) {
    companion object {
        val YOU = ClosedBy("you")
        val COMPUTER = ClosedBy("computer")
        val known = listOf(YOU, COMPUTER)
    }
}

internal object ClosedBySerializer :
    GrowingSerializer<ClosedBy>("closer", ClosedBy.known, ::ClosedBy, ClosedBy::text)

@Serializable(with = PromptKindSerializer::class)
@JvmInline
value class PromptKind(val text: String) {
    companion object {
        val BET = PromptKind("bet")
        val PLAY = PromptKind("play")
        val known = listOf(BET, PLAY)
    }
}

internal object PromptKindSerializer :
    GrowingSerializer<PromptKind>("prompt kind", PromptKind.known, ::PromptKind, PromptKind::text)

@Serializable
enum class Suit { H, D, S, C }

@Serializable
enum class TableMode {
    @SerialName("solo")
    SOLO,

    @SerialName("online")
    ONLINE,
}

@Serializable
enum class TableStatus {
    @SerialName("lobby")
    LOBBY,

    @SerialName("playing")
    PLAYING,

    @SerialName("finished")
    FINISHED,

    @SerialName("closed")
    CLOSED,
}

@Serializable
enum class GameStatus {
    @SerialName("notStarted")
    NOT_STARTED,

    @SerialName("inProgress")
    IN_PROGRESS,

    @SerialName("finished")
    FINISHED,

    @SerialName("stopped")
    STOPPED,
}

@Serializable
enum class Phase {
    @SerialName("notStarted")
    NOT_STARTED,

    @SerialName("betting")
    BETTING,

    @SerialName("playing")
    PLAYING,

    @SerialName("roundScored")
    ROUND_SCORED,

    @SerialName("gameOver")
    GAME_OVER,
}
