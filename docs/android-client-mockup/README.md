# Android client mock-up

> **Out of date since 2026-12-27.** The app follows the web app's phone and compact tables, its sheets
> and its pages, as [`../android-client-plan.md`](../android-client-plan.md) says in §6.1. This mock-up
> is older than all of them. Only four pieces of it still count, because the web app does not have them:
>
> - the card on the main menu that resumes a game (its screen "The main menu");
> - joining by QR code ("Joining a table", and sharing in "The lobby");
> - the request for notifications ("The lobby");
> - the turn notification ("Your turn, with the app in the background").
>
> The rest is kept as a record of how the design began. Among what no longer holds: the desktop layout
> on tablets, the 640 × 360 minimum, the four seconds in which a bid can be taken back, the card that
> shakes, and the scoreboard's sheet with its three tabs.

A clickable mock-up of an Android client for Romanian Whist: the web client's game, made for
phones and tablets. The web client is
[`romanian_whist_web`](https://github.com/conectionist/romanian_whist_web),
planned in its `docs/page-plan.md`. The server it plays on, and the protocol, are planned in
`docs/server-plan.md` of
[`romanian_whist_server`](https://github.com/conectionist/romanian_whist_server). Open
`android_client_mockup.html` in a browser. It needs a connection only for its fonts.

Pick a device, then a screen. The same screen can be tried on each device, because the client
chooses its layout from the size of its window, as an Android app does. "Open at this screen's
size" runs it full screen on whatever is showing it.

## One design, scaled to the screen

The game is played sideways. A native app asks Android for landscape; when it gets a window taller
than wide anyway (split screen, a foldable's outer screen), it asks to be turned rather than
squeezing the table.

The game is drawn once, at 640 × 360 dp, the least room that shows every card, name and number
readably. That is the smallest common phone held sideways: a 16:9 screen with a 360 dp short
side. Phones today are 360 to 412 dp on that side and longer on the other. A window smaller than
640 × 360 gets a page asking for a bigger one, since a cramped table is worse than none. Every
bigger window gets the same drawing scaled up to fill it, so a bigger screen shows bigger cards
and bigger text rather than more of the page. The scoreboard and the trick's details stay
one tap away, behind the round chip in the corner, until the screen reaches 1100 × 740 dp. From
there it has room for the desktop client's own layout, with its scoreboard and round panel always
on the table, at a smaller scale.

Most phones today are wider than 16:9, 780 to 915 dp long beside 360 to 412, so the scaled table
leaves gaps at its sides. There the client keeps the trick's details and the scores in view, in
slim panels, once the gaps are wide enough for them, and spreads your hand wider, so more of each
card shows. The 640 × 360 phone has no such gaps, except with two players.

Android's system text size counts as a smaller screen when the client decides whether the
desktop layout fits: a player who sets 130 % text on a large tablet gets the scaled layout at
× 2.00, rather than the desktop layout with its small panel text. Below the desktop size the
table's text grows with the screen, so from a × 1.30 screen (a foldable) up it is at least 130 %
of the smallest; on a phone it is as large as the screen allows. Pages and sheets follow the text
size directly.

| Device | Size | Scale | Layout |
|---|---|---|---|
| Small phone | 640 × 360 | × 1.00 | Small: table first, panels on demand |
| Phone | 915 × 412 | × 1.14 | Small, with the scores and the trick beside the table |
| Foldable, open | 829 × 690 | × 1.30 | Medium: the same, bigger |
| Small tablet | 960 × 600 | × 1.50 | Medium |
| Tablet | 1280 × 800 | | Desktop: panels always on the table |
| Phone upright | 412 × 915 | | Asks to be turned |
| Split screen | 456 × 412 | | Asks for a bigger window |

The turn notification is Android's own lock screen, outside the app, so it shows on every device,
held either way.

## What comes first

A phone is short of room, so the client puts first what a player needs to see all the time: the
table, the cards played to it, their own hand, the other players with their taken/bid, the trump,
and what they must do now. The scoreboard and the trick's details (who led, what is winning) are
looked at now and then, so below the desktop size they wait behind the round chip, one tap away,
and the table gets their space. The table already shows most of the trick's details: the lead
mark beside the leader's card, and the winning card lit.

Every layout seats the players as the desktop client does. Each opponent has the desktop's
direction from the table's centre for that number of players, and their name, their rack of
cards and their played card lie along it, every name the same distance from the centre. At the
desktop size the names sit just outside the wood. Below it they come in over its rim, so that the
table can take the screen's whole height; the racks and the played cards move in with them.
Where six players would crowd their plates into each other, on the smallest screens, the plates
shrink a little, all alike, until they clear. The "2 to 6 players" screen shows each table size
on each device.

## The layouts

- **Small and medium** (phones, foldables, small tablets). Full screen; on a phone the system
  bars are hidden during a game. The table takes the whole height, and the opponents' plates are
  flat, so they take little of it. The round table leaves the screen's corners free, and they
  hold the pause button, a chip with the round, the trick and the trump, and the history and last
  trick buttons. On a phone wider than 16:9 the gaps beside the table hold the trick's details on
  the left and the scores on the right. The line on the table says what to do only when you have
  something to do. The bid buttons run in one row across the table between the players, and the
  offline banner and the bid's undo bar take the same place. Where that strip has no room for its
  note, the line above your hand gives the short reason a bid is struck through. Tapping the chip
  slides the scoreboard in from the side, leaving the table in view.

  Your hand runs off the bottom edge, as in most card games on a phone, and your own plate sits
  over its foot in the middle, as on the desktop: one line, with your portrait, name and
  taken/bid. The hand sits just high enough that the top 31% of every card shows above the plate,
  which is where a card's rank and suit are; a tap on the plate goes through to the card under
  it. With your plate out of the corner, the hand spreads wider.

  Menus and forms are pages with the action in the app bar; the round end, settings and the pause
  menu rise as bottom sheets.
- **Desktop** (from 1100 × 740 dp, a 10-inch tablet or bigger). The desktop client's own table
  space, fitted to the window as the desktop client fits it, with its corner panels and name
  plaques: there the panels sit in corners the round table cannot use, so they cost it nothing.
  The plaques and panels are drawn a little larger than the desktop's, and a panel that would
  then reach a plaque shrinks back just enough to clear it. The corner buttons are touch-sized.
  Sheets are the desktop's centred dialogs.

## Android patterns it uses

- **The window's size** decides the layout and the scale, so foldables, split screen and
  rotation need no special cases. Games are exempt from Android 16's rule that large screens
  ignore an app's orientation, so the landscape request holds on tablets too.
- **Edge to edge.** The app draws under the status bar and the gesture bar; on a phone the game
  hides them, and keeps its controls clear of the camera cutout.
- **A side sheet** for the scoreboard, history and last trick, leaving the table in view;
  **bottom sheets** for the round end, settings and the pause menu, with the actions at the
  bottom; **centred dialogs** at the desktop size. A sheet opened from another (the round
  history from the round's end, settings from the pause menu) returns to it when it closes.
- **Back opens the pause menu** during a game, so the Back gesture never throws a game away. There
  is no Quit: Back or Home leaves the app, and a game in progress waits on the main menu.
- **App shortcuts.** Long-pressing the app's icon offers Resume, New Game and Join a table.
- **One tap plays a card**, as one click does on the desktop, and so does a flick upwards. The card
  under a finger stands higher until the finger lifts, and a finger that slides off it plays
  nothing.
- **Check boxes** where a form applies on its button, **switches** only where a setting applies
  at once, and **radio buttons** for rarely changed choices. A form's action sits in its app bar,
  always in reach above the scrolling form.
- **The share sheet** sends an online table's link through any messaging app, and a **QR code**
  lets people in the same room join with the camera. The link is an App Link: on a phone with the
  app, it opens the app at the table.
- **Notifications** for your turn at an online table while the app is in the background, with the
  time left and an action to open the table.
- **Vibration** when your turn comes, and keeping the screen on during a game, both settings.

## States and feedback

Each screen shows what is happening and answers every touch:

- **Joining** has four designed states, chosen with the State buttons: the table found; being
  looked up (the button waits and says so); a wrong code, where scanning the QR code becomes the
  main way in; and a full table, where a game of your own becomes the main action.
- **The main menu** on first launch has no game to resume, and New Game is its filled button.
- **A bid** shows at once and can be taken back for four seconds before it goes to the table.
- **A card you can't play** shakes, and the line above your hand says why.
- **Losing your connection** at an online table brings a banner that stays until it is over:
  your seat is kept for 30 seconds, with the time left and a Try now button. It runs across the
  table between the players, so no player is hidden.
- **Other players' connections** (dropping, being replaced, coming back) appear as notices that
  fade after five seconds, while the seat itself keeps the lasting state: away, with a countdown,
  or a computer player's badge.
- **Copy** confirms with a snackbar. **Turn notifications** are asked for in the lobby, after a
  line saying what they are for, so Android's permission prompt never arrives unexplained.

## Accessibility

- Touch targets are at least 48 dp, with at least 8 dp between the bid buttons.
- Nothing relies on hue alone: the winning card stands out by a bright halo, the player whose
  turn it is has a marker over their name, and a forbidden bid is struck through.
- Every seat has a label for TalkBack: name, taken/bid, and whether they are playing, away or
  replaced.
- Every gesture has a tap: a card swiped up can also be tapped, and a sheet dragged down can also
  be closed with Back or a tap outside. A card can also be played from a keyboard or with an
  accessibility service's activate action.
- Reduced motion turns the flights, sweeps, shakes and slides into instant changes.
- A larger system text size keeps the scaled layout, table text included, on screens that would
  otherwise get the desktop layout, so the panels stay behind their buttons until their text can
  be read at that size. Pages and sheets grow their text with it directly. On a phone the table's
  text is already as large as the screen allows.

## Self-review

Scored with the review checklist of the Android UX skill used for this pass, before and after it.

| Dimension | Before | After | Reason |
|---|---|---|---|
| Task focus | 7 | 8 | Bidding and playing at thumb height, in one tap; a slipped bid can be undone |
| Navigation | 7 | 8 | Back opens the pause menu; notifications and links open the table; launcher shortcuts for Resume, New Game and Join |
| Layout and adaptivity | 7 | 8 | Table first at every size, bigger on bigger screens; panels on the table only where they fit readably; system bars and the camera cutout kept clear |
| Visual hierarchy | 6 | 8 | One filled button per screen; information sheets close with a quiet button |
| Components | 5 | 8 | Checkboxes where the form applies on its button, switches only where settings apply at once, radio buttons for rarely changed choices, banners for lasting conditions, snackbars for brief news |
| States and feedback | 4 | 7 | Joining, first launch, offline and refused moves designed; server errors and an empty history before the first round are not |
| Accessibility | 5 | 7 | Targets, non-colour signals and labels done; the system text size decides the layout, and pages follow it; on a phone the table's text cannot grow further |
| Motion | 8 | 8 | Each movement says where a card went; reduced motion respected |

## What it follows

The table is the desktop client's. Paths below are in the desktop repository: the table space and
its fit to the window (`src/table/TableSpace.h`, `TableView.cpp`), the panel corners and racks
(`SeatLayout.cpp`), the played cards round the logo and the lead mark (`TrickItem.cpp`), the hand
fan (`HandItem.cpp`), and the colours and fonts (`src/paint/Theme.cpp`). The racks are the redesign
mock-up's CSS approximation, not the desktop client's projective ones. Wording comes from the
desktop client where it has the sentence.

The online pieces (presence on the seats, the countdowns, the notices, the lobby) are the web client
mock-up's (`docs/web-client-mockup/` in `romanian_whist_web`), redrawn for a phone. The pieces
neither client has (the plates, the app bar, the corner chip, the bottom and side sheets, the share
sheet, the notification) are drawn in the desktop client's style. They are a proposal, not
decisions.

The QR code is a drawing of one: it does not encode the link.

## Open questions

- **Not drawn yet.** A few things are left to the real app:
  - Last trick always shows the same trick (the second of round 11), not the one before the
    table's.
  - Sliders move by tapping along them; dragging them is not drawn.
  - At the desktop size, the lobby has no turn-notification panel, and the Scores screen opens
    only the round history.
  - Switches, sliders, the score tabs and the seats' labels are not reachable from a keyboard or a
    screen reader. Compose's own controls carry those roles; the mock-up's do not.
- **How the client is built.** Native (Kotlin and Jetpack Compose) speaking the server's
  protocol; or the web client's page in a Trusted Web Activity, which is cheaper but needs the
  page to gain this layout first. A native client could also run the engine on the phone
  through the NDK, so solo games would need no server and no connection.
- **Turn notifications** need the server to reach a phone whose app is closed, which means a push
  service (Firebase Cloud Messaging) or a foreground service holding the connection.
- **The plates show taken/bid as "0/1"**, without the words, to fit a phone, your own included.
  The desktop layout's plaques and the scoreboard keep "Taken/Bid".
- **The minimum size.** 640 × 360 dp takes in every phone whose short side is at least 360 dp,
  nearly all of those sold in the last ten years. Lowering it would take in the few older ones, at
  the cost of smaller text on every small phone.
- **The web client** could use the same scaled layout for phones held sideways.

## Rebuilding

```
python3 docs/android-client-mockup/source/build_mockup.py
```

`source/page.html` holds the markup and CSS, `source/mockup.js` the devices, layouts and screens.
The script takes the art from the desktop client's checkout: a `romanian_whist_desktop` folder
beside this repository, or the path given with `--desktop`. Needs Pillow.
