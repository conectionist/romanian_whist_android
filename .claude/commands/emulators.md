---
description: Try the app on the two emulated phones
---

Try the app on `whist_android8` (Android 8.0, 640 × 360 dp) and then on `whist_android16`
(Android 16, 915 × 412 dp). Build first. One emulator at a time, never during a build.

```
SDK=$HOME/Android/Sdk
adb() { "$SDK/platform-tools/adb" -s emulator-5580 "$@"; }
nice -n 19 "$SDK/emulator/emulator" -avd whist_android8 -port 5580 -cores 2 \
    -no-window -no-audio -no-boot-anim &
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed)" = 1 ]; do sleep 5; done

adb install -r app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
adb shell am start -n io.github.conectionist.romanianwhist.debug/io.github.conectionist.romanianwhist.MainActivity
adb exec-out screencap -p > <a file in the scratchpad>
adb emu rotate
adb logcat -d -s AndroidRuntime:E

adb emu kill
```

Look at the screenshots: the app is sideways, the system bars are hidden and nothing is cut off,
by a camera cutout either. Try the shrunk app too (`app/build/outputs/apk/shrunk/`), and try what
the change touches. Stop only the emulator started here.

Finish with what was tried and what was seen, and a short list for the owner's phone.
