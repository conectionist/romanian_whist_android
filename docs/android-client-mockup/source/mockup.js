"use strict";

// The Android client mock-up. Everything here draws sample states: no rules run and no
// server is called. The table's geometry is the desktop client's (its src/table/), and each
// screen picks one of four layouts from the size of the window it is given, the way an
// Android app picks one from its window size class.

// ---------- small helpers ----------

const SVG_NS = "http://www.w3.org/2000/svg";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;

function h(tag, props, ...kids)
{
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {}))
  {
    if (value === null || value === undefined || value === false)
      continue;
    if (key === "class")
      el.className = value;
    else if (key === "style")
      el.style.cssText = value;
    else if (key.startsWith("on"))
      el.addEventListener(key.slice(2), value);
    else
      el.setAttribute(key, value === true ? "" : value);
  }
  for (const kid of kids.flat(Infinity))
  {
    if (kid === null || kid === undefined || kid === false)
      continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}

const b = (...kids) => h("b", null, ...kids);

// A copy of some content, so the same words can be drawn in two places at once.
const fresh = content => [content].flat(Infinity).map(kid => kid instanceof Node ? kid.cloneNode(true) : kid);

const ICONS = {
  newGame: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  rules: '<path d="M4 5c3-1.5 5.5-1.5 8 0v15c-2.5-1.5-5-1.5-8 0z"/><path d="M20 5c-3-1.5-5.5-1.5-8 0v15c2.5-1.5 5-1.5 8 0z"/>',
  exit: '<path d="M14 4H5v16h9"/><path d="M10 12h10M16 8l4 4-4 4"/>',
  history: '<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 14h16M10 4v16"/>',
  last: '<rect x="3" y="6" width="10" height="14" rx="1.5"/><path d="M9 6V4.5A1.5 1.5 0 0 1 10.5 3h8A1.5 1.5 0 0 1 20 4.5v11a1.5 1.5 0 0 1-1.5 1.5H13"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2c3 .2 5.5 2.4 5.5 5.8"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/>',
  away: '<path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0"/><path d="M12 19h.01"/><path d="M3 3l18 18"/>',
  back: '<path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0"/><path d="M12 19h.01"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pause: '<path d="M9 5.5v13M15 5.5v13" stroke-width="2.6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  more: '<path d="M12 5.5h.01M12 12h.01M12 18.5h.01" stroke-width="3"/>',
  arrowBack: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  scores: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M9.5 9.5V20M14.5 9.5V20"/>',
  share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M4 12h16"/>',
  qr: '<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14v2"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  nearby: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  dots: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
  turn: '<rect x="7" y="2.5" width="10" height="17" rx="2"/><path d="M11 16.5h2"/><path d="M19.5 13a8 8 0 0 1-3 7.5"/><path d="M16 22l.6-1.6L15 19.7"/>',
  vibrate: '<rect x="8" y="4" width="8" height="16" rx="1.5"/><path d="M4.5 9v6M19.5 9v6"/>',
  screen: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 18h4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  tap: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 10V8.5a1.5 1.5 0 0 1 3 0V11M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.6 14.5a1.5 1.5 0 0 1 2.4-1.8L9 15"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M6 12.5a9 9 0 0 1 12 0M9.5 16a4 4 0 0 1 5 0"/><path d="M12 19.5h.01" stroke-width="3"/>',
  signal: '<path d="M3 20.5L20.5 3v17.5z" fill="currentColor" stroke="none"/>',
  battery: '<rect x="7.5" y="4" width="9" height="17" rx="1.6" fill="currentColor" stroke="none"/><rect x="10" y="2.2" width="4" height="2.4" rx="0.6" fill="currentColor" stroke="none"/>',
};

function icon(name, cls)
{
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (cls)
    svg.setAttribute("class", cls);
  svg.innerHTML = ICONS[name];
  return svg;
}

const iconBtn = (name, label, onclick) => h("button", { class: "iconbtn", type: "button", "aria-label": label, title: label, onclick }, icon(name));
const roundBtn = (name, label, onclick, style) => h("button", { class: "panel roundbtn", type: "button", "aria-label": label, title: label, onclick, style }, icon(name));
const sbtn = (label, onclick, kind, iconName) =>
  h("button", { class: "sbtn" + (kind ? " " + kind : ""), type: "button", onclick }, iconName ? icon(iconName) : null, label);

// ---------- cards ----------

const SUIT_SYMBOL = { H: "♥", D: "♦", S: "♠", C: "♣" };
const SUIT_NAME = { H: "hearts", D: "diamonds", S: "spades", C: "clubs" };
const RANK_LABEL = { T: "10" };
const RANK_NAME = { A: "Ace", K: "King", Q: "Queen", J: "Jack", T: "Ten", 9: "Nine", 8: "Eight", 7: "Seven", 6: "Six", 5: "Five", 4: "Four", 3: "Three" };

const suit = s => h("span", { class: s === "H" || s === "D" ? "red" : null }, SUIT_SYMBOL[s]);
const cardLabel = c => [RANK_LABEL[c[0]] ?? c[0], suit(c[1])];
const cardName = c => `${RANK_NAME[c[0]]} of ${SUIT_NAME[c[1]]}`;
const cardImg = c => h("img", { src: CARD_IMG[c], alt: cardName(c), draggable: "false" });

// The desktop client's painted card back (CardRenderer back()), as the mock-ups draw it.
function backSvg()
{
  const w = 100, hgt = 145, cx = 50, cy = 72.5;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hgt}">
    <defs><pattern id="p" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="9" height="9" fill="#7a1c1c"/><path d="M0 4.5h9M4.5 0v9" stroke="#d2ac63" stroke-width=".5" opacity=".55"/><circle cx="4.5" cy="4.5" r="1.4" fill="#a8392b"/></pattern></defs>
    <rect width="${w}" height="${hgt}" rx="7" fill="#f2e8d2"/>
    <rect x="4.5" y="4.5" width="${w - 9}" height="${hgt - 9}" rx="4.5" fill="#7a1c1c"/>
    <rect x="8" y="8" width="${w - 16}" height="${hgt - 16}" rx="3" fill="url(#p)" stroke="#d8b56a" stroke-width="1"/>
    <ellipse cx="${cx}" cy="${cy}" rx="15" ry="21" fill="#7a1c1c" stroke="#d8b56a" stroke-width="1.2"/>
    <path d="M${cx} ${cy - 10} L${cx + 6} ${cy} L${cx} ${cy + 10} L${cx - 6} ${cy} Z" fill="#d8b56a"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// ---------- devices and layouts ----------

// Sizes in dp. status and nav are the system bars the app draws under; a phone held sideways
// hides them while a game is on.
const DEVICES = {
  "phone-small": { label: "Small phone", w: 640, h: 360, status: 0, nav: 0, radius: 40, immersive: true },
  phone: { label: "Phone", w: 915, h: 412, status: 0, nav: 0, radius: 48, immersive: true },
  fold: { label: "Foldable", w: 829, h: 690, status: 24, nav: 20, radius: 30 },
  "tablet-small": { label: "Small tablet", w: 960, h: 600, status: 24, nav: 20, radius: 28 },
  tablet: { label: "Tablet", w: 1280, h: 800, status: 24, nav: 20, radius: 30 },
  "phone-up": { label: "Phone upright", w: 412, h: 915, status: 32, nav: 24, radius: 48, hole: true },
  split: { label: "Split screen", w: 456, h: 412, status: 0, nav: 0, radius: 48, immersive: true, noCutout: true },
};

// The game is drawn once at this size, the smallest that shows every card and name readably,
// and scaled up whole to fit bigger windows. Below it the table can't be read.
const BASE_W = 640, BASE_H = 360;

// From this size up, the desktop's corner panels fit beside the table with readable text, so the
// game uses the desktop's layout and they stay on screen.
const BIG_W = 1100, BIG_H = 740;

// Larger system text counts as a smaller window: the layout is chosen as if the window were
// smaller by the same factor, so the panels go back behind a tap sooner.
function chooseLayout(w, hgt, textScale, real)
{
  if (hgt > w)
    return { mode: "portrait", scale: 1, size: "Upright" };
  if (w / textScale >= BIG_W && hgt / textScale >= BIG_H)
    return { mode: "desk", scale: 1, size: "Big" };
  const scale = Math.min(w / BASE_W, hgt / BASE_H);
  // A browser around the real-size view takes some of the height an app would have.
  if (scale < 1 && !(real && scale >= 0.8))
    return { mode: "tiny", scale: 1, size: "Too small" };
  return { mode: "scaled", scale, size: scale < 1.25 ? "Small" : "Medium" };
}

const MODE_TEXT = {
  portrait: "Taller than wide. The game is played sideways, so a native app opens it in landscape; this page covers what that can't, such as a window in split screen or a foldable's narrow screen.",
  tiny: `Smaller than ${BASE_W} × ${BASE_H} dp, the least that shows every card and name readably. Rather than a cramped table, the app asks for a bigger window.`,
  scaled: `The game drawn for at least ${BASE_W} × ${BASE_H} dp and scaled up to fit, text and all. The table and cards take the screen. Where the window is wider than the table needs, as on most phones, the scores and the trick's details sit beside it; elsewhere they are one tap away, behind the round chip in the corner.`,
  desk: "Big enough for the desktop client's own layout: its corner panels stay on screen beside the table, with readable text.",
};

// ---------- the sample game: round 11 of 29, seven cards, trump the 7 of hearts ----------

const AVATAR = id => AVATARS[id].src;

const PEOPLE = [
  { name: "Andrei", avatar: "man-stubble" },                // you
  { name: "Ioana", avatar: "woman-long-dark-hair" },
  { name: "Cyborg", avatar: "cyborg-man-eye" },
  { name: "Ana", avatar: "woman-long-red-hair" },
  { name: "Bogdan", avatar: "man-short-hair" },
];
const ROUND = { index: 11, of: 29, cards: 7, type: "Normal" };
const BID_ORDER = [1, 2, 3, 4, 0];   // Ioana bids first and you last
const BIDS = [1, 0, 2, 1, 2];
const TRUMP = "7H";
const TABLE_CODE = "K7QM4P";
const HAND7 = ["AH", "TH", "5H", "KS", "JC", "QD", "8D"];   // trump first, then spades, clubs, diamonds
const HAND5 = ["AH", "TH", "JC", "QD", "8D"];
const LAST_TRICK = { number: 2, cards: [[4, "QS"], [0, "KS"], [1, "9S"], [2, "AS", true], [3, "8S"]] };

