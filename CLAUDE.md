# CLAUDE.md

## Call it the web app

The game's browser version, `romanian_whist_web`, is the web app, or web application. Call it that
in everything you write here: replies, comments, commits, PRs, issues and docs. Never "the page" or
"the browser page", although older text elsewhere does. "Page" still means a browser's document, or
a page of the app's own, such as a settings page.

## Never freeze the owner's computer

The owner uses this machine while you work. A command that takes every core makes it unusable,
and that is worse than any wait. **Slower is always acceptable; a frozen desktop never is.**

- **Gradle:** always under a memory limit of its own, as its background process has grown to 7 GB
  and taken the owner's editor down with it. Run every `./gradlew` command here like this:

  ```
  systemd-run --user --scope -q -p MemoryMax=6G -p MemorySwapMax=0 nice -n 19 ./gradlew …
  ```

  `gradle.properties` holds it to two workers and a 2 GB heap, with Kotlin compiling inside that
  process. Don't raise any of these.
- **Stop Gradle before an emulator starts,** and when the builds are done: `./gradlew --stop`. It
  stays in memory otherwise.
- **One heavy command at a time.** Never two Gradle builds at once, and never a build while an
  emulator runs.
- **Long jobs go in the background** (`run_in_background`), still under `nice`, so the owner can
  keep working and can stop them.
- **A native build,** once there is one, uses Ninja, which takes every core unless told otherwise.
  The app's `CMakeLists.txt` sets a job pool of two compiles and one link.
- **A local server** for the debug app follows the server's own `CLAUDE.md`: never a bare `-j`,
  always `nice -n 19 cmake --build --preset <p> -j 2`.
- **Google's `android` command collects usage data:** pass `--no-metrics`.

## Try every change on emulated phones

Every change to the app is tried on emulated phones before the owner sees it. The emulators are the
first line of defence and the owner's phone is the second.

- **Headless, two cores, one at a time,** never during a build, and stopped afterwards
  (`/emulators` has the commands).
- **Use `whist_android8` and `whist_android16`.** The other emulators on this machine are the
  owner's. Stop only the one you started.
- **Then give the owner a short list** of what to try on a real phone, before the pull request is
  merged.

## Change words in `tools/strings/`

The app's words are written by `tools/import_strings.py` from the lists in `tools/strings/`. Change
them there and run it again (see the README), never in a `strings_imported.xml`: CI fails a file
changed by hand.

## Comments

- A comment says why the code is the way it is, when the code cannot say it. One to three lines.
- Never mention phases, plan sections, PR numbers, review findings, dates or who decided something.
  That is history, and history goes in the commit message.
- Never describe code that was removed or what the code used to do.
- No capitals for emphasis. Keep the warnings that prevent a crash, a deadlock or a hang, and make
  them short.
- Say a reason once, next to the code it explains. Don't send the reader to another function.

This applies to every comment you write or change, in YAML and XML too. CI checks the Kotlin,
Gradle script and XML comments:

```
python3 tools/check_comment_length.py
python3 tools/check_comment_caps.py
python3 tools/check_comment_history.py
```

## Branch workflow and review

Work goes on a branch off `master` and is PR'd against `master`. The phases are in
[`docs/android-client-plan.md`](docs/android-client-plan.md). The review procedure is in section 13
of the server's
[`docs/server-plan.md`](https://github.com/conectionist/romanian_whist_server/blob/master/docs/server-plan.md):
a reviewer who starts cold, findings rated for severity and for the work to fix them, and nothing
fixed until the owner has chosen. When running `/code-review` on a branch, diff against `master`, or
pass the PR number so GitHub's base branch is used.

## Changing a PR: never `gh pr edit`

`gh pr edit` fails on the owner's repositories, with "GraphQL: Projects (classic) is being
deprecated …", and changes nothing. Don't try it first. Change a PR's description or title through
the REST API from the start, with the body written to a file:

```
gh api -X PATCH repos/conectionist/romanian_whist_android/pulls/<N> -F body=@<file>
gh api -X PATCH repos/conectionist/romanian_whist_android/pulls/<N> -f title='<title>'
```

`gh pr view` and `gh pr create` work as usual.
