# Romanian Whist for Android

[Romanian Whist](https://en.wikipedia.org/wiki/Romanian_whist), the trick-taking card game, on
Android phones: solo games against computer players on the phone, and online tables shared with
[the web app](https://online.ewhist.ro). The game's website is [ewhist.ro](https://ewhist.ro).

**Status:** the project's skeleton. The app opens on its own name and does nothing else yet.
[`docs/android-client-plan.md`](docs/android-client-plan.md) is the plan for it.

It will run on Android 8.0 and later.

## Build

You need JDK 21 and the Android SDK with platform 37.1 and build tools 36.1.0. Tell Gradle where
the SDK is in `local.properties`, which git ignores:

```
sdk.dir=/home/you/Android/Sdk
```

The build takes the protocol's samples and lists from the server's repository, a submodule. Fetch
it, without the server's own submodules:

```
git submodule update --init
```

After pulling a change that moves the submodule, run `git submodule update`.

Then:

```
./gradlew assembleDebug      # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleShrunk     # as released, but signed with the debug key so that it installs
./gradlew bundleRelease      # as released, unsigned
```

The debug app has its own id, name and icon, so it installs beside a released one. It is signed
with `app/debug.keystore`, which is in the repository so that every build installs over the last
one. That key signs nothing that is published.

The app does not connect to anything yet. The server's address is already fixed at build time: a
release build has the live server's, and a debug build takes `whist.server` from
`local.properties` if it is there, for example `whist.server=ws://10.0.2.2:8080/ws` for a server on
your computer, seen from the emulator.

## Run

With a phone or an emulator attached:

```
./gradlew installDebug
adb shell am start -n io.github.conectionist.romanianwhist.debug/io.github.conectionist.romanianwhist.MainActivity
```

`adb` is in the SDK's `platform-tools`.

## Test

```
./gradlew testDebugUnitTest            # the JVM tests, on Robolectric
./gradlew verifyRoborazziDebug         # the screenshots against the committed ones
./gradlew ktlintCheck detekt lint      # formatting and static analysis
./gradlew ktlintFormat                 # fixes what it can
python3 -m unittest discover -s tools/tests
python3 tools/check_comment_length.py
python3 tools/check_comment_caps.py
python3 tools/check_comment_history.py
```

CI runs these on every pull request, and also checks the download's size (15 MB at most), the
native libraries for 16 KB memory pages, the libraries' licences and known faults, and the
signatures.

## Screenshots

Every Compose preview is a screenshot test. The references are in `app/src/test/screenshots/` and
are compared pixel for pixel, on Linux only.

```
./gradlew recordRoborazziDebug         # records them again
./gradlew verifyRoborazziDebug         # compares
```

After a failed comparison, the pictures of the difference are in `app/build/outputs/roborazzi/`.
Commit changed references in a commit of their own, so that a reviewer sees the old and new
picture.

## Install the debug app from GitHub

Each CI run leaves the debug app for 7 days, under the run's "Artifacts", named after the branch.
Signed in to GitHub, download it on the phone and open it. Android asks you to allow installing
apps from that source.

**Google's developer verification** may get in the way later. The debug app is not registered with
Google. Since 30 September 2026, certified phones in Brazil, Indonesia, Singapore and Thailand
check who registered an app that comes from the participating app stores. A file downloaded from
GitHub is not part of that first step. Google is due to extend the check to all apps on certified
phones everywhere during 2027. An unregistered app then installs only:

- with `adb`, which does not change, or
- after turning on Android's "advanced flow", once: developer mode, a check that nobody is talking
  you into it, a restart, one day's wait, and a confirmation with your fingerprint, face or PIN.

Source: [Google's questions and answers](https://developer.android.com/developer-verification/guides/faq).

## Bringing in the web app's changes

The app takes the layouts' numbers and the strings from
[the web app](https://github.com/conectionist/romanian_whist_web), and the protocol's samples and
the lists of names and portraits from
[the server](https://github.com/conectionist/romanian_whist_server). The server's repository is the
submodule in `libs/`. To move it to a newer release:

```
git -C libs/romanian_whist_server fetch --tags
git -C libs/romanian_whist_server checkout <tag>
git add libs/romanian_whist_server
```

Nothing of the web app's is brought in yet. The scripts that do it will be in `tools/`, and what
they write will be committed, so that neither a build nor CI needs the web app's repository.

## Licence

The app is licensed under the [GNU General Public License v3.0](LICENSE), with the additional
permission below, also in [LICENSE-PERMISSION.md](LICENSE-PERMISSION.md). The engine and the server
it will include are AGPL-3.0-or-later.

**Additional permission under GNU GPL version 3 section 7**

If you modify this Program, or any covered work, by linking or combining it with Google's code
scanner (ML Kit), Google Play's in-app update library or Firebase Cloud Messaging (or a modified
version of any of these libraries), containing parts covered by the terms of the ML Kit Terms of
Service, the Play Core Software Development Kit Terms of Service or the Android Software
Development Kit License, the licensors of this Program grant you additional permission to convey
the resulting work.