function mulberry32(seed)
{
  let a = seed;
  return () =>
  {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// The whole game, 1-8-1 for five players with a forehead and a hidden round at the end. The
// leader moves a seat each round, so round 11 starts with Ioana and round 29 with Bogdan, and the
// seat before the leader bids last.
const SCHEDULE = [1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8, 8, 7, 6, 5, 4, 3, 2, 1, 1, 1, 1, 1, 1, 1];

// Round 11 is the one the table screens show, and in round 29 Cyborg's ace takes the last trick;
// the others are drawn at random.
const FIXED_ROUNDS = {
  11: { taken: [1, 1, 2, 2, 1], bids: BIDS },
  29: { taken: [0, 0, 1, 0, 0], bids: [0, 0, 1, 1, 0] },
};

function makeHistory()
{
  const rnd = mulberry32(11);
  return SCHEDULE.map((cards, r) =>
  {
    const fixed = FIXED_ROUNDS[r + 1];
    if (fixed)
      return { round: r + 1, cards, ...fixed };
    const taken = [0, 0, 0, 0, 0];
    for (let k = 0; k < cards; k++)
      taken[Math.floor(rnd() * 5)]++;
    const bids = taken.map(t =>
    {
      const x = rnd();
      return x < 0.62 ? t : x < 0.84 ? Math.min(cards, t + 1) : Math.max(0, t - 1);
    });
    const last = r % 5;
    if (bids.reduce((a, c) => a + c, 0) === cards)
      bids[last] = bids[last] + 1 <= cards ? bids[last] + 1 : bids[last] - 1;
    return { round: r + 1, cards, taken, bids };
  });
}

// One round added to the totals and runs, by the engine's rules (Scoreboard::calculateScores):
// a run counts on, and its fifth exact bid earns 10 and its fifth miss costs 10, once; one-card
// rounds neither add to a run nor break one. Each round keeps its score, bonus included.
function addRound({ totals, runs }, row)
{
  const { cards, taken, bids } = row;
  const next = { totals: [...totals], runs: runs.map(run => [...run]) };
  row.scores = taken.map((t, p) =>
  {
    let score = t === bids[p] ? 5 + t : -Math.abs(t - bids[p]);
    if (cards !== 1)
    {
      const kind = t === bids[p] ? "w" : "l";
      next.runs[p] = next.runs[p][0] === kind ? [kind, next.runs[p][1] + 1] : [kind, 1];
      if (next.runs[p][1] === 5)
        score += kind === "w" ? 10 : -10;
    }
    next.totals[p] += score;
    return score;
  });
  return next;
}

function standings(history)
{
  return history.reduce(addRound, { totals: [0, 0, 0, 0, 0], runs: PEOPLE.map(() => ["w", 0]) });
}

// A round's score for a table cell, and a count of cards.
const signed = v => v >= 0 ? `+${v}` : `−${-v}`;
const signClass = v => v >= 0 ? "plus" : "minus";
const cardsText = n => `${n} ${n === 1 ? "card" : "cards"}`;

const GAME = makeHistory();
const FINAL = standings(GAME);
// The table screens are in round 11, so the history before them is rounds 1 to 10.
const HISTORY = GAME.slice(0, 10);
const { totals: TOTALS, runs: RUNS } = standings(HISTORY);

function scoreRows({ taken, turn = null, bids = BIDS, computer = [], totals = TOTALS, runs = RUNS })
{
  return BID_ORDER.map(s => ({ seat: s, name: PEOPLE[s].name, b: bids[s], t: taken ? taken[s] : null, pts: totals[s],
                               run: runs[s], turn: s === turn, you: s === 0, computer: computer.includes(s) }));
}

function seatsFor({ taken, active = null, cards, bids = BIDS, replaced = [], away = null, timers = {}, pills = {} })
{
  return PEOPLE.map((person, s) =>
  {
    const seat = { person, active: s === active, cards: cards[s], replaced: replaced.includes(s) };
    if (s === away)
    {
      seat.away = true;
      seat.pill = { kind: "away" };
    }
    else if (pills[s])
      seat.pill = pills[s];
    else if (bids[s] === null || bids[s] === undefined)
      seat.pill = { kind: "nobid" };
    else
      seat.pill = { kind: "tb", taken: taken[s], bid: bids[s] };
    if (timers[s])
      seat.countdown = timers[s];
    return seat;
  });
}

// ---------- the desktop client's table geometry ----------

// The wood's box in the desktop's table space: 1020 units across, the logo's rim at 107.5,
// the racks on the rim at 452, the lead mark at 416.
const BOX = 1020, BOX_C = 510, RIM_R = 452, LOGO_R = 107.5, LEAD_R = 416;
const NATIVE = { plaque: [259, 118], plate: [128, 54], mine: [184, 38] };

// src/table/TableSpace.h: the box the desktop client fits to its window, panels included.
const FIT = { x: -172, y: -150, w: 1880, h: 1324 };

// src/table/SeatLayout.cpp: the panel corners per player count, clockwise from the seat after yours.
const CORNERS = {
  2: [[628, -140]],
  3: [[96, 49], [1160, 49]],
  4: [[-34, 453], [628, -140], [1290, 453]],
  5: [[-24, 611], [96, 49], [1160, 49], [1280, 611]],
  6: [[1, 700], [96, 49], [628, -140], [1160, 49], [1255, 700]],
};

function panelRect(n, steps)
{
  if (steps === 0)
    return { x: 768 - 259 / 2, y: 1046 };
  const [x, y] = CORNERS[n][steps - 1];
  return { x: x + 140 - 259 / 2, y };
}

// The desktop client's seat directions, from the table's centre to the middle of each name
// plaque, clockwise from the seat after yours. Every layout seats its players in these
// directions, so that each name, its rack and its played card share one line from the centre.
const DIRECTIONS = Object.fromEntries(Object.entries(CORNERS).map(([n, corners]) =>
  [n, corners.map(([x, y]) => Math.atan2(y + 118 / 2 - 512, x + 140 - 768))]));

// The desktop's plaques keep their nearest edge 533 units from the centre, just clear of the
// wood's rim at 510, whichever way they face.
const SEAT_CLEARANCE = 533 / 510;

// Below the desktop size the seats come in over the wood, as far as this share of its radius, so that the
// table can fill the screen's narrow side. Their racks and played cards move in with them.
const SEAT_INSET = 0.62;

// How far your played card reaches from the centre, as a share of the seats' circle.
const CARD_REACH = 0.82;

// The desktop's logo is half a played card's height, or a little more.
const LOGO_SHARE = 0.42;

// How far a box reaches from its centre in the direction a.
const reach = (a, w, h) => Math.abs(Math.cos(a)) * w / 2 + Math.abs(Math.sin(a)) * h / 2;

const place = (kind, x, y, scale) => ({ kind, x, y, scale, w: NATIVE[kind][0] * scale, h: NATIVE[kind][1] * scale });

// The seats in the desktop's directions, each one's nearest edge on one circle round the table's
// centre, that circle as large as the region allows. The wood is then drawn as large as fits,
// from the desktop's clearance (seats outside it) to SEAT_INSET (seats over it). cardMax is the
// lowest your played card may reach, seatMax the lowest any seat may, woodBelow the lowest the
// wood may run (under your hand, if need be).
// avoid holds the corner controls: a seat under one of the top ones must sit below it, a seat
// over one of the bottom ones above it.
function seatRing({ x0, x1, y0, n, bw, bh, woodTop, woodMaxR, woodBelow, cardMax, seatMax, avoid = [] })
{
  const cx = (x0 + x1) / 2, halfW = (x1 - x0) / 2;
  const dirs = DIRECTIONS[n];
  const span = rIn =>
  {
    const least = rIn / SEAT_CLEARANCE;
    if (least > woodMaxR)
      return null;
    let lo = woodTop + least, hi = Math.min(cardMax - CARD_REACH * rIn, woodBelow - least);
    for (const a of dirs)
    {
      const d = rIn + reach(a, bw, bh);
      if (Math.abs(Math.cos(a)) * d + bw / 2 > halfW)
        return null;
      const dy = Math.sin(a) * d;
      lo = Math.max(lo, y0 + bh / 2 - dy);
      hi = Math.min(hi, seatMax - bh / 2 - dy);
      const x = cx + Math.cos(a) * d - bw / 2;
      for (const r of avoid)
      {
        if (x >= r.x + r.w || x + bw <= r.x)
          continue;
        if (r.y <= y0)
          lo = Math.max(lo, r.y + r.h + bh / 2 - dy);
        else
          hi = Math.min(hi, r.y - bh / 2 - dy);
      }
    }
    return lo <= hi ? [lo, hi] : null;
  };
  let small = 30, big = 2000;
  for (let i = 0; i < 50 && big - small > 0.25; i++)
  {
    const mid = (small + big) / 2;
    if (span(mid))
      small = mid;
    else
      big = mid;
  }
  const rIn = small;
  const [lo, hi] = span(rIn) ?? [y0 + rIn, y0 + rIn];
  const cy = (lo + hi) / 2;
  const R = Math.max(rIn / SEAT_CLEARANCE, Math.min(rIn / SEAT_INSET, woodMaxR, cy - woodTop, woodBelow - cy));
  const seats = dirs.map(a =>
  {
    const d = rIn + reach(a, bw, bh);
    return { x: cx + Math.cos(a) * d - bw / 2, y: cy + Math.sin(a) * d - bh / 2 };
  });
  return { cx, cy, R, rIn, seats, angles: [Math.PI / 2, ...dirs] };
}

// Where the racks stand, how large the played cards are and how large the logo, in the wood's
// 1020 units. A rack keeps 30 units under its seat. The cards stop short of the lead mark and are
// never taller than your hand's. The logo they touch stays at least LOGO_SHARE of their height,
// near the desktop's proportion, so they gather round it instead of crowding into a cross.
function trickScale(R, rIn, angles, n, capPx)
{
  const s = 2 * R / BOX;
  const rackR = Math.min(RIM_R, rIn / s - 30);
  const extent = Math.min(395, rackR - 45);
  const turns = angles.map(a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((p, q) => p - q);
  const gap = Math.min(...turns.map((a, i) => (i + 1 < turns.length ? turns[i + 1] : turns[0] + 2 * Math.PI) - a));
  // Neighbouring cards a gap apart clear each other only if the logo is at least c times their height.
  const c = Math.max(LOGO_SHARE, 0.689 / (2 * Math.sin(Math.min(gap, Math.PI) / 2)) - 0.5);
  const logoMin = 22 / s;
  const base = n <= 4 ? 205.2 : 181.2;
  const hgt = Math.min(extent - logoMin, extent / (1 + c), capPx / s);
  const logo = clamp(extent - hgt, Math.max(logoMin, c * hgt), LOGO_R);
  return { rackR, pipR: (logo + hgt + rackR - 9) / 2, logoK: logo / LOGO_R, boost: hgt / base };
}

// The table layout, in the window's own units once it is scaled: at least 640 x 360, with the
// table across the whole height. The round table leaves the four corners free, and they hold the
// few controls, so the seats keep out of them.
function layoutScaled(ctx, n)
{
  const { w, h: hgt, top, bottom, mode } = ctx;
  const [bw, bh] = NATIVE.plate;
  const cw = Math.round(clamp(hgt * 0.2, 62, 92));
  const ch = cw * 726 / 500;
  // Your plate sits over the foot of your hand, as on the desktop; the hand rises just enough that
  // the top 31% of each card, its index, shows above the plate.
  const [mw, mh] = NATIVE.mine;
  const mineY = hgt - bottom - 4 - mh;
  const handTop = Math.min(hgt - bottom - ch * 0.64, mineY - ch * 0.31);
  const liftSel = Math.round(ch * 0.28);
  // The line above your hand grows upwards from just over a lifted card.
  const lineBottom = handTop - liftSel - 6;
  const avoid = [
    { x: 0, y: 0, w: 64, h: top + 64 },
    { x: w - CHIP_W - 14, y: 0, w: CHIP_W + 14, h: top + 82 },
    { x: w - 124, y: hgt - bottom - 64, w: 124, h: bottom + 64 },
  ];
  // The hand may cover the wood's near edge, as on the desktop, but never your played card. Where
  // the seats would crowd into each other, as six players do on the smallest screens, the plates
  // shrink a little, all alike, until neighbours keep PLATE_GAP apart.
  let k = 1, ring;
  for (;;)
  {
    ring = seatRing({ x0: 8, x1: w - 8, y0: top + 4, n, bw: bw * k, bh: bh * k, woodTop: top, woodMaxR: hgt, woodBelow: hgt + 40,
                      cardMax: handTop - 6, seatMax: handTop - 2, avoid });
    if (k <= 0.8 || platesClear(ring.seats, bw * k, bh * k))
      break;
    k -= 0.02;
  }
  const pw = bw * k, ph = bh * k;
  const { cx, cy, R } = ring;
  const seats = [place("mine", cx - mw / 2, mineY, 1), ...ring.seats.map(p => place("plate", p.x, p.y, k))];
  // A window wider than the table needs keeps the trick's details and the scores in view, in the
  // gaps beside the table, once those gaps are wide enough for readable text.
  let gap = cx - R;
  for (const seat of ring.seats)
    gap = Math.min(gap, seat.x, w - seat.x - pw);
  const sideW = Math.min(gap - 16, SIDE_MAX);
  const side = sideW >= SIDE_MIN ? { w: sideW, y: top + 80 } : null;
  // The band across the table between the players above it and those beside or below: nothing
  // is played there while you bid or wait for a connection, so the bid buttons and the banner go
  // there, as wide as the window allows.
  let bandTop = top + 4, bandBottom = handTop - 4;
  for (const seat of ring.seats)
  {
    if (seat.y + ph / 2 < cy)
      bandTop = Math.max(bandTop, seat.y + ph + 4);
    else
      bandBottom = Math.min(bandBottom, seat.y - 4);
  }
  const band = { top: bandTop, bottom: bandBottom, mid: (bandTop + bandBottom) / 2, w: Math.min(side ? w - 2 * (sideW + 16) : w - 48, 600) };
  // The hand spreads as far as the corner buttons and the seats beside it let it, a lifted card
  // included, so a wide screen shows more of each card; it never closes up beyond 240, which still
  // shows a third of each of eight cards. The outer cards lean by up to 3.5 turns of the fan, and
  // their corners swing out with it.
  const lean = ch / 2 * Math.sin(3.5 * FAN_TURN * Math.PI / 180);
  let handHalf = Math.min(cx - 16, w - 126 - cx);
  for (const seat of ring.seats)
  {
    if (seat.y + ph > handTop - liftSel - 2)
      handHalf = Math.min(handHalf, seat.x > cx ? seat.x - cx - 4 : cx - (seat.x + pw) - 4);
  }
  handHalf -= lean;
  // The line above your hand fits between the seats beside it, on more lines if it must.
  let half = w / 2 - 190;
  for (const seat of ring.seats)
  {
    if (seat.y < lineBottom && seat.y + ph > lineBottom - 76)
      half = Math.min(half, seat.x > cx ? seat.x - cx - 6 : cx - (seat.x + pw) - 6);
  }
  return {
    mode,
    table: { cx, cy, R },
    seats,
    angles: ring.angles,
    ...trickScale(R, ring.rIn, ring.angles, n, ch * 1.1),
    hand: { cx, top: handTop, cw, ch, maxStep: cw * 0.84, maxSpan: Math.max(240, Math.min(2 * handHalf, 560)), arc: 0.7, rot: FAN_TURN,
            liftLegal: Math.round(ch * 0.12), liftSel },
    lineBottom,
    lineW: Math.max(170, 2 * half),
    band,
    side,
    bid: { x: cx - band.w / 2, y: band.mid, w: band.w, centred: true },
  };
}

// The width the round chip in the top corner takes.
const CHIP_W = 172;

// The least room between two opponents' plates.
const PLATE_GAP = 4;

// How far each card in your hand turns from the next one, in degrees, below the desktop size.
const FAN_TURN = 2.2;

function platesClear(seats, w, h)
{
  return seats.every((a, i) => seats.slice(i + 1).every(o =>
    a.x + w + PLATE_GAP <= o.x || o.x + w + PLATE_GAP <= a.x || a.y + h + PLATE_GAP <= o.y || o.y + h + PLATE_GAP <= a.y));
}

// The side panels' widths: below the least, a name and its points no longer fit on one line, and
// below SIDE_RUN the winning or losing run leaves the scores.
const SIDE_MIN = 116, SIDE_RUN = 132, SIDE_MAX = 168;

// A big window: the desktop client's own table space, fitted to the window uniformly and centred,
// as its TableView::fitTable() does, with its corner panels.
function layoutDesk(ctx, n)
{
  const { w, h: hgt, top, bottom, mode } = ctx;
  const viewH = hgt - top - bottom;
  const S = Math.min((w - 32) / FIT.w, (viewH - 18) / FIT.h);
  const OX = 16 + ((w - 32) - FIT.w * S) / 2 - FIT.x * S;
  const OY = top + 10 + ((viewH - 18) - FIT.h * S) / 2 - FIT.y * S;
  const P = (x, y) => [OX + x * S, OY + y * S];
  const [cx, cy] = P(768, 512);
  // A little larger than the desktop's, for fingers, and still clear of the wood.
  const ps = S * 1.15;
  const seats = Array.from({ length: n }, (_, s) =>
  {
    const r = panelRect(n, s);
    const [x, y] = P(r.x + 259 / 2, r.y + 118 / 2);
    return place("plaque", x - 259 * ps / 2, y - 118 * ps / 2, ps);
  });
  const R = 510 * S;
  const bidW = Math.min(2 * R - 60, 520);
  return {
    mode, S,
    hud: Math.max(1.2 * S, 0.86),
    table: { cx, cy, R },
    seats,
    angles: [Math.PI / 2, ...DIRECTIONS[n]],
    rackR: RIM_R, pipR: LEAD_R, logoK: 1, boost: 1,
    hand: { cx, top: OY + 850 * S, cw: 154.9 * S, ch: 225 * S, maxStep: 84 * S, maxSpan: 720 * S, arc: 1.6 * S, rot: 1.9,
            liftLegal: Math.round(30 * S), liftSel: Math.round(46 * S) },
    lineBottom: OY + 850 * S - 46 * S - 6,
    bid: { x: cx - bidW / 2, y: cy - 80, w: bidW },
  };
}

function layoutFor(ctx, n)
{
  return ctx.mode === "desk" ? layoutDesk(ctx, n) : layoutScaled(ctx, n);
}

// src/table/TrickItem.cpp: each played card touches the logo's rim, turned to its owner.
function playedPlace(n, angle, L)
{
  const hgt = (n <= 4 ? 205.2 : 181.2) * L.boost, w = hgt * 500 / 726, r = LOGO_R * L.logoK + hgt / 2;
  const cx = BOX_C + r * Math.cos(angle), cy = BOX_C + r * Math.sin(angle);
  return { x: cx - w / 2, y: cy - hgt / 2, w, h: hgt, rot: deg(angle) - 90, r };
}

// src/table/HandItem.cpp's fan, with the step, arc and turn each layout gives it.
function handSlots(H, count)
{
  const gaps = Math.max(count - 1, 0);
  const step = count > 1 ? Math.max(0, Math.min(H.maxStep, (H.maxSpan - H.cw) / gaps)) : 0;
  const span = gaps * step + H.cw;
  return Array.from({ length: count }, (_, i) =>
  {
    const d = i - gaps / 2;
    return { x: H.cx - span / 2 + i * step, y: H.top + H.arc * d * d, rot: H.rot * d };
  });
}

// ---------- the parts of a table ----------

function ornament(lower)
{
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "104");
  svg.setAttribute("height", "11");
  svg.setAttribute("viewBox", "0 0 120 12");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.2");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = lower
    ? '<path d="M2 6 C20 0 30 12 48 6 M72 6 C90 0 100 12 118 6"/><path d="M60 1 L65 6 L60 11 L55 6 Z" fill="currentColor"/>'
    : '<path d="M2 6 H48 M72 6 H118"/><path d="M60 1 L65 6 L60 11 L55 6 Z" fill="currentColor"/><circle cx="50" cy="6" r="1.6" fill="currentColor"/><circle cx="70" cy="6" r="1.6" fill="currentColor"/>';
  return svg;
}

function medal(cls, style)
{
  return h("div", { class: "medal " + cls, role: "img", "aria-label": "Romanian Whist", style },
           h("div", null, ornament(false), h("div", { class: "letters" }, "Romanian", h("br"), "Whist"), ornament(true)));
}

function rack(angle, count, radius)
{
  const x = BOX_C + Math.cos(angle) * radius, y = BOX_C + Math.sin(angle) * radius;
  const el = h("div", { class: "rack", style: `left:${x}px;top:${y}px;transform:rotate(${deg(angle) - 90}deg)` });
  const mid = (count - 1) / 2;
  for (let i = 0; i < count; i++)
    el.append(h("div", { class: "back", style: `transform:translateX(${(i - mid) * 26}px) rotate(${(i - mid) * -2}deg) rotateX(50deg)` }));
  const width = Math.max(0, count - 1) * 26 + 78;
  el.append(h("div", { class: "ledge", style: `left:${-width / 2}px;width:${width}px` }));
  return el;
}

function tableEl(L, t, angles)
{
  const { cx, cy, R } = L.table;
  const s = 2 * R / BOX;
  const n = t.seats.length;
  const box = h("div", { class: "table", style: `left:${cx - R}px;top:${cy - R}px;transform:scale(${s})` },
                h("div", { class: "wood" }), h("div", { class: "felt" }, h("div", { class: "felt-line" })),
                medal("on-table", `transform:scale(${0.9 * L.logoK})`));
  t.seats.forEach((seat, i) =>
  {
    if (i > 0 && seat.cards)
      box.append(rack(angles[i], seat.cards, L.rackR));
  });
  for (const played of t.trick ?? [])
  {
    const a = angles[played.seat];
    const p = playedPlace(n, a, L);
    const el = h("div", { class: "tcard" + (played.winning ? " winning" : "") + (played.arrive ? " arrive" : ""),
                          style: `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;transform:rotate(${p.rot}deg);` +
                                 `--from-x:${Math.cos(a) * 170}px;--from-y:${Math.sin(a) * 170}px` },
                 h("div", { class: "inner" }, cardImg(played.card)));
    if (played.winning)
      el.setAttribute("aria-label", `${cardName(played.card)}, winning`);
    box.append(el);
  }
  if (t.lead !== null && t.lead !== undefined)
  {
    const a = angles[t.lead];
    let r = L.pipR;
    if (t.lead === 0)
    {
      // Yours sits between your card and your hand, as the desktop client puts it.
      const p = playedPlace(n, a, L);
      r = Math.min(L.pipR, (LOGO_R * L.logoK + p.h + (L.hand.top - cy) / s) / 2);
    }
    const x = BOX_C + Math.cos(a) * r, y = BOX_C + Math.sin(a) * r;
    box.append(h("div", { class: "leadpip", title: "Led this trick",
                          style: `left:${x}px;top:${y}px;transform:rotate(${deg(a) - 90}deg) scaleY(1.45) rotate(45deg)` }));
  }
  return box;
}

function pillEl(p, kind)
{
  if (!p)
    return null;
  const short = kind !== "plaque";
  switch (p.kind)
  {
    case "tb":
      return h("span", { class: "pill", title: "Taken/Bid", "aria-label": `Taken ${p.taken}, bid ${p.bid}` },
               short ? `${p.taken}/${p.bid}` : `Taken/Bid: ${p.taken}/${p.bid}`);
    case "nobid":
      return h("span", { class: "pill quiet" }, short ? "No bid" : "No bid yet");
    case "bidding":
      return h("span", { class: "pill" }, "Bidding…");
    case "away":
      return h("span", { class: "pill away" }, icon("away"), "Away");
    case "el":
      return p.el;
    default:
      return h("span", { class: "pill" + (p.quiet ? " quiet" : "") }, p.text);
  }
}

// The turn's countdown: a ring round the seat and the seconds above it.
function countdown(left, outOf)
{
  let parts = [];
  const timer = {
    left,
    make(kind)
    {
      const [w, hgt] = NATIVE[kind];
      const W = w + 12, H = hgt + 12;
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "ring");
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      svg.setAttribute("style", "left:-6px;top:-6px");
      svg.setAttribute("aria-hidden", "true");
      const shape = `x="2" y="2" width="${W - 4}" height="${H - 4}" rx="14" pathLength="100"`;
      svg.innerHTML = `<rect class="track" ${shape}/><rect class="left" ${shape} stroke-dasharray="100 100"/>`;
      const secs = h("span", { class: "timer" });
      parts = parts.filter(p => p.svg.isConnected);
      parts.push({ svg, secs });
      timer.paint();
      return [svg, secs];
    },
    paint()
    {
      const v = Math.max(0, timer.left);
      for (const { svg, secs } of parts)
      {
        svg.querySelector(".left").setAttribute("stroke-dashoffset", 100 * (1 - v / outOf));
        svg.classList.toggle("late", v <= 5);
        secs.classList.toggle("late", v <= 5);
        secs.textContent = `0:${String(v).padStart(2, "0")}`;
      }
    },
    set(value)
    {
      timer.left = value;
      timer.paint();
    },
  };
  return timer;
}

function seatLabel(seat)
{
  const p = seat.pill;
  const parts = [seat.person.name];
  if (p?.kind === "tb")
    parts.push(`taken ${p.taken}, bid ${p.bid}`);
  else if (p?.kind === "nobid")
    parts.push("no bid yet");
  if (seat.active)
    parts.push("playing now");
  if (seat.away)
    parts.push("away");
  if (seat.replaced)
    parts.push("a computer player is playing for them");
  return parts.join(", ");
}

function seatEl(seat, at)
{
  const cls = ["panel", "seat", at.kind];
  if (seat.active) cls.push("active");
  if (seat.away) cls.push("away");
  const el = h("div", { class: cls.join(" "), style: `left:${at.x}px;top:${at.y}px;transform:scale(${at.scale})` });
  if (seat.open)
  {
    el.classList.add("open");
    el.append(h("div", { class: "portrait open", style: "display:grid;place-items:center;border-style:dashed;filter:none" }, icon("plus")),
              h("div", { class: "who" }, h("div", { class: "name", style: "color:var(--muted)" }, "Open seat"), seat.action));
    el.style.background = "rgba(19, 13, 8, 0.6)";
    el.style.border = "2px dashed rgba(201, 164, 92, 0.55)";
    el.style.boxShadow = "none";
    return el;
  }
  const pic = h("div", { class: "portrait" }, h("img", { src: AVATAR(seat.person.avatar), alt: "" }));
  const name = h("div", { class: "name" }, seat.person.name);
  const pill = pillEl(seat.pill, at.kind);
  el.append(pic, h("div", { class: "who" }, name, pill));
  if (seat.replaced)
    el.append(h("span", { class: "chipbadge", title: "A computer player has this seat" }, icon("chip")));
  if (seat.countdown)
    el.append(...seat.countdown.make(at.kind));
  else if (seat.active && at.kind === "plate")
    el.append(h("span", { class: "turnmark", "aria-hidden": "true" }, h("i"), h("i"), h("i")));
  el.setAttribute("aria-label", seatLabel(seat));
  return el;
}

function handEls(L, t)
{
  const slots = handSlots(L.hand, t.hand.length);
  return t.hand.map((entry, i) =>
  {
    const p = slots[i];
    const state = entry.legal === undefined ? "" : entry.legal ? " legal" : " illegal";
    const label = cardName(entry.card) + (entry.legal === false ? ", not playable" : entry.legal ? ", playable" : "");
    const el = h("button", { class: "hcard" + state, type: "button", tabindex: entry.legal ? "0" : "-1", "aria-label": label,
                             style: `width:${L.hand.cw}px;height:${L.hand.ch}px;transform:translate(${p.x}px,${p.y}px) rotate(${p.rot}deg);z-index:${40 + i}` },
                 h("div", { class: "face" }, cardImg(entry.card)));
    el.dataset.card = entry.card;
    return el;
  });
}

// A first tap lifts a card and a second plays it; a flick upwards plays it at once. A click with
// no pointer behind it, from a key or an accessibility service, counts as a tap. Once a card is
// played the hand takes nothing more, a press already under way included; the lock returned does
// the same for a card played for you.
function wireHand(cards, { onSelect, onPlay, onRefuse })
{
  let selected = null;
  let locked = false;
  const play = el =>
  {
    locked = true;
    onPlay(el);
  };
  const select = el =>
  {
    for (const other of cards)
      other.classList.toggle("selected", other === el);
    selected = el;
    onSelect?.(el.dataset.card);
  };
  for (const el of cards)
  {
    if (el.classList.contains("illegal"))
    {
      el.addEventListener("click", () =>
      {
        if (locked)
          return;
        el.classList.remove("refuse");
        void el.offsetWidth;
        el.classList.add("refuse");
        onRefuse?.(el.dataset.card);
      });
      continue;
    }
    if (!el.classList.contains("legal"))
      continue;
    let startY = null;
    const tap = () =>
    {
      if (selected === el)
        play(el);
      else
        select(el);
    };
    el.addEventListener("pointerdown", e =>
    {
      if (locked || !e.isPrimary || e.button !== 0)
        return;
      startY = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch (error) { /* capture is a nicety */ }
    });
    el.addEventListener("pointermove", e =>
    {
      if (locked || startY === null || startY - e.clientY <= 22)
        return;
      startY = null;
      play(el);
    });
    el.addEventListener("pointerup", () =>
    {
      if (locked || startY === null)
        return;
      startY = null;
      tap();
    });
    el.addEventListener("pointercancel", () => { startY = null; });
    el.addEventListener("click", e =>
    {
      if (!locked && e.detail === 0)
        tap();
    });
  }
  return () => { locked = true; };
}

// Your card flies from your hand to its place by the logo.
function flyToTable(L, el, n, done)
{
  const { cx, cy, R } = L.table;
  const s = 2 * R / BOX;
  const p = playedPlace(n, Math.PI / 2, L);
  const tx = cx - R + p.x * s, ty = cy - R + p.y * s;
  const k = p.w * s / L.hand.cw;
  const ox = L.hand.cw / 2, oy = 1.3 * L.hand.ch;
  el.classList.add("flying");
  el.classList.remove("selected");
  el.style.zIndex = 55;
  el.style.transform = `translate(${tx - ox * (1 - k)}px, ${ty - oy * (1 - k)}px) rotate(0deg) scale(${k})`;
  later(reducedMotion() ? 0 : 470, done);
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The trick swept to its winner's seat.
function sweep(app, angle, done)
{
  const dx = Math.cos(angle) * 330, dy = Math.sin(angle) * 330;
  for (const el of app.querySelectorAll(".tcard"))
  {
    if (!reducedMotion())
      el.animate([{ translate: "0 0", opacity: 1 }, { translate: `${dx}px ${dy}px`, opacity: 0 }],
                 { duration: 520, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "forwards" });
  }
  later(reducedMotion() ? 0 : 540, done);
}

function bubble(app, at, text)
{
  app.append(h("div", { class: "bubble", style: `left:${at.x + at.w - 22}px;top:${at.y - 16}px` }, text));
}

// ---------- the panels round the table ----------

const runCell = ([kind, count]) => h("td", { class: "run-" + kind }, count ? `${kind.toUpperCase()}${count}` : "–");

function scoreTable(rows, opts = {})
{
  const head = h("tr", null, ["Player", "B", "T", "Pts", "Run"].map(text => h("th", null, text)));
  const body = rows.map(r => h("tr", null,
    h("td", { class: (r.turn ? "turn" : "") + (r.you && opts.markYou ? " you" : "") }, r.name, r.computer ? icon("chip", "chip") : null),
    h("td", null, r.b ?? "–"), h("td", null, r.t ?? "–"), h("td", null, r.pts),
    runCell(r.run)));
  return h("table", null, h("thead", null, head), h("tbody", null, body));
}

function scoreboard(t, cls, style)
{
  const r = t.round;
  return h("div", { class: "panel hud score " + cls, style },
           h("div", { class: "round" }, `Round ${r.index} of ${r.of}`),
           h("div", { class: "sub" }, `${cardsText(r.cards)} dealt · ${r.type}`),
           h("div", { class: "tension" }, fresh(t.score.tension)),
           scoreTable(t.score.rows),
           h("div", { class: "divider" }),
           h("div", { class: "trump" }, h("div", { class: "trumplabel" }, "Trump"),
             t.trump ? cardImg(t.trump) : h("div", { class: "none" }, "None this round")));
}

function trickPanel(t, cls, style)
{
  const info = t.info;
  return h("div", { class: "panel hud trickinfo " + cls, style },
           h("div", { class: "title" }, info.title),
           (info.rows ?? []).map(row => h("div", { class: "row" }, fresh(row))),
           info.prompt ? h("div", { class: "prompt" + (info.tone ? " " + info.tone : "") }, fresh(info.prompt)) : null);
}

function infoChip(t, onclick, withTrick = true)
{
  const r = t.round;
  return h("button", { class: "panel infochip", type: "button", onclick, "aria-label": "Scores, trump and this trick" },
           h("span", { class: "lines" }, h("span", { class: "l1" }, `Round ${r.index} of ${r.of}`), withTrick ? h("span", { class: "l2" }, t.info.title) : null),
           h("span", { class: "tr" }, h("span", { class: "lbl" }, "Trump"),
             t.trump ? h("span", { class: "mini-card" }, cardImg(t.trump)) : h("span", { class: "l1" }, "None")));
}

// The trick's details and the scores, slim, for the gaps beside the table. Tapping either opens
// the whole scoreboard.
function sideTrick(t, onclick, style)
{
  const info = t.info;
  return h("button", { class: "panel sidepanel", type: "button", onclick, style, "aria-label": `${info.title}. Scores and the round history` },
           h("div", { class: "st" }, info.title),
           (info.rows ?? []).map(row => h("div", { class: "sr" }, fresh(row))));
}

function sideScores(t, onclick, style, width)
{
  const rows = t.score.rows.map(r => h("tr", null,
    h("td", { class: (r.turn ? "turn" : "") + (r.you ? " you" : "") }, r.name),
    h("td", null, r.pts),
    width >= SIDE_RUN ? runCell(r.run) : null));
  return h("button", { class: "panel sidepanel", type: "button", onclick, style, "aria-label": "Scores and the round history" },
           h("div", { class: "lbl" }, "Scores"),
           h("div", { class: "sr" }, fresh(t.score.tension)),
           h("table", null, h("tbody", null, rows)));
}

// The line above your hand appears only when you have something to do: the table already shows
// whose turn it is.
function promptChip(L, t)
{
  const hint = t.hint;
  const tone = hint ? "turn" : t.info.tone ?? "quiet";
  let content = hint ?? (L.mode === "desk" ? null : t.info.prompt);
  if (!hint && L.mode === "scaled" && !["turn", "wait", "stand"].includes(tone))
    content = null;
  if (!content || t.bid)
    return null;
  return h("div", { class: "panel promptchip " + tone, role: "status",
                    style: `top:${L.lineBottom}px;left:${L.hand.cx}px;transform:translate(-50%,-100%)` + (L.lineW ? `;max-width:${L.lineW}px` : "") },
           fresh(content));
}

function bidPanel(L, bid)
{
  const B = L.bid;
  const row = h("div", { class: "bidrow" });
  const count = bid.max + 1;
  // Between the side panels the label leaves the row and leads the note, so the bids keep one row.
  const inline = !B.centred || B.w - 24 - 108 >= count * 56 - 8;
  if (B.centred)
  {
    // When the bids need two rows, split them evenly.
    const fit = Math.max(1, Math.floor((B.w - (inline ? 132 : 24) + 8) / 56));
    const cols = Math.ceil(count / Math.ceil(count / fit));
    row.style.cssText = `max-width:${cols * 56 - 8}px`;
  }
  for (let v = 0; v <= bid.max; v++)
  {
    const off = v === bid.forbidden;
    row.append(h("button", { class: "bidbtn" + (off ? " off" : "") + (v === bid.chosen ? " chosen" : ""), type: "button",
                             disabled: off || bid.chosen !== undefined ? true : null,
                             "aria-label": off ? `${v}, not allowed` : `Bid ${v}`,
                             onclick: off ? null : () => bid.onBid(v) }, String(v)));
  }
  return h("div", { class: "panel bidpanel" + (B.centred ? " compact" : ""), role: "group", "aria-label": "Your bid",
                    style: `left:${B.x}px;top:${B.y}px;width:${B.w}px` + (B.centred ? ";transform:translateY(-50%)" : "") },
           B.centred ? h("div", { class: "bidline" }, inline ? h("div", { class: "q" }, "Your bid") : null, row)
                     : [h("div", { class: "q" }, "How many tricks will you take?"), row],
           h("div", { class: "note" }, inline ? null : h("span", { class: "lead" }, "Your bid. "), fresh(bid.note)));
}

// A notice lives over the table rather than in it, so the table can be drawn again under it
// without starting its five seconds over; a newer notice takes its place.
function showNotice(ctx, L, content)
{
  const y = ctx.top + 8;
  // It stays clear of the corner controls, or of the desktop's corner panels.
  const room = L.mode === "scaled" ? ctx.w - 2 * (CHIP_W + 18) : ctx.w - 2 * 290;
  const el = h("div", { class: "panel notice", role: "status", style: `left:${ctx.w / 2}px;top:${y}px;max-width:${room}px` },
               icon(content.icon), h("span", null, content.text));
  el.addEventListener("animationend", e => { if (e.animationName === "notice-out") el.remove(); });
  ctx.overlay.querySelector(".notice")?.remove();
  ctx.overlay.append(el);
}

// A condition that lasts, such as being offline, stays on screen until it is over, across the
// middle of the table: the game waits while it lasts, so it hides nothing that moves.
function bannerEl(ctx, L, { icon: name, text, action })
{
  const place = L.band ? `left:${L.table.cx}px;top:${L.band.mid}px;width:${Math.min(L.band.w, 560)}px;transform:translate(-50%,-50%)`
                       : `left:${L.hand.cx}px;bottom:${ctx.h - L.hand.top + 2}px;width:${Math.min(ctx.w - 2 * 190, 440)}px`;
  return h("div", { class: "panel banner", role: "status", style: place },
           icon(name), h("span", { class: "grow" }, text),
           action ? h("button", { type: "button", onclick: action.onclick }, action.label) : null);
}

// One table screen, in the layout this window's size calls for.
function renderTable(ctx, t)
{
  const n = t.seats.length;
  const L = layoutFor(ctx, n);
  const angles = L.angles;
  const acts = {
    menu: () => openGameMenu(ctx, t),
    history: () => openHistory(ctx, t.history),
    last: () => openLastTrick(ctx),
    scores: () => openScores(ctx, t),
  };
  const app = h("div", { class: "app", style: `--lift-legal:${L.hand.liftLegal}px;--lift-sel:${L.hand.liftSel}px` });
  app.append(tableEl(L, t, angles));
  t.seats.forEach((seat, i) =>
  {
    const el = seatEl(seat, L.seats[i]);
    if (i === 0)
      el.style.zIndex = 49;
    app.append(el);
  });
  const cards = handEls(L, t);
  app.append(...cards);

  if (!t.bare && L.mode === "scaled")
  {
    if (L.side)
      app.append(sideTrick(t, acts.scores, `left:8px;top:${L.side.y}px;width:${L.side.w}px`),
                 sideScores(t, acts.scores, `right:8px;top:${L.side.y}px;width:${L.side.w}px`, L.side.w));
    app.append(roundBtn(t.online ? "menu" : "pause", t.online ? "Menu" : "Pause", acts.menu, `left:8px;top:${ctx.top + 8}px`),
               h("div", { style: `position:absolute;right:8px;top:${ctx.top + 8}px;z-index:32` }, infoChip(t, acts.scores, !L.side)),
               h("div", { class: "railbtns", style: `right:8px;bottom:${ctx.bottom + 8}px` },
                 roundBtn("history", "Round history", acts.history), roundBtn("last", "Last trick", acts.last)));
  }
  if (!t.bare && L.mode === "desk")
  {
    const hud = L.hud;
    const bs = Math.max(L.S, 0.72);
    app.append(trickPanel(t, "corner", `left:8px;top:${ctx.top + 8}px;transform:scale(${hud})`),
               scoreboard(t, "corner", `right:8px;top:${ctx.top + 8}px;transform-origin:100% 0;transform:scale(${hud})`),
               h("div", { class: "tbtns", style: `left:8px;top:${ctx.h - ctx.bottom - 8 - 76 * bs}px;transform:scale(${bs});transform-origin:0 0` },
                 h("button", { class: "panel tbtn", type: "button", onclick: acts.menu }, icon(t.online ? "menu" : "pause"), t.online ? "Menu" : "Pause"),
                 h("button", { class: "panel tbtn", type: "button", onclick: acts.history }, icon("history"), "Round history"),
                 h("button", { class: "panel tbtn", type: "button", onclick: acts.last }, icon("last"), "Last trick")));
  }
  const chip = t.banner ? null : promptChip(L, t);
  if (chip)
    app.append(chip);
  if (t.banner)
    app.append(bannerEl(ctx, L, t.banner));
  if (t.bid)
    app.append(bidPanel(L, t.bid));
  if (t.notice)
    showNotice(ctx, L, t.notice);
  if (t.extra)
    app.append(t.extra(L));
  ctx.root.replaceChildren(app);
  measureTable(ctx, app, L, t);
  if (document.fonts && document.fonts.status !== "loaded")
    document.fonts.ready.then(() => { if (app.isConnected) measureTable(ctx, app, L, t); });
  return { app, L, angles, cards };
}

// The parts of a table whose fit depends on the size of their text.
function measureTable(ctx, app, L, t)
{
  // The desk's corner panels are drawn larger than the desktop's, to be read on a tablet; one that
  // would then reach a seat shrinks, from its corner, just enough to clear it sideways or above.
  for (const panel of L.mode === "desk" ? app.querySelectorAll(".corner") : [])
  {
    panel.style.transform = `scale(${L.hud})`;
    const box = panel.getBoundingClientRect(), frame = app.getBoundingClientRect();
    const k = frame.width / app.offsetWidth;
    const x0 = (box.left - frame.left) / k, x1 = (box.right - frame.left) / k, y0 = (box.top - frame.top) / k;
    const right = x0 > ctx.w / 2;
    const { offsetWidth: pw, offsetHeight: ph } = panel;
    let scale = L.hud;
    for (const seat of L.seats.slice(1))
    {
      if (seat.x >= x1 + 8 || seat.x + seat.w <= x0 - 8 || seat.y + seat.h <= y0 || seat.y >= y0 + ph * L.hud + 8)
        continue;
      const wide = (right ? x1 - (seat.x + seat.w) - 8 : seat.x - 8 - x0) / pw;
      const tall = (seat.y - 8 - y0) / ph;
      scale = Math.min(scale, Math.max(wide, tall));
    }
    if (scale < L.hud)
      panel.style.transform = `scale(${scale})`;
  }
  // When the strip of bids would reach the seats round it, it drops its note, and the line above
  // your hand gives the short reason instead, as low as it goes, since no card is lifted while you bid.
  const strip = t.bid && L.band ? app.querySelector(".bidpanel") : null;
  const note = strip?.querySelector(".note");
  if (note && t.bid.short && strip.offsetHeight > L.band.bottom - L.band.top)
  {
    note.remove();
    const line = promptChip(L, { ...t, bid: null, hint: [strip.querySelector(".q") ? [] : h("span", { class: "lead" }, "Your bid. "), t.bid.short] });
    line.style.top = `${L.hand.top - 6}px`;
    app.append(line);
  }
}

// ---------- sheets ----------

// A bottom sheet, or a side sheet for a quick look, below the big layout; the desktop client's
// centred sheet in it.
function openSheet(ctx, spec)
{
  const side = ctx.mode === "scaled" && spec.peek;
  const bottom = !side && ctx.mode === "scaled";
  let layer = null;
  // A sheet opened from another waits on top of it, and closing it shows the one below again.
  const opener = document.activeElement;
  const close = () =>
  {
    layer?.remove();
    const below = [...ctx.overlay.querySelectorAll(":scope > .layer")].at(-1);
    if (below)
    {
      below.hidden = false;
      below.querySelector(".sheet").focus({ preventScroll: true });
    }
    else
    {
      ctx.root.inert = false;
      if (opener?.isConnected)
        opener.focus({ preventScroll: true });
    }
    spec.onClose?.();
  };
  const actions = spec.actions ? spec.actions(close) : null;
  const body = h("div", { class: "body" },
                 spec.title ? h("h2", null, spec.title) : null,
                 spec.meta ? h("div", { class: "meta" }, spec.meta) : null,
                 typeof spec.body === "function" ? spec.body(close) : spec.body,
                 actions && !bottom && !side ? h("div", { class: "actions" }, actions) : null);
  let sheet;
  if (side)
  {
    sheet = h("div", { class: "panel sheet ssheet", role: "dialog", "aria-label": spec.label ?? spec.title,
                       style: `width:${Math.min(420, Math.round(ctx.w * 0.46))}px;padding-top:${ctx.top}px` },
              body, actions ? h("div", { class: "actions", style: `padding:10px 16px ${12 + ctx.bottom}px;border-top:1px solid var(--line)` }, actions)
                            : h("div", { style: `height:${ctx.bottom}px;flex:none` }));
  }
  else if (bottom)
  {
    sheet = h("div", { class: "panel sheet bsheet", role: "dialog", "aria-label": spec.label ?? spec.title,
                       style: `max-height:${ctx.h - ctx.top - 14}px` },
              h("div", { class: "handle", "aria-hidden": "true" }), body,
              actions ? h("div", { class: "actions", style: `padding:10px 18px ${14 + ctx.bottom}px;border-top:1px solid var(--line)` }, actions)
                      : h("div", { style: `height:${ctx.bottom}px;flex:none` }));
  }
  else
  {
    sheet = h("div", { class: "panel sheet dialog", role: "dialog", "aria-label": spec.label ?? spec.title,
                       style: `width:${Math.min(spec.width ?? 720, ctx.w - 48)}px;max-height:${ctx.h - ctx.top - ctx.bottom - 40}px;margin-top:${(ctx.top - ctx.bottom) / 2}px` },
              body);
  }
  layer = h("div", { class: "layer" }, h("div", { class: "scrim", onclick: spec.modal ? null : close }), sheet);
  for (const open of ctx.overlay.querySelectorAll(":scope > .layer"))
    open.hidden = true;
  ctx.overlay.append(layer);
  // The screen under a sheet takes no taps, keys or accessibility actions, and the sheet has the focus.
  ctx.root.inert = true;
  sheet.tabIndex = -1;
  sheet.focus({ preventScroll: true });
  return close;
}

function roundSheetTable(taken, after)
{
  const rows = BID_ORDER.map(s =>
  {
    const diff = after[s] - TOTALS[s];
    return h("tr", { class: s === 0 ? "you" : null },
             h("td", { class: "l" }, PEOPLE[s].name), h("td", null, BIDS[s]), h("td", null, taken[s]),
             h("td", { class: signClass(diff) }, signed(diff)),
             h("td", null, `${TOTALS[s]} → ${after[s]}`));
  });
  return h("div", { class: "tablewrap" }, h("table", null,
    h("thead", null, h("tr", null, h("th", { class: "l" }, "Player"), h("th", null, "Bid"), h("th", null, "Taken"), h("th", null, "Round"), h("th", null, "Total"))),
    h("tbody", null, rows)));
}

function historyTable(history = HISTORY)
{
  const order = BID_ORDER;
  const head = h("tr", null, h("th", { class: "l" }, "Round"), order.map(s => h("th", null, PEOPLE[s].name)));
  const rows = history.slice().reverse().map(row => h("tr", null,
    h("td", { class: "l" }, row.round, h("span", { class: "sub" }, cardsText(row.cards))),
    order.map(s =>
    {
      const v = row.scores[s];
      return h("td", null, h("span", { class: signClass(v) }, signed(v)),
               h("span", { class: "sub" }, `${row.taken[s]}/${row.bids[s]}`));
    })));
  return h("div", { class: "tablewrap" }, h("table", { class: "hist" }, h("thead", null, head), h("tbody", null, rows)));
}

function openHistory(ctx, history)
{
  openSheet(ctx, {
    title: "Round history", meta: "Score per round, then taken/bid. Newest first.", width: 760, peek: true,
    body: historyTable(history),
    actions: close => [sbtn("Close", close)],
  });
}

function lastTrickBody()
{
  return h("div", { class: "lasttrick" }, LAST_TRICK.cards.map(([s, card, won]) => h("figure", { class: won ? "won" : null },
    h("div", { class: "c" }, cardImg(card)), h("figcaption", null, s === 0 ? "You" : PEOPLE[s].name, won ? " ★" : ""))));
}

const lastTrickMeta = () => [`Trick ${LAST_TRICK.number} of 7 · Bogdan led `, suit("S"), " · Cyborg took it with the A", suit("S")];

function openLastTrick(ctx)
{
  openSheet(ctx, {
    title: "Last trick", meta: lastTrickMeta(), width: 620, peek: true,
    body: lastTrickBody(),
    actions: close => [sbtn("Close", close)],
  });
}

function scoresBody(t)
{
  const card = h("div", { class: "scorecard" },
    h("div", { class: "grow" }, h("div", { class: "meta" }, fresh(t.score.tension)), h("div", { class: "score", style: "width:auto;padding:0;text-align:left" }, scoreTable(t.score.rows, { markYou: true }))),
    h("div", { class: "trumpbox" }, h("span", null, "Trump"), t.trump ? cardImg(t.trump) : h("b", null, "None")));
  const history = historyTable(t.history);
  const last = h("div", null, h("div", { class: "meta" }, lastTrickMeta()), lastTrickBody());
  const tabs = h("div", { class: "tabsbar", role: "tablist" });
  const views = [card, history, last];
  views.forEach((view, j) => { view.hidden = j !== 0; });
  ["Scores", "History", "Last trick"].forEach((label, i) =>
  {
    tabs.append(h("button", { class: i === 0 ? "on" : null, type: "button", role: "tab", onclick: e =>
    {
      [...tabs.children].forEach(btn => btn.classList.toggle("on", btn === e.currentTarget));
      views.forEach((view, j) => { view.hidden = j !== i; });
    } }, label));
  });
  const trick = h("div", { class: "trickbox" }, h("b", null, t.info.title), (t.info.rows ?? []).map(row => h("div", null, fresh(row))),
                  t.info.prompt ? h("div", { class: "p " + (t.info.tone ?? "") }, fresh(t.info.prompt)) : null);
  return h("div", null, trick, tabs, h("div", { style: "margin-top:12px" }, views));
}

function openScores(ctx, t)
{
  const r = t.round;
  openSheet(ctx, {
    title: `Round ${r.index} of ${r.of}`, meta: `${cardsText(r.cards)} dealt · ${r.type}`, peek: true, width: 640,
    body: scoresBody(t),
    actions: close => [sbtn("Close", close)],
  });
}

function switchRow(label, sub, on)
{
  const sw = h("span", { class: "switch" + (on ? " on" : ""), role: "switch", "aria-checked": on ? "true" : "false" });
  return h("div", { class: "switchrow", onclick: () =>
  {
    const now = !sw.classList.contains("on");
    sw.classList.toggle("on", now);
    sw.setAttribute("aria-checked", now ? "true" : "false");
  } }, h("span", { class: "grow" }, label, sub ? h("small", null, sub) : null), sw);
}

function slider(label, names, at, ends)
{
  const stops = names.length;
  const track = h("div", { class: "track" });
  const fill = h("span", { class: "fill" });
  const knob = h("span", { class: "knob" });
  const now = h("span", { class: "now" });
  const set = i =>
  {
    const pct = i / (stops - 1) * 100;
    fill.style.width = `${pct}%`;
    knob.style.left = `${pct}%`;
    now.textContent = names[i];
  };
  track.append(fill);
  for (let i = 0; i < stops; i++)
    track.append(h("i", { style: `left:${i / (stops - 1) * 100}%` }));
  track.append(knob);
  track.addEventListener("pointerdown", e =>
  {
    const box = track.getBoundingClientRect();
    set(Math.round(clamp((e.clientX - box.left) / box.width, 0, 1) * (stops - 1)));
  });
  set(at);
  return h("div", { class: "slider" }, h("div", { class: "head" }, h("span", null, label), now), track,
           h("div", { class: "ends" }, h("span", null, ends[0]), h("span", null, ends[1])));
}

// One of a few choices, rarely changed: radio buttons, as the desktop has them.
function radios(labels, on, name, stack)
{
  const group = h("div", { class: "radios" + (stack ? " stack" : ""), role: "radiogroup", "aria-label": name });
  labels.forEach((label, i) => group.append(h("button", { class: "radio" + (i === on ? " on" : ""), type: "button", role: "radio",
                                                          "aria-checked": i === on ? "true" : "false", onclick: e =>
  {
    [...group.children].forEach(btn =>
    {
      btn.classList.toggle("on", btn === e.currentTarget);
      btn.setAttribute("aria-checked", btn === e.currentTarget ? "true" : "false");
    });
  } }, h("span", { class: "dot-radio", "aria-hidden": "true" }), h("span", null, label))));
  return group;
}

// An option that takes effect with the form's button, not at once: a checkbox, not a switch.
function checkRow(label, sub, on, onChange)
{
  const row = h("button", { class: "checkrow" + (on ? " on" : ""), type: "button", role: "checkbox", "aria-checked": on ? "true" : "false", onclick: () =>
  {
    const now = !row.classList.contains("on");
    row.classList.toggle("on", now);
    row.setAttribute("aria-checked", now ? "true" : "false");
    onChange?.(now);
  } }, h("span", { class: "box", "aria-hidden": "true" }), h("span", { class: "grow" }, label, sub ? h("small", null, sub) : null));
  return row;
}

function seg(labels, on, cls)
{
  const el = h("div", { class: "seg" + (cls ? " " + cls : ""), role: "radiogroup" });
  labels.forEach((label, i) => el.append(h("button", { class: i === on ? "on" : null, type: "button", role: "radio",
                                                       "aria-checked": i === on ? "true" : "false", onclick: e =>
  {
    [...el.children].forEach(btn =>
    {
      btn.classList.toggle("on", btn === e.currentTarget);
      btn.setAttribute("aria-checked", btn === e.currentTarget ? "true" : "false");
    });
  } }, label)));
  return el;
}

const BOT_SPEEDS = ["Slow", "Relaxed", "Normal", "Brisk", "Instant"];
const ANIMATION_SPEEDS = ["Off", "Fast", "Normal", "Slow"];

function settingsBody()
{
  return h("div", { class: "form" },
    slider("Bot speed", BOT_SPEEDS, 2, ["Slow", "Instant"]),
    slider("Card animations", ANIMATION_SPEEDS, 2, ["Off", "Slow"]),
    switchRow("Wait for me after each round", null, true),
    h("div", { class: "section-label" }, "On this phone"),
    h("div", null, h("div", null, "Play a card with"), radios(["Two taps", "One tap"], 0, "Play a card with"),
      h("div", { class: "hintline" }, "Swiping a card up plays it either way.")),
    switchRow("Vibrate when it's my turn", null, true),
    switchRow("Keep the screen on during a game", null, true),
    switchRow("Notify me when it's my turn", "Online tables, while the app is in the background", true),
    h("div", { class: "frow" }, h("span", { class: "grow" }, "Language"), h("span", { class: "tfield dropdown", style: "height:44px;min-width:150px" }, "English")));
}

function openSettings(ctx)
{
  openSheet(ctx, {
    title: "Settings", meta: "These apply now, and to your next game.", width: 620,
    body: settingsBody(),
    actions: close => [sbtn("Done", close, "primary")],
  });
}

function openRules(ctx)
{
  openSheet(ctx, {
    title: "Rules", meta: "Romanian Whist, as this game plays it.", width: 680,
    body: h("div", { class: "rules" },
      h("h3", null, "The deal"),
      h("p", null, "The game counts up from one card per player to eight and back down (1-8-1), or the other way round. The card turned up after the deal is the trump; eight-card rounds have none."),
      h("h3", null, "Bidding"),
      h("p", null, "Everyone bids how many tricks they will take. The last bidder may not make the bids add up to the number of tricks."),
      h("p", null, "In a Forehead round you see everyone's card but your own while you bid. In a Hidden round nobody sees their card until the bidding is done."),
      h("h3", null, "Playing"),
      h("p", null, "Follow suit if you can. If you can't, you must play a trump if you have one."),
      h("h3", null, "Scoring"),
      h("p", null, "An exact bid scores 5 + bid. A miss loses the difference. Five exact bids in a row earn +10, five misses cost 10; 1-card rounds neither add to a run nor break one.")),
    actions: close => [sbtn("Close", close)],
  });
}

function openGameMenu(ctx, t)
{
  const online = !!t.online;
  const item = (name, title, sub, onclick) => h("button", { class: "li", type: "button", onclick },
    icon(name), h("span", { class: "grow" }, h("div", { class: "lt" }, title), sub ? h("div", { class: "ls" }, sub) : null), icon("chevron", "chev"));
  openSheet(ctx, {
    title: online ? "Menu" : "Paused",
    meta: online ? "Online games don't pause; the table plays on while this is open." : `Round ${t.round.index} of ${t.round.of}. The game waits until you come back.`,
    width: 560,
    body: h("div", { class: "list" },
      item("history", "Round history", null, () => openHistory(ctx, t.history)),
      item("last", "Last trick", null, () => openLastTrick(ctx)),
      item("settings", "Settings", "Bot speed, animations, how to play a card", () => openSettings(ctx)),
      item("rules", "Rules", null, () => openRules(ctx)),
      item("exit", online ? "Leave the table" : "Main menu",
           online ? "A computer player keeps your seat until you come back." : "Your game is kept. Resume it from the main menu.", () => go("menu"))),
    actions: close => [sbtn(online ? "Back to the table" : "Resume", close, "primary big", online ? null : "play")],
    onClose: online ? null : () =>
    {
      resumeLive();
      ctx.root.classList.remove("paused");
    },
  });
  if (!online)
  {
    pauseLive();
    ctx.root.classList.add("paused");
  }
}

// ---------- the screens' timers ----------

let live = [];
let pauses = 0;

function startTimer(timer)
{
  timer.paused = false;
  timer.due = Date.now() + timer.ms;
  timer.id = timer.repeat ? setInterval(timer.fn, timer.ms)
                          : setTimeout(() => { live = live.filter(other => other !== timer); timer.fn(); }, timer.ms);
}

function stopTimer(timer)
{
  (timer.repeat ? clearInterval : clearTimeout)(timer.id);
  if (!timer.repeat)
    timer.ms = Math.max(0, timer.due - Date.now());
  timer.paused = true;
}

// A timer made while the game is paused waits for it to go on.
function addTimer(timer)
{
  live.push(timer);
  if (pauses)
    timer.paused = true;
  else
    startTimer(timer);
}

function later(ms, fn) { addTimer({ fn, ms }); }
function every(ms, fn) { addTimer({ fn, ms, repeat: true }); }
function stopLive() { live.forEach(timer => { if (!timer.paused) stopTimer(timer); }); live = []; pauses = 0; }

// A solo game waits while its pause menu is open: its timers stop, and go on from where they were.
// Pauses nest, and the game goes on when the last one ends.
function pauseLive()
{
  if (pauses++ === 0)
    live.forEach(stopTimer);
}

function resumeLive()
{
  if (pauses === 0 || --pauses > 0)
    return;
  live.filter(timer => timer.paused).forEach(startTimer);
}

// ---------- the table screens ----------

const leaderRows = (leader, led, winner, winCard) => [
  ["Leader: ", b(leader), led ? [" · Led ", suit(led)] : []],
  ["Winning: ", winner ? b(winner, ", ", cardLabel(winCard)) : b("–")],
];

function trick3Base()
{
  const taken = [0, 0, 1, 0, 1];
  return {
    taken,
    round: ROUND, trump: TRUMP,
    seats: seatsFor({ taken, active: 0, cards: [5, 5, 4, 4, 4] }),
    trick: [{ seat: 2, card: "9D" }, { seat: 3, card: "KD", winning: true }, { seat: 4, card: "6D" }],
    lead: 2,
    hand: HAND5.map(card => ({ card, legal: card[1] === "D" })),
    info: { title: "Trick 3 of 7", rows: leaderRows("Cyborg", "D", "Ana", "KD"), prompt: ["Your turn. You must follow ", suit("D"), "."], tone: "turn" },
    score: { rows: scoreRows({ taken, turn: 0 }), tension: ["Bids total ", b("6"), " for 7 tricks: under by 1"] },
  };
}

// Trick 3: your turn. Play a card, Ioana follows, Ana takes the trick.
function mountPlay(ctx, opts = {})
{
  const base = { ...trick3Base(), ...opts.base };
  const n = base.seats.length;
  let view = null;

  // The line above the hand answers what you just touched.
  const say = (text, tone) =>
  {
    const chip = view.app.querySelector(".promptchip");
    const line = promptChip(view.L, { ...base, hint: text });
    line.classList.remove("turn");
    line.classList.add(tone);
    if (chip)
      chip.replaceWith(line);
    else
      view.app.append(line);
  };

  let lock = null;
  const playing = () =>
  {
    view = renderTable(ctx, base);
    lock = wireHand(view.cards, {
      onSelect: card => say(["Tap the ", cardLabel(card), " again, or swipe it up, to play it."], "turn"),
      onRefuse: card => say(["You must follow ", suit("D"), ": the ", cardLabel(card), " stays in your hand."], "wait"),
      onPlay: el =>
      {
        stopLive();
        opts.onPlay?.();
        flyToTable(view.L, el, n, () => played(el.dataset.card));
      },
    });
  };

  const after = (card, extra) =>
  {
    const taken = base.taken;
    return {
      ...base, hint: null, notice: null,
      seats: seatsFor({ taken, active: 1, cards: [4, 5, 4, 4, 4], replaced: opts.replaced ?? [] }),
      trick: [...base.trick.map(played => ({ ...played, arrive: false })), { seat: 0, card }],
      hand: HAND5.filter(c => c !== card).map(c => ({ card: c })),
      info: { title: "Trick 3 of 7", rows: leaderRows("Cyborg", "D", "Ana", "KD"), prompt: "Ioana is thinking…" },
      score: { rows: scoreRows({ taken, turn: 1, computer: opts.replaced ?? [] }), tension: base.score.tension },
      ...extra,
    };
  };

  const played = card =>
  {
    const t1 = after(card, { notice: opts.noticeAfter ?? null });
    renderTable(ctx, t1);
    later(1100, () =>
    {
      const t2 = after(card, {
        seats: seatsFor({ taken: base.taken, cards: [4, 4, 4, 4, 4], replaced: opts.replaced ?? [] }),
        trick: [...t1.trick, { seat: 1, card: "7D", arrive: true }],
        info: { title: "Trick 3 of 7", rows: leaderRows("Cyborg", "D", "Ana", "KD"), prompt: ["Ana wins the trick."], tone: "quiet" },
        score: { rows: scoreRows({ taken: base.taken, computer: opts.replaced ?? [] }), tension: base.score.tension },
      });
      const v2 = renderTable(ctx, t2);
      later(1500, () => sweep(v2.app, v2.angles[3], () =>
      {
        const taken = [0, 0, 1, 1, 1];
        renderTable(ctx, after(card, {
          seats: seatsFor({ taken, active: 3, cards: [4, 4, 4, 4, 4], replaced: opts.replaced ?? [] }),
          trick: [], lead: 3,
          info: { title: "Trick 4 of 7", rows: leaderRows("Ana", null, null), prompt: "Ana is thinking…" },
          score: { rows: scoreRows({ taken, turn: 3, computer: opts.replaced ?? [] }), tension: base.score.tension },
        }));
      }));
    });
  };

  playing();
  return {
    autoPlay(card, notice)
    {
      const el = view.cards.find(c => c.dataset.card === card);
      if (!el || !el.isConnected || el.classList.contains("flying"))
        return;
      lock();
      opts.noticeAfter = notice;
      flyToTable(view.L, el, n, () => played(card));
    },
  };
}

// The start of round 11: three bids are in and you bid last.
function mountBidding(ctx)
{
  const bids = [null, 0, 2, 1, 2];
  const pills = { 0: { kind: "bidding" } };
  const state = (chosen) => ({
    round: ROUND, trump: TRUMP,
    seats: seatsFor({ taken: [0, 0, 0, 0, 0], active: chosen === undefined ? 0 : 1, cards: [7, 7, 7, 7, 7], bids: chosen === undefined ? bids : [chosen, 0, 2, 1, 2],
                      pills: chosen === undefined ? pills : {} }),
    trick: [],
    lead: null,
    hand: HAND7.map(card => ({ card })),
    info: chosen === undefined
      ? { title: "Bidding", rows: [["First to bid: ", b("Ioana")], ["Bids so far: ", b("5"), " of 7"]], prompt: "Your bid. How many tricks?", tone: "turn" }
      : { title: "Trick 1 of 7", rows: [["Leader: ", b("Ioana")], ["Bids total: ", b(String(5 + chosen)), " of 7"]], prompt: "Ioana is thinking…" },
    score: chosen === undefined
      ? { rows: scoreRows({ taken: null, turn: 0, bids: [null, 0, 2, 1, 2] }), tension: ["Bids so far: ", b("5"), " of 7 tricks"] }
      : { rows: scoreRows({ taken: [0, 0, 0, 0, 0], turn: 1, bids: [chosen, 0, 2, 1, 2] }),
          tension: ["Bids total ", b(String(5 + chosen)), ` for 7 tricks: ${5 + chosen < 7 ? "under" : "over"} by ${Math.abs(7 - 5 - chosen)}`] },
    bid: chosen === undefined
      ? { max: 7, forbidden: 2, onBid: v => placeBid(v),
          note: ["You bid last. ", b("2"), " would make the bids add up to 7, and somebody has to be wrong."],
          short: ["Not ", b("2"), ": the bids would add up to 7."] }
      : null,
  });
  // The bid shows at once, and goes to the table when the four seconds are up; Undo takes it back.
  const placeBid = v =>
  {
    const pending = state(undefined);
    pending.seats = seatsFor({ taken: [0, 0, 0, 0, 0], active: 0, cards: [7, 7, 7, 7, 7], bids: [v, 0, 2, 1, 2] });
    pending.bid = null;
    pending.info = { ...pending.info, prompt: null };
    pending.extra = L => h("div", { class: "panel snackbar ontable", role: "status",
                                    style: L.band ? `top:${L.band.mid}px;left:${L.table.cx}px;transform:translate(-50%,-50%)`
                                                  : `top:${L.lineBottom}px;left:${L.hand.cx}px;transform:translate(-50%,-100%)` },
      h("span", null, "You bid ", b(String(v)), "."),
      h("button", { type: "button", onclick: () => { stopLive(); renderTable(ctx, state(undefined)); } }, "Undo"),
      h("span", { class: "timebar", "aria-hidden": "true" }));
    const view = renderTable(ctx, pending);
    bubble(view.app, view.L.seats[0], String(v));
    later(4000, () => renderTable(ctx, state(v)));
  };
  renderTable(ctx, state(undefined));
}

function mountScores(ctx)
{
  const t = trick3Base();
  renderTable(ctx, t);
  if (ctx.mode === "desk")
    openHistory(ctx);
  else
    openScores(ctx, t);
}

function mountGameMenu(ctx)
{
  const t = trick3Base();
  renderTable(ctx, t);
  openGameMenu(ctx, t);
}

function mountOptions(ctx)
{
  const t = trick3Base();
  renderTable(ctx, t);
  openSettings(ctx);
}

// The end of round 11, solo: the round sheet, waiting for you because of "Wait for me after each round".
function mountRoundOver(ctx)
{
  const history = GAME.slice(0, 11);
  const { taken } = history[10];
  const end = standings(history);
  const after = end.totals;
  const t = {
    round: ROUND, trump: TRUMP,
    seats: PEOPLE.map((person, s) => ({ person, pill: { kind: "tb", taken: taken[s], bid: BIDS[s] }, cards: 0 })),
    trick: [{ seat: 2, card: "9D", winning: true }, { seat: 3, card: "6D" }, { seat: 4, card: "7D" }, { seat: 0, card: "8D" }, { seat: 1, card: "TS" }],
    lead: null,
    hand: [],
    info: { title: "Round over", rows: [["Cyborg took the last trick"]], prompt: "Scores are in." },
    score: { rows: scoreRows({ taken, totals: after, runs: end.runs }), tension: ["Bids total ", b("6"), " for 7 tricks: under by 1"] },
    history,
  };
  renderTable(ctx, t);
  const bonuses = BID_ORDER.filter(s => end.runs[s][1] === 5).map(s =>
    h("p", { class: "meta", style: "margin-top:10px" }, b(PEOPLE[s].name), end.runs[s][0] === "w" ? ": a fifth exact bid in a row, +10." : ": a fifth miss in a row, −10."));
  openSheet(ctx, {
    title: "Round 11 · 7 cards · Normal",
    meta: ["Trump 7", suit("H"), " · exact bid scores 5 + bid, a miss loses the difference"],
    body: h("div", null, roundSheetTable(taken, after), bonuses),
    modal: true,
    actions: close => [sbtn("Round history", () => openHistory(ctx, history)), sbtn("Continue", () =>
    {
      close();
      renderTable(ctx, {
        ...t,
        round: { index: 12, of: ROUND.of, cards: 8, type: "Normal" }, trump: null,
        seats: PEOPLE.map(person => ({ person, pill: { kind: "nobid" }, cards: 0 })),
        trick: [],
        info: { title: "Dealing", rows: [["Round 12 · 8 cards · no trump"]], prompt: "Dealing round 12…" },
        score: { rows: scoreRows({ taken: null, bids: PEOPLE.map(() => null), totals: after, runs: end.runs }), tension: ["Round 12: 8 tricks, no trump"] },
      });
    }, "primary")],
  });
}

function mountResults(ctx)
{
  const { taken, bids } = GAME[28];
  const finals = FINAL.totals.map((total, s) => [s, total]).sort((p, q) => q[1] - p[1]);
  const winner = PEOPLE[finals[0][0]].name;
  const t = {
    round: { index: 29, of: 29, cards: 1, type: "Hidden" }, trump: "7D",
    seats: PEOPLE.map((person, s) => ({ person, pill: { kind: "tb", taken: taken[s], bid: bids[s] }, cards: 0 })),
    trick: [{ seat: 4, card: "5H" }, { seat: 0, card: "9S" }, { seat: 1, card: "KS" }, { seat: 2, card: "AH", winning: true }, { seat: 3, card: "TH" }],
    lead: 4,
    hand: [],
    info: { title: "Game over", rows: [[`${winner} wins`]], prompt: "Final scores are in." },
    score: { rows: scoreRows({ taken, bids, totals: FINAL.totals, runs: FINAL.runs }),
             tension: ["Bids total ", b(String(bids.reduce((a, c) => a + c, 0))), " for 1 trick"] },
    history: GAME,
  };
  renderTable(ctx, t);
  const rows = finals.map(([s, total], i) => h("tr", { class: s === 0 ? "you" : null },
    h("td", { class: "l" }, `${i + 1}.`),
    h("td", { class: "l" }, PEOPLE[s].name, s === 0 ? h("span", { style: "color:var(--muted);font-weight:400" }, " (you)") : null),
    h("td", null, total, h("span", { class: "star", style: i === 0 ? null : "visibility:hidden" }, "★"))));
  openSheet(ctx, {
    title: "Final results", meta: `${winner} wins with ${finals[0][1]} points.`, modal: true,
    body: h("table", null, h("thead", null, h("tr", null, h("th", { class: "l" }, "Place"), h("th", { class: "l" }, "Player"), h("th", null, "Total"))), h("tbody", null, rows)),
    actions: () => [sbtn("Main menu", () => go("menu")), sbtn("Round history", () => openHistory(ctx, GAME)), sbtn("Play again", () => go("bidding"), "primary")],
  });
}

// The end of a trick at a table of 2 to 6, so each table size can be checked on each device.
const SIXTH = { name: "Elena", avatar: "woman-shoulder-hair" };
const TRICK_CARDS = ["QD", "9D", "KD", "6D", "7D", "8D"];

// Two tricks are played before this one, so the tricks taken add up to two; you bid last, and
// your bid keeps the total off 7.
const SEATING_TAKEN = { 2: [1, 1], 3: [0, 1, 1], 4: [0, 0, 1, 1], 5: [0, 0, 1, 0, 1], 6: [0, 0, 1, 0, 1, 0] };

function mountSeating(ctx)
{
  const n = current.players;
  const people = [...PEOPLE, SIXTH].slice(0, n);
  const bids = [1, 0, 2, 1, 2, 0];
  const taken = SEATING_TAKEN[n];
  const order = [...Array(n - 1).keys()].map(i => i + 1).concat(0);
  // 1-8-1 deals n one-card rounds and then 2 to 7 cards, so 7 cards come at round n + 6; the
  // forehead and hidden rounds at the end make 3n + 14 in all.
  const round = { ...ROUND, index: n + 6, of: 3 * n + 14 };
  // Ioana leads diamonds and nobody trumps, so the highest diamond wins: Cyborg's king, or your
  // queen when only the two of you play.
  const winner = n > 2 ? 2 : 0;
  renderTable(ctx, {
    round, trump: TRUMP,
    seats: people.map((person, s) => ({ person, cards: 4, pill: { kind: "tb", taken: taken[s], bid: bids[s] } })),
    trick: people.map((_, s) => ({ seat: s, card: TRICK_CARDS[s], winning: s === winner })),
    lead: 1,
    hand: ["AH", "TH", "5H", "JC"].map(card => ({ card })),
    info: { title: "Trick 3 of 7", rows: leaderRows(people[1].name, "D", winner === 0 ? "You" : people[winner].name, TRICK_CARDS[winner]),
            prompt: winner === 0 ? "You win the trick." : `${people[winner].name} wins the trick.`, tone: "quiet" },
    score: { rows: order.map(s => ({ name: people[s].name, b: bids[s], t: taken[s], pts: [36, 23, 43, 28, 34, 30][s], run: ["w", 1], turn: false, you: s === 0 })),
             tension: ["Bids total ", b(String(order.reduce((a, s) => a + bids[s], 0))), " for 7 tricks"] },
  });
}

// Online, your turn comes while your phone has no connection. The table keeps your seat and
// says so, counting down; when the connection returns, the turn is yours again.
function mountOffline(ctx)
{
  const base = { ...trick3Base(), online: true };
  let left = 30;
  const secs = h("b", null, "0:30");
  const back = () =>
  {
    stopLive();
    mountPlay(ctx, { base: { ...base, notice: { icon: "back", text: [b("You're back online."), " It's still your turn."] } } });
  };
  renderTable(ctx, {
    ...base,
    hand: HAND5.map(card => ({ card })),
    info: { ...base.info, prompt: "Your move waits for the connection.", tone: "wait" },
    banner: { icon: "away", action: { label: "Try now", onclick: back },
              text: [b("No connection."), " Reconnecting… Your seat is kept for ", secs, ", then your computer player moves for you."] },
  });
  every(1000, () =>
  {
    left -= 1;
    secs.textContent = `0:${String(left).padStart(2, "0")}`;
    if (left === 21)
      back();
  });
}

// Online, trick 3: Bogdan drops on his turn. The table waits out his grace period, his
// seat's computer player moves for him, and then the turn timer runs on yours.
function mountDrop(ctx)
{
  const taken = [0, 0, 1, 0, 1];
  const grace = countdown(12, 30);
  let left = 12;
  const trick = [{ seat: 2, card: "9D" }, { seat: 3, card: "KD", winning: true }];
  renderTable(ctx, {
    online: true,
    round: ROUND, trump: TRUMP,
    seats: seatsFor({ taken, active: 4, cards: [5, 5, 4, 4, 5], away: 4, timers: { 4: grace } }),
    trick, lead: 2,
    hand: HAND5.map(card => ({ card })),
    info: { title: "Trick 3 of 7", rows: leaderRows("Cyborg", "D", "Ana", "KD"), prompt: "Bogdan is reconnecting…", tone: "wait" },
    score: { rows: scoreRows({ taken, turn: 4 }), tension: ["Bids total ", b("6"), " for 7 tricks: under by 1"] },
    notice: { icon: "away", text: [b("Bogdan"), " lost his connection. The table is waiting for him."] },
  });
  every(1000, () =>
  {
    left -= 1;
    grace.set(left);
    if (left > 0)
      return;
    stopLive();
    onlineTurn(ctx, 15, 15, [4], {
      trick: [...trick, { seat: 4, card: "6D", arrive: true }],
      notice: { icon: "chip", text: ["Bogdan didn't come back in time. ", b("A computer player"), " is playing for him."] },
    });
  });
}

// Your turn at an online table, trick 3: the turn timer runs on your seat, and when it runs out
// your computer player plays for you.
function onlineTurn(ctx, left, outOf, replaced, extra = {})
{
  const taken = [0, 0, 1, 0, 1];
  const turn = countdown(left, outOf);
  const base = {
    ...trick3Base(),
    online: true,
    seats: seatsFor({ taken, active: 0, cards: [5, 5, 4, 4, 4], replaced, timers: { 0: turn } }),
    score: { rows: scoreRows({ taken, turn: 0, computer: replaced }), tension: ["Bids total ", b("6"), " for 7 tricks: under by 1"] },
    ...extra,
  };
  const table = mountPlay(ctx, { base, replaced, noticeAfter: null });
  every(1000, () =>
  {
    left -= 1;
    turn.set(left);
    if (left > 0)
      return;
    stopLive();
    table.autoPlay("8D", { icon: "clock", text: ["Time ran out. Your computer player played the ", b(cardLabel("8D")), " for you."] });
  });
}

// ---------- the pages before a table ----------

function barButton({ label, onclick, waiting })
{
  return waiting ? h("button", { class: "sbtn", type: "button", disabled: true }, label) : sbtn(label, onclick, "primary");
}

// A page of its own, below the desktop size, with its action in the app bar, always in reach.
function pageEl(ctx, { title, back, content, narrow, tail, contentClass, barAction })
{
  return h("div", { class: "page" },
    h("header", { class: "appbar", style: `padding-top:${ctx.top}px;height:${ctx.top + 64}px` }, iconBtn("arrowBack", "Back", back), h("h1", null, title),
      barAction ? barButton(barAction) : null, tail ?? null),
    h("div", { class: "content" + (narrow ? " narrow" : "") + (contentClass ? " " + contentClass : ""), style: `padding-bottom:${24 + ctx.bottom}px` }, content));
}

function menuPage(ctx)
{
  const m = ctx.mode;
  const logoScale = m === "scaled" ? Math.min(1.1, (ctx.h - 110) / 215, (ctx.w - 472) / 215) : 1.3;
  const size = 215 * logoScale;
  const logo = h("div", { class: "logo", style: `width:${size}px;height:${size}px` }, medal("", `transform:scale(${logoScale})`));
  const first = current.screen === "menu" && current.variant === 1;
  const button = (name, label, note, target, primary) => h("button", { class: "panel menubtn" + (primary ? " primary" : ""), type: "button", onclick: () => go(target) },
                                                          icon(name), label, h("small", null, note));
  const resume = first ? null : h("div", { class: "panel resume" },
    h("div", { class: "grow" }, h("div", { class: "rt" }, "Your game"), h("div", { class: "rs" }, "Round 11 of 29 · 4 computer players")),
    sbtn("Resume", () => go("play"), "primary"));
  const buttons = h("div", { class: "buttons" },
    button("newGame", "New Game", "against the computer", "new-game", first),
    button("people", "Create a table", "online", "lobby"),
    button("link", "Join a table", "online", "join"));
  const foot = h("div", { class: "menufoot" },
    h("button", { type: "button", onclick: () => openSettings(ctx) }, icon("settings"), "Settings"),
    h("button", { type: "button", onclick: () => openRules(ctx) }, icon("rules"), "Rules"),
    h("button", { type: "button" }, icon("globe"), "English"),
    h("button", { type: "button" }, icon("info"), "About"));
  if (m === "scaled")
  {
    const column = Math.min(390, ctx.w - size - 88);
    return h("div", { class: "menupage short", style: `flex-direction:row;gap:${Math.min(56, ctx.w - size - column - 40)}px` }, logo,
             h("div", { style: `display:grid;grid-template-columns:minmax(0,1fr);gap:10px;justify-items:center;width:${column}px` }, resume, buttons, foot));
  }
  return h("div", { class: "menupage", style: `padding-top:${ctx.top}px;padding-bottom:${ctx.bottom}px` }, logo, resume, buttons, foot);
}

function mountMenu(ctx)
{
  ctx.root.replaceChildren(h("div", { class: "app" }, menuPage(ctx)));
}

const OPPONENTS = [
  { name: "Ioana", avatar: "woman-long-dark-hair", level: "Reckoner (Beta)" },
  { name: "Cyborg", avatar: "cyborg-man-eye", level: "Cyborg" },
  { name: "Ana", avatar: "woman-long-red-hair", level: "Low risk" },
  { name: "Bogdan", avatar: "man-short-hair", level: "Ducking" },
  { name: "Elena", avatar: "woman-shoulder-hair", level: "Reckoner (Gamma)" },
];

function newGameForm(two)
{
  let players = 5;
  let ending = true;
  const list = h("div", null);
  const summary = h("div", { class: "summary" });
  const count = h("b", null);
  const draw = () =>
  {
    count.textContent = players;
    list.replaceChildren(...OPPONENTS.slice(0, players - 1).map(o => h("button", { class: "opp", type: "button", "aria-label": `${o.name}, ${o.level}. Change` },
      h("div", { class: "portrait" }, h("img", { src: AVATAR(o.avatar), alt: "" })),
      h("div", { class: "grow" }, h("div", { class: "nm" }, o.name), h("span", { class: "lvl" }, icon("chip"), o.level)),
      icon("chevron", "chev"))));
    // 1-8-1 and 8-1-8 both deal 3 rounds per player and 12 more, and the forehead and hidden
    // rounds add 2.
    const rounds = 3 * players + 12 + (ending ? 2 : 0);
    summary.textContent = `${rounds} rounds · about ${Math.round(rounds / 2)} minutes`;
  };
  draw();
  const stepper = h("span", { class: "stepper" },
    h("button", { type: "button", "aria-label": "Fewer players", onclick: () => { players = Math.max(2, players - 1); draw(); } }, icon("minus")),
    count,
    h("button", { type: "button", "aria-label": "More players", onclick: () => { players = Math.min(6, players + 1); draw(); } }, icon("plus")));

  const you = [
    h("div", { class: "section-label" }, "You"),
    radios(["I'm playing", "I'm watching"], 0, "Playing or watching"),
    h("label", { class: "tfield" }, h("span", { class: "fl" }, "Your name"), "Andrei"),
    radios(["Man", "Woman"], 0, "Your name is a man's or a woman's"),
  ];
  const opponents = [
    h("div", { class: "section-label" }, "At the table"),
    h("div", { class: "frow" }, h("span", { class: "grow" }, "Players, you included"), stepper),
    list,
    h("div", { class: "hintline" }, "Tap a player to change their name, portrait or level."),
  ];
  const shape = [
    h("div", { class: "section-label" }, "The game"),
    radios(["1-8-1: up from one card to eight, and back down", "8-1-8: the other way round"], 0, "The game's shape", true),
    checkRow("End with a forehead and a hidden round", null, true, on => { ending = on; draw(); }),
    checkRow("Every one-card round is a forehead round", null, false),
    summary,
  ];
  const pace = [
    h("div", { class: "section-label" }, "Pace"),
    slider("Bot speed", BOT_SPEEDS, 2, ["Slow", "Instant"]),
    checkRow("Wait for me after each round", null, true),
    checkRow("Fixed deal", "Deal from a seed, to play the same cards again", false),
  ];
  if (two)
    return h("div", { class: "form", style: "grid-template-columns:1fr 1fr;column-gap:30px;align-items:start;margin-top:8px" },
             h("div", { class: "form" }, you, opponents), h("div", { class: "form" }, shape, pace));
  return h("div", { class: "form" }, you, opponents, shape, pace);
}

function mountNewGame(ctx)
{
  if (ctx.mode === "scaled")
  {
    ctx.root.replaceChildren(h("div", { class: "app" }, pageEl(ctx, {
      title: "New Game", back: () => go("menu"), narrow: true,
      content: newGameForm(false),
      barAction: { label: "Deal", onclick: () => go("bidding") },
    })));
    return;
  }
  mountMenu(ctx);
  openSheet(ctx, {
    title: "New Game", width: 880, modal: true,
    body: newGameForm(true),
    actions: () => [sbtn("Cancel", () => go("menu")), sbtn("Deal", () => go("bidding"), "primary")],
  });
}

function portraitStrip(chosen, gender)
{
  const ids = Object.keys(AVATARS).filter(id => !AVATARS[id].strategy && AVATARS[id].gender === gender);
  const strip = h("div", { class: "portraits", role: "radiogroup", "aria-label": "Portrait" });
  for (const id of ids)
  {
    strip.append(h("button", { class: "pic" + (id === chosen ? " on" : ""), type: "button", style: "padding:0;background:none", onclick: e =>
    {
      [...strip.children].forEach(pic => pic.classList.toggle("on", pic === e.currentTarget));
    } }, h("img", { src: AVATAR(id), alt: "" })));
  }
  return strip;
}

const JOIN_STATES = ["Found", "Looking it up", "Wrong code", "Table full"];

function joinForm(state)
{
  const code = state === 2 ? "K7QM4Q" : TABLE_CODE;
  const status = [
    h("div", { class: "found", role: "status" }, icon("check"), "Andrei's table · 4 of 5 seats taken · 1-8-1, 29 rounds"),
    h("div", { class: "found looking", role: "status" }, h("span", { class: "spinner", "aria-hidden": "true" }), "Looking for the table…"),
    h("div", { class: "found bad", role: "alert" }, icon("info"),
      h("span", null, "No table has the code K7QM4Q. Check it with the host: it's on their screen, under Invite players.")),
    h("div", { class: "found bad", role: "alert" }, icon("info"),
      h("span", null, "Andrei's table is full: 5 of 5 seats are taken. Ask the host to open a seat, or start a game of your own.")),
  ][state];
  return h("div", { class: "form" },
    sbtn("Scan the table's QR code", null, state === 2 ? "big primary" : "big", "scan"),
    h("div", { class: "hintline", style: "text-align:center" }, "Point the camera at the code on the host's screen. A link the host sent opens this page with the code filled in."),
    h("div", { class: "or" }, "or type the code"),
    h("div", { class: "codeboxes" + (state === 2 ? " bad" : ""), "aria-label": `Code ${code}` }, [...code].map(c => h("span", null, c))),
    status,
    state === 3 ? null : [
      h("div", { class: "section-label" }, "You"),
      h("label", { class: "tfield" + (state === 0 ? " focus" : "") }, h("span", { class: "fl" }, "Your name"), "Bogdan"),
      radios(["Man", "Woman"], 0, "Your name is a man's or a woman's"),
      portraitStrip("man-short-hair", "male"),
      h("div", { class: "hintline" }, "Your name and portrait stay on this phone. There are no accounts or passwords.")]);
}

// What the join page offers: a seat when the table is found, a game of your own when it is full.
function joinAction(state)
{
  if (state === 3)
    return { label: "New Game", go: "new-game" };
  if (state === 0)
    return { label: "Take a seat", go: "lobby" };
  return null;
}

function mountJoin(ctx)
{
  const state = current.variant;
  const act = joinAction(state);
  // While the table is being looked up, the button waits with it and says so.
  const action = act ? { label: act.label, onclick: () => go(act.go) } : state === 1 ? { label: "Looking…", waiting: true } : null;
  if (ctx.mode === "scaled")
  {
    ctx.root.replaceChildren(h("div", { class: "app" }, pageEl(ctx, {
      title: "Join a table", back: () => go("menu"), narrow: true,
      content: joinForm(state),
      barAction: action,
    })));
    return;
  }
  mountMenu(ctx);
  openSheet(ctx, {
    title: "Join a table", width: 620, modal: true,
    body: joinForm(state),
    actions: () => [sbtn("Cancel", () => go("menu")), action ? barButton(action) : null].filter(Boolean),
  });
}

// A picture of a QR code for the table's link. It has the finder squares a camera looks for,
// but it is a drawing: it does not encode the link.
function qrSvg(size)
{
  const n = 25, rnd = mulberry32(7);
  const cells = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() < 0.48));
  const finder = (r0, c0) =>
  {
    for (let r = -1; r <= 7; r++)
      for (let c = -1; c <= 7; c++)
      {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n)
          continue;
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        cells[rr][cc] = r >= 0 && r <= 6 && c >= 0 && c <= 6 && ring !== 2;
      }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);
  for (let i = 8; i < n - 8; i++)
  {
    cells[6][i] = i % 2 === 0;
    cells[i][6] = i % 2 === 0;
  }
  const m = size / n;
  let path = "";
  cells.forEach((row, r) => row.forEach((on, c) => { if (on) path += `M${c * m} ${r * m}h${m}v${m}h${-m}z`; }));
  const wrap = h("div", { class: "qr", role: "img", "aria-label": "QR code for the table's link" });
  wrap.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path d="${path}" fill="#1a120b"/></svg>`;
  return wrap;
}

function openShare(ctx)
{
  const target = (name, label) => h("button", { type: "button" }, h("span", { class: "ic" }, icon(name)), label);
  openSheet(ctx, {
    title: null, label: "Share",
    body: close => h("div", null,
      h("div", { class: "share-preview" }, h("div", { class: "launcher", style: "position:static;transform:none" }, h("div", { class: "ico", style: "width:44px;height:44px" }, medal("", "left:-85.5px;top:-85.5px;transform:scale(0.2)"))),
        h("div", { class: "grow" }, h("div", null, "Join my Romanian Whist table"), h("div", { style: "color:var(--muted)" }, `whist.example/t/${TABLE_CODE}`))),
      h("div", { class: "share-targets", onclick: e => { if (e.target.closest("button")) close(); } },
        target("message", "Messages"), target("mail", "Email"), target("people", "Chat"), target("nearby", "Nearby"),
        target("copy", "Copy"), target("qr", "QR code"), target("link", "Open link"), target("dots", "More"))),
    actions: null,
  });
}

// Turn notifications are asked for where they start to matter, at the first online table, and
// only after a tap, so Android's permission prompt never arrives unexplained.
function notifyAsk()
{
  const box = h("div", { class: "panel optin" });
  const ask = () => box.replaceChildren(icon("bell"),
    h("div", { class: "grow" }, h("b", null, "Know when it's your turn"), h("div", null, "A notification tells you, even with the app closed.")),
    sbtn("Turn on", () => box.replaceChildren(icon("check"), h("div", { class: "grow" }, h("b", null, "Notifications are on"),
                                                h("div", null, "Turn them off in Settings at any time.")))));
  ask();
  return box;
}

// Brief news about something you did, with at most one action.
function snackbar(ctx, text, action)
{
  ctx.overlay.querySelector(".snackbar")?.remove();
  const el = h("div", { class: "panel snackbar", role: "status", style: `bottom:${ctx.bottom + 16}px` },
               h("span", null, text), action ? h("button", { type: "button", onclick: action.onclick }, action.label) : null);
  ctx.overlay.append(el);
  later(4000, () => el.remove());
}

function lobbySeats(filled, onFill)
{
  const row = (portrait, name, status, tail) => h("div", { class: "seatrow" }, portrait, h("div", { class: "grow" }, h("div", { class: "nm" }, name), h("div", { class: "st" }, status)), tail);
  const pic = id => h("div", { class: "portrait" }, h("img", { src: AVATAR(id), alt: "" }));
  return [
    row(pic("man-stubble"), "Andrei (you)", [h("span", { class: "dot" }), "Here"], h("span", { class: "tag" }, "Host")),
    row(pic("woman-long-dark-hair"), "Ioana", [h("span", { class: "dot" }), "Here"], null),
    row(pic("cyborg-man-eye"), "Cyborg", [icon("chip"), "Computer · Cyborg ▾"], null),
    row(pic("woman-long-red-hair"), "Ana", [h("span", { class: "dot" }), "Here"], null),
    filled
      ? row(pic("woman-shoulder-hair"), "Elena", [icon("chip"), "Computer · Reckoner (Beta) ▾"], h("button", { class: "smallbtn", type: "button", style: "background:none", onclick: () => onFill(false) }, "Open"))
      : row(h("div", { class: "portrait open" }, icon("plus")), "Open seat", "Waiting for someone with the link",
            h("button", { class: "smallbtn", type: "button", onclick: () => onFill(true) }, icon("chip"), "Add computer")),
  ];
}

const LOBBY_FACTS = [["Game", "1-8-1, 29 rounds"], ["Ends", "A forehead and a hidden round"], ["Bots", "Normal speed"],
                     ["Turns", "60 s each"], ["Rounds", "Wait for everyone, 30 s at most"], ["Drops", "Reckoner (Beta) takes over"]];

function mountLobby(ctx)
{
  if (ctx.mode === "desk")
  {
    mountLobbyTable(ctx);
    return;
  }
  let filled = false;
  const draw = () =>
  {
    const invite = h("div", { class: "panel invite" },
      h("div", { class: "label" }, "Invite players"),
      h("div", { class: "qrrow" }, qrSvg(112),
        h("div", { class: "grow" }, h("div", { class: "code", "aria-label": "Table code K 7 Q M 4 P" }, TABLE_CODE),
          h("p", null, "Scan it, or open ", h("span", { style: "color:var(--cream)" }, `whist.example/t/${TABLE_CODE}`)))),
      h("div", { class: "frow", style: "justify-content:center" },
        sbtn("Share link", () => openShare(ctx), null, "share"), sbtn("Copy", () => snackbar(ctx, "Link copied"), null, "copy")));
    const seats = h("div", null, h("div", { class: "section-label" }, filled ? "Seats · 5 of 5 taken" : "Seats · 4 of 5 taken"),
                    lobbySeats(filled, v => { filled = v; draw(); }),
                    h("div", { class: "hintline", style: "margin-top:8px" }, filled ? "Every seat is taken." : "The open seat will get a computer player."));
    const settings = h("div", null, h("div", { class: "section-label", style: "display:flex;justify-content:space-between;align-items:center" }, "Table settings",
                                      h("button", { type: "button", style: "border:0;background:none;color:var(--gold-bright);font:15px var(--f-body);letter-spacing:0;text-transform:none;min-height:48px;padding:0 4px;cursor:pointer" }, "Change")),
                       h("dl", { class: "facts", style: "margin-top:8px" }, LOBBY_FACTS.map(([k, v]) => [h("dt", null, k), h("dd", null, v)])));
    settings.append(notifyAsk());
    const content = h("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:22px;align-items:start" },
                      h("div", { style: "display:grid;gap:16px" }, invite, settings), seats);
    ctx.root.replaceChildren(h("div", { class: "app" }, pageEl(ctx, {
      title: ["Table ", h("span", { class: "code" }, TABLE_CODE)], back: () => go("menu"),
      tail: iconBtn("more", "More"),
      content,
      barAction: { label: "Start the game", onclick: () => go("bidding") },
    })));
  };
  draw();
}

// The lobby at the desktop size: the seats round the table, as the web client draws it.
function mountLobbyTable(ctx)
{
  let filled = false;
  const draw = () =>
  {
    const seats = PEOPLE.map((person, s) =>
    {
      if (s === 0) return { person, pill: { kind: "text", text: "Host · you" } };
      if (s === 2) return { person, pill: { kind: "el", el: h("span", { class: "pill quiet" }, icon("chip"), "Cyborg ▾") } };
      if (s === 4)
      {
        if (!filled)
          return { open: true, action: h("button", { class: "smallbtn pill", type: "button", style: "padding:3px 12px;font-size:18px;background:linear-gradient(180deg,var(--btn-top),var(--btn-bottom));border-color:var(--btn-border);cursor:pointer",
                                                     onclick: () => { filled = true; draw(); } }, icon("chip"), "Add computer") };
        return { person: { name: "Elena", avatar: "woman-shoulder-hair" }, pill: { kind: "el", el: h("span", { class: "pill quiet" }, icon("chip"), "Reckoner (Beta) ▾") } };
      }
      return { person, pill: { kind: "el", el: h("span", { class: "pill" }, h("span", { style: "width:9px;height:9px;border-radius:50%;background:var(--good)" }), "Here") } };
    });
    const facts = (title, pairs, foot, place, scale) => h("div", { class: "panel hud trickinfo corner", style: `width:300px;top:${ctx.top + 8}px;transform:scale(${scale});${place}` },
      h("div", { class: "title" }, title),
      h("dl", { class: "facts", style: "margin-top:6px" }, pairs.map(([k, v]) => [h("dt", null, k), h("dd", null, v)])),
      foot ? h("div", { class: "prompt turn" }, foot) : null);
    renderTable(ctx, {
      bare: true, round: ROUND, seats, trick: [], lead: null, hand: [], info: { title: "" }, score: { rows: [], tension: "" },
      extra: L =>
      {
        const { cx, cy } = L.table;
        return h("div", null,
          h("div", { class: "panel invite", style: `position:absolute;left:${cx}px;top:${cy}px;width:440px;transform:translate(-50%,-50%);z-index:35` },
            h("div", { class: "label" }, "Invite players"),
            h("div", { class: "qrrow" }, qrSvg(124),
              h("div", { class: "grow" }, h("div", { class: "code" }, TABLE_CODE), h("p", null, "Scan it, or open whist.example/t/" + TABLE_CODE))),
            h("div", { class: "frow", style: "justify-content:center" }, sbtn("Share link", () => openShare(ctx), null, "share"), sbtn("Copy", () => snackbar(ctx, "Link copied"), null, "copy")),
            h("div", { style: "height:1px;background:var(--line);margin:4px 0" }),
            sbtn("Start the game", () => go("bidding"), "primary big"),
            h("p", null, filled ? "Every seat is taken." : "4 of 5 seats taken. The open seat will get a computer player.")),
          facts(`Table ${TABLE_CODE}`, [["Host", "You"], ["Seats", filled ? "5 of 5 taken" : "4 of 5 taken"]], "Waiting for players. Start when you're ready.", "left:8px", L.hud),
          facts("Table settings", LOBBY_FACTS, "Change settings", "right:8px;transform-origin:100% 0", L.hud));
      },
    });
  };
  draw();
}

// Outside the app: the lock screen, with the turn notification.
function mountNotification(ctx)
{
  const big = ctx.mode === "desk";
  // Held upright, or in a narrow window, the notifications stack under the clock.
  const stacked = ctx.w < 600;
  const clockTop = ctx.top + 30;
  const cardTop = stacked ? clockTop + 120 : clockTop;
  const bar = h("div", { style: "width:75%" });
  const notifW = stacked ? Math.min(420, ctx.w - 32) : Math.min(420, ctx.w - 290);
  const across = stacked ? `left:${(ctx.w - notifW) / 2}px;right:auto;transform:none;width:${notifW}px` : `left:auto;right:24px;transform:none;width:${notifW}px`;
  const notif = h("div", { class: "notif", style: `top:${cardTop}px;${across}` },
    h("div", { class: "top" }, h("span", { class: "appicon" }, icon("people")), "Romanian Whist · Andrei's table · now"),
    h("div", { class: "row" },
      h("div", { class: "grow" }, h("div", { class: "ti" }, "Your turn"),
        h("div", { class: "tx" }, "Trick 3 of 7. You must follow diamonds. 45 seconds left, then your computer player moves for you."))),
    h("div", { class: "bar" }, bar),
    h("div", { class: "acts" }, h("button", { type: "button", onclick: () => { stopLive(); openTable(); } }, "Open"),
      h("button", { type: "button" }, "Let the computer play")));
  const second = ctx.h - ctx.bottom - (cardTop + 200) < 110 ? null : h("div", { class: "notif collapsed", style: `top:${cardTop + 200}px;${across}` },
    h("div", { class: "top" }, h("span", { class: "appicon" }, icon("people")), "Romanian Whist · 2 min ago"),
    h("div", { class: "row", style: "margin-top:4px" }, h("div", { class: "grow" }, h("div", { class: "ti", style: "font-size:14.5px" }, "Bogdan is back at the table"))));
  const lock = h("div", { class: "lock" },
    h("div", { class: "clock", style: stacked ? `top:${clockTop}px` : `top:${clockTop}px;left:40px;right:auto;text-align:left` },
      h("div", { class: "t", style: big ? "font-size:104px" : ctx.w < 760 ? "font-size:68px" : null }, "12:30"), h("div", { class: "d" }, "Wednesday, 28 October")),
    notif, second,
    h("div", { class: "unlock", style: `bottom:${ctx.bottom + 18}px` }, "Swipe up to open"));
  ctx.root.replaceChildren(h("div", { class: "app" }, lock));
  let secs = 45;
  // Open goes to that table with the time that is left, if the window can hold the game.
  const openTable = () => ctx.mode === "portrait" ? mountRotate(ctx) : ctx.mode === "tiny" ? mountTooSmall(ctx) : onlineTurn(ctx, secs, 60, []);
  every(1000, () =>
  {
    secs = Math.max(0, secs - 1);
    bar.style.width = `${secs / 60 * 100}%`;
    notif.querySelector(".tx").textContent = `Trick 3 of 7. You must follow diamonds. ${secs} seconds left, then your computer player moves for you.`;
    if (secs === 0)
      stopLive();
  });
}

// ---------- the viewer: devices, tabs, captions, scaling ----------

const SCREENS = [
  { id: "menu", group: "Before the game", tab: "Main menu", mount: mountMenu, variants: ["A game to resume", "First launch"],
    title: "The main menu",
    text: "The desktop client's main menu, with the web client's two ways to play online. A game in progress waits on a card at the top, one tap from where it stopped; on first launch there is none, and New Game becomes the one filled button. There is no Quit: on Android, Back or Home leaves the app. Long-pressing the app's icon offers the same three: Resume, New Game, Join a table.",
    tryText: "Tap Resume, New Game, Create a table or Join a table. Settings and Rules open sheets." },
  { id: "new-game", tab: "New Game", mount: mountNewGame,
    title: "New Game, against the computer",
    text: "The desktop client's New Game. Below the desktop size it is a page of its own that scrolls, with Deal in the app bar, always in reach. Check boxes stay check boxes, since the form applies only when you tap Deal. On a big tablet it is the desktop's dialog, in two columns.",
    tryText: "Change the number of players, tick a box, tap along the bot speed, or tap Deal." },
  { id: "join", tab: "Join a table", mount: mountJoin, variants: JOIN_STATES,
    title: "Joining a table",
    text: "Friends in the same room scan the host's QR code with the camera. A link sent by message opens the app straight at this page with the code filled in (an Android App Link), and the code can still be typed. Each state of the page is designed: the table found, being looked up, a wrong code (the camera becomes the main way in), and a full table (a game of your own becomes the main action). Names and portraits stay on the phone: there are no accounts.",
    tryText: "Switch between the states, pick a portrait, then tap Take a seat." },
  { id: "lobby", tab: "Lobby", mount: mountLobby,
    title: "The lobby",
    text: "The table before the game, on the host's phone. Share link opens Android's share sheet, so the invitation goes out through any messaging app; the QR code is for people sitting nearby. This is also where the app asks about turn notifications, after saying what they are for, so Android's permission prompt never comes unexplained. Below the desktop size the seats are a list beside the invitation; on a big tablet they sit round the table, as in the web client.",
    tryText: "Tap Share link, Copy, Turn on, or Add computer on the open seat." },
  { id: "bidding", group: "At the table", tab: "Bidding", mount: mountBidding,
    title: "Bidding",
    text: "Your hand stays in view and the bid buttons run in one row across the table, between the players, where nothing needs to be seen while you bid. You bid last, so the bid that would make the total come out even is struck through, and the line under the buttons says why, in the desktop client's words. A bid shows at once and can be taken back for four seconds before it goes to the table, so a slip of the thumb costs nothing.",
    tryText: "Tap a bid, then Undo." },
  { id: "play", tab: "Your turn", mount: mountPlay,
    title: "Your turn",
    text: "Cards you can't play are dimmed and the ones you can are raised, as on the desktop. A first tap lifts a card, so a stray touch never plays one; a second tap, or a flick upwards, plays it. Tapping a dimmed card says why it can't be played. The winning card on the table glows, and the player whose turn it is has a marker over their name. The phone gives a short buzz when your turn comes.",
    tryText: "Tap a dimmed card, then tap a raised card twice, or swipe it up." },
  { id: "seating", tab: "2 to 6 players", mount: mountSeating, players: true,
    title: "Two to six players",
    text: "The seats follow the desktop client's directions for each table size, and every name, its rack of cards and its played card lie on one line from the centre. Below the desktop size the players sit on the table's rim, so the table can take the screen's whole height; their racks and played cards move in with them. The smallest screen, 640 × 360 dp, with six players, is the hardest case.",
    tryText: "Change the number of players, and the device." },
  { id: "scores", tab: "Scores", mount: mountScores,
    title: "Scores and the round history",
    text: "Below the desktop size the table gets the space. A phone wider than 16:9 has room beside the round table, and keeps the trick's details and the scores there; otherwise they wait behind the round chip in the corner, one tap away. Tapping either opens the whole scoreboard: it slides in from the side with this trick's details, the scores, the round history and the last trick, and leaves the table in view. From 1100 × 740 dp the desktop's scoreboard stays on the table, since it fits there without shrinking anything.",
    tryText: "Switch tabs, tap outside the sheet to close it, then tap the round chip to open it again." },
  { id: "round-over", tab: "End of a round", mount: mountRoundOver,
    title: "The end of a round",
    text: "The desktop client's round sheet. Below the desktop size it rises from the bottom, so Continue sits under your thumb. It waits for you because “Wait for me after each round” is on.",
    tryText: "Tap Continue." },
  { id: "game-menu", tab: "Pause menu", mount: mountGameMenu,
    title: "Pause and the game menu",
    text: "The desktop's menu bar has no room on a phone or a small tablet, so its items move into the pause menu. The pause button at the top left opens it, and so does Android's Back gesture, so Back never throws a game away. A solo game waits while it is open.",
    tryText: "Open Round history, Last trick, Settings or Rules from the list." },
  { id: "options", tab: "Settings", mount: mountOptions,
    title: "Settings",
    text: "The desktop client's settings, and a few that only a phone needs: how a card is played, vibration, keeping the screen on, and notifications for online tables.",
    tryText: "Flip a switch, or tap along a slider." },
  { id: "results", tab: "Final results", mount: mountResults,
    title: "Final results",
    text: "The desktop client's final results. Play again keeps the same players; online, the host starts the next game at the same table, so nobody needs a new link.",
    tryText: null },
  { id: "offline", group: "Online, and outside the app", tab: "You lose the connection", mount: mountOffline,
    title: "You lose the connection",
    text: "Your phone loses its connection on your turn. A banner says what is happening and what will happen next, and stays until it is over: the table keeps your seat for 30 seconds, then your computer player moves for you. Your cards stay in view. When the connection returns, the banner goes and the turn is yours again.",
    tryText: "Wait, or tap Try now." },
  { id: "online-drop", tab: "A player drops", mount: mountDrop,
    title: "A player drops",
    text: "Bogdan's connection dropped on his turn. Everyone sees the countdown on his seat while the table waits up to 30 seconds. Then the computer player behind his seat moves for him, and the turn timer starts on yours. Phones lose their connection more than computers do, so this is drawn to be read at a glance.",
    tryText: "Wait for the countdown, then play a card before your own runs out." },
  { id: "notification", tab: "Turn notification", mount: mountNotification, system: true,
    title: "Your turn, with the app in the background",
    text: "Online, a player can leave the app for a moment. When their turn comes, Android shows a notification with the time left, and Open goes straight to the table. Solo games don't need one: they wait.",
    tryText: "Tap Open." },
];

const tabsEl = document.getElementById("tabs");
const devicesEl = document.getElementById("devices");
const stagebox = document.getElementById("stagebox");
const stageInner = document.getElementById("stage-inner");
const deviceEl = document.getElementById("device");
const glass = document.getElementById("glass");
const realview = document.getElementById("realview");
const realglass = document.getElementById("realglass");
const tabButtons = {};
const deviceButtons = {};

for (const target of [glass, realglass])
{
  target.style.setProperty("--wood-tex", `url("${WOOD_TEX}")`);
  target.style.setProperty("--felt-tex", `url("${FELT_TEX}")`);
  target.style.setProperty("--back", backSvg());
}

function stored(key, fallback)
{
  try { return localStorage.getItem(key) ?? fallback; } catch (error) { return fallback; }
}
function store(key, value)
{
  try { localStorage.setItem(key, value); } catch (error) { /* only a convenience */ }
}

let current = { screen: "menu", variant: 0, device: DEVICES[stored("whist-android-device", "phone")] ? stored("whist-android-device", "phone") : "phone", real: false,
                players: clamp(Number(stored("whist-android-players", "6")) || 6, 2, 6) };

current.textScale = stored("whist-android-text", "1") === "1.3" ? 1.3 : 1;
const textEl = document.getElementById("textsize");
const textButtons = {};
for (const [scale, label] of [[1, "Default"], [1.3, "Large (130%)"]])
{
  const button = h("button", { class: "dev", type: "button", role: "radio", onclick: () =>
  {
    current.textScale = scale;
    store("whist-android-text", String(scale));
    render();
  } }, label);
  textButtons[scale] = button;
  textEl.append(button);
}

const playersEl = document.getElementById("players");
const playerButtons = {};
for (let n = 2; n <= 6; n++)
{
  const button = h("button", { class: "dev", type: "button", role: "radio", onclick: () =>
  {
    current.players = n;
    store("whist-android-players", String(n));
    render();
  } }, String(n));
  playerButtons[n] = button;
  playersEl.append(button);
}

for (const [id, dev] of Object.entries(DEVICES))
{
  const button = h("button", { class: "dev", type: "button", role: "radio", onclick: () =>
  {
    current.device = id;
    store("whist-android-device", id);
    render();
  } }, dev.label, h("small", null, `${dev.w}×${dev.h}`));
  deviceButtons[id] = button;
  devicesEl.append(button);
}

{
  let group = null;
  for (const screen of SCREENS)
  {
    if (screen.group)
    {
      group = h("div", { class: "tabrow" });
      tabsEl.append(h("div", { class: "tabgroup" }, h("span", { class: "label-row" }, screen.group), group));
    }
    const button = h("button", { class: "tab", type: "button", onclick: () => go(screen.id) }, screen.tab);
    tabButtons[screen.id] = button;
    group.append(button);
  }
}

function go(id)
{
  if (location.hash !== `#${id}`)
    location.hash = id;
  else
    render();
}

