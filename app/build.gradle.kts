import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import java.time.Duration
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.compose.compiler)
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

    bundle {
        // Every install gets both languages: the app's language may differ from the phone's.
        language { enableSplit = false }
    }

    testOptions {
        unitTests {
            isIncludeAndroidResources = true
            all {
                // Shadows and rounded corners are drawn as a phone draws them.
                it.systemProperty("robolectric.pixelCopyRenderMode", "hardware")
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

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.core.ktx)
    implementation(libs.compose.foundation)
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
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
