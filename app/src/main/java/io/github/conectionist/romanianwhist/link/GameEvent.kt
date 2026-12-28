@file:OptIn(ExperimentalSerializationApi::class)

package io.github.conectionist.romanianwhist.link

import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonContentPolymorphicSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonIgnoreUnknownKeys
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject

/** What happened. */
@Serializable(with = GameEventSerializer::class)
sealed interface GameEvent {
    val kind: EventKind

    /** An event that says nothing beyond its kind. */
    @Serializable
    data class Plain(override val kind: EventKind) : GameEvent

    /** A kind the app does not know. Its snapshot still counts. */
    @Serializable
    // So that a strict read says that the kind is new, and not only that its fields are.
    @JsonIgnoreUnknownKeys
    data class Unknown(override val kind: EventKind) : GameEvent

    /** A bet or a card is being asked for. */
    @Serializable
    data class Asked(override val kind: EventKind, val seat: Int) : GameEvent

    @Serializable
    data class BetPlaced(override val kind: EventKind, val seat: Int, val bet: Int) : GameEvent

    @Serializable
    data class TrickStarted(override val kind: EventKind, val trick: Int, val leader: Int) :
        GameEvent

    @Serializable
    data class CardPlayed(override val kind: EventKind, val seat: Int, val card: Card) : GameEvent

    @Serializable
    data class TrickWon(override val kind: EventKind, val seat: Int, val trick: Int) : GameEvent

    @Serializable
    data class RoundScored(override val kind: EventKind, val result: RoundResult) : GameEvent

    @Serializable
    data class GameOver(
        override val kind: EventKind,
        val standings: List<Standing>,
        val winners: List<Standing>,
    ) : GameEvent
}

internal object GameEventSerializer :
    JsonContentPolymorphicSerializer<GameEvent>(GameEvent::class) {
    override fun selectDeserializer(element: JsonElement) =
        when (EventKind((element.jsonObject["kind"] as? JsonPrimitive)?.content.orEmpty())) {
            EventKind.BET_REQUESTED, EventKind.CARD_REQUESTED -> GameEvent.Asked.serializer()
            EventKind.BET_PLACED -> GameEvent.BetPlaced.serializer()
            EventKind.TRICK_STARTED -> GameEvent.TrickStarted.serializer()
            EventKind.CARD_PLAYED -> GameEvent.CardPlayed.serializer()
            EventKind.TRICK_WON -> GameEvent.TrickWon.serializer()
            EventKind.ROUND_SCORED -> GameEvent.RoundScored.serializer()
            EventKind.GAME_OVER -> GameEvent.GameOver.serializer()
            in EventKind.known -> GameEvent.Plain.serializer()
            else -> GameEvent.Unknown.serializer()
        }
}