// The context a screen draws in: its size in dp, its system bars, its layout, and two layers.
// The window the screens draw in. Below the big layout it is the game's base design scaled up
// whole, so a screen sees a window of at least 640 x 360 and every size grows with it.
function makeContext(host, w, hgt, top, bottom, bars, real)
{
  const layout = chooseLayout(w, hgt, current.textScale, real);
  const s = layout.mode === "scaled" ? layout.scale : 1;
  // Pages and sheets grow with the text size from their size at the default text, so a large
  // text size that also changes the layout's scale is not counted twice.
  const plain = chooseLayout(w, hgt, 1, real);
  const text = current.textScale * (plain.mode === "scaled" ? plain.scale : 1) / s;
  const frame = `width:${w / s}px;height:${hgt / s}px;transform:scale(${s});--text:${text}`;
  const root = h("div", { class: "app-host", style: frame });
  const overlay = h("div", { class: "overlay-host", style: frame });
  host.replaceChildren(root, overlay);
  if (bars)
  {
    if (top)
    {
      host.append(h("div", { class: "statusbar", style: `height:${top}px` },
        h("span", null, "12:30"), bars.hole ? h("span", { class: "hole" }) : null,
        h("span", { class: "icons" }, icon("signal"), icon("wifi"), icon("battery"))));
    }
    if (bottom)
      host.append(h("div", { class: "gesturebar", style: `height:${bottom}px` }, h("span")));
    if (bars.immersive && !bars.noCutout)
      host.append(h("span", { class: "cutout", "aria-hidden": "true" }));
  }
  return { w: w / s, h: hgt / s, top: top / s, bottom: bottom / s, mode: layout.mode, layout, realW: w, realH: hgt, root, overlay };
}

