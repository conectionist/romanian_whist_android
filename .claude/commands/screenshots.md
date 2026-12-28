---
description: Check the screenshots, or record them again
---

Check the screenshot tests. `$ARGUMENTS` may say `record`.

```
nice -n 19 ./gradlew verifyRoborazziDebug
```

On a failure, look at the pictures in `app/build/outputs/roborazzi/` and say what differs. Record
new references only if the difference is intended, or if asked:

```
nice -n 19 ./gradlew recordRoborazziDebug
```

Look at every changed picture in `app/src/test/screenshots/` before committing it, and commit the
pictures in a commit of their own. Delete the reference of a preview that no longer exists.
