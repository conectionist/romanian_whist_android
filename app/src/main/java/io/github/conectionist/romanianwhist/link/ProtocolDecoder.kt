@file:OptIn(ExperimentalSerializationApi::class)

package io.github.conectionist.romanianwhist.link

import android.util.Log
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject

internal val serverMessages: Map<String, KSerializer<out ServerMessage>> = mapOf(
    "welcome" to Welcome.serializer(),
    "tableState" to TableState.serializer(),
    "game" to GameUpdate.serializer(),
    "prompt" to Prompt.serializer(),
    "promptClosed" to PromptClosed.serializer(),
    "held" to Hold.serializer(),
    "sync" to Sync.serializer(),
    "restarting" to Restarting.serializer(),
    "stillHere" to StillHere.serializer(),
    "error" to Refusal.serializer(),
)

// Reads the server's messages. An installed app meets newer servers, so nothing a message holds
// ends a game: what cannot be read strictly is logged and read leniently, or dropped.
class ProtocolDecoder(private val log: (String) -> Unit = { Log.w("link", it) }) {
    private val strict = Json
    private val lenient = Json {
        ignoreUnknownKeys = true
        // An absent field that may be null reads as null.
        explicitNulls = false
    }

    /** The message, or null for one that is dropped. */
    fun decode(text: String): ServerMessage? =
        attempt("dropped a message") { Json.parseToJsonElement(text).jsonObject }?.let(::read)

    private fun read(received: JsonObject): ServerMessage? {
        val type = (received["type"] as? JsonPrimitive)?.content
        val serializer = serverMessages[type]
        if (serializer == null) {
            log("ignored a message of unknown type $type")
            return null
        }
        val body = JsonObject(received - "type" - "seq")
        return attempt("reading $type leniently") { strict.decodeFromJsonElement(serializer, body) }
            ?: attempt("dropped $type") { lenient.decodeFromJsonElement(serializer, body) }
    }

    private fun <T> attempt(otherwise: String, read: () -> T): T? = try {
        read()
    } catch (error: IllegalArgumentException) {
        // The later lines of a decoder's message quote the input, which may hold the token.
        log("$otherwise: ${error.message.orEmpty().lineSequence().first()}")
        null
    }
}
