package io.github.conectionist.romanianwhist.link

import java.io.File

/** A file of the server repository's protocol folder. */
fun protocolFile(path: String) = File(System.getProperty("whist.protocol"), path)

/** The rows of the first table under [heading] in PROTOCOL.md, as their cells. */
fun protocolTable(heading: String): List<List<String>> = protocolFile("PROTOCOL.md")
    .readLines()
    .dropWhile { it != heading }
    .dropWhile { !it.startsWith("|") }
    // The column names and the line under them.
    .drop(2)
    .takeWhile { it.startsWith("|") }
    .map { row -> row.trim('|').split('|') }

fun backticked(cell: String) = Regex("`([^`]+)`").findAll(cell).map { it.groupValues[1] }.toList()

/** The lines of PROTOCOL.md from [heading] to the next heading. */
fun protocolSection(heading: String): List<String> = protocolFile("PROTOCOL.md")
    .readLines()
    .dropWhile { it != heading }
    .drop(1)
    .takeWhile { !it.startsWith("#") }

/** The first sentence about [field] in the list that says what each field holds. */
fun protocolBullet(field: String): String = protocolFile("PROTOCOL.md")
    .readText()
    .substringAfter("\n- `$field`:", "")
    .substringBefore(".")
