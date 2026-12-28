---
description: Try the app on the two emulated phones
---

Try the app on `whist_android8` (Android 8.0, 640 × 360 dp) and then on `whist_android16`
(Android 16, 915 × 412 dp). Build first. One emulator at a time, never during a build.

```
SDK=$HOME/Android/Sdk
OUT=<a new folder in the scratchpad>
adb() { "$SDK/platform-tools/adb" -s emulator-5580 "$@"; }
nice -n 19 "$SDK/emulator/emulator" -avd whist_android8 -port 5580 -cores 2 \
    -no-window -no-audio -no-boot-anim > "$OUT/emulator.log" 2>&1 &
echo "emulator: process $!"

# Five minutes for each wait. timeout runs programs, so it cannot run the function above.
timeout 300 "$SDK/platform-tools/adb" -s emulator-5580 wait-for-device
for try in $(seq 60); do
    [ "$(adb shell getprop sys.boot_completed)" = 1 ] && break
    sleep 5
done
[ "$(adb shell getprop sys.boot_completed)" = 1 ] && echo booted || echo "not booted"
```

If it has not booted, stop it (`adb emu kill`, or `kill` the process id printed above if it does not
answer) and report that, with the end of `$OUT/emulator.log`. Don't wait again.

```
# Keeps Android's own "Viewing full screen" hint out of the pictures.
adb shell settings put secure immersive_mode_confirmations confirmed
# On whist_android16 only: a camera cutout, which its image does not have by itself.
adb shell cmd overlay enable-exclusive --category com.android.internal.display.cutout.emulation.hole

adb install -r app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
adb shell am start -W -n io.github.conectionist.romanianwhist.debug/io.github.conectionist.romanianwhist.MainActivity
adb exec-out screencap -p > "$OUT/turn-0.png"
for turn in 1 2 3 4; do
    adb emu rotate
    sleep 5
    adb exec-out screencap -p > "$OUT/turn-$turn.png"
done
# Killed while it shows and started again at once, as after a crash or an update.
adb shell am force-stop io.github.conectionist.romanianwhist.debug
adb shell am start -W -n io.github.conectionist.romanianwhist.debug/io.github.conectionist.romanianwhist.MainActivity
sleep 2
adb exec-out screencap -p > "$OUT/started-again.png"
adb logcat -d -s AndroidRuntime:E

adb emu kill
```

`am start -W` prints `TotalTime`, the milliseconds until the first frame. Report it. A first start on
`whist_android16` has taken 3.7 s.

Look at every picture: the app is sideways, the system bars are hidden and nothing is cut off, by a
camera cutout either. Try the shrunk app too (`app/build/outputs/apk/shrunk/`), and try what the
change touches. Stop only the emulator started here.

Finish with what was tried and what was seen, and a short list for the owner's phone.
