buildscript {
    dependencies {
        // The Android plugin's built-in Kotlin is older. This one replaces it.
        classpath(libs.kotlin.gradle.plugin)
    }
}

plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.compose.compiler) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.roborazzi) apply false
    alias(libs.plugins.detekt) apply false
    alias(libs.plugins.aboutlibraries) apply false
    // Applied here too, for the build scripts beside this one.
    alias(libs.plugins.ktlint)
}

ktlint {
    version = libs.versions.ktlint.get()
}
