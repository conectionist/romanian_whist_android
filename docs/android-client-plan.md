# Romanian Whist on Android: implementation plan

> **Status: being built, part by part. First written on 2026-10-30, brought up to date on 2026-12-27
> and added to on 2026-12-28. Each part's outcome is written under it in
> [section 12](#12-phases).**
>
> The plan is for this repository, `romanian_whist_android`. The app is the second client, after the
> web app, of the server and protocol in
> [`romanian_whist_server`](https://github.com/conectionist/romanian_whist_server). That server is
> live at `online.ewhist.ro`, and so is the web app.
>
> **What the update changed.** The web app now decides how the game looks on a small screen, where
> this plan used to follow a mock-up of its own. The features the desktop client and the web app
> gained since October are in, and what the server has built is no longer waited for. The owner's
> answers of 2026-12-27 are in [section 14](#14-decisions-with-defaults), D33 to D37.
>
> **What 2026-12-28 added.** Most phases are cut into parts, and the four things the server still
> has to build have issues in its repository ([section 3](#3-what-the-other-repositories-provide)).
> The licence gets a permission for Google's closed libraries ([§11.8](#118-licences)), and the
> owner made the repository public ([§11.9](#119-the-repository)).
> What the owner's other projects learned the hard way is collected in
> [`PROJECT_LESSONS.md`](https://github.com/conectionist/good_practices/blob/master/PROJECT_LESSONS.md).
> What applies here was taken from it, most of it in sections [9](#9-testing),
> [11](#11-ci-releases-and-the-project-around-the-app) and [12](#12-phases).

This plan is for whoever builds it: the owner, or an agent picking the work up cold. It says what to
build, which existing code each part comes from, in what order, and how to tell each phase is done.
Decisions are collected in [section 14](#14-decisions-with-defaults). Those the owner has made say
so; each of the others has the default this plan assumes until the owner decides otherwise. When a
phase, or a part of one, is finished, its outcome is written under it, as the other repositories'
plans do.

**Read first, in this order**

1. This file, once, top to bottom.
2. **The web app on a phone.** Open [online.ewhist.ro](https://online.ewhist.ro) on a phone held
   sideways, in full screen, and on a tablet if there is one. Play a solo game and the tutorial, and
   open every sheet. **This is the target for how the app looks**: what is on the table, what waits
   behind a tab or a button, what each sheet holds, and the words.
   [§2.4](#24-where-android-does-it-its-own-way) lists where the app does something else on purpose.
3. The web app's design for small screens, issue
   [#49](https://github.com/conectionist/romanian_whist_web/issues/49) of `romanian_whist_web`. It
   says why each piece is as it is. The app has its steps 3 (compact) and 4 (phone), and not its
   steps 1 and 2. Its pictures show an older phone's table. Where the issue and the web app's code
   differ, the code is right.
4. The web app's plan,
   [`docs/page-plan.md`](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md):
   [§5](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md#5-the-playback-queue)
   (the playback queue),
   [§10](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md#10-languages)
   (languages),
   [§11](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md#11-keyboard-screen-readers-touch-and-small-screens)
   (touch and small screens) and [the
   tutorial](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md#the-tutorial--m).
5. The protocol,
   [`protocol/PROTOCOL.md`](https://github.com/conectionist/romanian_whist_server/blob/master/protocol/PROTOCOL.md)
   in `romanian_whist_server`, whole. The app speaks it to the server for online tables, and to the
   same core, built for the phone, for solo games. Then [the server
   plan](https://github.com/conectionist/romanian_whist_server/blob/master/docs/server-plan.md)'s
   §4.1 and §4.3 (one server for both modes, and the `server/core` it is built on) and §5 (drops and
   replacement).
6. The desktop client, for the look of the pieces all three clients share: the cards, the wood, the
   colours. [§6.1](#61-who-decides-what) says what it decides.

`docs/android-client-mockup/` holds the mock-up this plan first followed. It is out of date, and
only four pieces of it still count ([§6.1](#61-who-decides-what)).

---

## Contents

1. [Summary](#1-summary)
2. [What is being built](#2-what-is-being-built)
3. [What the other repositories provide](#3-what-the-other-repositories-provide)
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

**What.** Romanian Whist on Android phones and tablets, held sideways, in two modes and a lesson:

- **Solo:** you against computer players, on the phone, with no connection needed. Everything the
  desktop client's New Game offers.
- **Online:** the server's tables. Create a table and share its link or QR code, or join one. They
  are the tables the web app plays at, so a phone and a browser can share one.
- **The tutorial:** the lesson the desktop client and the web app have, 45 steps through one round
  at the real table, with no connection needed.

**How.** A native app, in Kotlin with Jetpack Compose. It speaks the server's protocol (JSON
snapshots, events and prompts) and nothing else. The messages come from one of three sources:

- a WebSocket to the server, for online tables;
- a JNI bridge to the server repository's `server/core`, built with the NDK and run on the phone,
  for solo games;
- the tutorial's script.

The screens cannot tell the three apart. The app applies no rule of the game: what it may show, and
what the player may do, come from the messages.

**Seven rules.** Each later section works out one of these.

1. **One protocol, three sources.** The screens read the protocol's messages and nothing else
   ([§4.1](#41-one-protocol-three-sources)).
2. **Events animate; snapshots are the truth.** Each message carries the whole state after its
   event. The app animates the event, then shows the state
   ([§4.5](#45-the-store-and-the-playback-queue)).
3. **Two tables, both the web app's.** A phone gets the phone's table: one design, drawn at 640 ×
   360 and scaled whole. A tablet gets the compact table, laid out piece by piece for its window.
   There is no third ([§5](#5-the-window-and-the-layouts)).
4. **The table first.** What a player needs all the time (the table, the cards played to it, their
   hand, the other players with their taken/bid, the trump, what to do now) stays on screen. The
   trick panel and the scores are open where they cover nothing, and behind a tab where they would.
5. **The web app decides how it looks; Android decides how it behaves as an app**
   ([§6.1](#61-who-decides-what), [§2.4](#24-where-android-does-it-its-own-way)).
6. **The web app's layout code is ported, not imitated.** Its geometry is plain functions with no
   browser in them, and the port is checked against the numbers those functions give
   ([§9.1](#91-the-layouts)).
7. **A solo game survives the app being killed.** Android ends background apps without warning, so a
   solo game is recorded move by move and replayed on return
   ([§4.6](#46-a-solo-game-survives-the-app-being-killed)).

**Order of work.** First the skeleton, the two layouts and the drawn table (phases 1 to 3). Then
play, up to a whole solo game against the live server (phase 4), then the menus and sheets (phase 5)
and online tables (phase 6). Solo games move onto the phone once the server repository has made its
core ready for that (phase 7). The tutorial (phase 8), notifications (phase 9), accessibility (phase 10)
and the release (phase 11) follow. [Section 12](#12-phases) has the phases.

---

## 2. What is being built

### 2.1 From the desktop client and the web app

| The desktop client and the web app | Android |
|---|---|
| 2 to 6 seats, the nine computer players | Same, solo and online |
| Play, or watch computer players | Solo: both. Online: everyone plays, as in the web app |
| 1-8-1 and 8-1-8; Forehead and Hidden rounds | Same |
| Rules enforced: illegal cards dimmed, the forbidden bid struck through | Same, from the prompt |
| The trump in its tray on the felt, the others' cards in racks, the played cards turned to their players, the lead mark | Same |
| The trick panel and the scores, each behind a tab where there is no room | Same, as the web app has them on small screens ([§5.3](#53-the-phones-table), [§5.4](#54-the-compact-table)) |
| The notice that opens a Forehead round and holds the bids until OK | Same ([§4.5](#45-the-store-and-the-playback-queue)) |
| New Game that opens small, with More options and, inside it, Technical options | Same, and what was last set is kept |
| Round results with one Result column; the round history as bid, taken, score; the last trick; final results | Same |
| The score race, from the final results | Same |
| Rules: at a glance, and the full rules | Same |
| The tutorial | Same, on both tables ([§4.9](#49-the-tutorial)) |
| Bot speed, "Wait for me after each round" | Same. Online, the wait is the server's round hold |
| Card animations, Off to Slow | Same. Android's "Remove animations" counts as Off |
| Pause | Solo only |
| Fixed deals (a seed) | Solo only, as in the web app |
| English and Romanian | Same, as Android's per-app language |
| Online tables: mixed seats, replacement, the turn timer, coming back | The web app's, through the same server |
| "Are you still there?", the notice that the server is about to restart, and what a full server answers | Same, at an online table |

### 2.2 New for Android

- **Solo with no connection** ([§4.4](#44-solo-on-the-phone)). A solo game waits on the main menu
  when the app is closed, and survives Android killing it
  ([§4.6](#46-a-solo-game-survives-the-app-being-killed)).
- **Turn notifications** for an online table while the app is in the background, with the time left,
  Open, and Let the computer play ([§7.6](#76-turn-notifications)).
- **App Links and QR codes.** A table's link opens the app at the table; people in the same room
  join by scanning the host's QR code ([§7.5](#75-links-qr-codes-and-sharing)).
- **The share sheet, launcher shortcuts, and the screen kept on** during a game
  ([§7](#7-android-around-the-game)).
- **A flick upwards plays a card**, beside the tap ([§6.3](#63-motion-and-touch)).
- **A short buzz when your turn comes** ([§7.7](#77-shortcuts-haptics-the-screen)).

### 2.3 Not in the first version

- **The game timer**, which the desktop client has in its menu bar since 2.8.0. Neither small table
  has a menu bar, so it would need a place first ([D34](#14-decisions-with-defaults)).
- **Telling a player that they have become the host.** The web app does not do it yet, and how is
  still open there ([#68](https://github.com/conectionist/romanian_whist_web/issues/68)). The app
  follows.
- **The desktop client's table and its menu bar**, at any size ([D33](#14-decisions-with-defaults)).
- **A layout for playing with the phone held upright** ([D5](#14-decisions-with-defaults)).
- **Accounts, a public list of tables, spectators at others' tables, chat and rankings**, as in the
  web app.
- **Wear OS, Android TV and an iPhone app.** ChromeOS runs the app in a window, which the layouts
  handle.
- **Distribution outside Google Play** ([D17](#14-decisions-with-defaults)).

### 2.4 Where Android does it its own way

The web app's design is the starting point, but some of it exists only because a browser forces it,
and some of it Android has a better-known way for. In these places the app follows Android, on
purpose:

| In the web app, on a phone | In the Android app | Why |
|---|---|---|
| "Full screen" and "Bigger table" buttons | None. The table is immersive from the start ([§7.2](#72-edge-to-edge-immersive-the-cutout)) | They exist only to get rid of the browser's bars |
| A hint to turn the phone | The app asks Android for landscape. The hint is left only for windows Android makes upright ([§7.1](#71-orientation-and-size)) | An app can ask, a browser mostly cannot |
| A language dialog at first launch, and a flag on the main menu | The phone's own language, changed in the app's Settings or in Android's ([§6.6](#66-languages)) | It is what every Android app does |
| Settings as a bottom sheet with three rows | A Settings screen, which also holds the language, vibration, the screen, notifications and About ([§7.4](#74-settings-and-identity)) | There is more to set, and players look for it there |
| The menu button opens the menu list | It does, and Back opens the same list. Back also closes sheets ([§7.3](#73-back)) | Back must do something sensible everywhere, and never lose a game |
| A button that copies the table's link | The share sheet, a QR code, and App Links ([§7.5](#75-links-qr-codes-and-sharing)) | It is how links travel between phones |
| Drop-down lists, tick boxes and hover tips drawn by the web app | Material 3's menus, switches and sliders, themed; a long press names an icon button | They bring touch, focus and TalkBack with them |
| Touch targets of 44 px | At least 48 dp ([§5.2](#52-drawing-and-scaling)) | It is Android's minimum |
| Notices at the top of the window, everywhere | The same at the table. In the menus and the lobby, a snackbar at the bottom | At the table a snackbar would cover your hand |
| "This page is out of date. Reload it." | "Update needed", with Google Play's in-app update ([§11.5](#115-old-app-versions-and-the-server)) | An app cannot reload itself |
| "Forget this browser", and links to the source at the foot of the main menu | Android's own "Clear storage"; About, the source and the licences are in Settings | They are where Android users expect them |
| The last New Game kept once for each language | Kept once | The app is in one language at a time |

**Kept as the web app has them**, though Android has habits of its own here: one tap plays a card,
with no question asked; the hand rests for a moment after a press; the arrow tabs that open and
close the panels; the round chip that opens the scores; and which sheet comes from the side, from
the bottom or as a whole page. The owner has tuned these on a phone, and they suit the game better
than a stock pattern would.

When something comes up that this table does not cover, ask which it is: something the browser
forced (leave it out), something Android has one well-known way for (do that), or the game's own
design (follow the web app). If it is still unclear, ask the owner.

---

## 3. What the other repositories provide

The app needs seven things it does not build itself. When this plan was first written none of them
existed. As of 2026-12-27:

| # | What | State | What is left | Needed by |
|---|---|---|---|---|
| W1 | The protocol: `PROTOCOL.md`, its fixtures and catalogues | **Done.** Version 2, with 33 sample messages in `protocol/fixtures/` and 9 table states in `protocol/look/` | Nothing | Part 1b |
| W2 | `server/core` on the phone | **Partly.** It has no Drogon in it, and the two seams a phone needs | A C API and an NDK build ([§3.1](#31-w2-the-core-on-the-phone), [#37](https://github.com/conectionist/romanian_whist_server/issues/37)) | Part 7a |
| W3 | Game records and replay in `server/core` | **Not started.** The server plan has it as its optional phase 11 | All of it ([§3.2](#32-w3-records-and-replay), [#38](https://github.com/conectionist/romanian_whist_server/issues/38)) | Part 7b |
| W4 | The server deployed, with online tables, drops and replacement | **Done.** 1.1.1 is live at `online.ewhist.ro` | Nothing | Part 4a |
| W5 | The server's Android pieces: push, `delegate`, `appState` and `assetlinks.json` | **Not started**, and not in the server plan | All of it ([§3.3](#33-w5-what-the-server-adds-for-android), [#39](https://github.com/conectionist/romanian_whist_server/issues/39)). `assetlinks.json` is not in that issue | Part 9b; `assetlinks.json` in part 11a |
| W6 | The server accepts the previous protocol version as well as its current one | **Not started.** Any other version is refused | The rule and its tests ([§3.4](#34-w6-old-app-versions), [#40](https://github.com/conectionist/romanian_whist_server/issues/40)) | Part 11b, the first public release, and every protocol change after it |
| W7 | A permission, in the licences of the engine and the server, to combine them with Google's closed libraries | **Not started** | A paragraph in each repository ([§11.8](#118-licences)) | Part 7a |

W2, W3, W5 and W6 are work in the server repository, each with an issue, a branch and a pull request
of its own there. `assetlinks.json` belongs in the web repository, where it has no issue yet, and W7
is the owner's to add in two repositories. Phases 1 to 6, 8 and 10, and part 9a, wait for none of
them.

### 3.1 W2: the core on the phone

The server keeps its game logic in `server/core`, a library (`whist_session`) that never links
Drogon, the web server around it. It meets the outside at two places, which are what a phone has to
supply:

- **A connection** (`Connection.h`): `post`, `close` and `abort`. On the phone, `post` hands the
  message to a callback.
- **A way to wait** (`Wait.h`): `waitUntil`, on a condition variable. The server's own works on a
  phone as it is, because a phone has threads.

What the server repository still has to add:

- **A C API**, so that the JNI bridge is the only C++ this repository writes. For example:

  ```c
  typedef void (*whist_send)(void* context, const char* json, size_t length);

  whist_local* whist_local_create(whist_send send, void* context);
  void whist_local_receive(whist_local* game, const char* json, size_t length);
  void whist_local_destroy(whist_local* game);   // stops the game and joins its thread
  ```

- **An NDK build**, for `arm64-v8a`, `armeabi-v7a` and `x86_64` (the emulator), in that repository's
  CI, so that the core keeps building for Android ([§13](#13-risks)). It has to settle:
  - **jsoncpp**, which the core finds with `find_package`. The server has it from its system's
    packages. The NDK has no packages, so it is built from source. `utf8proc` is a submodule
    already;
  - **`std::jthread`**, which `GameRun` runs the game on. LLVM's C++ library had it behind a flag
    for a long time. Check it with the NDK chosen for part 7a. If it is not there, the fix belongs
    in the core;
  - **16 KB memory pages**, which Google Play requires of native code. NDK r28 and later align for
    them by themselves.
- **The options a phone starts the core with.** The server's limits guard it against strangers, and
  on a phone there are none: no cap on games, no "Are you still there?" (`stillHereAfter` is 0 by
  default, which is never), and no closing of an idle game, which happens only when `Service::reap`
  is called.

The core's tests stay in the server repository. This repository tests the bridge
([§9.4](#94-the-core-on-the-phone)).

### 3.2 W3: records and replay

The server plan's [phase
11](https://github.com/conectionist/romanian_whist_server/blob/master/docs/server-plan.md#phase-11-optional-game-records-and-recovery--m)
logs each game's seed and every decision, and rebuilds a game by replaying them with the observers
silenced. Computer players rebuild their memory by watching the replay. It is optional there and
needed here: it is how a solo game outlives the app
([§4.6](#46-a-solo-game-survives-the-app-being-killed)). The core hands the record to the app as it
grows, and takes it back to resume. For example, a `record` message after each decision, and
`resumeSolo {record}` from the app.

A record is replayed by the app version that is installed, which may be newer than the one that
wrote it. A computer player that has changed since would decide differently, so the replay must feed
the recorded decisions back and never ask the players again. A record also carries the engine's
version, and the core says so when it cannot replay one.

### 3.3 W5: what the server adds for Android

- **`appState {foreground}`**, from the app when it goes to the background and comes back.
- **`registerPush {token}`**, from the app, with its Firebase Cloud Messaging (FCM) token. The
  server keeps it with the member, for as long as the member is at the table.
- **A push when the server waits on a member who is in the background or away:** for a prompt, and
  for "Are you still there?". It is an FCM data message with the table's code, the trick and the
  deadline. It carries no sentences, as the rest of the protocol does not: the app writes the text
  in its own language.
- **How long a phone in the background keeps its seat.** Today a connection that says nothing for 30
  s is closed, and 30 s later a computer player has the seat. Android stops an app soon after it
  leaves the screen, so a player who is away for more than about a minute loses their seat until
  they come back. A push gives them a way to answer, so the server should give them the time for it:
  for a member who is in the background and has a push token, their turn timer decides, and not the
  grace period ([D13](#14-decisions-with-defaults)).
- **`delegate {prompt}`**: the seat's computer player makes this one move. The server's stand-in can
  already do it. It is offered over HTTPS too, as `POST /t/<code>/delegate` with the member's token,
  because the notification's button has no WebSocket open ([§7.6](#76-turn-notifications)).
- **`/.well-known/assetlinks.json`**, naming the app and its signing certificate, so that
  `https://online.ewhist.ro/t/<code>` opens the app ([§7.5](#75-links-qr-codes-and-sharing)). The
  web app's image serves that address, from `deploy/Caddyfile` in `romanian_whist_web`, so this file
  belongs in the web repository. The same file sends only `/ws`, `/version` and `/health` on to the
  server: `delegate`'s address has to be added to it.
- **A Firebase project and its service-account key** on the server. The key is a secret, kept out of
  every repository.

New message types and fields need a new protocol version only if a client that does not know them
would break. `appState`, `registerPush` and `delegate` come from the client, so the web app is
untouched by them. The server refuses a message it does not know, so it has to know these before an
app that sends them is released.

### 3.4 W6: old app versions

The web app is deployed with the server it was built against, so it can be out of date only when it
was left open across a deploy, and then it reloads itself. An app cannot do that. People update apps
days or months late, and some never do. So:

- **The server accepts two protocol versions:** its current one and the one before. A change to the
  protocol is made so that the previous version still works, or it waits for a second change.
- **Anything older gets `error {code: "version"}`**, which the server sends today. The app shows it
  as an "Update needed" page with Google Play's in-app update
  ([§11.5](#115-old-app-versions-and-the-server)).
- **A server deploy that drops a protocol version waits** until the app release that speaks the
  newer one is published on Google Play.
- **Solo games never depend on this.** The core ships inside the app, so its protocol always
  matches.

---

## 4. The app

### 4.1 One protocol, three sources

- **`GameLink`** is the only way the app reaches a game: `send(message)` and a flow of the server's
  messages, in order. It has three implementations:
  - **`RemoteLink`**, a WebSocket to `wss://online.ewhist.ro/ws` (OkHttp). It sends `hello` with the
    token and the app's language, answers pings, and reconnects with the web app's waits: 1, 2, 4,
    8, then 15 seconds (`src/net/connection.ts`). It also notices a server that has gone silent
    (below);
  - **`LocalLink`**, the JNI bridge to the core on the phone ([§4.4](#44-solo-on-the-phone));
  - **`LessonLink`**, the tutorial's script ([§4.9](#49-the-tutorial)).
- **All three carry the same messages.** The protocol's types are Kotlin classes, decoded with
  kotlinx.serialization. They are written by hand from `PROTOCOL.md`, as the web app's
  `src/net/protocol.ts` is, and checked against the server repository's fixtures
  ([§9.2](#92-the-protocol)). `LessonLink` makes its messages as those classes, with no JSON.
- **What the app does not know never ends a game:** a message, a field, or a new value in a field it
  knows. An installed app meets newer servers for months, and the server may add a message, a field
  or a value to a list that may grow without a new protocol version. The decoder logs the first
  thing in a message that it does not know. It does not notice an unknown portrait or an unknown
  `detail` of an error, which are plain text to it, so what shows one logs it.
  - An unknown message or field is ignored. kotlinx.serialization refuses unknown fields unless told
    otherwise (`ignoreUnknownKeys`), and an unknown `type` needs a case of its own.
  - In a list that may grow, an unknown value is kept as the server sent it, and shown as something
    plain. The lists that may grow are `level`, `presence`, `roundType`, `structure`, `event.kind`,
    `gender`, who closed a prompt (`promptClosed.by`), a prompt's `kind`, an error's `code` and its
    `detail`, and the portraits of `avatar`. A computer player of an unknown level is shown without
    its level, and an unknown portrait as none. An unknown event is not animated, and its snapshot
    still shows. A prompt of an unknown kind cannot be answered, but the `sync` that carries one
    still brings the table. The web app's decoder refuses the whole message for all of these but the
    portrait and `detail`, and the port leaves that out.
  - The other lists stay fixed: a table's `mode` and `state`, a game's `status` and `phase`, a
    card's rank and suit, and a seat's `kind`. Each decides what the app draws or lets the player
    do, and it could do nothing sensible with a phase, say, that it does not know. A message with a
    new one is dropped and logged.
  - What goes back to the server is what came from it. The host's `updateSettings` sends all the
    table's settings, so the app keeps them as the JSON it received and changes only what the host
    changed. If it left out a stand-in's level it does not know, the server would put
    `reckoner-beta` there. If it sent a placeholder, the server would refuse the change.
- **A server that has gone silent is noticed.** A phone's connection can die without a word, and
  OkHttp sends no pings unless told to. So `RemoteLink` sends one every 10 seconds (`pingInterval`),
  and OkHttp ends the connection when the answer to one is missing by the time of the next. The
  server's `welcome` has 10 seconds to come. After either, the waits above start. The web app has no
  such limits, so there is nothing to port.
- **Until part 7a, New Game plays solo on the server**, with `createSolo` over `RemoteLink`, in the
  debug and shrunk builds ([§11.10](#1110-build-types)), and nothing is released before then. The
  messages are the ones `LocalLink` will carry, so nothing above `GameLink` changes when it arrives
  ([D36](#14-decisions-with-defaults)). The server's limits apply until then: one game at Instant
  speed from one network, and a game left for ten minutes is closed.

### 4.2 Technology

- **Kotlin and Jetpack Compose.** Material 3 supplies the controls, sheets and pages, themed with
  the clients' colours and fonts. The table itself is drawn on a Canvas
  ([§6.2](#62-canvas-and-composables)).
- **No dynamic colour, and no light theme.** Android 12 and later would otherwise recolour
  Material's controls from the wallpaper. The app keeps the game's dark design whatever the
  wallpaper or the system's theme.
- **AndroidX:**
  - Activity Compose and Navigation Compose;
  - NavigationEvent, for Back ([§7.3](#73-back));
  - Lifecycle and ViewModel;
  - DataStore, for settings and identity;
  - Core, for insets and shortcuts;
  - AppCompat, for the per-app language;
  - WindowManager, for the window's size.
- **OkHttp** for the WebSocket, **kotlinx.serialization** and **kotlinx.coroutines**.
- **The NDK (r28 or later) and CMake** for the core and the engine.
- **ZXing's core** to draw QR codes, **Google's code scanner** (ML Kit) to read them, and **Firebase
  Cloud Messaging**.
- **Tests:** JUnit, Robolectric, Compose's UI tests, and Roborazzi for screenshots.
- **Versions:** the current stable releases when phase 1 starts, pinned in
  `gradle/libs.versions.toml`.
- **SDK levels:** `minSdk` 26 ([D3](#14-decisions-with-defaults)). `targetSdk` is the level Google
  Play requires when the app ships: 36 as this is written, and by the usual yearly step 37 from
  August 2027.

### 4.3 Repository layout

```
romanian_whist_android/             GPL-3.0, like the desktop client
├── app/
│   ├── src/main/java/…/
│   │   ├── link/       GameLink and its implementations, the protocol's types and decoder
│   │   ├── play/       the store, the playback queue, the Forehead notice's hold, the solo record
│   │   ├── window/     the choice of table, the scaled density, the turn and too-small pages
│   │   ├── layout/     pure Kotlin: the ports of the web app's geometry
│   │   ├── table/      the table drawn: top, racks, cards, players, tray, hand, chip, panels, bids
│   │   ├── sheets/     the sheets' frames, and what each holds
│   │   ├── pages/      main menu, New Game, Play online, Create a table, the lobby, Settings
│   │   ├── tutorial/   the lesson: script, steps, coach
│   │   ├── system/     notifications, links, sharing, QR codes, shortcuts, haptics
│   │   ├── i18n/       gender agreement
│   │   └── theme/      colours, fonts and panels
│   ├── src/main/cpp/   the JNI bridge, and the CMake that builds the core and the engine
│   ├── src/main/res/   strings (en, ro), fonts, the imported art
│   └── src/test/       JVM tests: layouts, protocol, store, queue, screenshots
├── libs/romanian_whist_server/     submodule: server/core, protocol/, and the engine inside it
├── tools/              asset, string and fixture imports, the layouts' numbers, screenshot pairing
├── docs/
│   ├── android-client-plan.md      this file
│   └── android-client-mockup/      the first mock-up, out of date (§6.1)
└── CLAUDE.md           the owner's machine rules (§10)
```

**The web repository is not a submodule.** The tools read a checkout of it beside this one, or the
path given with `--web`, at a commit they write into what they make. What they make is committed, so
neither the build nor CI needs the web repository.

**Licences.** The app is GPL-3.0, as this repository and the desktop client are. It embeds the
engine and `server/core`, which are AGPL-3.0-or-later, and GPLv3 §13 allows that combination, as in
the desktop client. The code ported from the web app is AGPL-3.0-or-later there and becomes part of
a GPL-3.0 app here: the owner holds the rights to both and may license it either way. Google's
libraries are closed, and need a permission of their own ([§11.8](#118-licences)). The About
screen links to the source at the release's commit ([phase 11](#phase-11-release--m)).

### 4.4 Solo on the phone

- **One local game at a time.** `LocalLink` loads the core's library and creates a game. The core
  runs the engine on a thread of its own (`GameRun`), and the computer players think on it.
- **Threads.** The core calls back on its own threads. The bridge attaches each one to the JVM once,
  and the Kotlin callback only puts the bytes into a channel that the store reads. Nothing on the UI
  thread waits for the core.
- **Everything a solo game needs comes with the install:** the core and the engine, the cards, the
  fonts and both languages. So the app can be opened for the first time in flight mode, and play.
  Nothing on the way to a solo game, or to the tutorial, waits for a connection.
- **Pause.** The protocol's `pause` and `resume`. The app pauses a solo game while the menu list or
  a sheet the player opened is up, while the app is in the background, and while the window is
  upright or too small.
- **Ending a game** calls `whist_local_destroy`, which joins the game's thread. That can wait for a
  computer player's decision, so it never runs on the UI thread.
- **Cost.** Reckoner Gamma and Delta think hardest: on a desktop computer, Delta takes up to about a
  quarter of a second for a card and a sixth for a bid. A phone is several times slower. Part 7a
  measures their decisions on the reference phone ([D21](#14-decisions-with-defaults)) and writes
  the numbers into its outcome.

### 4.5 The store and the playback queue

These are ports of the web app's `src/play/store.ts` and `src/play/queue.ts`, with their tests:

- **Every message goes into one queue, handled in order.**
  - A `game` message animates its event, then renders its snapshot.
  - A `prompt` becomes live when the queue reaches it. Its countdown runs from when it arrived.
  - A `sync` empties the queue.
- **The store** is one `StateFlow` holding the table's state, the latest snapshot, the live prompt,
  the round history, the last trick and the round hold. Composables read it and nothing else.
- **Falling behind.** When more than four messages are waiting, the queue applies them without
  animation until it is empty. This covers Instant computer players, a slow phone, and the app
  coming back from the background.
- **Your own card moves as soon as you play it.** The `cardPlayed` that follows confirms it without
  animating it again. An error puts the card back.
- **The Forehead notice holds the queue.** A Forehead round you play in opens with a notice: you see
  everyone's card but your own. While it is up, the other players' bids and the question that
  follows them wait. OK lets them go, each as long after the one before as it arrived after it, and
  never more than a second. With a turn timer the notice closes by itself when half the time to bid
  is gone. A press in its first 0.4 seconds does nothing, so a double tap on Continue cannot close
  it unread. The port is of `src/play/foreheadNotice.ts`, which has no browser in it and no timer of
  its own, and of its unit tests. All of its cases are in there: a sync while it is up, a table that
  closes, a bid made elsewhere.
- **The last trick** comes from the sync and from each `trickWon`, kept across rounds. **The round
  history** comes from the sync and each `roundScored`.
- **The countdown.** A prompt with a deadline shows a ring round your own plate for its last 15
  seconds.

### 4.6 A solo game survives the app being killed

- **Android may end a background app at any time**, and a game of 29 rounds takes longer than a bus
  ride. The core hands the app the game's record as it grows (W3): the settings, the seed and every
  decision. The app writes it to a file after each decision.
- **The file is never half written.** Android can end the app in the middle of a write. So the new
  record is written beside the old one and then takes its name in one step (`AtomicFile`), and a
  kill costs one decision at most.
- **On launch, an unfinished record puts the game on the main menu**, as a card: "Your game · Round
  11 of 29 · 4 computer players". Resume hands the record back to the core, which replays it with
  the observers silenced and goes on live.
- **A record the core cannot replay** (the app was updated in between, and the engine has changed
  too much) is said so on that card, with New Game beside it, and is deleted.
- **A finished or abandoned game deletes its record.** Starting a New Game while one waits asks
  first.
- **At an online table**, the server keeps the game. The app comes back with `hello` and its token,
  and the server answers with a `sync`.

### 4.7 At an online table, in the background

- **The WebSocket lives while the app is visible.** When the app goes to the background it sends
  `appState {foreground: false}` (W5) and keeps the socket for as long as Android lets it. If its
  turn comes, the server sends the push ([§7.6](#76-turn-notifications)).
- **No foreground service.** Android restricts them, and holding a game's connection is not what
  they are for ([D4](#14-decisions-with-defaults)).
- **Back in the foreground**, the app reconnects if it must, says `hello`, and renders the `sync`.
  If a computer player has the seat by then, the player has it back from the next decision.
- **Losing the connection while the app is visible** brings the web app's notice, "The connection
  was lost. Trying again…", until it is back. Android says when the network returns
  (`ConnectivityManager.NetworkCallback`), and the app then tries at once instead of waiting out the
  back-off.
- **The other notices of an online table** are the web app's (`src/lobby/notices.ts`), with its
  order and times: "Are you still there?" with its button, waiting for a player who went away, who
  left and who came back (8 seconds), errors (6 seconds), and the banner that says the server is
  about to restart.
- **One connection per member.** The server lets a token be used in one place at a time, and closes
  the older connection with `openElsewhere`. The app then says so and does not reconnect by itself;
  like the web app it offers Play here, which takes the player back.

### 4.8 What the screens remember

The game's state comes from the core or the server. What the player was doing on the screens must
survive too, both when the window changes (unfolding, split screen, a new language) and when Android
ends the app in the background:

- a form, half filled: New Game, Play online, Create a table;
- the open sheet, its view, and where it was scrolled to;
- the page the player was on;
- which panels the player opened or closed with a tab, which the web app keeps until it is closed.

Navigation Compose restores the page. The rest is kept with `rememberSaveable`, or in a ViewModel's
`SavedStateHandle`. A lifted card is not kept: the live prompt decides what the hand may do
([§9.9](#99-state-restoration)).

**Kept for good**, in DataStore: the last New Game, with its two folded sections as they were left,
and what [§7.4](#74-settings-and-identity) lists.

### 4.9 The tutorial

The lesson is the desktop client's, and the web app has already fitted it to the two tables this app
has. Port `src/tutorial/`:

- **It needs no server and no core.** `lesson.ts` and `messages.ts` hold one round of three cards
  against three computer players and turn it into the protocol's messages. `lessonTable.ts` holds
  each one back until the coach lets it go, and refuses a bid or a card that was not asked for.
  Together they are `LessonLink`.
- **`steps.ts` holds the 45 steps as data:** what starts each, what it lights and rings, what ends
  it, its title and its text. `coach.ts` is the state machine over them. The app has the texts for a
  touch screen with no menu bar, so of each step's variants only those are needed.
- **`coachLayer.ts` and `placement.ts` draw it:** the dim with holes, the rings, and a bubble that
  covers nothing lit. On a phone the bubble sometimes cannot help it, and then it has a button that
  folds it to a small tab.
- **Only the press a step asks for works.** On the web that takes `guard.ts`, which stops every
  other press and key. In Compose one layer over the table takes all the touches and passes on the
  right one, and TalkBack finds only what is lit.
- **The other players' cards are face up**, which happens nowhere else. `placePhoneRows` and
  `placeCompactRows` in `src/table/openCards.ts` place them.
- **Back asks before it leaves the lesson.**
- **A lesson is not saved.** If Android ends the app, the tutorial starts again from the main menu.

---

## 5. The window and the layouts

Names in this section are the web app's, in `src/table/` of `romanian_whist_web` at 2.1.0, unless it
says otherwise. Every number is in those files, and the port takes it from there. The numbers below
are the few a reader needs to follow along.

### 5.1 Choosing a table

Port `layoutChoice.ts`, without the steps that lead to the desktop's table. `w` × `h` is the
window's size in dp and `f` is the system's font scale:

| Window | Table |
|---|---|
| Taller than wide | **None:** the turn page, "Turn your phone sideways: the table needs the room." |
| `w/f` ≥ 950 and `h/f` ≥ 600 (`COMPACT_FROM`), and the compact table fits | **The compact table** ([§5.4](#54-the-compact-table)) |
| `s = min(w/640, h/360)` ≥ 0.6 (`SCALE_FLOOR`) | **The phone's table**, at scale `s` ([§5.3](#53-the-phones-table)) |
| Otherwise | **None:** the too-small page, which asks for a bigger window |

What that gives, worked out with the web app's own functions:

| Window, in dp | Text size | Table |
|---|---|---|
| 640 × 360, 800 × 360 (phones) | any | The phone's, × 1.00 |
| 915 × 412 (a large phone) | any | The phone's, × 1.14 |
| 569 × 320 (a phone with its display size turned up) | any | The phone's, × 0.89 |
| 841 × 701 (a foldable, open) | 100 % and more | The phone's, × 1.31 |
| 960 × 600 (a small tablet) | 100 % | Compact |
| 1280 × 800 (a 10-inch tablet) | up to 130 % | Compact |
| 1280 × 800 | 150 % and more | The phone's, × 2.00 |

- **The window's size is the window's, not the screen's.** In split screen or a freeform window they
  differ. Read it with WindowManager's `WindowMetricsCalculator`. The on-screen keyboard does not
  count: it covers the window and does not change its size, and a page scrolls its field into view
  above it.
- **The font scale acts as a browser's zoom does in the web app:** larger text is a smaller window.
  It decides between the two tables, and never sends anyone to the too-small page, whose `s` is the
  real window's.
- **Material's window size classes are not used.** The thresholds come from what the game's table
  needs.
- **Whether the compact table fits** is asked of the layout itself (`layOutCompact` gives nothing
  when it does not), for the table being played. It fitted in every sideways window tried from 950 ×
  600 up, with 2 to 6 players, so this is a safety net.

### 5.2 Drawing and scaling

- **The phone's table is a density.** It is composed inside
  `CompositionLocalProvider(LocalDensity provides Density(density * s, fontScale = 1f))`, in a
  window of `w/s` × `h/s` units, which is at least 640 × 360. Every dp and sp inside grows by `s`,
  as the web app's CSS transform does.
- **The compact table is laid out in a window of `w/z` × `h/z`** and drawn at a density of
  `density * z`, where `z = f × k` and `k = max(1, min((w/f)/1366, (h/f)/686))`. Its text has fixed
  least sizes (15 for the panels, 22 for names), so on an ordinary tablet `k` is 1 and only the text
  size counts. `k` is this app's own addition: the web app gives the desktop's table to windows from
  1366 × 686 up, and this app has none, so there the compact table grows as a whole
  ([D38](#14-decisions-with-defaults)). The web app's solver was tried on 1,322 such window sizes,
  with 2 to 6 players, and fits them all.
- **The tables' text ignores the system's font scale** beyond that. On a phone it is already as
  large as the screen allows.
- **Sheets and pages take the font scale in full, once.** On the phone's table the web app draws
  them at the table's scale, and so does the app. A tablet at 150 % text gets the phone's table at ×
  2.00, and its sheets would then grow 3 times and not 1.5. So their font scale inside the density
  is `f × d / s`, where `d` is the scale this window's table has at the default text size: `s` on a
  phone, and `k` on a tablet. Beside the compact table they are composed at a density of
  `density * k`, with the system's font scale.
- **Touch targets are at least 48 dp on the screen**, where the web app has 44 px. In the phone's
  table one unit is `s` dp, so a target needs 48/`s` units:
  - the three buttons stand 48/`s` apart where that is more than the web app's 45;
  - the bids stand 48/`s` apart where that is more than its 46, or as near to it as the row's room
    allows. The web app's narrowest row, with bids 42 apart, is not used
    ([D39](#14-decisions-with-defaults));
  - the tabs and the round chip look as they do there and take touches in a larger area round them,
    which stops halfway to the next target.

  These spacings are parameters of the ported functions. The checks against the web app's numbers
  use the web app's values, and the app uses its own ([§9.1](#91-the-layouts)). The web app's
  overlap tests were run with 48 in place of 45 and 46, and nothing overlaps.
- **Insets** (the status and navigation bars when shown, and the camera cutout) arrive as
  `WindowInsets` and are divided by the table's scale. The table is laid out in what they leave
  ([§7.2](#72-edge-to-edge-immersive-the-cutout)).

### 5.3 The phone's table

Port `geometry/phone.ts`: `layoutPhone`, `handSlots`, `handPlacement`, `noticeBox`, and what they
use from `geometry/spots.ts`, `seats.ts`, `trick.ts` and `rack.ts`. `layoutPhone` takes the window
in units, the number of seats, whether you only watch, and how large each panel is with real names
in the real language (`PhoneMeasures`). Its `control` is the browser's full-screen button, so the
app always passes `null`. What it returns is every place on the table:

- **At the top left, three buttons:** the menu, Round history and Last trick, 40 units each.
- **At the top right, the round chip,** in two short lines: the round, and the cards dealt with how
  the bids stand. A tap on it opens and closes the scores.
- **The table** is as large as the height allows. The desktop's directions decide where each player
  sits.
- **The players are plates** of 132 × 36: a portrait, the name, and taken/bid as "1/2" in a pill
  ("?/?" before a bid). They come in over the table's rim. Each one's cards stand in a small rack
  beside the plate. Yours is thinner, 184 × 26, over the foot of your hand.
- **The trump is in its tray** in the middle of the felt, in every round, and says "No trump" where
  there is none. The played cards stand round it, each turned towards its player.
- **Your hand** shows the tops of its cards; the rest is below the window's edge. At least half of
  each card is in view.
- **The bids are one row above your hand,** with "Your bid" before them where it fits. The forbidden
  bid is struck through.
- **The line above your hand** says what to do: "Your turn. You lead.", or "Your turn. You must
  follow ♦." It shows only when it is your turn to play a card.
- **The panels stand at the window's foot,** the trick panel on the left of your hand and the scores
  on the right. Each is open from the start only if it covers nothing. Where room is short the
  scores leave out the streak, then the points, and then close; the trick panel leaves out its last
  line, and then closes. The scores have room first.
- **Arrow tabs stand over the panels.** A double arrow shows or hides the whole panel. A single
  arrow, there only when columns were left out, shows them all. What a player opens may cover the
  bids or a card: that is their choice, and it is kept until the app is closed. Nothing else on the
  table moves.
- **In a Forehead round** each other player's card lies face up over their portrait. When they play
  it, it goes to the felt and the portrait comes back. The notice that opens the round stands where
  `noticeBox` finds room for it: the place nearest the middle that covers no plate, card or button.
  It has one sentence and OK.

**The layout depends only on the window, the seats and the panels' sizes,** never on the moment of
the game, so nothing moves between a bid and a card. The panels' sizes are measured once for each
game, each at the largest it can get, by composing them off screen.

### 5.4 The compact table

Port `layOutCompact` from `geometry/layout.ts`, with the solver it runs (`attempt`, and the forms
and rules marked compact), `roundLinesFor`, `tabReach`, and `geometry/edges.ts`. That file also
holds the desktop's table; the port leaves that part out. It is the web app's table for tablets:

- **At the top left, three icon buttons** of 48 dp: the menu, Round history and Last trick.
- **At the top right, the round panel,** on one line, or two in a window under 1150 wide.
- **Every player's card is slim,** a portrait with the name and taken/bid. Yours stands over your
  hand, as low as leaves half of each of your cards in view; where that is not enough it takes one
  row.
- **The bids** stand between the trump's tray and your hand, with the question over them where it
  fits. TalkBack always reads the question.
- **The trick panel and the scores** are in the bottom corners, open where they cover nothing and
  otherwise nothing but a tab at the window's edge. A tab opens its panel over the table; the tab,
  or a tap on the panel, closes it.
- **The tray, the racks, the played cards and your fan** are the desktop's, larger than on the
  phone's table. In a Forehead round the card a player holds up is also drawn over their portrait,
  larger, all the time: the desktop shows it when the mouse points at the player, which a finger
  cannot do.

Each piece has a scale and a place of its own, which the solver finds for the window. The app places
each composable by its rectangle and scales it, as the web app's scene does.

### 5.5 Menus, pages and sheets

**Where each one goes** is the web app's choice, from `src/sheets/placement.ts`:

| What | Beside the phone's table | Beside the compact table |
|---|---|---|
| Last trick | A side sheet, min(420, 0.46 × `w`) wide, so the table stays in view | A centred dialog |
| The end of a round, the final results, the menu list, leaving a table | A bottom sheet, its actions pinned at its foot | A centred dialog |
| Round history, the score race, the rules | A page, with Back in its bar | A centred dialog |
| New Game, Play online, Create a table, the lobby | A page, with Back and its one action in its bar: Deal, Join, Create, Start game | A centred dialog |
| **Settings** | A page, reached from the main menu and the menu list ([§7.4](#74-settings-and-identity)) | A page |

- **A page's action is always in reach.** The form scrolls under the bar. When the action cannot be
  used, the bar says why.
- **A sheet opened from another returns to it** when it closes: the history from the end of a round,
  the rules from the menu list. Back closes the top one. The screen under a sheet takes no input.
- **The menu list** (`src/sheets/menuListSheet.ts`) is what the menu button and Back open at a
  table: Round history, Last trick, Settings, Rules, and Main menu for a solo game or Leave table
  for an online one, with Resume or Back to the table as its action. A solo game pauses while it is
  open; an online one says that it does not.
- **The main menu** has the logo beside its buttons: New Game, Tutorial, Play online, and at the
  foot Settings and Rules. When a solo game waits, its card with Resume comes first
  ([§4.6](#46-a-solo-game-survives-the-app-being-killed)).
- **New Game** (`src/lobby/newGameSheet.ts`, `setup.ts`) opens small: your name and gender, a line
  that says who you play against and how long it takes, and Deal. Under More options are playing or
  only watching, the opponents, on a slider with a number under each stop, and the shape and the
  pace of the game. The fixed deal is under Technical options, inside it. "Wait for me after each
  round" is on from the start. Names follow the web app's rules, which are the server's.
- **Play online** (`src/lobby/onlineSheet.ts`): your name, gender and portrait, and a table's code,
  typed, pasted as a whole link, or scanned. Beside Join is Create a table. When a link opened it,
  the code is filled in and fixed.
- **Create a table** (`createTableSheet.ts`): the seats and who is in each, the shape and pace of
  the game, who stands in for a player who goes away, and how long a turn may take.
- **The lobby** (`lobbySheet.ts`): the seats, the settings, the code with Share and its QR code
  ([§7.5](#75-links-qr-codes-and-sharing)), and the request for notifications
  ([§7.6](#76-turn-notifications)). The host starts the game, and can fill the open seats with
  computer players.
- **The end of a round** (`roundSheet.ts`): a Result column, such as "34 +6 → 40", and Continue when
  the game waits for you. **The history** (`historySheet.ts`): "2 1 40" for each player, the bid
  struck through when it was missed. **The final results** (`gameOverSheet.ts`), with Main menu,
  Round history, Score race and Play again; at an online table, Leave table and Back to the table.
- **The score race** (`raceSheet.ts`, with its timing in `scoreRace.ts`): the game again as bars,
  with play, pause and a slider over the rounds. With card animations Off the rounds show one after
  another.
- **The rules** (`rulesSheet.ts`, `fullRules.ts`): At a glance and Full rules, two tabs, opened on
  the one looked at last.

---

## 6. Drawing the table

### 6.1 Who decides what

In this order:

1. **The web app's phone and compact tables decide how the game looks:** where everything goes, what
   is shown, hidden or folded, what each sheet and page holds, and the words. This is the owner's
   decision ([#49](https://github.com/conectionist/romanian_whist_web/issues/49), "Who decides").
2. **Android's guidelines decide how the app behaves as an app:** Back, links, sharing,
   notifications, the language, text size, controls and touch targets.
   [§2.4](#24-where-android-does-it-its-own-way) lists each place where that changes something the
   web app does.
3. **The desktop client decides the look of the pieces all three clients share:** the cards and
   their back, the wood and the felt, the racks, the tray, the lead mark, colours, gradients,
   panels, fonts and motion. The web app ported them from there. Where a web port had to approximate
   something CSS cannot do, go back to the desktop's code ([§6.4](#64-from-the-web-apps-source)'s
   last column).
4. **The old mock-up decides four pieces neither has:** the resume card on the main menu, joining by
   QR code, the request for notifications, and the turn notification. Everything else in
   `docs/android-client-mockup/` is out of date.

**The web app keeps changing.** This plan was brought up to date against its 2.1.0. Before each
phase, read what `romanian_whist_web` has merged since then under `src/table/`, `src/sheets/` and
`src/lobby/`, and take it in. A new feature there is a question for the owner, not a default.

### 6.2 Canvas and composables

- **The table is a Canvas:** wood, felt, logo, tray, racks, the played cards, the lead mark and the
  cards in your hand. The players' plates and cards, the chip, the panels and their tabs, the bids,
  the lines, notices and buttons are composables placed by the layout's numbers. They get touch,
  focus and TalkBack's semantics from Compose.
- **The hand is both:** its cards are drawn on the Canvas, and each has an invisible composable over
  it, which takes the touch and carries the label.
- **The racks are projective, as the desktop's are.** `geometry/rack.ts` maps each rack's card with
  a quad, as `RackItem.cpp` does with `QTransform::quadToQuad`. Android's
  `Matrix.setPolyToPoly(src, 0, dst, 0, 4)` is the same map.
- **Cards** are the imported art ([§6.5](#65-assets)), drawn with filtering.
  - A legal card lifts and lights. An illegal card dims.
  - **The winning card has a glow and no star,** once two cards are down
    ([D10](#14-decisions-with-defaults)).
- **Each piece is created once and updated from each snapshot,** keyed by seat and by card, so
  animations and focus survive the updates.
- **Seats are turned so that you sit at the bottom:** displayed seat = (seat − you + n) mod n. A
  watcher sees seat 0 at the bottom.

### 6.3 Motion and touch

- **The motion is the web app's** (`src/play/motion.ts`), which is the desktop's: a card's flight
  takes 360 ms, the sweep to the trick's winner 480 ms, a bid's bubble 1.6 s, with its curves. They
  run on Compose's `Animatable`s, driven by the playback queue.
- **Card animations** has four stops, which multiply those times: Off, Quick (half), Normal, and
  Slow (1.6 times). Android's animator duration scale of 0 ("Remove animations") counts as Off.
- **One tap plays a card** ([D19](#14-decisions-with-defaults)):
  - the card plays when the finger lifts, if it is still on the card. A finger that slides off plays
    nothing;
  - only a primary pointer counts, so a second finger does nothing;
  - once a card is played, the hand takes nothing more until the next prompt, a press already under
    way included;
  - after a press the hand rests for 0.4 seconds, so a double tap cannot play the next card too
    (`PRESS_REST` in `src/table/hand.ts`).
- **A card that may not be played is dimmed, and a tap on it does nothing,** as in the web app. The
  line above your hand, or the trick panel at the compact table, already says what suit must be
  followed ([D35](#14-decisions-with-defaults)).
- **A flick upwards plays a card too,** when it starts on the card and moves up more than 22 units,
  before the finger lifts. Android has a gesture of its own that starts in the same place: a swipe
  up from the bottom edge goes Home, and while the bars are hidden it shows them. So:
  - a flick that starts inside the system's gesture area (`WindowInsets.systemGestures` at the
    bottom) is ignored;
  - part 4b tries it on a phone with gesture navigation, and if swipes to go Home play cards, the
    flick goes.
- **A bid is made with one tap and goes at once.** There is no way to take it back, on the desktop,
  in the web app or here ([D18](#14-decisions-with-defaults)).

### 6.4 From the web app's source

What to port from where. Web paths are in `src/` of `romanian_whist_web`; desktop paths are in the
desktop repository. "Rewritten" means the file's rules and numbers hold, and its code is for a
browser.

| Web app | In the app | The desktop's source for the shared look |
|---|---|---|
| `table/layoutChoice.ts`, `table/layoutWatch.ts` | `window/` ([§5.1](#51-choosing-a-table)). The second is about a browser's keyboard and full screen, and is not needed | – |
| `table/geometry/phone.ts`, `spots.ts`, `seats.ts`, `trick.ts`, `rack.ts`, `hand.ts`, `edges.ts`, and the compact part of `layout.ts` | `layout/`, **ported line by line**, checked against the web app's numbers ([§9.1](#91-the-layouts)) | `src/table/TableLayout.cpp`, `SeatLayout.cpp`, `src/core/HandLayout.cpp` |
| `table/tableTop.ts`, `trumpTray.ts`, `rack.ts`, `trick.ts`, `leadMark.ts`, `cards.ts`, `card.ts` | `table/`, on the Canvas, rewritten | `TableTopItem.cpp`, `TrumpTrayItem.cpp`, `RackItem.cpp`, `TrickItem.cpp`, `LeadMarkItem.cpp`, `src/paint/CardRenderer.cpp`, `CardShadow.cpp` |
| `table/seatPanel.ts` | `table/`: the plate, the slim card, the pill's words (`pillFor`), presence and the countdown ring, rewritten | `SeatItem.cpp` |
| `table/hand.ts` | `table/`: the hand and its touches ([§6.3](#63-motion-and-touch)), rewritten | `HandItem.cpp`, `src/core/CardOrder.cpp` |
| `table/bidStrip.ts`, `bidBubble.ts`, `foreheadNotice.ts` | `table/`: the bids, the bubble over a player, and the notice, rewritten | `BidStripItem.cpp`, `BidBubbleItem.cpp`, `ForeheadNoticeItem.cpp` |
| `table/phoneChrome.ts`, `roundPanel.ts`, `trickPanel.ts`, `scoreboard.ts`, `edgePanel.ts`, `buttons.ts` | `table/`: the chip, the line above your hand, the panels, their tabs and the buttons. What each says (`chipLinesFor`, `promptLineFor`, `fieldsFor`, `rowsFor`) is ported; the drawing is rewritten | `RoundPanelItem.cpp`, `TrickPanelItem.cpp`, `ScoreboardItem.cpp`, `PanelTabItem.cpp`, `TableButtonItem.cpp` |
| `table/view.ts`, `renderer.ts` | The table screen, which gives each piece its place, rewritten | `TableScene.cpp` |
| `play/store.ts`, `queue.ts`, `foreheadNotice.ts`, `model.ts`, `motion.ts` | `play/`, ported with their tests ([§4.5](#45-the-store-and-the-playback-queue)) | `src/table/Motion.cpp` |
| `play/sheets.ts`, `flow.ts` | `play/`: which sheet is up, and when a solo game pauses, ported | – |
| `play/announce.ts`, `table/names.ts`, `cardNames.ts` | TalkBack's announcements and labels, ported ([§8](#8-accessibility)) | `src/table/CardText.cpp` |
| `i18n/person.ts` | `i18n/`: sentences about people, ported ([§6.6](#66-languages)) | `src/table/PersonText.cpp` |
| `sheets/*.ts`, `lobby/*Sheet.ts`, `lobby/menuPage.ts` | `sheets/` and `pages/`, rewritten ([§5.5](#55-menus-pages-and-sheets)) | `src/ui/`, for the sheets both have |
| `sheets/scoreRace.ts` | `sheets/`: the race's order, scale and timing, ported with its tests | `src/ui/ScoreRace.cpp` |
| `lobby/setup.ts`, `online.ts`, `lobby.ts`, `profile.ts`, `catalogue.ts` | `pages/`: the forms' rules, ported with their tests | `NewGameDialog.cpp` |
| `lobby/notices.ts`, `net/stillHere.ts`, `lobby/restartNotice.ts` | `table/` and `pages/`: the notices' words, order and times, ported | – |
| `net/connection.ts` | `link/`: when to reconnect, and when not to, ported ([§4.1](#41-one-protocol-three-sources)) | – |
| `tutorial/*.ts`, `table/openCards.ts` | `tutorial/` ([§4.9](#49-the-tutorial)) | `src/tutorial/`, `src/ui/CoachLayer.cpp` |
| `table/fullscreen.ts`, `phoneControl.ts`, `rotateHint.ts`, `tooSmall.ts`, `menu/`, `play/keyboard.ts`, `lobby/languageDialog.ts`, `flags.ts`, `address.ts`, `net/forgotten.ts`, `storage/`, `about/`, `dom/`, `look/`, `dev/` | **Not ported.** They serve the browser, the desktop's table or the web app's own tests. The keyboard's keys are in [§8](#8-accessibility), and what is stored in [§7.4](#74-settings-and-identity) | – |

### 6.5 Assets

- **One import tool**, `tools/import_assets.py`, using Pillow, as the web repository's tool of the
  same name does. It reads the desktop repository's `resources/` at a given commit and writes:
  - the cards as WebP, 408 px wide, as the largest card on the densest screen needs;
  - the portraits and the table's textures as WebP, and the six portraits drawn in SVG as vector
    drawables;
  - the launcher and splash icons, cut from the desktop's application icon;
  - the fonts (Cinzel Decorative, Belleza, Alegreya Sans) into `res/font`, with their OFL licences;
  - a manifest that records the desktop commit.
- **The three import tools and `tools/layout_numbers/` have tests of their own.** Each writes the
  same bytes when it runs again on the same source, and a manifest with the source's commit and a
  checksum for each file. CI compares the checksums, so a file changed by hand, or half imported, is
  noticed though CI has no checkout of the other repositories. The import tools' tests run on a
  small source made for them, so CI runs them too. `tools/layout_numbers/` needs the web app's own
  code, so its test runs on the owner's machine only.
- **The names and portraits players may have** (`player_names.json`, `avatars.json`) come from the
  server submodule's `protocol/catalogues/`, the copies the core is built with.
- **The card back** is painted by the desktop client, not loaded from a file. Port it as a Compose
  drawing, from `CardRenderer.cpp`'s `paintBack()`.
- **Size.** The App Bundle splits the native libraries by ABI, but not the art, which has one size
  for every density, nor the texts by language ([§6.6](#66-languages)). Aim for a download under
  about 15 MB.

### 6.6 Languages

- **The words are the web app's**, in English and Romanian. Its two catalogues,
  `src/i18n/ro.desktop.json` (417 entries, from the desktop client) and `src/i18n/ro.page.json` (238
  of its own), hold wording the owner has already reviewed on small touch screens.
  `tools/import_strings.py` turns the entries the app uses into Android's string resources
  (`values/` and `values-ro/`), with names made from their context and source. It runs from part 1b,
  so no screen is ever built in one language only.
- **Words about a browser are not taken over.** The app has its own for each, in both languages: the
  reload message, the wait after too many connections ("The page tries again…"), "What this page
  keeps in your browser", "Press Ctrl+C", full screen, and every "click". Where the web app has two
  wordings, for a mouse and for a finger, the app has the finger's.
- **Plurals are Android's `<plurals>`.** The Romanian was written against Qt's plural rule, and the
  web repository checked that Android's rule, CLDR's, agrees with it on every whole number.
- **Gender agreement:** port `src/i18n/person.ts`.
- **The per-app language.** The app starts in the phone's language: Romanian if that is Romanian,
  and English otherwise. Settings has a Language row, which calls
  `AppCompatDelegate.setApplicationLocales`. A `locales_config.xml` lists the two, so Android's own
  settings offer them too, and AppCompat keeps the choice on Android 12 and earlier
  (`autoStoreLocales`).
- **Both languages are in every install.** From an App Bundle, Google Play installs only the
  languages the phone is set to, [unless the build says
  otherwise](https://developer.android.com/guide/app-bundle/configure-base). A player with a phone
  in English who chose Romanian in Settings would go on reading English. So the build does not split
  by language (`bundle { language { enableSplit = false } }`). The debug app always has both, so
  only an install from the bundle can show the fault.
- **No sentences arrive from outside.** The protocol carries none, and a notification's text is
  written by the app from the push's data.

---

## 7. Android around the game

### 7.1 Orientation and size

- **The activity asks for `sensorLandscape`,** so the phone turns the app and not the player.
  Android 16 and 17 ignore such a request on large screens, except for games. The app declares
  `android:appCategory="game"`, which makes it one.
- **It stays resizable,** and split screen and freeform windows are allowed. There Android decides
  the window's shape, and the window decides the table ([§5.1](#51-choosing-a-table)): taller than
  wide brings the turn page, and one too small for the game brings the too-small page. A solo game
  pauses while either shows.
- **The turn page** asks to turn the device, which helps in split screen too. Where the display is
  wider than tall already, as in split screen on a small phone held sideways, it asks for a wider
  window instead. A squarish display, such as an unfolded phone's, may need turning upright there,
  which the page does not say.
- **Newer Android seldom shows it.** Android 16 fits an app that must be sideways into its half of
  the screen, with black bands round it, so its window is never taller than wide. Android 8.0 gives
  it the whole half.

### 7.2 Edge to edge, immersive, the cutout

- **Edge to edge everywhere,** which Android enforces for apps that target API 35 and later.
- **At the phone's table the system bars are hidden,** with `WindowInsetsControllerCompat`, and a
  swipe shows them for a moment. This is what the web app's Full screen button is for, and here
  nobody has to press it. On the menus, the pages and the compact table they stay.
- **The camera cutout.** The table's wood and the background may run under it. The buttons, the
  chip, the plates, the panels and your cards keep clear of it, with `WindowInsets.displayCutout`:
  the layout is given the window less the cutout.

### 7.3 Back

- **At a table, Back opens the menu list,** which pauses a solo game, so Back never throws a game
  away. With the list open, Back closes it and the game goes on.
- **In a sheet or on a page, Back closes the top one.** In a form it keeps what was typed for the
  next time it opens, until the app is closed.
- **In the lobby,** Back asks before it leaves the table, with the sheet that Leave table opens.
- **In the tutorial,** Back asks before it leaves the lesson.
- **On the main menu, Back leaves the app.** There is no Exit button, and a game in progress waits
  on the main menu.
- **The predictive animation** (the sheet or page starts to move with the finger) comes with
  AndroidX's NavigationEvent library, which replaced Compose's `PredictiveBackHandler`. It is on by
  default for apps that target API 36.

### 7.4 Settings and identity

**The Settings screen** is a page of its own, reached from the main menu and from the menu list. Its
rows apply as they are changed; nothing has to be saved:

- **The game:** bot speed and "Wait for me after each round", for a solo game that is on, as in the
  web app; card animations.
- **This phone:** the language; vibrate when it's my turn; keep the screen on; turn notifications,
  which shows whether Android allows them and opens Android's own setting when it does not.
- **About:** the app's version and commit, the server's and the protocol's, the licence with its
  permission for Google's libraries, the link to the source, the open-source licences
  ([§11.8](#118-licences)), the privacy policy and "Report a problem". What the web app's About
  sheet says about the browser is not here.

**DataStore** holds:

- those settings;
- your name, gender and portrait for online tables;
- the last New Game ([§4.8](#48-what-the-screens-remember)), once, and not once for each language as
  in the web app;
- the server's token, and the FCM token, in a file of their own.

**What an older version stored has to stay readable.** Every field has a default for when it is
missing, a choice is stored by its name and never by its number, and a value the app cannot read
costs that value alone, not the rest. From the second release on, a test reads what the release
before it stored.

**The server's token stays on this phone.** It is what tells the server who you are, and the server
lets it be used in one place at a time. If it were part of a backup, a new tablet set up from this
phone's backup would be the same player: each time one connected, the other would be thrown out of
its table. So the two tokens are left out of backups ([§11.11](#1111-network-and-backups)), and a
new device is a new player with the same name and portrait. A token the server does not know is
replaced by the one in its `welcome`.

### 7.5 Links, QR codes and sharing

- **App Links.** `https://online.ewhist.ro/t/<code>` with `autoVerify`, and `assetlinks.json` on
  that address (W5). A link opens Play online with the code filled in. On a phone without the app,
  the same link opens the web app.
- **When Android does not open the app for a link** (the player turned it off, or the check failed),
  the web app opens, and the game is played there. Nothing is lost.
- **The lobby has Share and Show QR code.** Share opens Android's share sheet (`Intent.ACTION_SEND`)
  with the link, whose own Copy is there too. The QR code is drawn with ZXing's core, large, dark on
  a light ground whatever the app's theme.
- **Play online's "Scan a QR code"** opens Google's code scanner, which needs no camera permission.
  On a phone without Google Play services the button is not shown: the camera app reads the code,
  and the App Link opens the app.
- **A link opened during a game never ends that game by itself.** The app asks whether to leave the
  table you are at and join the other. A solo game that is left this way waits on the main menu.

### 7.6 Turn notifications

- **Asked for in context.** The lobby says what notifications are for, and asks for the
  `POST_NOTIFICATIONS` permission only after a tap. The app never asks at launch.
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
- **It goes away by itself** when the move is made, when its time is up, and when the app is opened.
- **"Are you still there?"** comes the same way when the app is in the background, and Open answers
  it.
- **Solo games never notify.** They wait.

### 7.7 Shortcuts, haptics, the screen

- **Launcher shortcuts:** New Game and Join a table always, and Resume while a solo game waits
  (`ShortcutManagerCompat`).
- **A short buzz when your turn comes,** for a bid or a card. It is a setting, on by default.
- **The screen stays on** while a game is on the screen (`View.keepScreenOn`), but not while it is
  paused or over. It is a setting, on by default.
- **A splash screen with the logo,** through AndroidX's SplashScreen library, so that Android 8 to
  11 show the same as 12 and later. It stays until the saved solo game, if there is one, has been
  read, so the main menu opens with its Resume card already in place.

---

## 8. Accessibility

- **Touch targets are at least 48 dp** on the screen ([§5.2](#52-drawing-and-scaling) says how). Two
  cases are smaller: the cards of a full hand, which overlap, so each shows about half its width;
  and, on a phone with its display size turned up, nine bids in one row.
- **TalkBack:**
  - every player is labelled with their name, taken/bid, and whether they are playing, away or
    replaced (`seatLabelFor` in the web app's `src/table/names.ts`);
  - every card is labelled as `handLabelFor` there says it: "Queen of spades, playable";
  - each bid is a button, "Bid 3", or "2, not allowed";
  - the round chip is read as one sentence (`chipSentence`), which also says that it opens the
    scores;
  - moves are announced in a polite live region, with the sentences of `src/play/announce.ts`: "Ana
    plays the queen of hearts";
  - an icon button has its name as its label, and shows it on a long press;
  - a card is a button, so TalkBack's double tap plays the card it has just read.
- **The labels come with each piece, from phase 3 on,** and the checks of
  [§9.7](#97-accessibility-checks) hold them. Phase 10 is where a person plays with them.
- **Focus always has somewhere to go.** When a sheet closes, a panel folds, or a bid or a notice
  disappears while it has the focus, one function decides where the focus goes next, for TalkBack
  and for the keyboard. The desktop client and the web app lost it at least eleven times between
  them. Every screen has a test that goes through it with Tab, and back.
- **Colour is never the only cue.**
  - Legal cards are lifted as well as lit.
  - The forbidden bid is struck through, and so is a missed bid in the history.
  - Your turn is said by the line above your hand and marked on your plate.
  - The winning card's glow is light, not a hue. It must stay distinct in greyscale; check it with
    the developer option "Simulate color space", set to monochromacy.
- **Text size.** [§5.2](#52-drawing-and-scaling) says how the tables, sheets and pages take it.
  Check 130 % and Android's largest, 200 %.
- **Reduced motion:** "Remove animations" counts as the card animations' Off.
- **Keyboard,** for tablets with keyboards and ChromeOS: the web app's keys (`src/play/keys.ts`),
  without its menu shortcuts. Digits bid and play, arrows move the selection, Enter plays, Space
  goes on between rounds, and Esc closes a sheet. A key that is held down acts once. After Enter on
  a notice's button, nothing at the table is picked, so a second Enter cannot bid or play. The web
  app still does that ([#78](https://github.com/conectionist/romanian_whist_web/issues/78)), and the
  port leaves it out.

---

## 9. Testing

### 9.1 The layouts

`layout/` is pure Kotlin, so it is tested on the JVM, without a device. Two sets of tests hold it:

**The numbers are the web app's.** `tools/layout_numbers/` holds a small script that runs the web
app's own functions (`layoutChoiceFor`, `layoutPhone`, `handSlots`, `noticeBox`, `layOutCompact`,
`placePhoneRows` and `placeCompactRows`) in Node and writes what they give to JSON under
`app/src/test/resources/layouts/`, with the web commit it ran at. The Kotlin port must give the same
numbers, each within 1e-6.

- They cover the windows of the web app's own tests (`tests/unit/phone.test.ts`,
  `compactLayout.test.ts`) and the ones in [§5.1](#51-choosing-a-table)'s second table, 2 to 6
  players, played and watched, with the short and the long panel sizes those tests use.
- The web repository's own tools are enough to run it. Vite brings a bundler, `rolldown`, which
  turns the TypeScript into one file that Node runs. This was tried when the plan was updated, and
  takes under a second.
- When the web app's layout changes, the script runs again, the numbers change, and the tests show
  what the port has to follow.

**The app's own sizes overlap nothing.** With 48 dp targets the app's numbers are not the web app's,
so the overlap checks of the web app's two test files are ported too, and run with the app's
parameters, for every window from the smallest the app draws to 1920 × 1080, every number of
players, 1 to 8 cards in your hand with their 2 to 9 bids, and font scales 1, 1.3 and 2. The longest
round counts most: it is where the old mock-up's bids covered the other players. They assert:

- **no two pieces overlap,** among the players, the buttons, the chip, the bids, the panels that are
  open from the start with their tabs, and your plate;
- **at least half of each card in your hand shows;**
- **a target takes 48 dp,** or the test reports the window and how much it has;
- **everything is inside the window** less the system's insets and the cutout, but for the foot of
  your hand.

### 9.2 The protocol

The tests decode every fixture in the server repository's `protocol/fixtures/`, read through the
submodule, with the app's own decoder. A field renamed in the app fails here at once, and one
renamed in the server fails once the submodule moves to that commit.

For that the tests decode strictly: a field or a value the app does not know is a failure here,
though the app itself carries on ([§4.1](#41-one-protocol-three-sources)). The protocol's version,
its message types and its lists of values are compared with `PROTOCOL.md` itself. Three more tests
give the app's real decoder an unknown field, an unknown message, and an unknown value in each list
that may grow. The game goes on after each. A fourth, from part 6a, lets a host change one setting
of a table that has an unknown level and an unknown field, and finds both in what the app sends.

### 9.3 The store and the queue

The web app's tests of `store.ts`, `queue.ts` and `foreheadNotice.ts` are ported with the code. They
run scripted sequences of messages, on kotlinx-coroutines-test's virtual time, with Turbine reading
the flows. A turn timer's minute and the animations' timings then take no real time, and land on the
exact millisecond. They check that:

- snapshots apply in order, and each event is animated before its snapshot shows;
- the queue catches up without animation when it falls behind;
- a sync replaces everything;
- the hand locks after a play, and rests after a press;
- the Forehead notice holds the bids, lets them go in order when OK is pressed, closes at half the
  time to bid, and gives way to anything else that happens.

**The connection has tests too.** The web app's `connection.test.ts` is ported: the back-off, a
token the server refuses, a message that cannot be read, a table opened elsewhere. `RemoteLink` also
runs against a fake server (OkHttp's MockWebServer) that refuses, says nothing, answers slowly, and
drops the line between a card and its answer. After each, nothing on the screen waits for an answer
that can no longer come. A server that says nothing is given up at
[§4.1](#41-one-protocol-three-sources)'s limits, before `welcome` and in the middle of a game.
MockWebServer answers pings by itself for as long as it reads, so in the second case its listener
has to block.

### 9.4 The core on the phone

The core's game logic is tested in the server repository. Here, instrumented tests on an emulator
check the bridge:

- a scripted solo game runs to the end;
- destroying a game joins its thread;
- a record replays to the same snapshot it was taken at (from part 7b, which brings the records);
- the library loads on a device with 16 KB memory pages. The newest managed device has them, and the
  test fails if it does not.

They run on Gradle's managed devices ([§11.3](#113-emulators)): on the owner's machine
under its rules for emulators ([§10](#10-building-and-running-locally)), and on CI before a release
and for the pull requests that [§11.3](#113-emulators) lists.

**Memory errors in the C++ code** are looked for in two ways, because the bridge passes pointers
between threads and a mistake there may crash only now and then:

- **The debug build switches on [GWP-ASan](https://developer.android.com/ndk/guides/gwp-asan)**
  (`android:gwpAsanMode="always"`). It costs little, works from Android 11 on, and finds some
  errors, not all.
- **Part 7a runs these tests once with [HWASan](https://developer.android.com/ndk/guides/hwasan),**
  the checker Google recommends. It needs a phone with a 64-bit Arm processor and Android 14 or
  later, so CI's emulators cannot do it. If no such phone is at hand, the part's outcome says so.

### 9.5 The look

- **Roborazzi, on Robolectric's native graphics, renders each screen from fixtures,** with no
  device. The table states are the server's `protocol/look/*.json` and the web app's
  `tests/look/fixtures/*.json`: 42 of them, most of the sheets among them, which
  `tools/import_fixtures.py` copies. It renders at the windows of [§5.1](#51-choosing-a-table)'s
  second table, at the default and 130 % text, in both languages.
- **The screens' previews are the screenshot tests.** Each screen has Compose previews at those
  windows and text sizes, fed from fixtures. Roborazzi's preview support turns every preview into a
  screenshot test, so a new screen gets its tests by getting its previews, which Android Studio
  shows too. Tests that need a touch or a timing (a lifted card, a sheet half open) are written by
  hand.
- **Its pictures are committed as references, and CI checks every pull request against them**
  ([§11.2](#112-screenshot-references)). A change to how a screen looks shows up in the pull request
  as a changed picture.
- **The web app's pictures of the same states are what the app is compared with.** Its look page
  (`look.html?shot=…&lang=…`, built with `npm run build:look`) draws any of those fixtures in any
  window. `tools/web_shots/` opens it at the app's sizes, under a finger, and `tools/pair_shots.py`
  puts each of the app's shots beside its namesake as `compare-<window>-<state>.png`, app on the
  left and web app on the right, in a git-ignored folder.
- **For the pieces drawn on the Canvas,** compare with the desktop client's pictures too: its
  `tests/ScreenshotTool.cpp` shots.
- **Each visual part ends by linking these comparisons,** with a line or two on what matches and
  what still differs.
- **Every difference that remains is one the platform forces, one
  [§2.4](#24-where-android-does-it-its-own-way) lists, or one the owner has accepted,** and the
  part's outcome names it.

### 9.6 End to end

- **Part 4b:** the app on an emulator plays a whole solo game at a local server, built from this
  repository's submodule.
- **Part 6a:** a table's link opens the app. App Links are switched on by hand for the debug build
  (`adb shell pm set-app-links`) and tested with `adb shell am start` on the link.
- **Part 6b:** the app and two browser tabs with the web app play a game, with a drop and a return,
  at the same local server.
- **Part 9b:** the turn notification, against a test Firebase project.
- **On a real phone, once per part from 7b:** the developer option "Don't keep activities" and
  `adb shell am kill` during a solo game; the game must resume at the same trick.

### 9.7 Accessibility checks

The UI tests run with Android's Accessibility Test Framework checks on: touch targets, contrast and
missing labels. A failure fails the test, so [§8](#8-accessibility) stays true as screens change.
The two cases [§8](#8-accessibility) allows are the only suppressions, each named in the code.

### 9.8 Performance

[§11.6](#116-performance)'s budgets, measured with Macrobenchmark on the reference phone.

### 9.9 State restoration

Compose's `StateRestorationTester` checks [§4.8](#48-what-the-screens-remember) for each screen:
what was typed, chosen, opened or scrolled is still there after the state is saved and restored.
Part 7b's `am kill` test does the same for a whole solo game.

---

## 10. Building and running locally

**The owner's machine rules apply unchanged.** The section "Never freeze the owner's computer" in
the web repository's `CLAUDE.md` goes into this repository's `CLAUDE.md`, with their Android
equivalents:

- **Gradle** runs as `nice -n 19 ./gradlew …`, under a memory limit of its own, with
  `org.gradle.workers.max=2` and a capped heap (`org.gradle.jvmargs=-Xmx2g`) in
  `gradle.properties`.
- **The NDK build** uses Ninja, which takes every core unless told otherwise. The app's
  `CMakeLists.txt` sets a job pool of two compiles and one link:
  - `set_property(GLOBAL PROPERTY JOB_POOLS compile=2 link=1)`;
  - `CMAKE_JOB_POOL_COMPILE` and `CMAKE_JOB_POOL_LINK` set to them.
- **One heavy command at a time**, and long jobs in the background.
- **Every change to the app is tried on emulated phones first,** headless (`-no-window`), with two
  cores (`-cores 2`), one emulator at a time, never during a build, and stopped afterwards. The
  project has two of its own: a small phone with Android 8.0 (640 × 360) and a large one with
  Android 16 (915 × 412) and a camera cutout.
- **Then the owner tries it on a real phone,** from a short list, before the pull request is merged.
  The emulators are the first line of defence and that phone is the second.
- **Roborazzi's JVM screenshots** are the day-to-day check of the look.

The comment rules in the other repositories' `CLAUDE.md` go in too, and so does the web repository's
rule on its name: it is "the web app", never "the page", in everything written here.

**The comment rules come with their scripts.** The desktop repository's `check_comment_length.py`,
`check_comment_caps.py` and `check_comment_history.py`, in its `tools/`, are copied here and taught
to read Kotlin, whose block comments nest and whose raw strings may hold `//`. The third looks for
references to a plan, and is taught how this one writes them: it finds "phase 7" and "section 4.1"
today, but not "phase 7a", "part 7a", "§4.1", "D19" or "W5". CI runs all three
([§11.1](#111-continuous-integration)). The web app took the rules without the scripts, and at least
four of its pull requests broke them.

**What the owner's machine needs.** As of 2026-12-28:

- **It has** a JDK (21) and, in `~/Android/Sdk`, the platforms up to 36 and 37.1, build tools up to
  36.1.0, platform tools (`adb`), the command-line tools, the emulator, and system images of
  Android 16 and 8.0. The tools are not on the `PATH`, and `ANDROID_HOME` is not set.
- **It lacks** an NDK (r28 or later), the SDK's CMake, an image with 16 KB pages and, if the oldest
  Android the managed devices can run turns out to be 8.1, an image of that
  ([§11.3](#113-emulators)). Nothing uses them before part 7a, which installs them and
  asks first: the NDK is large.

**A local server** for the debug build is the submodule's own server, built and run as its
`README.md` says, under its machine rules.

**CI** runs on GitHub's machines, never on the owner's ([§11.1](#111-continuous-integration)).

**Pull requests** go against `master`. Change a PR's title or description through the REST API, as
the other repositories do. `gh pr edit` fails on the owner's repositories with a "Projects
(classic)" error.

---

## 11. CI, releases and the project around the app

### 11.1 Continuous integration

- **GitHub's own Linux runners, and no self-hosted ones** ([D23](#14-decisions-with-defaults)). CI
  never runs on the owner's machine, so the machine rules do not bind it, but it keeps fixed worker
  counts so that its runs are predictable.
- **The runner's image and the JDK are named by exact version,** never `ubuntu-latest`, which moves
  to a newer system by itself. The screenshot references depend on it too.
- **Every job has a time limit** (`timeout-minutes`), every download step one of its own, and every
  test one in the test runner. GitHub's default for a job is six hours. The limits come from
  measured runs, with room to spare.
- **One workflow runs on every pull request and every push to `master`.** It starts whatever branch
  the pull request aims at, and for a change of documents alone, because a required check that never
  starts would block the merge. A new push to a pull request cancels its older run. On `master`
  nothing is cancelled. It has:
  - **formatting and static analysis:** ktlint and detekt for Kotlin, Android Lint with warnings as
    errors, the Kotlin compiler's warnings as errors, and the comment scripts
    ([§10](#10-building-and-running-locally));
  - **the debug and release builds.** The release build runs R8 with resource shrinking. That it
    builds does not prove that it runs: R8 may remove or rename Kotlin that only C++ calls, and the
    app then crashes when it gets there. So the shrunk app is also run, by hand in part 4a and by
    the instrumented tests from part 7a ([§11.3](#113-emulators));
  - **the 16 KB check:** every 64-bit `.so` file in the bundle is aligned for 16 KB memory pages,
    which Google Play requires. AndroidX brings one from the start;
  - **the JVM tests:** layouts, protocol, store and queue, and the UI flows on Robolectric;
  - **the import tools' own tests, and the checksums of what they and `tools/layout_numbers/`
    wrote** ([§6.5](#65-assets)), from parts 1b and 2a;
  - **the screenshot check** against the committed references ([§11.2](#112-screenshot-references));
  - **the size check** ([§11.6](#116-performance)) and **the licence check**
    ([§11.8](#118-licences));
  - **the signature check.** `apksigner verify --print-certs` accepts the debug app, and the shrunk
    one wherever CI builds it, and both carry the certificate of the committed debug key
    ([§11.10](#1110-build-types)). The release's own file is checked where it is made
    ([§11.4](#114-releases));
  - **the library check.** A pull request fails when it brings the app a library with a known fault
    that is rated high or critical ([D43](#14-decisions-with-defaults)). A fault that has no repair
    yet is let through by its number, with the reason beside it. The check does not see what the
    native code is built from, such as jsoncpp. It takes three jobs, one after the other, and on
    `master` the first two run as well:
    - **Gradle writes the list of libraries** and marks the ones that ship (`setup-gradle` with
      `generate-and-upload`, and no configuration cache). The job fails when there is no list, or
      when nothing on it ships;
    - **the list is handed to GitHub** (`download-and-submit`, with
      `dependency-graph-continue-on-failure: false`). This job alone may write to the repository
      (`contents: write`), so it runs none of the pull request's code;
    - **GitHub's `dependency-review-action` compares it with `master`'s list.** It waits for both
      (`retry-on-snapshot-warnings`), and the job fails if GitHub still says that one is missing.
      The action by itself only mentions that, and passes.
- **A check that checked nothing fails:** no test found, no screenshot compared, no `.so` file in a
  bundle that should have one. Each check is seen to fail once, on a commit made for that, before
  anybody trusts it. The emulator job is the one exception ([§11.3](#113-emulators)).
  Another of the owner's Android projects has a lint job that runs nothing and has been green since
  its first day.
- **What a run leaves behind:**
  - **the debug app**, named after its branch and kept for 7 days. The owner can install a pull
    request's build on a phone straight from GitHub, beside the Play version
    ([§11.10](#1110-build-types)). A pull request open for longer gets a new one when CI runs again.
    GitHub's limit of 500 MB for such files counts for private repositories only, so it does not
    bind this one ([§11.9](#119-the-repository)). The upload fails when there is no file
    (`if-no-files-found: error`);
  - **on a failed screenshot check, Roborazzi's comparison pictures**: the reference, the new
    picture and their difference;
  - **the JVM tests' results, in the pull request's checks.** The one job that writes them gets
    `checks: write`.
- **Caches.** Each job keeps the downloads of its own Gradle build, with `actions/cache`.
  `setup-gradle`'s open-source cache would give all jobs one entry, filled by whichever ends first,
  and its other one is closed. The native build's output is keyed by the server submodule's commit.
- **The workflows are locked down.** Actions are pinned to commit SHAs, and the workflow token gets
  `contents: read` unless a job needs more. A tool that a workflow downloads, such as bundletool, is
  named by its version and checked against its checksum.
- **So is where libraries come from.** The build's projects may not add repositories of their own
  (`FAIL_ON_PROJECT_REPOS`), and Google's repository serves only Google's and AndroidX's groups.
- **`master` takes a pull request only when CI is green.** Branch protection, with the workflow's
  jobs as required checks, is set by the owner in GitHub's settings; part 1a asks for it
  ([§11.9](#119-the-repository)), and part 7a for the emulator job.
- **Dependency updates come as pull requests** from Dependabot, weekly and grouped, for the version
  catalog, the Gradle wrapper and the workflows' actions. Each must pass CI like any other pull
  request.

### 11.2 Screenshot references

- **Roborazzi's reference pictures are committed to git directly, not to Git LFS**
  ([D24](#14-decisions-with-defaults)), under `app/src/test/screenshots/`.
- **They are recorded and checked on Linux only**, by Robolectric's native graphics with the app's
  own bundled fonts. CI and the owner's machine then render the same pixels, where a Mac or another
  font would not. Part 1a checks that they do, with CI's exact image, and part 1b checks it again
  once the app's fonts are in: until then the only text is in Android's.
- **A reference changes only on purpose:** in a pull request that means to change how a screen
  looks, in a commit of its own, recorded with Roborazzi's record task. The reviewer sees the old
  and new pictures in the diff.
- **The web app's pictures are not CI's references.** They stand beside the app's in the
  side-by-side comparisons of [§9.5](#95-the-look), which a person judges.
- **Size.** A few hundred pictures, from tens of kilobytes each to half a megabyte, as the room's
  dithered light compresses badly. Every re-recording adds to the history, which is why references
  change only on purpose. From part 2a, most previews draw the room in one flat colour, and a few
  keep its light, to check that too.

### 11.3 Emulators

- **Gradle's managed devices** declare two headless emulators in the build: the oldest Android they
  can run and the newest, both phone-sized and held sideways. One Gradle task starts them, runs the
  instrumented tests ([§9.4](#94-the-core-on-the-phone)) and stops them.
- **The oldest may have to be Android 8.1.** The app's own oldest is 8.0, API 26
  ([D3](#14-decisions-with-defaults)), and Google supports managed devices [from API 27
  up](https://developer.android.com/studio/test/gradle-managed-devices). The Android Gradle plugin
  has an undocumented flag for older ones,
  `android.experimental.testOptions.managedDevices.allowOldApiLevelDevices`, and part 7a tries it.
  If it does not work, the managed device is 8.1, and the app is tried on 8.0 by hand, on an
  ordinary emulator, before each release.
- **Both say which system image they need,** because the defaults do not fit:
  - the newest asks for 16 KB memory pages (`pageAlignment`). The default may have pages of 4 KB,
    and the test of the library ([§9.4](#94-the-core-on-the-phone)) would prove nothing there;
  - the oldest asks for a 64-bit image without Google's services (`require64Bit`, and `aosp` as its
    `systemImageSource`). The default is a 32-bit Intel one, for which the app has no native code,
    and for Android 8.1 Google has no 64-bit Intel image with its services.
- **On the owner's machine** they run under its rules for emulators
  ([§10](#10-building-and-running-locally)).
- **On CI** they run in a workflow started by hand, in the release workflow and, from part 7a, on
  each pull request that touches what they guard ([D42](#14-decisions-with-defaults)): the bridge,
  `link/`, the solo record in `play/` (from 7b), the native build, the submodule, R8's keep rules,
  the version catalog, the Gradle files, the instrumented tests themselves or the workflow's own
  file. Dependabot's updates of libraries are among those. A suite that only runs by hand protects
  nobody.
- **GitHub's Linux runners** have the processor's acceleration that the emulator needs, but no
  graphics hardware. So the task gets
  `-Pandroid.testoptions.manageddevices.emulator.gpu=swiftshader_indirect` there, as Google's page
  on managed devices says.
- **A red run blocks the merge.** The job starts on every pull request, passes at once when nothing
  on that list has changed, and is one of the required checks: the owner adds it to them in part 7a.
  It is the one check that may pass without having checked anything, so it says that it did, and it
  fails when a path on its list no longer exists. A workflow that GitHub starts only for some files
  could not be one: it would block every pull request that it does not start for.
- **They test the shrunk app** ([§11.10](#1110-build-types)), so that what R8 took away by mistake
  is missed here first.

### 11.4 Releases

- **Versions come from tags.** A tag `vX.Y.Z` on `master` names the release. `versionName` is
  `X.Y.Z`, and `versionCode` is X × 10 000 + Y × 100 + Z, so it only ever grows, as long as Y and Z
  stay under 100. Each release has an entry in `CHANGELOG.md`.
- **Before the tag,** two things are done by hand: the benchmarks ([§11.6](#116-performance)) and,
  if the managed devices cannot run Android 8.0, a try of the app on it
  ([§11.3](#113-emulators)).
- **The tag starts the release workflow**, which, in this order:
  - stops if the changelog has no entry for the version, or if Y or Z is over 99;
  - stops if the tagged commit is not the newest on `master`, or if the jobs that list the libraries
    ([§11.1](#111-continuous-integration)) have not passed for it there. It waits for them if they
    are still running. The next step needs both: alerts are about `master` as it is now, and without
    a list there are none;
  - stops if Dependabot has an open alert, rated high or critical, for a library that ships, or if
    the question fails. This is for faults that became known after the library came in. Where there
    is no repair yet, the owner dismisses the alert, with the reason;
  - runs the instrumented tests on the managed devices, and stops if they fail;
  - builds the signed App Bundle, once;
  - checks its signature with two of Java's tools, because `apksigner` reads only APKs.
    `jarsigner -verify` has to accept the bundle and report no unsigned entry. It also succeeds on a
    file with no signature at all, so `keytool -printcert -jarfile` has to show a certificate too,
    with the upload key's fingerprint, which is written in the workflow;
  - makes that bundle's own APKs with bundletool, installs them on an ordinary emulator that the
    workflow starts, since a managed device runs only what Gradle has just built, and plays a
    scripted game there;
  - uploads that same file to Google Play's internal testing track, with Gradle Play Publisher,
    along with R8's mapping and the native debug symbols ([§11.7](#117-crash-and-freeze-reports));
  - attaches the bundle to a GitHub release.
- **A release that stopped** can be run again only while its commit is the newest on `master`. After
  that, the repair goes out as a new version, with a tag of its own.
- **Signing.** Google Play holds the app's signing key (Play App Signing). CI holds only the upload
  key, as GitHub secrets in a `release` environment that waits for the owner's approval. The Play
  service account's key is a secret there too. Nothing secret is ever in the repository. If the
  upload key leaks, Google Play can replace it.
- **The Firebase configuration file, `google-services.json`, is committed.** It holds the project's
  public identifiers, not secrets. One of them is a Google API key. It is restricted, in Google's
  console, to this app and to what Firebase needs. GitHub's secret scanning will probably report it
  all the same, and that alert is closed as expected. The server's service-account key (W5) is the
  secret.
- **Moving a release on** from internal to closed testing, and to production with a staged rollout,
  is the owner's, in the Play Console. A rollout widens only while Android vitals stay within
  [§11.6](#116-performance)'s targets.
- **`assetlinks.json`** (W5) names the app signing certificate's fingerprint, which the Play Console
  shows once the app is set up there, which can be done long before the release. The debug build is
  not named in it. Its links are switched on by hand, with `adb shell pm set-app-links`.
- **A new personal developer account cannot publish at once.** If the owner's Google Play account is
  a personal one made after 13 November 2023, Google asks for a closed test with at least 12 people
  who stay in it for 14 days before the app may go to production. Find the testers before part 11a
  starts.
- **The target API moves every year.** Google Play sets the least `targetSdk` for updates each
  August. Raising it is a pull request of its own, after reading that Android version's behaviour
  changes.

### 11.5 Old app versions and the server

- **The app sends its protocol version in `hello`,** 2 as this is written. The server is to accept
  the current and the previous one (W6, [§3.4](#34-w6-old-app-versions)).
- **An app too old for the server shows an "Update needed" page** instead of the lobby, with Google
  Play's in-app update (the immediate flow). Solo games and the tutorial still work on it.
- **The update itself can only be tried through Google Play.** Part 6a tests the page with Google's
  `FakeAppUpdateManager`. Part 11a tries the real thing by [Google's
  steps](https://developer.android.com/guide/playcore/in-app-updates/test): an older version, built
  to say a protocol the server does not know, is installed from an internal app sharing link. One
  with a higher version code is uploaded there, and its link is opened on the phone, but nothing is
  installed from the page it shows. The older one, opened again, then updates itself. The account on
  the phone must have had the app from Google Play before.
- **The order of a change to the protocol:** the server learns the new version while keeping the old
  one; the app release that speaks the new one is published; only then may a later deploy drop the
  old one.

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

- **Macrobenchmark** measures the start and a scripted trick's frame times (`StartupTimingMetric`,
  `FrameTimingMetric`). It runs on a real phone, when the owner asks and before each release.
- **A Baseline Profile** recorded from the same journeys ships in the app. It makes Compose's first
  frames faster.
- **CI checks the download size** with bundletool's size estimate for a reference phone, and fails
  above the budget.

### 11.7 Crash and freeze reports

- **Google Play's own reports only** (Android vitals): crashes and freezes from players who allow
  their phones to send them. No crash reporting library, no analytics, and nothing else that sends
  data ([D22](#14-decisions-with-defaults)). The visit counting that the web app and the server are
  getting is not for the app.
- **Each release uploads R8's mapping and the native debug symbols** (`debugSymbolLevel` set to
  `FULL`), so a crash in Kotlin or in the core reads as source lines in the Play Console.
- **The app logs nothing personal**, and its logs never leave the phone.

### 11.8 Licences

- **The app is GPL-3.0.** The About screen links to its source at the release's commit
  ([§4.3](#43-repository-layout)).
- **Google's closed libraries need a permission** ([D40](#14-decisions-with-defaults)). The code
  scanner and the in-app update (part 6a) and Firebase Cloud Messaging (part 9b) are closed, or
  bring closed parts with them. The GPL does not allow a program to be handed out in one piece with
  such libraries, unless the owners of all its code permit it. Section 7 of the GPL and of the AGPL
  provides for that, as an "additional permission":
  - **in this repository:** a paragraph that names the three libraries, beside the licence and in
    `README.md` from part 1a, and on the About screen from part 5c. It follows the [sample in the
    GNU FAQ](https://www.gnu.org/licenses/gpl-faq.html#GPLIncompatibleLibs);
  - **in the engine and the server,** before part 7a puts them into the app (W7): the same
    paragraph;
  - **nobody else has to agree.** Every commit in the engine, the server and the web app is the
    owner's or Claude's. The desktop client has one by somebody else, in its menu bar, which the app
    does not have;
  - **no code comes in from somebody else's GPL project,** because it would not have the permission.
- **An open-source licences screen** lists every library and font with its licence text. It is
  generated at build time with AboutLibraries. The fonts (OFL), the engine and `server/core`
  (AGPL-3.0-or-later) are not Gradle dependencies, so they are added to it by hand.
- **CI fails on a dependency whose licence is missing or not on the allowed list**, so a new library
  is a decision, not an accident. Google's closed libraries are on that list by name.

### 11.9 The repository

- **It is public,** since 2026-12-28. The app is GPL-3.0 and its About screen links to its source.
  GitHub's free plan also gives three things to public repositories only: branch protection, an
  environment that waits for an approval ([§11.4](#114-releases)), and CI on GitHub's standard
  runners without a limit on its minutes.
- **Its settings** are the owner's to switch on, in part 1a:
  - branch protection for `master` ([§11.1](#111-continuous-integration));
  - merged branches are deleted by GitHub;
  - Dependabot alerts, with the build's libraries reported to GitHub by `setup-gradle`, so that a
    known fault in one is heard of;
  - secret scanning and push protection, which are free for a public repository.
- **`CLAUDE.md`:** the machine rules and their Android equivalents
  ([§10](#10-building-and-running-locally)), the comment rules, the web app's name, how a pull
  request is reviewed ([§12](#12-phases)), and how to edit one.
- **`README.md`:** what the app is, how to build, run and test it, how to record screenshots, how to
  bring in the web app's changes (the layouts' numbers, the strings, the fixtures), and a link to
  this plan.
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
  `local.properties` when that names one, such as a local copy of the server at `10.0.2.2` from the
  emulator. Otherwise it is the live server ([D30](#14-decisions-with-defaults)).
- **The debug key is committed.** Without that each machine makes its own, CI's a new one in every
  run, and Android refuses to install one build over another. It protects nothing: it signs no app
  that is published.
- **Installing the debug app from GitHub may get harder.** From January 2027 Google extends, step by
  step, its [demand for a registered
  developer](https://developer.android.com/developer-verification/guides) behind every app on a
  certified phone, wherever the app comes from. An app installed with `adb` is exempt. For others
  there is a longer way that takes a day's wait, once. The debug app has an id of its own, which
  Google Play does not register. Part 1a finds out what a phone asks for then, and writes it into
  the `README.md`.
- **Release** is built only on CI, signed with the upload key, with R8 and resource shrinking. Its
  server address is fixed at the live server.
- **Shrunk** is the release build signed with the debug key. It is for trying what R8 leaves: by
  hand in part 4a, and by the instrumented tests from part 7a. Until 7a it also has the ways into a
  solo game on the server ([§4.1](#41-one-protocol-three-sources)), without which there would be no
  game to try. From then on it differs in nothing else.
- **No product flavours yet.** FCM stays behind one small interface, so a build without it, which
  F-Droid would need ([D17](#14-decisions-with-defaults)), would be a flavour rather than a rewrite.

### 11.11 Network and backups

- **The network security configuration allows only HTTPS in a release build.** The debug source set
  has its own configuration, which allows plain connections to the local hosts the debug server may
  be on (`10.0.2.2` and `localhost`), and trusts user-installed certificates for a debugging proxy.
  A release build never contains it.
- **Backups follow explicit rules,** `dataExtractionRules` for Android 12 and later and
  `fullBackupContent` before that. Google's cloud backup and the transfer to a new phone both carry
  the settings, your name, gender and portrait, the last New Game and the solo record
  ([D31](#14-decisions-with-defaults)). They leave out the file with the server's token and the FCM
  token ([§7.4](#74-settings-and-identity)).

---

## 12. Phases

The phases are the steps towards the app, in order. Nine of the eleven are cut into parts: 1a, 1b
and so on. A part ends in something that can be seen working, or waits for something its neighbour
does not ([D41](#14-decisions-with-defaults)). Wherever this plan speaks of a part, a phase that is
not cut, 8 or 10, counts as one.

- **Every part is done only when** it builds and passes its tests under the machine rules, on the
  owner's machine and on CI, what it changes in the app has been tried on the emulators, and its
  debug app installs on a phone and passes the owner's short list there
  ([§10](#10-building-and-running-locally)). The lists below do not repeat it.
- **A part is one pull request where it can be, and more when it grows.** About 1,500 lines of code
  written by hand is the sign to cut. Imported files, generated numbers and screenshots do not
  count, and go into commits of their own.
- **Each pull request goes into `master` on its own,** once its CI is green and its review is dealt
  with. Nothing is published before part 11a, so `master` can hold an app that is half built.
- **Each pull request is reviewed** by the procedure in the server plan's
  [§13](https://github.com/conectionist/romanian_whist_server/blob/master/docs/server-plan.md#13-phases):
  a reviewer who starts cold, findings rated for severity and for the work to fix them, and nothing
  fixed before the owner decides. The findings go into the pull request as a table, each with what
  became of it. The owner decides each time whether the fixes get a cold review of their own. It is
  worth asking: in the other projects, a review of the fixes alone found between 4 and 24 more
  problems each time.
- **A new test is seen to fail once,** with the code it guards broken on purpose.
- **A part's outcome is written under it** when it closes: what was built, what the owner decided,
  where the build departed from this plan, and what was not tried, on which kinds of phone. What is
  left over becomes an issue in this repository.
- **Phases 8 and 10 are whole.** The tutorial's script is of no use without its coach, and phase 10
  is one round of trying and repairing. They too may take several pull requests.

Sizes are relative: S, M, L.

| # | Phase | Size | Parts | Waits for |
|---|---|:-:|---|---|
| 1 | [Skeleton](#phase-1-skeleton--s) | S | 1a, 1b | – |
| 2 | [The two layouts](#phase-2-the-two-layouts--l) | L | 2a, 2b | – |
| 3 | [The table, drawn](#phase-3-the-table-drawn--l) | L | 3a, 3b, 3c | – |
| 4 | [Play, up to a solo game on the server](#phase-4-play-up-to-a-solo-game-on-the-server--l) | L | 4a, 4b | – |
| 5 | [Menus, pages and sheets](#phase-5-menus-pages-and-sheets--l) | L | 5a, 5b, 5c | – |
| 6 | [Online tables](#phase-6-online-tables--l) | L | 6a, 6b | – |
| 7 | [Solo on the phone](#phase-7-solo-on-the-phone--m-needs-w2-w3-and-w7) | M | 7a, 7b | 7a: W2 and W7. 7b: W3 |
| 8 | [The tutorial](#phase-8-the-tutorial--m) | M | – | – |
| 9 | [Turn notifications and the system's pieces](#phase-9-turn-notifications-and-the-systems-pieces--m-needs-w5) | M | 9a, 9b | 9b: W5 |
| 10 | [Accessibility and the Romanian review](#phase-10-accessibility-and-the-romanian-review--m) | M | – | – |
| 11 | [Release](#phase-11-release--m) | M | 11a, 11b | 11a: `assetlinks.json`. 11b: W6 |

W2, W3 and W5 to W7 are described in [section 3](#3-what-the-other-repositories-provide). The order
may change in two places:

- **If 7a, 7b or 9b is waiting for the server,** phase 8, part 9a or phase 10 can go first. Then:
  - the shortcut that resumes a game comes with whichever of 7b and 9a is later;
  - what is made after phase 10, such as the resume card and the notifications, gets phase 10's
    checks in the part that brings it: the owner's review of its Romanian, TalkBack heard by a
    person, the keyboard, and text at 200 %.
- **If a game on a phone is wanted sooner,** the compact table (2b and 3c) can wait until after 4b.
  Then 3a draws its pieces at the phone's places only. 3c draws them at the compact table's too,
  gives that table the motion of 4a and the touches of 4b, and tries on a tablet what 4b would have.

### Phase 1: skeleton — S

#### 1a: the project

- **Work:**
  - the Gradle project, with one app module and the version catalog;
  - the repository's files: `CLAUDE.md`, `README.md`, `.editorconfig`, `.gitignore` and the pull
    request template ([§11.9](#119-the-repository)), and the licence's permission for Google's
    libraries ([§11.8](#118-licences));
  - CI ([§11.1](#111-continuous-integration)): formatting, static analysis, lint, both builds, the
    JVM tests, the screenshot check, the size, licence, signature and library checks; Dependabot;
  - the comment scripts, taught to read Kotlin ([§10](#10-building-and-running-locally));
  - Roborazzi and its preview support ([§11.2](#112-screenshot-references));
  - the build types, the network security configuration and the backup rules
    ([§11.10](#1110-build-types), [§11.11](#1111-network-and-backups));
  - the agent commands, and the repository's settings, which the owner switches on
    ([§11.9](#119-the-repository));
  - one activity, landscape, edge to edge and immersive, with nothing on it but the app's name,
    which is also the first screenshot reference.
- **Done when:**
  - CI is green on this part's pull request, and `master` requires it (the owner sets this);
  - each of CI's checks has been seen to fail once;
  - the debug app from this part's pull request installs on a phone from GitHub, over the one from
    an earlier run, and turns itself sideways there.

**Outcome** (branch `phase-1a-project`,
[#12](https://github.com/conectionist/romanian_whist_android/pull/12)). All of the work above is
built. The pull request holds the evidence: CI's runs, each check seen to fail, the cold review's
table, and the trial on the owner's phone.

- **The owner decided:**
  - a pull request for 1a and one for 1b, each with its own review and approval;
  - every change is tried on two emulated phones first, and then on the owner's own
    ([D42](#14-decisions-with-defaults));
  - the NDK and CMake wait for part 7a, the first to need them;
  - all 12 of the review's findings were fixed, and the check for 16 KB memory pages was added;
  - the repository's settings ([§11.9](#119-the-repository)) were switched on by the agent, with
    the owner's leave.
- **Where it departs from the plan, or adds to it:**
  - **about 2,800 lines written by hand,** well over the sign to cut. Half are the check scripts
    and their tests, which make little sense without the workflow that runs them;
  - **the screenshots are compared exactly.** Roborazzi's own comparison lets slightly different
    colours pass, so the app's tests have one that does not;
  - **lint checks whose answer depends on the date are off,** such as "a newer version exists". They
    would turn CI red with no change of ours, and Dependabot does that job;
  - **the first library review has nothing to compare with,** as `master` holds no build yet.
    `tools/check_snapshots.py` lets that one case pass, and part 1b removes the exception.
- **For the parts to come:**
  - **Android 8 to 10 can bring the system bars back by themselves,** when the app was killed while
    it showed and is started again at once. The app then keeps the focus, and its window insets do
    not change, so `MainActivity` listens for the old system-UI flags as well. The emulated phones'
    command tries this case;
  - **only libraries under Apache-2.0 are let in so far.** One under another licence stops every
    build, until its licence is looked at and added to the list;
  - **a pull request from a fork cannot go green,** as its token may not hand GitHub the list of
    libraries.
- **Not tried:** a tablet, a foldable, and the versions between Android 8.0 and 16. What a phone
  shows under Google's developer verification is not known either: the `README.md` has what Google
  says so far.

#### 1b: what comes from the other repositories

- **Work:**
  - the server repository as a submodule, for its fixtures and catalogues;
  - the protocol's types and decoder ([§9.2](#92-the-protocol));
  - the imports: `tools/import_assets.py` with the art and fonts, `tools/import_strings.py` with
    both languages, and `tools/import_fixtures.py` ([§6.5](#65-assets), [§6.6](#66-languages),
    [§9.5](#95-the-look)), with their own tests and CI's check of their checksums;
  - the theme: colours, fonts and panels, dark only and without dynamic colour
    ([§4.2](#42-technology));
  - the splash screen;
  - the turn and too-small pages, with their references.
- **Done when:**
  - the decoder reads all 33 fixtures, and what it does not know ends nothing and is logged, as the
    first three tests of [§9.2](#92-the-protocol) show;
  - each import tool, run twice, writes the same files, and CI has been seen to fail on one changed
    by hand;
  - CI and the owner's machine render the same pixels with the app's own fonts
    ([§11.2](#112-screenshot-references));
  - on a phone, the app shows the turn and too-small pages in split screen, in both languages.

**Outcome** (branches `phase-1b-protocol`,
[#14](https://github.com/conectionist/romanian_whist_android/pull/14), and `phase-1b-imports`,
[#15](https://github.com/conectionist/romanian_whist_android/pull/15)). All of the work above is
built. The pull requests hold the evidence: CI's runs, the new checks seen to fail, the cold
reviews' tables, and the trials on the emulators and the owner's phone.

- **The owner decided:**
  - two pull requests, as the work had grown to more than twice the sign to cut: the protocol, and
    then what shows;
  - the app's own words on the two pages, in both languages, and one more sentence, for a device
    that is sideways already;
  - of the first review's 14 findings 12 were settled, and of the second's 12, 10. The turn page's
    advice on a squarish display and a Dependabot entry for the tools' Pillow were left.
- **Where it departs from the plan, or adds to it:**
  - **the server's repository is at v1.3.0,** which came out while this part was built. Its protocol
    is the same as in v1.2.0;
  - **six portraits are drawings,** and are imported as vector drawables, not as WebP;
  - **CI also checks** that the download is not split by language, and that the table states for
    screenshots are in the debug app only.
- **For the parts to come:**
  - **the shrinker drops the art no screen shows yet,** which will add about 1.3 MB to the download.
    A card or portrait looked up by its name needs a rule to keep it;
  - **the 16 reference pictures take 3.9 MB.** The owner decided that most previews get a flat
    background before part 2a adds more ([§11.2](#112-screenshot-references));
  - **the words are changed in `tools/strings/`,** never in the files written from them.
- **Not tried:** a real tablet or foldable, the versions between Android 8.0 and 16, and a real
  screen reader.

### Phase 2: the two layouts — L

#### 2a: the phone's layout

- **Work:**
  - `window/`: the choice of table, the scaled densities and the text-size rule
    ([§5.1](#51-choosing-a-table), [§5.2](#52-drawing-and-scaling)). Until 2b no window gets the
    compact table;
  - `tools/layout_numbers/` with its test, the numbers it writes ([§9.1](#91-the-layouts)), and CI's
    check of their checksums ([§6.5](#65-assets));
  - `layout/`: the phone's table ([§5.3](#53-the-phones-table)), with the spacings for 48 dp targets
    as parameters;
  - a debug screen that draws a layout's boxes in outline;
  - the flat background of most previews ([§11.2](#112-screenshot-references)).
- **Done when:**
  - for the phone's table, the port gives the web app's numbers for every window, number of players
    and panel size in the files;
  - the overlap tests pass with the app's own spacings, at font scales 1, 1.3 and 2;
  - the debug screen's boxes, at the windows of [§5.1](#51-choosing-a-table) that get the phone's
    table, lie on the web app's pictures of the same windows.

#### 2b: the compact layout

- **Work:** `layout/`: the compact table with its solver ([§5.4](#54-the-compact-table)), its
  spacings for 48 dp targets as parameters, and its numbers. The choice of table now asks it whether
  it fits.
- **Done when:**
  - the three things 2a asks for hold for the compact table too;
  - every window of [§5.1](#51-choosing-a-table)'s second table gets the table that is listed there.

### Phase 3: the table, drawn — L

All of it still and from fixtures. Each part brings the previews of what it draws, which are the
screenshot tests ([§9.5](#95-the-look)), and TalkBack's labels for it ([§8](#8-accessibility)).

#### 3a: the felt and the cards

- **Work**, at the places the two layouts give:
  - the table top, the trump's tray, the racks, the played cards, the lead mark and the winning
    card's glow;
  - the hand: fan, lift and dimming.
- **Done when:**
  - the pieces drawn on the Canvas are compared with the desktop's pictures;
  - every difference is named. The owner approves these comparisons with 3b's.

#### 3b: the phone's table

- **Work:**
  - the players' plates, with their pills and presence, and the cards held up in a Forehead round;
  - the round chip, the buttons, the trick panel and the scores in each of their forms, and their
    tabs;
  - the bids, the line above your hand, the Forehead notice, and the notices at the top.
- **Done when:**
  - the comparisons with the web app are linked, for 2 to 6 players, bidding, playing and Forehead,
    in both languages, at every window of [§5.1](#51-choosing-a-table) that gets this table;
  - every difference is named;
  - the table has been looked at on a real phone, held in the hand;
  - the owner approves, 3a's comparisons included.

#### 3c: the compact table

- **Work:**
  - the players' slim cards, with their pills and presence, and the cards held up in a Forehead
    round, each drawn larger over the portrait as well;
  - the round panel, the icon buttons, the trick panel and the scores in each of their forms, and
    their tabs;
  - the bids with their question, the Forehead notice, and the notices at the top.
- **Done when:**
  - what 3b asks for holds at every window that gets the compact table;
  - the table has been looked at on a tablet, or an emulator of one;
  - the owner approves.

### Phase 4: play, up to a solo game on the server — L

#### 4a: watching a game

- **Work:**
  - `RemoteLink`: `hello`, the token, `sync`, reconnecting, and noticing a silent server
    ([§4.1](#41-one-protocol-three-sources));
  - the store and the playback queue ([§4.5](#45-the-store-and-the-playback-queue)), with the web
    app's tests;
  - motion ([§6.3](#63-motion-and-touch)), the four stops of card animations, and reduced motion;
  - a button, in the debug and shrunk builds, that sends `createSolo` for a game to watch.
- **Done when:**
  - a watched solo game at the live server plays to its end on a phone, with every move animated;
  - a phone that loses its network in the middle and gets it back goes on;
  - the shrunk build ([§11.10](#1110-build-types)) does the same.

#### 4b: playing a game

- **Work:**
  - the hand's touches: the tap, a finger that slides off, the rest after a press, the lock, primary
    pointers only, and the flick;
  - bidding, the Forehead notice's hold, the panels' tabs, and the countdown ring;
  - a bare New Game in the debug and shrunk builds, a Continue between rounds, and the last trick.
- **Done when:**
  - a whole solo game is played at the live server, on a phone and on a tablet or an emulator of
    one;
  - a phone that loses its network in the middle of a game you play, also with a bid or a card asked
    for and with a card on its way, goes on when it gets it back;
  - the touch tests pass, and no sequence of touches plays two cards;
  - swipes to go Home, from the bottom edge, play no card on a phone with gesture navigation, or the
    flick is gone ([§6.3](#63-motion-and-touch)).

### Phase 5: menus, pages and sheets — L

Each part is done when, for the pages and sheets it adds:

- the comparisons with the web app are linked, on both tables;
- they have been used on a real phone;
- Back does what [§7.3](#73-back) says on every screen the part adds or touches, the table and the
  main menu included;
- [§9.9](#99-state-restoration)'s tests pass, and so does the one that goes through each with Tab;
- the owner approves.

The same is asked of the later parts that add a page, a sheet, a card or a notice: 6a, 6b, 7b, phase
8, 9b and 11a. A piece the web app does not have is compared with the old mock-up's, where that has
one ([§6.1](#61-who-decides-what)).

#### 5a: getting around

- **Work:**
  - the main menu, and New Game with its folded sections;
  - the sheets' frames (side, bottom, page, and the compact table's dialog), one opened from
    another, and Back ([§7.3](#73-back));
  - the menu list, and leaving a table;
  - pause for a solo game: under the menu list, under a sheet the player opened, and under the turn
    and too-small pages ([§4.4](#44-solo-on-the-phone));
  - what the screens remember ([§4.8](#48-what-the-screens-remember)).
- **Done when**, besides: a solo game is started and paused as in the finished app. Leaving one ends
  it, after a question, until 7b brings the card for a game that waits: there is no way back to it
  before then, and the server starts no other while the player is still at it.

#### 5b: the game's results

- **Work:**
  - the end of a round, the round history, the last trick, the final results;
  - the score race.
- **Done when**, besides: a solo game is played from the main menu to its final results, and Play
  again starts the next.

#### 5c: settings and rules

- **Work:**
  - the Settings screen ([§7.4](#74-settings-and-identity)), with the language, and About with the
    licence's permission ([§11.8](#118-licences));
  - the rules at a glance and in full.
- **Done when**, besides: the app changes language in Settings and in Android's own settings, with a
  game on.

### Phase 6: online tables — L

#### 6a: getting to a table

- **Work:**
  - Play online, Create a table and the lobby, and what a busy server answers;
  - the "Update needed" page and the in-app update ([§11.5](#115-old-app-versions-and-the-server));
  - App Links, QR codes and the share sheet ([§7.5](#75-links-qr-codes-and-sharing)).
- **Done when**, besides [what phase 5 asks](#phase-5-menus-pages-and-sheets--l):
  - two phones and a browser meet at one table of the live server, and the host starts the game;
  - an app that says a protocol the server does not know shows "Update needed";
  - a link and a QR code each open Play online with the code filled in ([§9.6](#96-end-to-end)).

#### 6b: staying at it

- **Work:**
  - presence, drops and returns, the turn timer, the round hold;
  - every notice of an online table, the one that says the server is about to restart included
    ([§4.7](#47-at-an-online-table-in-the-background));
  - going to the background and coming back.
- **Done when**, besides [what phase 5 asks](#phase-5-menus-pages-and-sheets--l):
  - two phones and a browser finish a game at the live server;
  - a phone sent to the background mid-game and brought back carries on, also after a computer
    player took its seat;
  - how long a phone may be away before it loses its seat is measured and written down, for W5
    ([D13](#14-decisions-with-defaults)).

### Phase 7: solo on the phone — M (needs W2, W3 and W7)

#### 7a: the core on the phone (needs W2 and W7)

- **Work:**
  - the NDK and CMake on the owner's machine, after asking the owner
    ([§10](#10-building-and-running-locally));
  - the NDK build of the core and the engine, with 16 KB pages, and CI's check for them;
  - the JNI bridge and `LocalLink`, with their tests ([§9.4](#94-the-core-on-the-phone)), but for
    the one that replays a record, and with that section's two memory checks;
  - the managed devices, which run those tests on the shrunk app, also on CI, where the owner makes
    their job a required check ([§11.3](#113-emulators));
  - New Game starts a local game, played or only watched. Solo games on the server are removed;
  - pause for a game on the phone: where 5a has it, and in the background as well.
- **Done when:**
  - on the reference phone, an app that was just installed and has never been online plays a whole
    solo game in flight mode;
  - a pull request that breaks one of the instrumented tests cannot be merged;
  - Reckoner Gamma and Delta's decision times on the reference phone are written into the outcome.
    If they make the game wait noticeably, the owner decides what to do.

#### 7b: surviving a kill (needs W3)

- **Work:**
  - the solo record, its card on the main menu, and resuming after the app is killed
    ([§4.6](#46-a-solo-game-survives-the-app-being-killed));
  - the test that replays a record ([§9.4](#94-the-core-on-the-phone));
  - the shortcut that resumes a game, if 9a is already there.
- **Done when**, besides [what phase 5 asks](#phase-5-menus-pages-and-sheets--l): the app killed
  mid-trick resumes at the same trick, and one killed again and again while computer players move
  never finds a record it cannot read.

### Phase 8: the tutorial — M

- **Work:** [§4.9](#49-the-tutorial): the script as a source of messages, the 45 steps, the coach's
  bubble with its fold, the dim and the rings, the open cards, and the Tutorial button.
- **Done when**, besides [what phase 5 asks](#phase-5-menus-pages-and-sheets--l):
  - the lesson can be walked from the first step to the last on both tables, in both languages, with
    the network off;
  - a test walks it at the windows of [§5.1](#51-choosing-a-table) and checks what the web app's
    `tests/look/tutorialTables.spec.ts` does: the bubble is inside the window, off what is lit where
    it can be, and its words fit;
  - it can be followed with TalkBack.

### Phase 9: turn notifications and the system's pieces — M (needs W5)

#### 9a: the system's small pieces

- **Work:** launcher shortcuts, the buzz, keeping the screen on
  ([§7.7](#77-shortcuts-haptics-the-screen)). The shortcuts are New Game and Join a table, and the
  one that resumes a game if 7b is already there.
- **Done when:** the shortcuts work, and the buzz and the screen follow their settings.

#### 9b: turn notifications (needs W5)

- **Work:**
  - the app's side of W5: `appState` when it goes to the background and comes back, and
    `registerPush` with its FCM token ([§3.3](#33-w5-what-the-server-adds-for-android),
    [§4.7](#47-at-an-online-table-in-the-background));
  - FCM; the permission, asked in the lobby; the channels;
  - the turn notification, with its countdown and its actions, `delegate` behind one of them
    ([§7.6](#76-turn-notifications)).
- **Done when**, besides [what phase 5 asks](#phase-5-menus-pages-and-sheets--l):
  - a phone in the background gets the turn notification, and Open goes to the table with the time
    left;
  - Let the computer play makes that move;
  - a player who answers the notification in time has not lost their seat.

### Phase 10: accessibility and the Romanian review — M

- **Work:**
  - TalkBack, on both tables: the live region, custom actions, and the labels of every screen heard
    by a person;
  - the keyboard;
  - text sizes up to 200 %;
  - the owner's review of the app's own Romanian: the words the web app does not have.
- **Done when:**
  - the owner has reviewed the Romanian;
  - a game can be played with TalkBack alone, and with a keyboard alone;
  - nothing is cut off in any sheet or page at 200 % text.

### Phase 11: release — M

#### 11a: the release pipeline

- **Work:**
  - the app set up in the Play Console, Play App Signing, and `assetlinks.json` with its
    fingerprint, in the web repository;
  - the release workflow ([§11.4](#114-releases)): versions from tags, everything that stops it,
    open alerts among them, the signed App Bundle and the check of its signature, the upload key in
    a protected environment, Gradle Play Publisher, R8's mapping and the native symbols;
  - the managed devices in that workflow ([§11.3](#113-emulators)), and the bundle tried
    on an emulator before it is uploaded;
  - Macrobenchmark, the Baseline Profile, and [§11.6](#116-performance)'s budgets and vitals
    targets;
  - the About screen's link to the source, and the open-source licences screen
    ([§11.8](#118-licences)).
- **Done when**, besides [what phase 5 asks](#phase-5-menus-pages-and-sheets--l):
  - a tag on `master` puts a signed bundle on the internal testing track, through CI alone;
  - each thing that should stop a release has been seen to stop one;
  - on a phone set to English alone, the app is installed from Google Play and first opened in
    flight mode. It plays a solo game, and changes to Romanian in Settings;
  - the budgets are met on the reference phone;
  - a table's link opens the released app with no question asked;
  - an older version installed through Google Play updates itself from "Update needed"
    ([§11.5](#115-old-app-versions-and-the-server)).

#### 11b: the way to the public (needs W6)

- **Work:**
  - W6, live on the server;
  - the Play Console listing;
  - the privacy policy and the data safety form: no accounts, a display name, the FCM token, and no
    data collected beyond Google Play's own reports;
  - internal testing, then closed testing, with 12 testers for 14 days if Google asks for them
    ([§11.4](#114-releases)), and the pre-launch report.
- **Done when:** the app is on the closed testing track, and the pre-launch report has no crashes.

---

## 13. Risks

| Risk | What keeps it small |
|---|---|
| The web app's design moves while the app is being built | The layouts' numbers, the strings and the fixtures are imported by tools at a recorded commit, so a change shows up as a difference and not as a surprise. [§6.1](#61-who-decides-what) says to look before each phase |
| The layout port is wrong in a window nobody looks at | It has to give the web app's numbers for a grid of windows, and pass the overlap tests with its own spacings ([§9.1](#91-the-layouts)) |
| The core does not build with the NDK | `server/core` has no Drogon in it and few dependencies. The two doubtful points, `std::jthread` and jsoncpp, are named in [§3.1](#31-w2-the-core-on-the-phone), and W2 can be tried in the server repository at any time, long before part 7a needs it |
| The core stops building for Android as the server repository changes | An NDK build in the server repository's CI catches it where it is made |
| Something from another repository is late | Only five parts wait for one: 7a (W2 and W7), 7b (W3), 9b (W5), 11a (`assetlinks.json`) and 11b (W6). The rest can be finished first |
| Android kills a solo game | Records and replay ([§4.6](#46-a-solo-game-survives-the-app-being-killed)), tested with `am kill` from part 7b on |
| An update to the app cannot replay an older record | The record carries every decision, so nobody is asked again, and the engine's version. Where it still cannot be replayed, the player is told ([§3.2](#32-w3-records-and-replay)) |
| Reckoners think slowly on old phones | Measured in part 7a ([D21](#14-decisions-with-defaults)) |
| A flick is taken for the gesture to go Home, or the other way round | Flicks that start in the system's gesture area are ignored. Part 4b tries it on a phone, and the flick goes if it gets in the way |
| The scaled density surprises Compose (text rendering, touch slop, ripples) | Part 2a's debug screen shows it early. The fallback is `graphicsLayer` scaling for the table alone |
| Turn notifications arrive late or never (Doze, makers' battery savers) | High-priority FCM data messages. The computer player is the safety net: a missed notification costs a move, not the game |
| A player who looks at another app loses their seat | Today they do after about a minute, and get it back when they return. W5 gives them their turn timer instead ([§3.3](#33-w5-what-the-server-adds-for-android)) |
| The look takes longer than planned | Phases 2, 3 and 5 are sized L. Comparisons close every visual phase |
| An old app meets a newer server | The server accepts the previous protocol version too (W6), and the app asks to be updated past that ([§11.5](#115-old-app-versions-and-the-server)) |
| The app's licence does not allow Google's closed libraries | An additional permission in the app, the engine and the server, and no code from other GPL projects ([§11.8](#118-licences)) |
| Google Play refuses the app or delays it | The known rules are in the plan: the target API and the testers ([§11.4](#114-releases)), and 16 KB pages, which CI checks |
| Screenshots differ between machines, and the check fails for no reason | References are recorded and checked on Linux only, with the app's own fonts ([§11.2](#112-screenshot-references)) |
| The repository grows with every re-recorded screenshot | References change only on purpose, in commits of their own. Git LFS was considered and declined ([D24](#14-decisions-with-defaults)) |
| The upload key leaks | It lives only in a protected GitHub environment. Google Play holds the signing key and can replace the upload key |
| A dependency update breaks the app | Dependabot's pull requests pass CI before they merge |
| A library in the app has a known fault | One rated high or critical fails the pull request that brings it in, and stops a release while its alert is open ([§11.1](#111-continuous-integration), [§11.4](#114-releases)). Neither sees what the native code is built from |
| The app that players get is not the one that was tested | The instrumented tests run on the shrunk app, and the release workflow starts the very bundle it uploads ([§11.3](#113-emulators), [§11.4](#114-releases)) |
| A check is green because it checked nothing | Each fails when it finds nothing to do, and is seen to fail once ([§11.1](#111-continuous-integration)) |
| A newer server sends something an installed app does not know | The app ignores it, or falls back to something plain, and logs it ([§4.1](#41-one-protocol-three-sources)) |
| Google asks for a registered developer behind the debug app | `adb` stays open. Part 1a finds out what a download from GitHub needs ([§11.10](#1110-build-types)) |
| A crash nobody can read | R8's mapping and the native symbols go up with every release ([§11.7](#117-crash-and-freeze-reports)) |
| A debug-only allowance reaches a release build | Plain connections and the configurable server address live in the debug source set and build type only ([§11.10](#1110-build-types), [§11.11](#1111-network-and-backups)) |

---

## 14. Decisions, with defaults

The plan assumes each default until the owner decides otherwise. A decision that was replaced keeps
its number and says what replaced it.

| # | Question | Default |
|---|---|---|
| D1 | Native, or the web app in a Trusted Web Activity (a browser window without its bars)? | Native: Kotlin and Jetpack Compose. It is the only way to solo games with no connection, notifications from the server, and the system's pieces. When this was first decided the web app also had no layout for a phone. It has one now, but the other reasons stand |
| D2 | Where do solo games run? | On the phone, in the server repository's `server/core` built with the NDK. The server is for online tables. See D36 for the time until then |
| D3 | The oldest Android? | 8.0 (`minSdk` 26). Older phones are few, and older versions lack pieces this plan uses, such as notification channels |
| D4 | Turn notifications: push, or a foreground service? | Push (FCM), which needs the server's W5 |
| D5 | Held upright? | **Decided by the owner, 2026-10-30:** the app asks to be turned |
| D6 | The smallest window? | ~~640 × 360 dp, the owner's call of 2026-10-30.~~ **Replaced on 2026-12-27** by the web app's rule: the phone's table is drawn smaller down to 0.6 of its size, which is 384 × 216 dp. A phone with its display size turned up is under 640 × 360, and the old limit would have locked it out |
| D7 | How does the layout grow? | ~~One design, scaled, and the desktop's layout from 1100 × 740 dp, the owner's call of 2026-10-30.~~ **Replaced on 2026-12-27** by the web app's two tables (D33). Large text still counts as a smaller window |
| D8 | Wide phones? | ~~The trick's details and the scores sit beside the table.~~ **Replaced on 2026-12-27** by the web app's panels at the window's foot, beside your hand, with their tabs |
| D9 | Your own plate? | ~~At least 30 % of every card shows above it.~~ **Replaced on 2026-12-27** by the web app's: a thinner plate over the foot of your hand, and at least half of each card in view |
| D10 | The winning card? | **Decided by the owner, 2026-10-30:** a glow, and no star. The web app has the same |
| D11 | Where do notices go? | At the table, at the top between the buttons and the round chip, as in the web app. On the menus and in the lobby, a snackbar |
| D12 | "Let the computer play" on the turn notification? | Yes, which needs the server's `delegate` (W5) |
| D13 | How long does a phone in the background keep its seat? | As long as its turn timer gives it, for a member with a push token (W5). Everyone else keeps the server's 30 s of grace. Part 6b measures what happens today |
| D14 | Reading QR codes | Google's code scanner, which needs no camera permission. Without Play services, the camera app and the App Link |
| D15 | Screenshot tests | Roborazzi on Robolectric's native graphics |
| D16 | The application id | `io.github.conectionist.romanianwhist`. Once published, it cannot change |
| D17 | Where is the app published? | Google Play only. F-Droid would need a build without FCM, so later, if wanted |
| D18 | Can a bid be taken back? | ~~For four seconds, before it goes to the table.~~ **Dropped by the owner on 2026-12-27:** a bid goes at once, as on the desktop and in the web app |
| D19 | Playing a card | **Decided by the owner, 2026-12-26:** one tap, as on the desktop and in the web app. A flick upwards plays it too (confirmed 2026-12-27), and there is no setting for two taps |
| D20 | Languages | English and Romanian, as Android's per-app language |
| D21 | The reference phone | The slowest phone at hand with a 360 dp short side and Android 8 or later. Part 7a measures the Reckoners on it |
| D22 | Crash reports | **Decided by the owner, 2026-10-30:** Google Play's own reports only. No analytics either |
| D23 | Where CI runs | **Decided by the owner, 2026-10-30:** GitHub's own runners, no self-hosted ones |
| D24 | Where the screenshot references live | **Decided by the owner, 2026-10-30:** in git directly, not Git LFS |
| D25 | Dependency updates | Dependabot, weekly and grouped |
| D26 | Code style | Kotlin in Kotlin's own style, enforced by ktlint. C++ in the owner's house style, with Allman braces, as in the desktop client |
| D27 | Versions | Tags `vX.Y.Z` on `master`. `versionCode` = X × 10 000 + Y × 100 + Z |
| D28 | Performance budgets | [§11.6](#116-performance)'s: start under 2 s, no dropped frames in a trick, a download under 15 MB |
| D29 | The licences screen | AboutLibraries, with a licence check on CI |
| D30 | The debug build's server | The live server, unless `local.properties` names another, such as a local copy at `10.0.2.2` |
| D31 | What is backed up | The settings, your name, gender and portrait, the last New Game and the solo record, to Google's backup and to a new phone. Not the server's token, which this plan first had there: two devices with one token throw each other out of their table |
| D32 | Crash and freeze targets | [§11.6](#116-performance)'s: crashes under 0.5 % and freezes under 0.1 %, in Android vitals. A rollout widens only within them |
| D33 | Which tables does the app have? | **Decided by the owner, 2026-12-27:** the web app's phone table and its compact table. No desktop table and no menu bar, at any size |
| D34 | Which of the features added since October are in the first release? | **Decided by the owner, 2026-12-27:** the tutorial, the full rules and the score race. The game timer comes later |
| D35 | What does the app add to the web app's touches? | **Decided by the owner, 2026-12-27:** a flick upwards plays a card, and the phone buzzes when your turn comes. A card that may not be played does nothing on a tap: it does not shake, and nothing new appears to say why |
| D36 | When do solo games run on the phone? | **Decided by the owner, 2026-12-27:** in the first release. The app is built against the live server first, and solo games run there, in development builds, until part 7a |
| D37 | What becomes of this repository's mock-up? | **Decided by the owner, 2026-12-27:** it stays, marked as out of date. It counts only for the pieces the web app does not have: the resume card, joining by QR code, the request for notifications and the turn notification |
| D38 | How does the compact table use a very large window? | It grows as a whole from 1366 × 686 up ([§5.2](#52-drawing-and-scaling)). Left alone, its text would stay at its least size on the largest tablets and in ChromeOS windows |
| D39 | Nine bids on the narrowest phones: 48 dp each, or the web app's 42? | 48 dp. The cost is on phones 360 dp high: the wider row leaves the scores less room beside your hand. On one 640 wide they start behind their tab, one tap away, where with 42 they would start open with names, bids and tricks taken. With the longest names that is so up to 780 wide |
| D40 | A GPL app with Google's closed libraries? | **Decided by the owner, 2026-12-28:** yes, with an additional permission in the licences of the app, the engine and the server ([§11.8](#118-licences)). Without those libraries there would be no turn notifications, the camera permission for scanning a code, and only a link to Google Play for an update |
| D41 | One pull request for each phase? | **Decided by the owner, 2026-12-28:** no. A phase is cut into parts where the cut means something, and a part may still take several pull requests. A phase that is only big is not cut. The web app's phases, one pull request each, came to between 8,288 and 28,509 added lines |
| D42 | When does CI start an emulator by itself? | Before a release, and from part 7a on pull requests that touch what the instrumented tests guard. [§11.3](#113-emulators) has the list, and there a red run blocks the merge. All other runs on CI stay without one. On the owner's machine every change to the app is tried on emulators ([§10](#10-building-and-running-locally)) |
| D43 | Which known faults in a library block? | Those rated high or critical, in a library that ships with the app: they fail a pull request and stop a release ([§11.1](#111-continuous-integration), [§11.4](#114-releases)). Smaller ones only raise an alert |

---

## 15. References

**The web app** (`romanian_whist_web`)

- [`docs/page-plan.md`](https://github.com/conectionist/romanian_whist_web/blob/master/docs/page-plan.md):
  §5 and §6 (the playback queue and rendering), §10 (languages), §11 (touch and small screens), and
  in §15 phase 8b and the tutorial.
- Issues [#49](https://github.com/conectionist/romanian_whist_web/issues/49), the design for small
  screens, and [#40](https://github.com/conectionist/romanian_whist_web/issues/40), what the
  desktop's changes became there.
- [§6.4](#64-from-the-web-apps-source): its source, file by file.
- `tests/unit/`: the tests ported with the code. `tests/look/`: its fixtures and pictures.

**The server** (`romanian_whist_server`)

- [`protocol/PROTOCOL.md`](https://github.com/conectionist/romanian_whist_server/blob/master/protocol/PROTOCOL.md),
  with `protocol/fixtures/`, `protocol/look/` and `protocol/catalogues/`.
- [`docs/server-plan.md`](https://github.com/conectionist/romanian_whist_server/blob/master/docs/server-plan.md):
  §4 (the server, `server/core` and its objects), §5 (drops and replacement), §9 (security and
  fairness) and phase 11 (records and replay).
- `server/core/`: `Service.h`, `Connection.h`, `Wait.h` and `GameRun.h` first.

**The desktop client** (`romanian_whist_desktop`)

- `CHANGELOG.md`: what players got in each version. This plan covers it up to 2.8.0.
- `docs/DECISIONS.md`: the decisions that still hold.
  `docs/archive/ui-redesign/IMPLEMENTATION_PLAN.md`: how the look of the shared pieces came about,
  phase by phase. It is finished and no longer kept up to date.
- `src/paint/Theme.cpp`, `Panel.cpp`, `Fonts.cpp` and `CardRenderer.cpp`: colours, panels, fonts and
  the card back.
- `resources/`: the art. `tests/ScreenshotTool.cpp`: the pictures to compare the shared pieces
  against.

**The engine** (`romanian_whist_engine`)

- `README.md`: "Round types and who may see a hand", and "Threading, stopping, and failure".
- `docs/STRATEGIES.md`: the computer players, and what each one costs.

**The owner's other projects** (`good_practices`)

- [`PROJECT_LESSONS.md`](https://github.com/conectionist/good_practices/blob/master/PROJECT_LESSONS.md):
  what went well and what went wrong in ten projects, this one among them, with the evidence. This
  plan took what applies to it from the version of 2026-12-27 (`e93be03`), and left out what is
  about servers, databases, websites and desktop programs. Any other lesson that is missing here was
  overlooked, not decided against.

**This repository**

- `docs/android-client-mockup/`: the first mock-up, out of date. [§6.1](#61-who-decides-what) says
  what of it still counts.

**Android**

- [Android 16 behaviour
  changes](https://developer.android.com/about/versions/16/behavior-changes-16) and [Android 17's on
  resizability and
  orientation](https://developer.android.com/blog/posts/prepare-your-app-for-the-resizability-and-orientation-changes-in-android-17):
  large screens, and the exemption for games.
- [Google Play's target API
  requirement](https://developer.android.com/google/play/requirements/target-sdk), [16 KB page
  sizes](https://developer.android.com/guide/practices/page-sizes) and [testing for new personal
  accounts](https://support.google.com/googleplay/android-developer/answer/14151465).
- [Insets in Compose](https://developer.android.com/develop/ui/compose/layouts/insets) and
  [immersive mode](https://developer.android.com/develop/ui/views/layout/immersive).
- [Back with
  NavigationEvent](https://developer.android.com/guide/navigation/navigation-event/handle-back).
- [App Links](https://developer.android.com/training/app-links).
- [Notification
  permission](https://developer.android.com/develop/ui/views/notifications/notification-permission).
- [Per-app language
  preferences](https://developer.android.com/guide/topics/resources/app-languages).
- [CMake in the NDK](https://developer.android.com/ndk/guides/cmake).
- [Google code scanner](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner).
- [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging).
- [Roborazzi](https://github.com/takahirom/roborazzi).
- Material 3: [side sheets](https://m3.material.io/components/side-sheets) and [bottom
  sheets](https://m3.material.io/components/bottom-sheets).