// A window taller than wide: the game is played sideways.
function mountRotate(ctx)
{
  ctx.root.replaceChildren(h("div", { class: "app" }, h("div", { class: "turnpage", style: `padding:${ctx.top + 24}px 28px ${ctx.bottom + 24}px` },
    icon("turn", "turn"),
    h("h2", null, "Turn your phone sideways"),
    h("p", null, "Romanian Whist is played with the screen held sideways, so the table has room for every card and name."),
    h("p", { class: "small" }, "In split screen, make the window wider than it is tall."))));
}

// A window too small for the base design: a cramped table helps nobody.
function mountTooSmall(ctx)
{
  ctx.root.replaceChildren(h("div", { class: "app" }, h("div", { class: "turnpage", style: `padding:${ctx.top + 20}px 24px ${ctx.bottom + 20}px` },
    icon("screen", "turn"),
    h("h2", null, "This window is too small for the table"),
    h("p", null, `The game needs at least ${BASE_W} × ${BASE_H} dp to show every card and name readably. This window is ${ctx.realW} × ${ctx.realH}.`),
    h("p", { class: "small" }, "Leave split screen, or make the window bigger."))));
}

function render()
{
  stopLive();
  const id = location.hash.slice(1);
  const screen = SCREENS.find(s => s.id === id) ?? SCREENS[0];
  if (current.screen !== screen.id)
    current.variant = 0;
  current.screen = screen.id;
  const variantsEl = document.getElementById("variants");
  document.getElementById("variants-row").hidden = !screen.variants;
  variantsEl.replaceChildren(...(screen.variants ?? []).map((label, i) => h("button", { class: "dev", type: "button", role: "radio",
    "aria-checked": i === current.variant ? "true" : "false", onclick: () => { current.variant = i; render(); } }, label)));
  for (const [key, button] of Object.entries(tabButtons))
    button.setAttribute("aria-current", key === screen.id ? "true" : "false");
  for (const [key, button] of Object.entries(deviceButtons))
    button.setAttribute("aria-checked", key === current.device ? "true" : "false");
  for (const [key, button] of Object.entries(textButtons))
    button.setAttribute("aria-checked", Number(key) === current.textScale ? "true" : "false");
  for (const [key, button] of Object.entries(playerButtons))
    button.setAttribute("aria-checked", Number(key) === current.players ? "true" : "false");
  document.getElementById("players-row").hidden = !screen.players;

  let ctx;
  if (current.real)
  {
    const w = Math.round(realglass.clientWidth), hgt = Math.round(realglass.clientHeight);
    ctx = makeContext(realglass, w, hgt, 0, 0, null, true);
    document.getElementById("realnote").textContent = `${w} × ${hgt} dp: ${ctx.layout.size.toLowerCase()}. Turn the phone to change it.`;
  }
  else
  {
    const dev = DEVICES[current.device];
    glass.style.width = `${dev.w}px`;
    glass.style.height = `${dev.h}px`;
    glass.style.borderRadius = `${dev.radius - 11}px`;
    deviceEl.style.borderRadius = `${dev.radius}px`;
    ctx = makeContext(glass, dev.w, dev.h, dev.status, dev.nav, dev);
    fit();
  }
  if (ctx.mode === "portrait" && !screen.system)
    mountRotate(ctx);
  else if (ctx.mode === "tiny" && !screen.system)
    mountTooSmall(ctx);
  else
    screen.mount(ctx);

  document.getElementById("cap-title").textContent = screen.title;
  document.getElementById("cap-text").textContent = screen.text;
  const tryLine = document.getElementById("cap-try");
  tryLine.hidden = !screen.tryText;
  tryLine.textContent = screen.tryText ? `Try: ${screen.tryText}` : "";
  const label = current.real ? "This screen" : DEVICES[current.device].label;
  const scaled = ctx.mode === "scaled" ? ` · drawn at ${Math.round(ctx.w)} × ${Math.round(ctx.h)}, scaled ×${ctx.layout.scale.toFixed(2)}` : "";
  const plain = chooseLayout(ctx.realW, ctx.realH, 1, current.real);
  const text = current.textScale === 1 ? ""
    : plain.mode !== ctx.layout.mode ? ` · large text, which leaves too little room for the desktop layout (it counts as ${Math.round(ctx.realW / current.textScale)} × ${Math.round(ctx.realH / current.textScale)})`
    : " · large text, which pages and sheets take in full";
  const how = screen.system ? "Android's own lock screen, outside the app, so it follows the phone's orientation." : MODE_TEXT[ctx.mode];
  document.getElementById("cap-size").replaceChildren(b(`${label}, ${ctx.realW} × ${ctx.realH} dp: ${screen.system ? "Lock screen" : ctx.layout.size}`), scaled, text, `. ${how}`);
}

function fit()
{
  const dev = DEVICES[current.device];
  const W = dev.w + 22, H = dev.h + 22;
  const avail = stagebox.clientWidth;
  const wide = matchMedia("(min-width: 1040px)").matches;
  const maxH = wide ? window.innerHeight - 32 : Math.max(440, window.innerHeight * 0.88);
  const s = Math.min(avail / W, maxH / H, 1);
  deviceEl.style.transform = `scale(${s})`;
  stageInner.style.width = `${W * s}px`;
  stageInner.style.height = `${H * s}px`;
}

document.getElementById("realsize").addEventListener("click", () =>
{
  current.real = true;
  realview.hidden = false;
  render();
});
document.getElementById("realclose").addEventListener("click", () =>
{
  current.real = false;
  realview.hidden = true;
  realglass.replaceChildren();
  render();
});

let resizeTimer = null;
window.addEventListener("resize", () =>
{
  if (!current.real)
  {
    fit();
    return;
  }
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(render, 150);
});
new ResizeObserver(() => { if (!current.real) fit(); }).observe(stagebox);
window.addEventListener("hashchange", render);
render();
