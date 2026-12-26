# Romanian Whist on Android: implementation plan

> **Status: proposal, 2026-10-30. Nothing here is built yet.**
>
> The plan is for this repository, `romanian_whist_android`. The app is a second client, after the
> browser page, of the server and protocol that
> [`romanian_whist_server`](https://github.com/conectionist/romanian_whist_server) plans in its
> `docs/server-plan.md` and has not built yet either. [Phase 0](#3-phase-0-what-the-other-repositories-provide)
> lists what this app needs from that repository, and which of this plan's phases wait for it.

This plan is for whoever builds it: the owner, or an agent picking the work up cold. It says what
to build, which existing code each part comes from, in what order, and how to tell each phase is
done. Decisions that are still the owner's are collected in
[section 14](#14-decisions-with-defaults), each with the default this plan assumes until the owner
decides otherwise. When a phase is finished, its outcome is written under it, as the desktop
client's redesign plan does.

**Read first, in this order**

1. This file, once, top to bottom.
2. The mock-up. Open `docs/android-client-mockup/android_client_mockup.html` and try every screen
   on every device, with both text sizes, then read its `README.md`. **The mock-up is the target
   for where things go and how the app adapts**: what each window size shows, what waits behind a
   button, and which Android pattern each screen uses. The owner shaped it over several reviews.
   Its `source/mockup.js` holds every number in [§5](#5-the-window-and-the-layouts).
3. The server plan, `docs/server-plan.md` in `romanian_whist_server`:
   - §4.1 and §4.3: one server for both modes, and the `server/core` it is built on;
   - §5: drops, replacement and reconnection;
   - §6: the protocol;
   - §7: tables, seats and players.

   This app speaks that protocol: to the server for online tables, and to the same `server/core`,
   built for the phone, for solo games.

   Then the page plan,
   [`docs/page-plan.md`](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md)
   in `romanian_whist_web`: §5 and §10, the playback queue and languages.

   The links to the server plan point at the server's parent branch, `ccr-c8ac042f-e6e18n`, which
   holds the current plan. They move to `master` when that branch is merged there. The page plan's
   link points at the web repository's `master`. Once that repository's phase 6 creates a parent
   branch, the current page plan is there.
4. The desktop client, for the look of everything the mock-up shares with it. Run it, or look at
   the pictures its `tests/ScreenshotTool.cpp` takes. Then read its
   `docs/ui-redesign/IMPLEMENTATION_PLAN.md`, whose phase outcomes say why each piece looks as it
   does.

---

## Contents

1. [Summary](#1-summary)
2. [What is being built](#2-what-is-being-built)
3. [Phase 0: what the other repositories provide](#3-phase-0-what-the-other-repositories-provide)
4. [The app](#4-the-app)
5. [The window and the layouts](#5-the-window-and-the-layouts)
6. [Drawing the table](#6-drawing-the-table)
7. [Android around the game](#7-android-around-the-game)
8. [Accessibility](#8-accessibility)
9. [Testing](#9-testing)
10. [Building and running locally](#10-building-and-running-locally)
11. [CI, releases and the project around the app](#11-ci-releases-and-the-project-around-the-app)
12. [Phases](#12-phases)
13. [Risks](#13-risks)
14. [Decisions, with defaults](#14-decisions-with-defaults)
15. [References](#15-references)

---

## 1. Summary

**What.** Romanian Whist on Android phones and tablets, held sideways, in two modes:

- **Solo:** you against computer players, on the phone, with no connection needed. Everything the
  desktop client's New Game offers.
- **Online:** the server's tables. Create a table and share its link or QR code, or join one. The
  tables are the same ones the browser plays at, so a phone and a browser can share a table.

**How.** A native app, in Kotlin with Jetpack Compose. It speaks the server's protocol (JSON
snapshots, events and prompts) and nothing else, through one of two transports:

- a WebSocket to the server, for online tables;
- a JNI bridge to the server repository's `server/core`, built with the NDK and run on the phone, for
  solo games.

The screens cannot tell the two apart. The app applies no rule of the game: what it may show, and
what the player may do, come from the core.

**Seven rules.** Each later section works out one of these.

1. **One protocol, two transports.** The screens read the protocol's messages and nothing else
   ([§4.1](#41-one-protocol-two-transports)).
2. **Events animate; snapshots are the truth.** Each message carries the whole state after its
   event. The app animates the event, then shows the state, as the server plan's rule 5 says
   ([§4.5](#45-the-store-and-the-playback-queue)).
3. **One design, drawn at 640 × 360 dp and scaled up.** A bigger window gets bigger cards and text,
   not more of the page. The scoreboard and the trick's details wait behind a button until the
   window reaches 1100 × 740 dp; from there the app uses the desktop client's layout
   ([§5](#5-the-window-and-the-layouts)).
4. **The table first.** What a player needs all the time (the table, the cards played to it, their
   hand, the other players with their taken/bid, the trump, what to do now) stays on screen. The
   rest is one tap away, or beside the table where there is room.
5. **The mock-up decides where things go; the desktop client decides what the shared pieces look
   like** ([§6.1](#61-who-decides-what)).
6. **Android decides how the app behaves around the game:** Back, links, sheets, notifications,
   text size, rotation ([§7](#7-android-around-the-game)).
7. **A solo game survives the app being killed.** Android ends background apps without warning, so
   a solo game is recorded move by move and replayed on return
   ([§4.6](#46-a-solo-game-survives-the-app-being-killed)).

**Order of work.** First the app's skeleton, the layouts and the table, played from fixtures while
the server repository builds the server (phases 1–5). Then solo games on the phone, once `server/core`
builds for Android (phase 6). Then online tables (phase 7), notifications and the rest of the
system's pieces (phase 8), Romanian and accessibility (phase 9), and the release (phase 10).
[Section 12](#12-phases) has the phases.

---

## 2. What is being built

### 2.1 From the desktop and web clients

| Desktop and web clients | Android |
|---|---|
| 2–6 seats, the nine computer players | Same, solo and online |
| Play, or watch computer players | Solo: both. Online: everyone plays, as on the web |
| 1-8-1 and 8-1-8; Forehead and Hidden rounds | Same |
| Rules enforced: illegal cards dimmed, the forbidden bid unavailable | Same, from the prompt |
| Scoreboard with the RUN column, round sheet, round history, last trick, final results | Same. Below the desktop size they wait behind the round chip, or sit beside the table on wide phones ([§5.3](#53-the-scaled-table)) |
| Bot speed, "Wait for me after each round" | Same: solo as on the desktop; online it is the server's round hold, as in the web client |
| Animation speed (Off to Slow) | Same. Android's "Remove animations" counts as Off |
| Pause | Solo only. Back opens it |
| Fixed deals (a seed) | Solo only, as on the web |
| English and Romanian | Same, as Android's per-app language |
| Online tables, mixed seats, replacement, the turn timer, resuming | The web client's, through the same server ([server plan §5, §7](https://github.com/conectionist/romanian_whist_server/blob/ccr-c8ac042f-e6e18n/docs/server-plan.md)) |

### 2.2 New for Android

- **Held sideways, at any window from 640 × 360 dp up.** The layout follows the window, so
  foldables, tablets and split screen need no special cases ([§5](#5-the-window-and-the-layouts)).
- **Solo with no connection** ([§4.4](#44-solo-on-the-phone)). A solo game waits on the main menu
  when the app is closed, and survives Android killing it
  ([§4.6](#46-a-solo-game-survives-the-app-being-killed)).
- **Turn notifications** for an online table while the app is in the background, with the time
  left, Open, and Let the computer play ([§7.6](#76-turn-notifications)).
- **App Links and QR codes.** A table's link opens the app at the table; people in the same room
  join by scanning the host's QR code ([§7.5](#75-links-qr-codes-and-sharing)).
- **The share sheet, launcher shortcuts, a buzz when your turn comes, and the screen kept on**
  during a game ([§7](#7-android-around-the-game)).
- **One tap plays a card**, as one click does on the desktop. A flick upwards plays it too.
- **A bid can be taken back for four seconds** before it goes to the table.

### 2.3 Not in the first version

- **A layout for playing with the phone held upright.** Held upright, the app shows a page asking
  to be turned, which phase 1 builds (the owner's call, 2026-10-30).
- **Accounts, a public list of tables, spectators at others' tables, chat and rankings**, as on the
  web.
- **Wear OS, Android TV and an iPhone app.** ChromeOS runs the phone and tablet layouts in a
  window, which the layouts already handle.
- **Distribution outside Google Play** ([D17](#14-decisions-with-defaults)).

---

## 3. Phase 0: what the other repositories provide

The app needs six things it does not build itself. Each one is a phase, or part of one, in the
server repository. This plan's phases 1–5 need none of them.

| # | What | Where it is planned | Blocks |
|---|---|---|---|
| W1 | The protocol: `protocol/PROTOCOL.md` and its fixtures | Server plan §6, its phases 2 and 3 | Phase 6. Phases 3–5 use hand-written fixtures in the protocol's shape until then |
| W2 | `server/core` built without Drogon, behind its two seams (a transport and a way to wait), with a small C API | Server plan §4.1. The page plan's phase 10 does the same for WebAssembly | Phase 6 |
| W3 | Game records and replay in `server/core` | Server plan phase 11, optional there and needed here ([§4.6](#46-a-solo-game-survives-the-app-being-killed)) | Phase 6 |
| W4 | The server deployed, with online tables, drops and replacement | Server plan phases 4, 5 and 9 | Phase 7 |
| W5 | The server's Android pieces: push, `delegate`, `appState`, `assetlinks.json` | New: not in the server plan yet ([§3.3](#33-w5-what-the-server-adds-for-android)) | Phase 8, and phase 7's App Links |
| W6 | The server accepts the app's previous protocol version as well as its current one | New: the server plan's §6.8 assumes every client is as new as the server ([§3.4](#34-w6-old-app-versions)) | Phase 7, and every release after the first |

### 3.1 W2: the core on the phone

The server plan writes `server/core` against two seams so that it can run in a Web Worker. On
Android the same core is compiled with the NDK, for `arm64-v8a`, `armeabi-v7a` and `x86_64` (the
emulator):

- **The transport** is an `Outbox` that hands each message to a callback, and an entry point that
  takes a client's message.
- **The wait** is an ordinary condition variable on the game's own thread. A phone has threads, so
  none of the JSPI or Asyncify work the browser needs applies here.
- **A C API**, so that the JNI bridge is the only C++ this repository writes. For example:

  ```c
  typedef void (*whist_send)(void* context, const char* json, size_t length);

  whist_local* whist_local_create(whist_send send, void* context);
  void whist_local_receive(whist_local* game, const char* json, size_t length);
  void whist_local_destroy(whist_local* game);   // stops the game and joins its thread
  ```

The core's tests stay in the server repository, as its §10.2 says. This repository tests the bridge.
An NDK build in the server repository's CI keeps the core building for Android
([§13](#13-risks)).

### 3.2 W3: records and replay

The server plan's phase 11 logs each game's seed and every decision, and rebuilds a game by
replaying them with the observers silenced. Computer players rebuild their memory by watching the
replay. Here that is how a solo game outlives the app
([§4.6](#46-a-solo-game-survives-the-app-being-killed)). The core hands the record to the app as it
grows, and takes it back to resume. For example, a `record` message after each decision, and
`resumeSolo {record}` from the app.

### 3.3 W5: what the server adds for Android

- **`appState {foreground}`**, from the app when it goes to the background and comes back.
- **`registerPush {token}`**, from the app, with its Firebase Cloud Messaging (FCM) token. The
  server keeps it with the member, for as long as the member is at the table.
- **A push when a prompt goes to a member who is in the background or away.** It is an FCM data
  message carrying the table's code, the trick and the deadline. It carries no sentences, as the
  rest of the protocol does not: the app writes the text in its own language.
- **`delegate {prompt}`**: the seat's computer player makes this one move. The server plan's
  stand-in can already do it. It is offered over HTTPS too, as `POST /t/<code>/delegate` with the
  member's token, because the notification's button has no WebSocket open
  ([§7.6](#76-turn-notifications)).
- **`/.well-known/assetlinks.json`**, naming the app and its signing certificate, so that
  `https://<host>/t/<code>` opens the app ([§7.5](#75-links-qr-codes-and-sharing)).
- **A Firebase project and its service-account key** on the server. The key is a secret, kept out
  of every repository.

### 3.4 W6: old app versions

The web page is deployed with the server it was built against (server plan §12), so it can be out of
date only when it was left open across a deploy. Then the server plan's §6.8 has it reload itself.
An app cannot do that. People update apps days or months late, and some never do. So:

- **The server accepts two protocol versions:** its current one and the one before. A change to the
  protocol is made so that the previous version still works, or it waits for a second change.
- **Anything older gets `error {code: "version"}`**, which the app shows as an "Update needed" page
  with Google Play's in-app update ([§11.5](#115-old-app-versions-and-the-server)).
- **A server deploy that drops a protocol version waits** until the app release that speaks the
  newer one is published on Google Play.
- **Solo games never depend on this.** The core ships inside the app, so its protocol always
  matches.

---

## 4. The app

### 4.1 One protocol, two transports

- **`GameLink`** is the only way the app reaches a game: `send(message)` and a flow of the
  server's messages, in order.
- **`RemoteLink`** is a WebSocket to `wss://<host>/ws` (OkHttp). It sends `hello` with the token
  and the app's language, reconnects with back-off, and pings.
- **`LocalLink`** is the JNI bridge to the core on the phone ([§4.4](#44-solo-on-the-phone)).
- **Both carry the same JSON.** The protocol's types are Kotlin classes, decoded with
  kotlinx.serialization. They are written by hand from `PROTOCOL.md`, as the web page's
  `protocol.ts` is, and checked against the server repository's fixtures
  ([§9.2](#92-the-protocol)).

### 4.2 Technology

- **Kotlin and Jetpack Compose.** Material 3 supplies the controls, sheets and pages, themed with
  the desktop client's colours and fonts. The table itself is drawn on a Canvas
  ([§6.2](#62-canvas-and-composables)).
- **No dynamic colour, and no light theme.** Android 12 and later would otherwise recolour
  Material's controls from the wallpaper. The app keeps the desktop's dark design whatever the
  wallpaper or the system's theme, as the desktop client's table does.
- **AndroidX:**
  - Activity Compose and Navigation Compose;
  - Lifecycle and ViewModel;
  - DataStore, for settings, identity and the solo record;
  - Core, for insets and shortcuts;
  - AppCompat, for the per-app language;
  - WindowManager, for the window's size.
- **OkHttp** for the WebSocket, **kotlinx.serialization** and **kotlinx.coroutines**.
- **The NDK and CMake** for the core and the engine.
- **ZXing's core** to draw QR codes, **Google's code scanner** (ML Kit) to read them, and
  **Firebase Cloud Messaging**.
- **Tests:** JUnit, Robolectric, Compose's UI tests, and Roborazzi for screenshots.
- **Versions:** the current stable releases when phase 1 starts, pinned in
  `gradle/libs.versions.toml`.
- **SDK levels:** `minSdk` 26 ([D3](#14-decisions-with-defaults)). `targetSdk` is the level
  Google Play requires when the app ships, 36 as this is written.

### 4.3 Repository layout

```
romanian_whist_android/             GPL-3.0, like the desktop client
├── app/
│   ├── src/main/java/…/
│   │   ├── link/       GameLink, RemoteLink, LocalLink, the protocol's types and decoder
│   │   ├── play/       the store, the playback queue, the solo record
│   │   ├── window/     the layout choice, the scaled density, the rotate and too-small pages
│   │   ├── layout/     pure Kotlin: seat ring, plates, band, side panels, hand, the desk's table space
│   │   ├── table/      the table drawn: top, racks, cards, plates, hand, chip, panels, bid strip
│   │   ├── sheets/     side, bottom and centred sheets, and what they hold
│   │   ├── pages/      main menu, New Game, Join, the lobby
│   │   ├── system/     notifications, links, sharing, QR codes, shortcuts, haptics
│   │   ├── i18n/       Qt's plural rule, gender agreement
│   │   └── theme/      colours, fonts and panels from the desktop client's theme
│   ├── src/main/cpp/   the JNI bridge, and the CMake that builds the core and the engine
│   ├── src/main/res/   strings (en, ro), fonts, the imported art
│   └── src/test/       JVM tests: layout, protocol, store, queue, screenshots
├── libs/romanian_whist_server/     submodule: server/core, protocol/, and the engine inside it
├── tools/              asset import, translation import, screenshot pairing
├── docs/
│   ├── android-client-plan.md      this file
│   └── android-client-mockup/
└── CLAUDE.md           the owner's machine rules (§10)
```

The app is licensed under GPL-3.0, as this repository and the desktop client are. It embeds the
engine and `server/core`, which are AGPL-3.0-or-later. GPLv3 §13 allows that combination, as in
the desktop client. The About screen links to the source at the release's commit
([phase 10](#phase-10-release--m)).

### 4.4 Solo on the phone

- **One local game at a time.** `LocalLink` loads the core's library and creates a game. The core
  runs the engine on a thread of its own, as the server plan's `GameRun` does, and the computer
  players think on it.
- **Threads.** The core calls back on its own threads. The bridge attaches each one to the JVM
  once, and the Kotlin callback only puts the bytes into a channel that the store reads. Nothing
  on the UI thread waits for the core.
- **Pause.** The protocol's `pause` and `resume` (server plan §6.3). The app pauses a solo game
  while the pause menu is open, while the app is in the background, and while the window is upright
  or too small.
- **Ending a game** calls `whist_local_destroy`, which joins the game thread. That can wait for a
  computer player's decision, so it never runs on the UI thread.
- **Cost.** Reckoner Gamma and Delta think hardest. Phase 6 measures their decisions on the
  reference phone ([D21](#14-decisions-with-defaults)) and writes the numbers into its outcome.

### 4.5 The store and the playback queue

This is the page plan's §5, unchanged in substance:

- **Every message goes into one queue, handled in order.**
  - A `game` message animates its event, then renders its snapshot.
  - A `prompt` becomes live when the queue reaches it.
  - A `sync` empties the queue.
- **The store** is one `StateFlow` holding the table's state, the latest snapshot, the live prompt,
  the round history, the last trick and the round hold. Composables read it and nothing else.
- **Falling behind.** When more than a few messages are waiting, the queue applies them without
  animation. This covers Instant bots, a slow phone, and the app coming back from the background.
- **Your own card moves as soon as you play it.** The `cardPlayed` that follows confirms it without
  animating it again.
- **A bid shows at once and goes to the table after four seconds**, unless Undo takes it back (the
  mock-up). With a turn timer, a bid made with less than six seconds left goes at once
  ([D18](#14-decisions-with-defaults)). The four seconds wait while a solo game is paused.
- **The last trick** comes from the sync and from each `trickWon`, kept across rounds, as on the
  desktop. **The round history** comes from the sync and each `roundScored`. The mock-up showed
  fixed ones.

### 4.6 A solo game survives the app being killed

- **Android may end a background app at any time**, and a game of 29 rounds takes longer than a
  bus ride. The core hands the app the game's record as it grows (W3): the settings, the seed and
  every decision. The app writes it to a file after each decision.
- **On launch, an unfinished record puts the game on the main menu**, as the mock-up's resume card:
  "Your game · Round 11 of 29 · 4 computer players". Resume hands the record back to the core,
  which replays it with the observers silenced and goes on live.
- **A finished or abandoned game deletes its record.** Starting a New Game while one waits asks
  first.
- **At an online table**, the server keeps the game. The app comes back with `hello` and its
  token, and the server answers with a `sync` (server plan §6.7).

### 4.7 At an online table, in the background

- **The WebSocket lives while the app is visible.** When the app goes to the background it sends
  `appState {foreground: false}` (W5) and keeps the socket for as long as Android lets it. If its
  turn comes, the server sends the push ([§7.6](#76-turn-notifications)).
- **No foreground service.** Android restricts them, and holding a game's connection is not what
  they are for ([D4](#14-decisions-with-defaults)).
- **Back in the foreground**, the app reconnects if it must, says `hello`, and renders the `sync`.
- **Losing the connection while the app is visible** brings the mock-up's offline banner. It says
  the seat is kept for the server's grace period (30 s, server plan D8), counts down, and offers Try
  now.

### 4.8 What the screens remember

The game's state comes from the core or the server. What the player was doing on the screens must
survive too, both when the window changes (rotating, unfolding, split screen, a new language) and
when Android ends the app in the background:

- the New Game form, half filled;
- the code being typed on Join;
- the open sheet, its tab, and where it was scrolled to;
- the page the player was on.

Navigation Compose restores the page. The rest is kept with `rememberSaveable`, or in a ViewModel's
`SavedStateHandle`. A lifted card is not kept: the live prompt decides what the hand may do
([§9.9](#99-state-restoration)).

---

## 5. The window and the layouts

Every number here is the mock-up's. Line numbers are those of
`docs/android-client-mockup/source/mockup.js` at commit `aaa4afe`.

### 5.1 Choosing a layout

`chooseLayout` (line 160) takes the window's size in dp, `w` × `h`, and the system font scale `f`:

| Window | Layout |
|---|---|
| Taller than wide | **The rotate page:** "Turn your phone sideways" |
| `w/f` ≥ 1100 and `h/f` ≥ 740 | **The desktop layout** ([§5.4](#54-the-desktop-layout)) |
| `s = min(w/640, h/360)` < 1 | **The too-small page:** the game needs 640 × 360 dp |
| Otherwise | **The scaled layout** at scale `s` ([§5.3](#53-the-scaled-table)): "small" below `s` = 1.25, "medium" above |

- **The window's size is the window's, not the screen's.** In split screen or a freeform window
  they differ. Read it with WindowManager's `WindowMetricsCalculator`.
- **Material's window size classes are not used.** The game's thresholds come from what its table
  needs, and the owner settled them with the mock-up (2026-10-30).
- **The font scale counts as a smaller window** only when choosing the desktop layout. At 130 %
  text, a 1280 × 800 tablet gets the scaled layout at × 2.00, rather than the desktop layout with
  its small panel text.

### 5.2 Drawing at 640 × 360 and scaling

- **In Compose, the scaled layout is a density.** The table is composed inside
  `CompositionLocalProvider(LocalDensity provides Density(density * s, fontScale = 1f))`. Every dp
  and sp inside it grows by `s`, as the mock-up's CSS transform does. The table lays out in a
  window of `w/s` × `h/s` design dp, which is at least 640 × 360.
- **The table's text ignores the system font scale.** The window's scale already sets it, and on a
  phone it is as large as the screen allows (the mock-up's README).
- **Pages and sheets take the font scale in full, once.** Their font scale is
  `f × plain / s`, where `plain` is the scale the window would have at the default text size. A
  page's text grows 1.3 times at 130 % on every device. Without that, the big tablet's would grow
  2.6 times: 1.3 for the text, and twice for the scaled layout the large text chose. The mock-up's
  `makeContext` (line 2489) does this.
- **Insets** (the status and navigation bars when shown, and the camera cutout) arrive as
  `WindowInsets` and are divided by `s` inside the scaled layout.

### 5.3 The scaled table

`layoutScaled` (line 448) places everything in design dp. In order:

- **Cards.** The hand's cards are `cw` = clamp(0.2 × h, 62, 92) wide and `ch` = `cw` × 726/500
  tall. A legal card lifts by 0.12 × `ch`, and by 0.28 × `ch` while a finger is on it or the
  keyboard has selected it.
- **Your plate.** 184 × 38, one line: portrait, name and taken/bid as "0/1". It is centred at the
  foot of your hand, 4 above the bottom inset, as on the desktop. It is opaque, and a tap on it
  goes through to the card under it.
- **The hand.** Its top is min(`h` − bottom − 0.64 × `ch`, plate's top − 0.31 × `ch`), so the
  top 31 % of every card, where its rank and suit are, shows above the plate (the owner's call,
  2026-10-30). The fan:
  - each card turns 2.2° from the next, on an arc of 0.7;
  - the step between cards is at most 0.84 × `cw`;
  - the fan is at most 560 wide and never less than 240, which still shows a third of each of
    eight cards;
  - its half width stops 16 from the screen's edge, 126 from the right edge (the corner buttons),
    and short of any seat beside the hand, counting a lifted card;
  - it is narrowed by the outer cards' lean, `ch`/2 × sin(3.5 × 2.2°).
- **The corners** hold the few controls. The seats keep out of them (`avoid`):
  - the pause button, or Menu at an online table: 48, top left;
  - the round chip: 172 wide, top right. It holds the round, the trick and the trump, and opens
    the scoreboard;
  - Round history and Last trick: 48 each, 10 apart, bottom right.
- **The seats** (`seatRing`, line 373):
  - Each opponent sits in the desktop client's direction for that number of players: the
    directions from `SeatLayout.cpp`'s panel corners, `CORNERS` and `DIRECTIONS` in the mock-up.
  - Every plate's nearest edge lies on one circle, as large as fits between the top inset + 4 and
    the hand.
  - The plates are 128 × 54. They come in over the wood, as far as 0.62 of its radius
    (`SEAT_INSET`), so the table can take the screen's whole height.
  - Where six players would crowd their plates into each other on the smallest screens, the
    plates shrink in steps of 0.02, all alike, down to 0.8 at most, until neighbours keep 4 apart
    (`platesClear`, line 545).
- **The played cards** go round the logo, as on the desktop (`trickScale`, line 429):
  - the racks stand 30 units inside their seats;
  - the cards stop short of the lead mark, and are never taller than 1.1 × your hand's;
  - the logo is at least 0.42 of their height.
- **The band** runs across the table between the seats above it and those beside or below it, 4
  clear of each. Nothing is played there while you bid or wait for a connection, so it holds:
  - the bid strip: one row of bids, 48 × 48 and 8 apart, with "Your bid" beside them. It is as
    wide as min(`w` − 48, 600), or the room between the side panels;
  - the offline banner;
  - the bid's undo bar.

  When the strip and its note are taller than the band, the strip drops the note. The line above
  your hand then gives the short reason instead: "Not 2: the bids would add up to 7".
- **The side panels** fill the gaps beside the table on phones wider than 16:9:
  - The gap is the smaller of the room beside the wood (`cx` − `R`) and beside the seats, less
    16.
  - Panels show when that is at least 116, are at most 168 wide, and start at the top inset + 80.
  - The trick's details go left and the scores right; the RUN column shows from 132.
  - While they show, the round chip drops its trick line.
  - On a 915 × 412, 800 × 360 or 780 × 360 phone they show at every table size. On 640 × 360 they
    show only with two players.
- **The line above your hand** shows only when you have something to do. Its bottom edge sits at
  the hand's top − 0.28 × `ch` − 6, clear of a lifted card. It grows upwards, as wide as the seats
  beside it allow.
- **Notices** (connection news at an online table) sit at the top centre, at most
  `w` − 2 × (172 + 18) wide, and fade after five seconds. On phones they briefly cover the top
  players' plates ([D11](#14-decisions-with-defaults)).

### 5.4 The desktop layout

`layoutDesk` (line 557) is the desktop client's table space:

- **Fitted as `TableView::fitTable()` fits it.** The box (−172, −150, 1880 × 1324) goes uniformly
  into the window, less 16 at each side and the system bars, at
  S = min((`w` − 32)/1880, (`h` − top − bottom − 18)/1324), centred.
- **Plaques** are the desktop's, at the desktop's corners (`SeatLayout.cpp`), 259 × 118 at
  1.15 × S, a little larger than the desktop's, for fingers.
- **The corner panels** (the trick panel top left, the scoreboard top right) are drawn at
  max(1.2 × S, 0.86). One that would then reach a plaque shrinks from its corner just enough to
  clear it, sideways or above.
- **The corner buttons** (Pause, Round history, Last trick) are drawn at max(S, 0.72), above the
  gesture bar.
- **Sheets are centred dialogs.** The lobby is the web client's: the seats round the table with
  the invitation in the middle. It also gets the turn-notification panel the mock-up left out at
  this size.

### 5.5 Pages and sheets

- **Pages**, below the desktop size: an app bar with Back, the title and the page's one action
  (Deal, Take a seat, Start the game), always in reach; the content scrolls under it. The main
  menu puts the logo beside its buttons.
- **A side sheet** for the scoreboard, the round history and the last trick, at
  min(420, 0.46 × `w`) wide, so the table stays in view. The scoreboard's sheet holds the trick's
  details and three tabs: Scores, History, Last trick.
- **Bottom sheets** for the end of a round, settings, the pause menu, the final results and
  sharing, with their actions at the bottom.
- **A sheet opened from another returns to it** when it closes: the round history from the end of
  a round, settings and rules from the pause menu. Back closes the top one. The screen under a
  sheet takes no input.
- **Join** has the mock-up's four states: the table found, looking it up, a wrong code (scanning
  becomes the main way in), and a full table (a game of your own becomes the main action).

---

## 6. Drawing the table

### 6.1 Who decides what

- **The mock-up decides where everything goes, and how the app behaves.** That covers:
  - [§5](#5-the-window-and-the-layouts)'s layouts;
  - the plates, the round chip, the side panels, the band and the line above your hand;
  - the sheets and the pages;
  - every designed state: joining, first launch, offline, a bid's undo, a refused card.

  Its README says why for each.
- **The desktop client decides what the pieces they share look like.** That covers:
  - the cards and their art, and the card back;
  - the wood and the felt, and the logo;
  - the racks, the played cards' places round the logo, and the lead mark;
  - the plaques, the scoreboard and the trick panel at the desktop size;
  - colours, gradients, panels, fonts and motion.

  The mock-up drew these from the desktop's source, but some only approximately. Its racks are a
  CSS tilt where the desktop's are projective, and its card back is a sketch of the desktop's
  painted one.
- **Where the two differ on a shared piece, port the desktop's.** As the page plan's §2 says,
  before porting any mock-up function, find the desktop code that draws the same piece
  ([§6.4](#64-from-the-mock-ups-script)'s last column) and compare sizes, positions, colours,
  fonts, shadows, motion and wording.
- **What neither has** follows Android's own patterns, in the desktop's colours and fonts, as the
  mock-up drew it. That covers the turn notification, the share sheet's preview, and joining by QR
  code.

### 6.2 Canvas and composables

- **The table is a Canvas:** wood, felt, gold circle, logo, racks, the played cards, the lead mark
  and the cards in your hand. The plates, the chip, the side panels, the bid strip, the lines,
  notices and buttons are composables placed by the layout's numbers. They get touch, focus and
  TalkBack's semantics from Compose.
- **The racks are projective, as the desktop's are.** `RackItem.cpp` maps each rack with
  `QTransform::quadToQuad`. Android's `Matrix.setPolyToPoly(src, 0, dst, 0, 4)` is the same map,
  so port the quad maths rather than the mock-up's tilt.
- **Cards** are the imported art ([§6.5](#65-assets)), drawn with filtering.
  - A legal card lifts and lights, as on the desktop.
  - An illegal card dims; the mock-up uses brightness 0.5 and saturation 0.55. Check those against
    the desktop.
  - **The winning card has a gold ring and a wide halo, and no star** (the owner's call,
    2026-10-30).
- **Each piece is created once and updated from each snapshot**, keyed by seat and by card, so
  animations survive the updates (page plan §6).
- **Seats are turned so that you sit at the bottom:** displayed seat = (seat − you + n) mod n. A
  watcher sees seat 0 at the bottom.

### 6.3 Motion and touch

- **The desktop's motion:** the paths, timings and easing of `Motion.cpp`, for a card's flight, the
  sweep to the trick's winner, bid bubbles and arrivals. They run on Compose's `Animatable`s, driven
  by the playback queue.
- **Playing a card.**
  - A tap plays a card, when the finger lifts.
  - The card under the finger stands higher until then ([§5.3](#53-the-scaled-table)), and a finger
    that slides off it plays nothing.
  - A flick upwards of more than 22 dp plays it at once.
  - Only a primary pointer counts.
  - Once a card is played, the hand takes nothing more until the next prompt, a press already
    under way included.
- **A refused card shakes**, and the line above your hand says why ("You must follow ♦: the 8♥
  stays in your hand").
- **Animation speed** has the desktop's four stops. Android's animator duration scale of 0
  ("Remove animations") counts as Off.

### 6.4 From the mock-up's script

"Gone" is about how the app is built. Everywhere else, [§6.1](#61-who-decides-what) decides what the
app draws. Desktop paths are in the desktop repository.

| Mock-up | Lines | In the app | Desktop source for the shared look |
|---|---|---|---|
| `DEVICES`, `MODE_TEXT`, `SCREENS`, `render`, `fit`, the real-size view | 140, 173, 2329, 2537, 2598 | **Gone.** The viewer's own chrome | – |
| The sample game: `PEOPLE` to `seatsFor`, `trick3Base`, the `mount*` screens' data | 184–316, 1545–1907 | **Gone.** The core and the protocol supply the game. Fixtures stand in for it in tests | – |
| `later`, `every`, `pauseLive`, `resumeLive` | 1493–1538 | **Gone.** The playback queue, and the core's pause | – |
| `chooseLayout`, `makeContext`, `mountRotate`, `mountTooSmall` | 160, 2489, 2518, 2528 | `window/` ([§5.1](#51-choosing-a-layout), [§5.2](#52-drawing-at-640--360-and-scaling)) | – |
| `seatRing`, `trickScale`, `layoutScaled`, `platesClear`, `playedPlace`, `handSlots` | 373–616 | `layout/`, pure Kotlin, with tests ([§9.1](#91-the-layouts)) | `SeatLayout.cpp` (directions), `TrickItem.cpp`, `HandItem.cpp`, `src/core/HandLayout.cpp` |
| `layoutDesk`, `panelRect`, `FIT`, `CORNERS` | 322–344, 557 | `layout/` ([§5.4](#54-the-desktop-layout)) | `TableSpace.h`, `TableSpace.cpp`, `TableView.cpp`, `SeatLayout.cpp` |
| `tableEl`, `rack`, `medal`, `ornament` | 618–693 | `table/`, on the Canvas | `TableTopItem.cpp`, `RackItem.cpp` (projective) |
| `backSvg` | 122 | The desktop's painted back, ported | `src/paint/CardRenderer.cpp` (`back()`) |
| `seatEl`, `pillEl`, `seatLabel`, `countdown` | 694–807 | Plates, your plate and plaques; presence; the turn ring; TalkBack's label | `SeatItem.cpp` for the plaques; the mock-up for the plates |
| `handEls`, `wireHand`, `flyToTable`, `sweep`, `bubble` | 808–937 | The hand, its gestures, and motion | `HandItem.cpp`, `src/core/CardOrder.cpp`, `Motion.cpp`, `BidBubbleItem.cpp` |
| `scoreTable`, `scoreboard`, `trickPanel` | 938–971 | The desk's corner panels, and the side sheet's scores | `ScoreboardItem.cpp`, `TrickPanelItem.cpp` |
| `infoChip`, `sideTrick`, `sideScores` | 972–1004 | The round chip and the side panels: the mock-up's own | `Theme.cpp`, `Panel.cpp`, for their style |
| `promptChip`, `bidPanel`, `showNotice`, `bannerEl` | 1005–1073 | The line above your hand, the bid strip, notices, the offline banner | `BidStripItem.cpp` for the bids; `PersonText.cpp` for sentences about people |
| `renderTable`, `measureTable` | 1074–1177 | The table screen. Its measured fits become Compose layouts that measure their children | – |
| `openSheet` and the sheets' bodies | 1178–1329, 1413–1492 | `sheets/`: Material 3 bottom sheets, a side sheet, dialogs | `Overlay.cpp`, `RoundSheet.cpp`, `HistorySheet.cpp`, `LastTrickSheet.cpp`, `SettingsSheet.cpp`, `RulesSheet.cpp`, `PauseOverlay.cpp`, `GameOverPanel.cpp`, for content and wording |
| `switchRow`, `slider`, `radios`, `checkRow`, `seg` | 1330–1412 | Material 3's Switch, Slider, RadioButton and Checkbox, themed | – |
| `pageEl`, `menuPage`, `newGameForm`, `joinForm`, `mountLobby`, `mountLobbyTable`, `qrSvg`, `openShare`, `notifyAsk`, `snackbar` | 1908–2286 | `pages/` and `system/` | `MainMenuPage.cpp`, `NewGameDialog.cpp`, `LanguageDialog.cpp`; the server plan's §7 for tables and the lobby |
| `mountNotification` | 2287 | **Replaced** by a real notification, built by the app from the push ([§7.6](#76-turn-notifications)) | – |

### 6.5 Assets

- **One import tool**, `tools/import_assets.py`, using Pillow as `build_mockup.py` and the page
  plan's §9 do. It reads the desktop repository's `resources/` at a given commit and writes:
  - the cards as WebP, wide enough for the largest card on the densest screen (about 400 px; phase
    1 measures it);
  - the portraits and the table's textures as WebP;
  - the fonts (Cinzel Decorative, Belleza, Alegreya Sans) into `res/font`, with their OFL licences;
  - `avatars.json` and `player_names.json`, copied;
  - a manifest that records the desktop commit.
- **The card back** is painted by the desktop client, not loaded from a file. Port it as a Compose
  drawing.
- **Size.** The App Bundle splits the native libraries by ABI and the art by density. Aim for a
  download under about 15 MB.

### 6.6 Languages

- **Android's string resources** (`values/` and `values-ro/`), imported from the desktop's
  `i18n/romanian_whist_desktop_ro_RO.ts` (211 strings) by `tools/import_ts.py`, as the page plan's
  §10 imports them for the page. The new strings (the pages, online play, notifications) are
  added by hand in both languages.
- **Plurals follow Qt's Romanian rule**, ported as a Kotlin function. Android's `<plurals>` follow
  CLDR, which disagrees with Qt's rule on some numbers above 100 (page plan §10), and the reviewed
  translation was written against Qt's.
- **Gender agreement:** port `src/table/PersonText.cpp`.
- **The per-app language.** The main menu's language button calls
  `AppCompatDelegate.setApplicationLocales`. A `locales_config.xml` lists English and Romanian, so
  Android's own settings offer them too.
- **No sentences arrive from outside.** The protocol carries none, and a notification's text is
  written by the app from the push's data.

---

## 7. Android around the game

### 7.1 Orientation and size

- **The activity asks for `sensorLandscape`.** It declares `android:appCategory="game"`, which
  exempts it from Android 16's rule that large screens ignore an app's orientation when it targets
  API 36.
- **It stays resizable**, and split screen and freeform windows are allowed. The window decides
  ([§5.1](#51-choosing-a-layout)): taller than wide brings the rotate page, and under 640 × 360 the
  too-small page. A solo game pauses while either shows.

### 7.2 Edge to edge, immersive, the cutout

- **Edge to edge everywhere**, which Android enforces for apps targeting API 35.
- **During a game in the small layout** (a phone held sideways), the system bars are hidden with
  `WindowInsetsControllerCompat`, and a swipe shows them for a moment. On larger windows they stay,
  as in the mock-up's foldable and tablets.
- **The camera cutout.** The table may run under it, and the controls keep clear of it, using
  `WindowInsets.displayCutout`.

### 7.3 Back

- **At a table, Back opens the pause menu** (solo) or the menu (online), so Back never throws a
  game away. In a sheet, Back closes the sheet. On a page, it goes to the main menu.
- **On the main menu, Back leaves the app.** There is no Quit, and a game in progress waits on the
  main menu.
- **Predictive back:** `enableOnBackInvokedCallback`, and Compose's `PredictiveBackHandler` for
  the sheets.

### 7.4 Settings and identity

- **DataStore** holds:
  - the animation speed;
  - vibrate when it's my turn, and keep the screen on;
  - notifications for online tables;
  - your name, gender and portrait;
  - the server's token (server plan §9).
- **The token is backed up** with the app's data, so a new phone carries on as the same member.
  That is harmless: the token only reclaims a seat.

### 7.5 Links, QR codes and sharing

- **App Links.** `https://<host>/t/<code>` with `autoVerify`; the server serves `assetlinks.json`
  (W5). A link opens Join with the code filled in. On a phone without the app, the same link opens
  the web client.
- **QR codes.**
  - The lobby draws the table's link as a QR code with ZXing's core.
  - Join's "Scan the table's QR code" opens Google's code scanner, which needs no camera
    permission.
  - On a phone without Google Play services, the camera app reads the code and the App Link opens
    the app.
- **Share link** opens Android's share sheet (`Intent.ACTION_SEND`) with the link.

### 7.6 Turn notifications

- **Asked for in context.** The lobby says what notifications are for, and asks for the
  `POST_NOTIFICATIONS` permission only after a tap (the mock-up's `notifyAsk`). The app never asks
  at launch.
- **Two channels:** "Your turn at an online table" (high importance), and "Table news" (low) for
  drops and returns.
- **The notification** is built by the app from the push's data, in the app's language:
  - the table and the trick;
  - what you must do;
  - the time left, as a chronometer counting down to the deadline (`setChronometerCountDown`).
- **Its actions:**
  - **Open** goes straight to the table, with the time left on your turn timer.
  - **Let the computer play** calls the server's `delegate` over HTTPS (W5), from a broadcast
    receiver with `goAsync()`. It needs no WebSocket and no open app.
- **Solo games never notify.** They wait.

### 7.7 Shortcuts, haptics, the screen

- **Launcher shortcuts:** New Game and Join a table always, and Resume while a solo game waits
  (`ShortcutManagerCompat`).
- **A short buzz when your turn comes.** It is a setting, on by default.
- **The screen stays on** during a game (`View.keepScreenOn`). It is a setting, on by default.
- **A splash screen with the logo**, through AndroidX's SplashScreen library, so that Android 8 to
  11 show the same as 12 and later. It stays until the saved solo game, if there is one, has been
  read, so the main menu opens with its Resume card already in place.

---

## 8. Accessibility

- **Touch targets are at least 48 dp**, with at least 8 dp between the bids. In the scaled layout
  they are 48 design dp, so at least 48 dp on the screen.
- **TalkBack:**
  - every seat is labelled with its name, its taken/bid, and whether the player is playing, away
    or replaced (the mock-up's `seatLabel`);
  - every card is labelled as the desktop plan's §20 says: "Queen of spades, playable";
  - each bid is a button, "Bid 3", or "2, not allowed";
  - moves are announced in a polite live region ("Ana plays the queen of hearts"), as the page
    plan's §11 says;
  - a card is a button, so TalkBack's double tap, which is a tap, plays the card it has just read.
- **Colour is never the only cue.**
  - Legal cards are lifted as well as lit.
  - The forbidden bid is struck through.
  - Your turn is marked with an arrow and a ring.
  - The winning card's halo is light, not a hue. It must stay distinct in greyscale; check it with
    the developer option "Simulate color space", set to monochromacy.
- **Text size.** [§5.2](#52-drawing-at-640--360-and-scaling) says how the layouts take it. Check
  130 % and Android's largest, 200 %.
- **Reduced motion:** "Remove animations" counts as the animation speed Off.
- **Keyboard**, for tablets with keyboards and ChromeOS: the desktop plan's §20 keys. Digits bid,
  arrows move the selection, Enter plays, and Esc closes a sheet.
- **Compose's controls carry their roles.** The mock-up's own switches, sliders and tabs did not,
  and its README lists them as left to the app.

---

## 9. Testing

### 9.1 The layouts

`layout/` is pure Kotlin, so it is tested on the JVM, without a device. The tests port the
mock-up's overlap checker, the script that guarded the mock-up through three reviews. They run
for:

- every window from 640 × 360 to 1280 × 800: the mock-up's devices, plus 780 × 360 and 800 × 360;
- every table size, 2 to 6;
- font scales 1, 1.3 and 2.

They assert:

- **No two pieces overlap**, among the seats, the controls, the strips and the hand, with a lifted
  card counted.
- **The side panels stay off the wood.**
- **The bid strip fits its band**, or has dropped its note.
- **The hand shows a third of every card**, and **your plate leaves 31 % of every card** above it.
- **Nothing that takes a tap** lies under the system bars or the camera cutout.
- **Plates keep 4 apart**, or have reached the 0.8 floor, which the test reports.

### 9.2 The protocol

The tests decode every fixture in the server repository's `protocol/fixtures/`, read through the
submodule, with the app's own decoder. A field renamed in the app fails here at once, and one
renamed in the server fails once the submodule moves to that commit (server plan §6.9).

### 9.3 The store and the queue

These run scripted sequences of fixtures, on kotlinx-coroutines-test's virtual time, with Turbine
reading the flows. The four seconds of Undo, a turn timer's minute and the animations' timings then
take no real time, and land on the exact millisecond. They check that:

- snapshots apply in order;
- each event is animated before its snapshot shows;
- the queue catches up without animation when it falls behind;
- a sync replaces everything;
- the hand locks after a play;
- Undo has its four seconds, and they wait while a game is paused.

### 9.4 The core on the phone

The core's game logic is tested in the server repository. Here, instrumented tests on an emulator
check the bridge:

- a scripted solo game runs to the end;
- destroying a game joins its thread;
- a record replays to the same snapshot it was taken at.

They run on Gradle's managed devices ([§11.3](#113-emulators-when-wanted)): on the owner's machine
only when the owner asks ([§10](#10-building-and-running-locally)), and on CI before a release.

### 9.5 The look

- **Roborazzi, on Robolectric's native graphics, renders each screen from fixtures**, with no
  device. It renders at the mock-up's devices (640 × 360, 915 × 412, 829 × 690, 960 × 600,
  1280 × 800, a phone held upright and split screen), at the default and 130 % text.
- **The screens' previews are the screenshot tests.** Each screen has Compose previews at those
  devices and text sizes, fed from fixtures. Roborazzi's preview support turns every preview into a
  screenshot test, so a new screen gets its tests by getting its previews, which Android Studio
  shows too. Tests that need a touch or a timing (a lifted card, a sheet half open) are written by
  hand.
- **Its pictures are committed as references, and CI checks every pull request against them**
  ([§11.2](#112-screenshot-references)). A change to how a screen looks shows up in the pull
  request as a changed picture.
- **The mock-up's pictures of the same screens are the reference** for where things go. Phase 1
  commits a script that takes them, and the pictures, under `docs/android-client-mockup/`. A
  script pairs each of the app's shots with its namesake as
  `compare-<device>-<screen>.png`, app on the left and mock-up on the right, in a git-ignored
  folder.
- **For the shared pieces, the desktop client's pictures are the reference:** its
  `tests/ScreenshotTool.cpp` shots, against the app's desktop layout
  ([§6.1](#61-who-decides-what)).
- **Each visual phase ends by linking these comparisons**, with a line or two on what matches and
  what still differs, as the desktop repository does for its redesign phases.
- **Every difference that remains is one the platform forces or the owner has accepted**, and the
  phase's outcome names it.

### 9.6 End to end

- **Phase 7:** the app on an emulator and two browser pages play a game, with a drop and a return,
  at a local server. The server and the page are built from a `romanian_whist_web` checkout whose
  submodule points at the server commit this repository's submodule points at (its README says how).
  App Links are tested with `adb shell am start` on a table's link.
- **Phase 8:** the turn notification, against a test Firebase project.
- **On a real phone, once per phase from phase 6:** the developer option "Don't keep activities"
  and `adb shell am kill` during a solo game; the game must resume at the same trick.

### 9.7 Accessibility checks

The UI tests run with Android's Accessibility Test Framework checks on: touch targets, contrast and
missing labels. A failure fails the test, so [§8](#8-accessibility) stays true as screens change.

### 9.8 Performance

[§11.6](#116-performance)'s budgets, measured with Macrobenchmark on the reference phone.

### 9.9 State restoration

Compose's `StateRestorationTester` checks [§4.8](#48-what-the-screens-remember) for each screen:
what was typed, chosen, opened or scrolled is still there after the state is saved and restored.
Phase 6's `am kill` test does the same for a whole solo game.

---

## 10. Building and running locally

**The owner's machine rules apply unchanged.** The section "Never freeze the owner's computer" in
the desktop repository's `CLAUDE.md` goes into this repository's `CLAUDE.md`, with their Android
equivalents:

- **Gradle** runs as `nice -n 19 ./gradlew …`, with `org.gradle.workers.max=2` and a capped heap
  (`org.gradle.jvmargs=-Xmx2g`) in `gradle.properties`.
- **The NDK build** uses Ninja, which takes every core unless told otherwise. The app's
  `CMakeLists.txt` sets a job pool of two compiles and one link:
  - `set_property(GLOBAL PROPERTY JOB_POOLS compile=2 link=1)`;
  - `CMAKE_JOB_POOL_COMPILE` and `CMAKE_JOB_POOL_LINK` set to them.
- **One heavy command at a time**, and long jobs in the background.
- **The emulator only when the owner asks**, headless (`-no-window`) for tests and with two cores
  (`-cores 2`). Roborazzi's JVM screenshots are the day-to-day check.

The comment rules in the desktop and engine repositories' `CLAUDE.md` go in too.

**What the owner's machine needs**, to be checked in phase 1 (none of it may be installed yet):

- a JDK, 17 or 21;
- the Android SDK's command-line tools, the platform and build tools;
- an NDK, and the SDK's CMake;
- an x86_64 emulator image.

**CI** runs on GitHub's machines, never on the owner's ([§11.1](#111-continuous-integration)).

**Pull requests:** change a PR's title or description through the REST API, as the other
repositories do. `gh pr edit` fails on the owner's repositories with a "Projects (classic)" error.

---

## 11. CI, releases and the project around the app

### 11.1 Continuous integration

- **GitHub's own Linux runners, and no self-hosted ones** (the owner's call, 2026-10-30). CI never
  runs on the owner's machine, so the machine rules do not bind it, but it keeps fixed worker counts
  so that its runs are predictable.
- **One workflow runs on every pull request and every push to `master`:**
  - **formatting and static analysis:** ktlint and detekt for Kotlin, Android Lint with warnings as
    errors, and the Kotlin compiler's warnings as errors;
  - **the debug and release builds.** The release build runs R8 with resource shrinking, so a
    missing keep rule (for kotlinx.serialization or the JNI bridge) fails on CI, not on a phone;
  - **the JVM tests:** layouts, protocol, store and queue, and the UI flows on Robolectric;
  - **the screenshot check** against the committed references ([§11.2](#112-screenshot-references));
  - **the size check** ([§11.6](#116-performance)) and **the licence check**
    ([§11.8](#118-licences)).
- **What a run leaves behind:**
  - **the debug app**, named after its branch and kept for 30 days. The owner can install a pull
    request's build on a phone straight from GitHub, beside the Play version
    ([§11.10](#1110-build-types));
  - **on a failed screenshot check, Roborazzi's comparison pictures**: the reference, the new
    picture and their difference;
  - **the JVM tests' results, in the pull request's checks.** The one job that writes them gets
    `checks: write`.
- **Caches.** Gradle's caches through the official `gradle/actions/setup-gradle`, and the native
  build's output keyed by the server submodule's commit.
- **The workflows are locked down.** Actions are pinned to commit SHAs, and the workflow token gets
  `contents: read` unless a job needs more.
- **So is where libraries come from.** The build's projects may not add repositories of their own
  (`FAIL_ON_PROJECT_REPOS`), and Google's repository serves only Google's and AndroidX's groups.
- **`master` takes a pull request only when CI is green.** Branch protection, with the workflow as
  a required check, is set by the owner in GitHub's settings; phase 1 asks for it.
- **Dependency updates come as pull requests** from Dependabot, weekly and grouped, for the version
  catalog, the Gradle wrapper and the workflows' actions. Each must pass CI like any other pull
  request.

### 11.2 Screenshot references

- **Roborazzi's reference pictures are committed to git directly, not to Git LFS** (the owner's
  call, 2026-10-30), under `app/src/test/screenshots/`.
- **They are recorded and checked on Linux only**, by Robolectric's native graphics with the app's
  own bundled fonts. CI and the owner's machine then render the same pixels, where a Mac or another
  font would not.
- **A reference changes only on purpose:** in a pull request that means to change how a screen
  looks, in a commit of its own, recorded with Roborazzi's record task. The reviewer sees the old
  and new pictures in the diff.
- **The mock-up's pictures are not CI's references.** They stand beside the app's in the side-by-side
  comparisons of [§9.5](#95-the-look), which a person judges.
- **Size.** A few hundred pictures of tens of kilobytes each. Every re-recording adds to the
  history, which is why references change only on purpose.

### 11.3 Emulators, when wanted

- **Gradle's managed devices** declare two headless emulators in the build: Android 8.0 (the
  oldest, [D3](#14-decisions-with-defaults)) and the newest, both phone-sized and held sideways.
  One Gradle task starts them, runs the instrumented tests ([§9.4](#94-the-core-on-the-phone)) and
  stops them.
- **On the owner's machine** they run only when the owner asks, as the machine rules say.
- **On CI** they run in a workflow started by hand, and in the release workflow. GitHub's Linux
  runners have the hardware acceleration the emulator needs.

### 11.4 Releases

- **Versions come from tags.** A tag `vX.Y.Z` on `master` names the release. `versionName` is
  `X.Y.Z`, and `versionCode` is X × 10 000 + Y × 100 + Z, so it only ever grows. Each release has
  an entry in `CHANGELOG.md`.
- **The tag starts the release workflow**, which:
  - builds the signed App Bundle;
  - uploads it to Google Play's internal testing track, with Gradle Play Publisher, along with R8's
    mapping and the native debug symbols ([§11.7](#117-crash-and-freeze-reports));
  - runs the instrumented tests on the managed devices first, and stops if they fail;
  - attaches the bundle to a GitHub release.
- **Signing.** Google Play holds the app's signing key (Play App Signing). CI holds only the upload
  key, as GitHub secrets in a `release` environment that waits for the owner's approval. The Play
  service account's key is a secret there too. Nothing secret is ever in the repository. If the
  upload key leaks, Google Play can replace it.
- **The Firebase configuration file, `google-services.json`, is committed.** It holds the
  project's public identifiers, not secrets. The server's service-account key (W5) is the secret.
- **Moving a release on** from internal to closed testing, and to production with a staged
  rollout, is the owner's, in the Play Console. A rollout widens only while Android vitals stay
  within [§11.6](#116-performance)'s targets.
- **`assetlinks.json`** (W5) names the app signing certificate's fingerprint, which the Play
  Console shows once the app is set up.

### 11.5 Old app versions and the server

- **The app sends its protocol version in `hello`.** The server accepts the current and the
  previous one (W6, [§3.4](#34-w6-old-app-versions)).
- **An app too old for the server shows an "Update needed" page** instead of the lobby, with
  Google Play's in-app update (the immediate flow). Solo games still work on it.
- **The order of a change to the protocol:** the server learns the new version while keeping the
  old one; the app release that speaks the new one is published; only then may a later deploy drop
  the old one.

### 11.6 Performance

Budgets, measured on the reference phone ([D21](#14-decisions-with-defaults)):

| What | Budget |
|---|---|
| Cold start to the main menu | Under 2 s |
| A trick's animations: a card's flight, the sweep | No dropped frames at the screen's rate |
| Download from Google Play | Under 15 MB |
| A paused solo game | No CPU used: the core's thread waits, it does not poll |
| Crashes, in Android vitals' user-perceived crash rate | Under 0.5 %. Google Play's threshold for bad behaviour is 1.09 % |
| Freezes, in Android vitals' user-perceived ANR rate | Under 0.1 %. Google Play's threshold is 0.47 % |

- **Macrobenchmark** measures the start and a scripted trick's frame times
  (`StartupTimingMetric`, `FrameTimingMetric`). It runs on a real phone, when the owner asks and
  before each release.
- **A Baseline Profile** recorded from the same journeys ships in the app. It makes Compose's first
  frames faster.
- **CI checks the download size** with bundletool's size estimate for a reference phone, and fails
  above the budget.

### 11.7 Crash and freeze reports

- **Google Play's own reports only** (Android vitals): crashes and freezes from players who allow
  their phones to send them. No crash reporting library, and nothing else that sends data
  (the owner's call, 2026-10-30).
- **Each release uploads R8's mapping and the native debug symbols** (`debugSymbolLevel` set to
  `FULL`), so a crash in Kotlin or in the core reads as source lines in the Play Console.
- **The app logs nothing personal**, and its logs never leave the phone.

### 11.8 Licences

- **The app is GPL-3.0.** The About screen links to its source at the release's commit
  ([§4.3](#43-repository-layout)).
- **An open-source licences screen** lists every library and font with its licence text. It is
  generated at build time with AboutLibraries. The fonts (OFL), the engine and `server/core`
  (AGPL-3.0-or-later) are not Gradle dependencies, so they are added to it by hand.
- **CI fails on a dependency whose licence is missing or not on the allowed list**, so a new library
  is a decision, not an accident.

### 11.9 The repository

- **`CLAUDE.md`:** the machine rules and their Android equivalents
  ([§10](#10-building-and-running-locally)), the comment rules, and how to edit a pull request.
- **`README.md`:** what the app is, how to build, run and test it, how to record screenshots, and
  links to this plan and the mock-up.
- **`.editorconfig`:** Kotlin in Kotlin's own style, which ktlint enforces. C++ in `src/main/cpp/`
  in the owner's house style, with Allman braces, as in the desktop client
  ([D26](#14-decisions-with-defaults)).
- **`.gitignore`**, and **a pull request template:** what changed, how it was checked, and the
  comparisons for a visual change.
- **`CHANGELOG.md`**, from the first release.
- **`.claude/commands/`:** the jobs that recur, as commands an agent runs the same way every time.
  They cover building under the machine rules, recording and checking the screenshots, making the
  side-by-side comparisons, and running the managed devices.

### 11.10 Build types

- **Debug** has its own application id (`.debug` on the end) and its own name and icon, so it
  installs beside the Play version and is never mistaken for it. Its server address comes from
  `local.properties` when that names one, such as a local copy of the server at `10.0.2.2`
  from the emulator. Otherwise it is the real server ([D30](#14-decisions-with-defaults)).
- **Release** is built only on CI, signed with the upload key, with R8 and resource shrinking. Its
  server address is fixed at the real server.
- **No product flavours yet.** FCM stays behind one small interface, so a build without it, which
  F-Droid would need ([D17](#14-decisions-with-defaults)), would be a flavour rather than a
  rewrite.

### 11.11 Network and backups

- **The network security configuration allows only HTTPS in a release build.** The debug source
  set has its own configuration, which allows plain connections to the local hosts the debug
  server may be on (`10.0.2.2` and `localhost`), and trusts user-installed certificates for a
  debugging proxy. A release build never contains it.
- **Backups follow explicit rules,** `dataExtractionRules` for Android 12 and later and
  `fullBackupContent` before that. Google's cloud backup and the transfer to a new phone both
  carry the settings, the identity (name, gender, portrait and the server's token) and the solo
  record ([D31](#14-decisions-with-defaults)). Nothing else is stored to back up: the art ships in
  the app.

---

## 12. Phases

Each phase is a branch and a pull request. Its outcome is written under it when it closes: what
was built, what the owner decided, and where the build departed from this plan. Sizes are
relative: S, M, L.

Phases 1–5 need nothing from the server repository. They run on hand-written fixtures in the
protocol's shape (server plan §6.5 and §6.6), replaced by the server repository's own fixtures as
soon as those exist. Phase 6 waits for W2 and W3, phase 7 for W1, W4 and W6, and phase 8 for W5
([§3](#3-phase-0-what-the-other-repositories-provide)).

### Phase 1: skeleton — S

- **Work:**
  - the Gradle project, with one app module and the version catalog;
  - the repository's files: `CLAUDE.md`, `README.md`, `.editorconfig`, `.gitignore` and the pull
    request template ([§11.9](#119-the-repository));
  - CI ([§11.1](#111-continuous-integration)): formatting, static analysis, lint, both builds, the
    JVM tests, the screenshot check, the size and licence checks; Dependabot;
  - Roborazzi and its preview support, with the first references: the rotate and too-small pages
    ([§11.2](#112-screenshot-references));
  - the build types, the network security configuration and the backup rules
    ([§11.10](#1110-build-types), [§11.11](#1111-network-and-backups));
  - the splash screen;
  - the agent commands ([§11.9](#119-the-repository));
  - the hand-written fixtures, under `app/src/test/resources/fixtures/`;
  - `tools/import_assets.py`, and the imported art, fonts and catalogues;
  - the theme: colours, fonts and panels from the desktop client's `Theme.cpp` and `Panel.cpp`,
    dark only and without dynamic colour ([§4.2](#42-technology));
  - a script that takes the mock-up's pictures of every screen on every device, and the pictures;
  - one activity, landscape, edge to edge and immersive on phones, with the rotate and too-small
    pages.
- **Done when:**
  - it builds and tests under the machine rules, on the owner's machine and on CI;
  - CI is green on this phase's pull request, and `master` requires it (the owner sets this);
  - the debug app from this phase's pull request installs on a phone from GitHub;
  - on a phone, the app shows the rotate page held upright, and the too-small page in a small
    split-screen window.

### Phase 2: the window and the layouts — M

- **Work:**
  - `window/`: the layout choice, the scaled density and the text-size rule
    ([§5.1](#51-choosing-a-layout), [§5.2](#52-drawing-at-640--360-and-scaling));
  - `layout/`: the scaled table ([§5.3](#53-the-scaled-table)) and the desktop layout
    ([§5.4](#54-the-desktop-layout)), ported from the mock-up's numbers and the desktop's
    directions and table space.
- **Done when:**
  - [§9.1](#91-the-layouts)'s tests pass for every window, table size and font scale;
  - a debug screen draws each layout's boxes in outline at every device size, and they match the
    mock-up's pictures.

### Phase 3: the table, drawn — L

- **Work**, still and from fixtures:
  - the table top: wood, felt, gold circle and logo;
  - the racks (projective), the played cards, the lead mark and the winning card's halo;
  - the plates and your plate, and the hand: fan, lift and dimming;
  - the round chip, the side panels and the corner buttons;
  - the desk's plaques and corner panels;
  - the bid strip, the line above your hand, notices and the offline banner;
  - previews of each, at the mock-up's devices and text sizes, which are the screenshot tests
    ([§9.5](#95-the-look)).
- **Done when:**
  - the comparisons are linked, at every device size:
    - with the mock-up's table screens (bidding, your turn, 2 to 6 players, offline, a player
      drops);
    - with the desktop's `table-*` and `hand-*` shots, for the shared pieces;
  - every difference is named;
  - the owner approves.

### Phase 4: play — M

- **Work:**
  - the store and the playback queue ([§4.5](#45-the-store-and-the-playback-queue)), on scripted
    fixture sequences, tested on virtual time ([§9.3](#93-the-store-and-the-queue));
  - motion ([§6.3](#63-motion-and-touch));
  - the hand's gestures: the tap, a finger that slides off, the flick, the lock, primary pointers
    only, refused cards;
  - bidding with Undo;
  - the turn timer's ring;
  - the animation speed, and reduced motion.
- **Done when:**
  - a scripted round plays out on screen from fixtures, with every animation, in each layout;
  - the gesture tests pass, and no sequence of touches plays two cards.

### Phase 5: sheets and pages — L

- **Work:**
  - the main menu, with the resume card and the first-launch state;
  - New Game, and Join with its four states;
  - the lobby: the page, and the desk's round table, both with the turn-notification panel;
  - the pause menu, settings, rules and the language;
  - the scoreboard's side sheet (Scores, History, Last trick), the end of a round and the final
    results, all from the store;
  - the sheet stack and Back ([§7.3](#73-back));
  - the desk's centred dialogs;
  - Material 3's controls;
  - what the screens remember ([§4.8](#48-what-the-screens-remember)).
- **Done when:**
  - the comparisons with the mock-up's pages and sheets are linked;
  - Back does what [§7.3](#73-back) says on every screen;
  - [§9.9](#99-state-restoration)'s tests pass for every page and sheet;
  - the owner approves.

### Phase 6: solo on the phone — M (needs W2 and W3)

- **Work:**
  - the NDK build of the core and the engine;
  - the JNI bridge and `LocalLink`;
  - New Game to a local game, and watching computer players;
  - pause, from the menu and in the background;
  - the solo record, and resuming after the app is killed
    ([§4.6](#46-a-solo-game-survives-the-app-being-killed)).
- **Done when:**
  - a whole solo game is played with the network off, on the reference phone;
  - the app killed mid-trick resumes at the same trick;
  - Reckoner Gamma and Delta's decision times on the reference phone are written into the
    outcome.

### Phase 7: online tables — L (needs W1, W4 and W6)

- **Work:**
  - `RemoteLink`: `hello`, the token, `sync` and reconnection;
  - the "Update needed" page and the in-app update ([§11.5](#115-old-app-versions-and-the-server));
  - creating and joining tables, and the lobby;
  - App Links, QR codes and the share sheet;
  - presence, drops and returns, the turn timer, the round hold and the offline banner;
  - going to the background and coming back.
- **Done when:**
  - two phones and a browser finish a game at the deployed server;
  - an app speaking an older protocol than the server accepts shows "Update needed";
  - a phone sent to the background mid-game and brought back carries on;
  - a link and a QR code each open Join with the code filled in.

### Phase 8: notifications and the system's pieces — M (needs W5)

- **Work:**
  - FCM; the permission, asked in the lobby; the channels;
  - the turn notification, with its countdown and actions;
  - launcher shortcuts, the buzz, keeping the screen on;
  - the per-app language.
- **Done when:**
  - a phone in the background gets the turn notification, and Open goes to the table with the
    time left;
  - Let the computer play makes that move;
  - the shortcuts work.

### Phase 9: Romanian and accessibility — M

- **Work:**
  - the imported translations, and the new strings in Romanian;
  - Qt's plural rule and gender agreement;
  - TalkBack's labels, the live region and custom actions;
  - the keyboard;
  - text sizes up to 200 %.
- **Done when:**
  - the owner has reviewed the Romanian;
  - a game can be played with TalkBack alone, and with a keyboard alone;
  - [§9.1](#91-the-layouts)'s tests pass at 200 % text.

### Phase 10: release — M

- **Work:**
  - the Play Console listing, and Play App Signing;
  - the release workflow ([§11.4](#114-releases)): versions from tags, the signed App Bundle, the
    upload key in a protected environment, Gradle Play Publisher, R8's mapping and the native
    symbols;
  - the managed devices on CI ([§11.3](#113-emulators-when-wanted));
  - Macrobenchmark, the Baseline Profile, and [§11.6](#116-performance)'s budgets and vitals
    targets;
  - the privacy policy and the data safety form: no accounts, a display name, the FCM token, and no
    data collected beyond Google Play's own reports;
  - the About screen's link to the source, and the open-source licences screen
    ([§11.8](#118-licences));
  - internal testing, then closed testing, and the pre-launch report.
- **Done when:**
  - a tag on `master` puts a signed bundle on the internal testing track, through CI alone;
  - the budgets are met on the reference phone;
  - the app is on the closed testing track, and the pre-launch report has no crashes.

---

## 13. Risks

| Risk | What keeps it small |
|---|---|
| The server and its protocol are not built yet | Phases 1–5 need nothing from them. Fixtures in the protocol's shape stand in, and [§3](#3-phase-0-what-the-other-repositories-provide) says what blocks what |
| The core stops building for Android as the server repository changes | `server/core` is Drogon-free by design (server plan §4.3). An NDK build in the server repository's CI catches a regression where it is made |
| Android kills a solo game | Records and replay ([§4.6](#46-a-solo-game-survives-the-app-being-killed)), tested with `am kill` from phase 6 on |
| Reckoners think slowly on old phones | Measured in phase 6. The strategy list can say which players think longest ([D21](#14-decisions-with-defaults)) |
| An overlap at a size nobody tried | [§9.1](#91-the-layouts)'s tests over every window, table size and font scale, as the mock-up's checker did |
| The scaled density surprises Compose (text rendering, touch slop, ripples) | Phase 2's debug screen shows it early. The fallback is `graphicsLayer` scaling for the table alone |
| Turn notifications arrive late or never (Doze, makers' battery savers) | High-priority FCM data messages. The server's grace period and the computer player are the safety net: a missed notification costs a move, not the game |
| Phone connections drop more than computers' | The server plan's grace period. Phase 7 measures how often switching apps trips it ([D13](#14-decisions-with-defaults)) |
| The mock-up's approximations ported as if they were final | [§6.1](#61-who-decides-what)'s rule, and [§6.4](#64-from-the-mock-ups-script)'s last column |
| The look takes longer than planned | Phases 3 and 5 are sized L. Comparisons close every visual phase |
| An old app meets a newer server | The server accepts the previous protocol version too (W6), and the app asks to be updated past that ([§11.5](#115-old-app-versions-and-the-server)) |
| Screenshots differ between machines, and the check fails for no reason | References are recorded and checked on Linux only, with the app's own fonts ([§11.2](#112-screenshot-references)) |
| The repository grows with every re-recorded screenshot | References change only on purpose, in commits of their own. Git LFS was considered and declined (D24) |
| The upload key leaks | It lives only in a protected GitHub environment. Google Play holds the signing key and can replace the upload key |
| A dependency update breaks the app | Dependabot's pull requests pass CI before they merge |
| A crash nobody can read | R8's mapping and the native symbols go up with every release ([§11.7](#117-crash-and-freeze-reports)) |
| A debug-only allowance reaches a release build | Plain connections and the configurable server address live in the debug source set and build type only ([§11.10](#1110-build-types), [§11.11](#1111-network-and-backups)) |

---

## 14. Decisions, with defaults

The plan assumes each default until the owner decides otherwise.

| # | Question | Default |
|---|---|---|
| D1 | Native, or the web page in a Trusted Web Activity? | Native: Kotlin and Jetpack Compose. It is the only way to offline solo games, notifications from the server, and the system's pieces. A Trusted Web Activity would also need the web page to gain the mock-up's layouts |
| D2 | Where do solo games run? | On the phone, in the server repository's `server/core` built with the NDK. The server is for online tables |
| D3 | The oldest Android? | 8.0 (`minSdk` 26). Older phones are few, and older versions lack pieces this plan uses, such as notification channels |
| D4 | Turn notifications: push, or a foreground service? | Push (FCM), which needs the server's W5 |
| D5 | Held upright? | **Decided by the owner, 2026-10-30:** the app asks to be turned |
| D6 | The smallest window? | **Decided by the owner, 2026-10-30:** 640 × 360 dp. Below it, the app asks for a bigger window |
| D7 | How does the layout grow? | **Decided by the owner, 2026-10-30:** one design, scaled. The scoreboard and the trick's details wait behind the round chip below 1100 × 740 dp, and the desktop layout takes over from there. Large text counts as a smaller window for that choice |
| D8 | Wide phones? | **Decided by the owner, 2026-10-30:** the trick's details and the scores sit beside the table, and the hand spreads wider |
| D9 | Your own plate? | **Decided by the owner, 2026-10-30:** centred over the foot of your hand, with at least 30 % of every card showing above it |
| D10 | The winning card? | **Decided by the owner, 2026-10-30:** a stronger glow, and no star |
| D11 | Connection notices cover the top plates on phones for five seconds | Keep them at the top, where the mock-up has them. The other place is above your hand, where the line about your move already is |
| D12 | "Let the computer play" on the turn notification? | Yes, which needs the server's `delegate` (W5) |
| D13 | The grace period for phones? | The server's 30 s (server plan D8). Phase 7 measures whether switching apps trips it too often |
| D14 | Reading QR codes | Google's code scanner, which needs no camera permission. Without Play services, the camera app and the App Link |
| D15 | Screenshot tests | Roborazzi on Robolectric's native graphics |
| D16 | The application id | `io.github.conectionist.romanianwhist`. Once published, it cannot change |
| D17 | Where is the app published? | Google Play only. F-Droid would need a build without FCM, so later, if wanted |
| D18 | A bid's Undo with a turn timer | The four seconds, except when less than six seconds are left; then the bid goes at once |
| D19 | Playing a card | **Decided by the owner, 2026-12-26:** one tap, as on the desktop and in the web app. By default a flick upwards plays it too, and there is no setting for two taps |
| D20 | Languages | English and Romanian, as Android's per-app language |
| D21 | The reference phone | The slowest phone at hand with a 360 dp short side and Android 8 or later. Phase 6 measures the Reckoners on it |
| D22 | Crash reports | **Decided by the owner, 2026-10-30:** Google Play's own reports only |
| D23 | Where CI runs | **Decided by the owner, 2026-10-30:** GitHub's own runners, no self-hosted ones |
| D24 | Where the screenshot references live | **Decided by the owner, 2026-10-30:** in git directly, not Git LFS |
| D25 | Dependency updates | Dependabot, weekly and grouped |
| D26 | Code style | Kotlin in Kotlin's own style, enforced by ktlint. C++ in the owner's house style, with Allman braces, as in the desktop client |
| D27 | Versions | Tags `vX.Y.Z` on `master`. `versionCode` = X × 10 000 + Y × 100 + Z |
| D28 | Performance budgets | [§11.6](#116-performance)'s: start under 2 s, no dropped frames in a trick, a download under 15 MB |
| D29 | The licences screen | AboutLibraries, with a licence check on CI |
| D30 | The debug build's server | The real server, unless `local.properties` names another, such as a local copy at `10.0.2.2` |
| D31 | What is backed up | The settings, the identity and the solo record, to Google's backup and to a new phone |
| D32 | Crash and freeze targets | [§11.6](#116-performance)'s: crashes under 0.5 % and freezes under 0.1 %, in Android vitals. A rollout widens only within them |

---

## 15. References

**This repository**

- `docs/android-client-mockup/`: the mock-up, its `README.md`, and `source/mockup.js`, whose
  numbers [§5](#5-the-window-and-the-layouts) uses.

**The server** (`romanian_whist_server`)

- `docs/server-plan.md`:
  - §4.1, §4.3 and §4.4: the server, `server/core` and its objects;
  - §5: drops and replacement;
  - §6: the protocol;
  - §7: tables and players;
  - §9: security and fairness;
  - phase 11: records and replay.
- Once built: `protocol/PROTOCOL.md`, `protocol/fixtures/` and `server/core/`.

**The page** (`romanian_whist_web`)

- `docs/page-plan.md`:
  - §2: who decides the look;
  - §5 and §6: the playback queue, and rendering;
  - §9 and §10: assets and languages;
  - §11: keyboard, screen readers and touch;
  - phase 10: the core in another runtime.

**The desktop client** (`romanian_whist_desktop`)

- `docs/ui-redesign/IMPLEMENTATION_PLAN.md`: every decision about the look, phase by phase.
- `docs/QT_CLIENT_PLAN_proposal1.md`: §18 (colour is never the only cue) and §20 (keyboard and
  accessible names).
- [§6.4](#64-from-the-mock-ups-script)'s last column, for the code behind each shared piece.
- `src/paint/Theme.cpp`, `Panel.cpp`, `Fonts.cpp` and `CardRenderer.cpp`: colours, panels, fonts
  and the card back.
- `src/table/PersonText.cpp`: sentences about people, with Romanian agreement.
- `i18n/romanian_whist_desktop_ro_RO.ts`, `resources/`: strings and art.
- `tests/ScreenshotTool.cpp`: the pictures to compare the shared pieces against.

**The engine** (`romanian_whist_engine`)

- `README.md`: "Round types and who may see a hand", and "Threading, stopping, and failure".
- `docs/STRATEGIES.md`: what each computer player costs.

**Android**

- [Android 16 behaviour changes](https://developer.android.com/about/versions/16/behavior-changes-16):
  orientation and resizability on large screens, and the exemption for games.
- [Insets in Compose](https://developer.android.com/develop/ui/compose/layouts/insets) and
  [immersive mode](https://developer.android.com/develop/ui/views/layout/immersive).
- [Predictive back](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture).
- [App Links](https://developer.android.com/training/app-links).
- [Notification permission](https://developer.android.com/develop/ui/views/notifications/notification-permission).
- [Per-app language preferences](https://developer.android.com/guide/topics/resources/app-languages).
- [CMake in the NDK](https://developer.android.com/ndk/guides/cmake).
- [Google code scanner](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner).
- [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging).
- [Roborazzi](https://github.com/takahirom/roborazzi).
- Material 3: [side sheets](https://m3.material.io/components/side-sheets) and
  [bottom sheets](https://m3.material.io/components/bottom-sheets).
