---
description: Build and check the app without freezing the owner's machine
---

Build and check the app, following "Never freeze the owner's computer" in `CLAUDE.md`. Run one
command at a time, never while another build or an emulator runs, and put anything slow in the
background.

```
nice -n 19 ./gradlew ktlintCheck detekt lint testDebugUnitTest verifyRoborazziDebug
nice -n 19 ./gradlew assembleDebug assembleShrunk bundleRelease
python3 -m unittest discover -s tools/tests
python3 tools/check_comment_length.py
python3 tools/check_comment_caps.py
python3 tools/check_comment_history.py
```

Report what failed with its message. Do not report success for a step that did not run.
