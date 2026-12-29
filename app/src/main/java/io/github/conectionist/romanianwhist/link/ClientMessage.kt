@file:OptIn(ExperimentalSerializationApi::class)

package io.github.conectionist.romanianwhist.link

import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject

const val PROTOCOL_VERSION = 2

/** A message to the server. It refuses a field it does not know, so an absent one is left out. */
@Serializable
sealed interface ClientMessage {
    @Serializable
    @SerialName("hello")
    data class Hello(
        val lang: Lang,
        @EncodeDefault(EncodeDefault.Mode.NEVER) val token: String? = null,
        val protocol: Int = PROTOCOL_VERSION,
    ) : ClientMessage

    @Serializable
    @SerialName("createSolo")
    data class CreateSolo(val settings: Settings) : ClientMessage

    @Serializable
    @SerialName("createTable")
    data class CreateTable(val settings: Settings, val profile: Profile) : ClientMessage

    @Serializable
    @SerialName("joinTable")
    data class JoinTable(val code: String, val profile: Profile) : ClientMessage

    @Serializable
    @SerialName("updateProfile")
    data class UpdateProfile(val name: String, val gender: Gender, val avatar: String) :
        ClientMessage

    @Serializable
    @SerialName("takeSeat")
    data class TakeSeat(val seat: Int) : ClientMessage

    /** [level] goes with a computer player only. */
    @Serializable
    @SerialName("setSeat")
    data class SetSeat(
        val seat: Int,
        val kind: SeatKind,
        @EncodeDefault(EncodeDefault.Mode.NEVER) val level: Level? = null,
    ) : ClientMessage {
        init {
            require((level != null) == (kind == SeatKind.COMPUTER)) {
                "a computer player has a level, and an open seat none"
            }
        }
    }

    /** The table's settings as they arrived, with the host's changes. */
    @Serializable
    @SerialName("updateSettings")
    data class UpdateSettings(val settings: JsonObject) : ClientMessage

    @Serializable
    @SerialName("startGame")
    data object StartGame : ClientMessage

    @Serializable
    @SerialName("bet")
    data class Bet(val prompt: Int, val value: Int) : ClientMessage

    @Serializable
    @SerialName("play")
    data class Play(val prompt: Int, val index: Int) : ClientMessage

    @Serializable
    @SerialName("continue")
    data class Continue(val round: Int) : ClientMessage

    @Serializable
    @SerialName("pause")
    data object Pause : ClientMessage

    @Serializable
    @SerialName("resume")
    data object Resume : ClientMessage

    @Serializable
    @SerialName("leaveTable")
    data object LeaveTable : ClientMessage

    @Serializable
    @SerialName("back")
    data object Back : ClientMessage

    fun encode(): String = clientJson.encodeToString(serializer(), this)
}

private val clientJson = Json { encodeDefaults = true }

@Serializable
data class Profile(val name: String, val gender: Gender, val avatar: String)

@Serializable
enum class Lang {
    @SerialName("en")
    EN,

    @SerialName("ro")
    RO,
}

@Serializable
enum class SeatKind {
    @SerialName("open")
    OPEN,

    @SerialName("computer")
    COMPUTER,
}
