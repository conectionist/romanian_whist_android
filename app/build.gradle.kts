import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.mikepenz.aboutlibraries.plugin.StrictMode
import io.gitlab.arturbosch.detekt.Detekt
import org.jlleitschuh.gradle.ktlint.tasks.KtLintCheckTask
import java.time.Duration
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.compose.compiler)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.roborazzi)
    alias(libs.plugins.ktlint)
    alias(libs.plugins.detekt)
    alias(libs.plugins.aboutlibraries)
}

val liveServer = "wss://online.ewhist.ro/ws"

// A debug build may be pointed at a developer's own server, named in local.properties.
val debugServer =
    providers
        .fileContents(rootProject.layout.projectDirectory.file("local.properties"))
        .asText
        .map { text ->
            Properties().apply { load(text.reader()) }.getProperty("whist.server", liveServer)
        }
        .orElse(liveServer)

// The protocol's samples and the lists of names and portraits come from the server's repository.
val protocol = rootProject.layout.projectDirectory.dir("libs/romanian_whist_server/protocol")
check(protocol.file("catalogues/avatars.json").asFile.isFile) {
    "The server's repository is missing. Run: git submodule update --init"
}

android {
    namespace = "io.github.conectionist.romanianwhist"
    // The Compose libraries need the first minor release of API 37.
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }
    buildToolsVersion = "36.1.0"

    defaultConfig {
        applicationId = "io.github.conectionist.romanianwhist"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.0.1"
    }

    signingConfigs {
        // The key is in the repository, so that a build from any machine installs over another's.
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            buildConfigField("String", "SERVER_URL", "\"${debugServer.get()}\"")
        }
        release {
            // Unsigned here: the upload key is not on this machine.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            buildConfigField("String", "SERVER_URL", "\"$liveServer\"")
        }
        // What the release leaves after shrinking, signed so that it can be installed and tried.
        create("shrunk") {
            initWith(getByName("release"))
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += "release"
        }
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }

    // The app speaks two languages, so the libraries' words in others are left out.
    androidResources {
        localeFilters += listOf("en", "ro")
    }

    bundle {
        // Every install gets both languages: the app's language may differ from the phone's.
        language { enableSplit = false }
    }

    // The folder holds those two lists only, and a test fails if it gains another file.
    sourceSets.getByName("main").assets.srcDir(protocol.dir("catalogues"))

    lint {
        warningsAsErrors = true
        // That something newer exists is not a fault of the code, and Dependabot reports versions.
        disable +=
            listOf(
                "AndroidGradlePluginVersion",
                "GradleDependency",
                "NewerVersionAvailable",
                "OldTargetApi",
            )
        // Google Play's deadlines for the target level turn these on by the calendar.
        disable += listOf("ExpiredTargetSdkVersion", "ExpiringTargetSdkVersion")
        // These follow Google's index of libraries, which changes by itself. The library check
        // is what looks for known faults.
        disable +=
            listOf(
                "OutdatedLibrary",
                "PlaySdkIndexDeprecated",
                "PlaySdkIndexGenericIssues",
                "PlaySdkIndexNonCompliant",
                "PlaySdkIndexVulnerability",
                "RiskyLibrary",
            )
    }

    testOptions {
        unitTests {
            isIncludeAndroidResources = true
            all {
                // Shadows and rounded corners are drawn as a phone draws them.
                it.systemProperty("robolectric.pixelCopyRenderMode", "hardware")
                it.systemProperty("whist.protocol", protocol.asFile.path)
                it.inputs.dir(protocol).withPathSensitivity(PathSensitivity.RELATIVE)
                it.maxHeapSize = "1g"
                // A net under the tests' own time limits.
                it.timeout = Duration.ofMinutes(10)
            }
        }
    }
}

kotlin {
    compilerOptions {
        allWarningsAsErrors = true
    }
}

@OptIn(ExperimentalRoborazziApi::class)
roborazzi {
    outputDir = file("src/test/screenshots")
    generateComposePreviewRobolectricTests {
        enable = true
        packages = listOf("io.github.conectionist.romanianwhist")
        includePrivatePreviews = true
        useScanOptionParametersInTester = true
        testerQualifiedClassName = "io.github.conectionist.romanianwhist.ExactPreviewTester"
        // The density only: each preview brings its own size and language.
        robolectricConfig = mapOf("sdk" to "[36]", "qualifiers" to "\"xhdpi\"")
    }
}

// The licence check. A library under a licence that is not listed fails the build. One of
// Google's closed libraries gets allowed by name, in allowedLicensesMap, when it arrives.
aboutLibraries {
    offlineMode = true
    library {
        requireLicense = true
    }
    license {
        strictMode = StrictMode.FAIL
        allowedLicenses.addAll("Apache-2.0")
    }
    export {
        outputFile = layout.buildDirectory.file("licences/aboutlibraries.json")
    }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.androidx.window)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.kotlinx.serialization.json)
    debugImplementation(libs.compose.ui.tooling)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    testImplementation(libs.junit)
    testImplementation(libs.preview.scanner)
    testImplementation(libs.robolectric)
    testImplementation(libs.roborazzi)
    testImplementation(libs.roborazzi.compose)
    testImplementation(libs.roborazzi.previews)
}

ktlint {
    version = libs.versions.ktlint.get()
}

detekt {
    source.setFrom("src")
    buildUponDefaultConfig = true
    config.setFrom(rootProject.file("config/detekt/detekt.yml"))
}

// A linter's task passes when it was given nothing to read, or less than everything.
val lintersReadEverything =
    tasks.register("lintersReadEverything") {
        val kotlin = fileTree("src") { include("**/*.kt") }
        val ktlintReads = files(provider { tasks.withType<KtLintCheckTask>().map { it.source } })
        val detektReads = files(provider { tasks.named<Detekt>("detekt").get().source })
        doLast {
            check(!kotlin.isEmpty) { "There is no Kotlin under src" }
            mapOf("ktlint" to ktlintReads, "detekt" to detektReads).forEach { (linter, reads) ->
                val missed = kotlin.files - reads.files
                check(missed.isEmpty()) { "$linter was not given $missed" }
            }
        }
    }

listOf("ktlintCheck", "detekt").forEach { name ->
    tasks.named { it == name }.configureEach { dependsOn(lintersReadEverything) }
}
