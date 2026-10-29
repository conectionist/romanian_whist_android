# Android client mock-up

A clickable mock-up of an Android client for Romanian Whist: the web client's game
([`romanian_whist_web`](https://github.com/conectionist/romanian_whist_web), its
`docs/web-client-plan.md`), made for phones and tablets. Open `android_client_mockup.html` in a
browser. It needs a connection only for its fonts.

Pick a device, then a screen. The same screen can be tried on each device, because the client
chooses its layout from the size of its window, as an Android app does. "Open at this screen's
size" runs it full screen on whatever is showing it: on a phone, that is the phone layout at real
size, and turning the phone switches to the sideways one.

## The devices

Sizes are in dp, Android's unit, and each device is drawn at its own size.

| Device | Size | Window size class | Layout |
|---|---|---|---|
| Phone | 412 × 915 | compact width | Upright |
| Phone sideways | 915 × 412 | compact height | Sideways |
| Foldable, open | 690 × 829 | medium width | Upright |
| Tablet | 1280 × 800 | expanded width | Desktop |
| Tablet upright | 800 × 1280 | medium width | Upright |

## What comes first

A phone is short of room, so the client puts first what a player needs to see all the time: the
table, the cards played to it, their own hand, the other players with their taken/bid, the trump,
and what they must do now. The scoreboard and the trick's details (who led, what is winning) are
looked at now and then, so on a phone they wait behind the trump card, one tap away, and the
table gets their space. The table already shows most of the trick's details: the lead mark beside
the leader's card, and the winning card lit.

Every layout seats the players as the desktop client does. Each opponent has the desktop's
direction from the table's centre for that number of players, and their name, their rack of
cards and their played card lie along it, every name the same distance from the centre. On a
desktop or a tablet the names sit just outside the wood. On a phone they come in over its rim, so
that the table can take the screen's whole width, or its whole height when the phone is turned;
the racks and the played cards move in with them. The "2 to 6 players" screen shows each table
size on each device.

## The three layouts

- **Upright** (a phone held normally, a foldable opened, a tablet held upright). An app bar runs
  under the status bar, with the pause button, the round and trick, and the trump card, which
  opens the scoreboard. The table takes the whole width, with the opponents on its rim in narrow
  upright badges: portrait, name and taken/bid. Your hand is at the bottom, above your own
  plaque, where a thumb reaches, and the line above it says what to do; the bid buttons sit just
  above the hand. Bigger screens get the same arrangement, larger. The scoreboard, round history,
  last trick and menus rise as bottom sheets on a phone and open as dialogs on bigger screens.
- **Sideways** (a phone held sideways). Full screen, with no system bars, and the table takes the
  whole height. The opponents' plates are flat, so they take little of it. The round table leaves
  the screen's four corners free, and they hold everything else: the pause button, a chip with
  the round, the trick and the trump, your own plate, and the history and last trick buttons. The
  line above your hand appears only when you have something to do. Tapping the chip slides the
  scoreboard in from the side, leaving the table in view. The hand runs off the bottom edge, as in
  most card games on a phone.
- **Desktop** (a tablet held sideways). The desktop client's own table space, fitted to the window
  as the desktop client fits it, with its corner panels and name plaques: there the panels sit in
  corners the round table cannot use, so they cost it nothing. The plaques are drawn a little
  larger than the desktop's, and the corner buttons are touch-sized. Sheets are the desktop's
  centred dialogs.

## Android patterns it uses

- **Window size classes** decide the layout, so foldables, split screen and rotation need no
  special cases.
- **Edge to edge.** The app draws under the status bar and the gesture bar; sideways, the game
  hides them.
- **Bottom sheets** on phones for the scoreboard, history, last trick, round end, settings and the
  pause menu, with the actions at the bottom; a **side sheet** for the scoreboard when the phone
  is sideways; **centred dialogs** on bigger screens.
- **Back opens the pause menu** during a game, so the Back gesture never throws a game away. There
  is no Quit: Back or Home leaves the app, and a game in progress waits on the main menu.
- **Two taps to play a card**, so a stray touch never plays one: the first lifts it, the second
  plays it. A flick upwards plays it at once. A setting allows one tap.
- **Switches and segmented buttons** where the desktop has check boxes and radio buttons, and a
  fixed action bar under a scrolling form. Sideways, the form's action moves into the app bar.
- **The share sheet** sends an online table's link through any messaging app, and a **QR code**
  lets people in the same room join with the camera. The link is an App Link: on a phone with the
  app, it opens the app at the table.
- **Notifications** for your turn at an online table while the app is in the background, with the
  time left and an action to open the table.
- **Vibration** when your turn comes, and keeping the screen on during a game, both settings.

## What it follows

The table is the desktop client's. Paths below are in the desktop repository: the table space and
its fit to the window (`src/table/TableSpace.h`, `TableView.cpp`), the panel corners and racks
(`SeatLayout.cpp`), the played cards round the logo and the lead mark (`TrickItem.cpp`), the hand
fan (`HandItem.cpp`), and the colours and fonts (`src/paint/Theme.cpp`). The racks are the redesign
mock-up's CSS approximation, not the desktop client's projective ones. Wording comes from the
desktop client where it has the sentence.

The online pieces (presence on the seats, the countdowns, the notices, the lobby) are the web
client mock-up's, redrawn for a phone. The pieces neither client has (the badges and plates, the
app bar, the corner chip, the bottom and side sheets, the share sheet, the notification) are drawn
in the desktop client's style. They are a proposal, not decisions.

The QR code is a drawing of one: it does not encode the link.

## Open questions

- **How the client is built.** Native (Kotlin and Jetpack Compose) speaking the web client's
  protocol; or the web client's page in a Trusted Web Activity, which is cheaper but needs the
  page to gain this upright layout first. A native client could also run the engine on the phone
  through the NDK, so solo games would need no server and no connection.
- **Turn notifications** need the server to reach a phone whose app is closed, which means a push
  service (Firebase Cloud Messaging) or a foreground service holding the connection.
- **The badges show taken/bid as "0/1"**, without the words, to fit a phone. Your own plaque and
  the scoreboard keep "Taken/Bid".
- **The web client** plans phones held upright for later. This upright layout could be the web
  client's too.

## Rebuilding

```
python3 docs/android-client-mockup/source/build_mockup.py
```

`source/page.html` holds the markup and CSS, `source/mockup.js` the devices, layouts and screens.
The script takes the art from the desktop client's checkout: a `romanian_whist_desktop` folder
beside this repository, or the path given with `--desktop`. Needs Pillow.
