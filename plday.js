// The P/L day image (his Discord day picture), drawn on a canvas: ONE copy, loaded by both his P/L page (dashboard.html,
// served at /plday.js) and the public page boostworld.us shows (public_pl/, copied into the site by website_export.write), so
// the two can never draw a day differently (Dec 9, his: the public day card had stayed the Nov 18 design while his image
// moved on). Each page builds a plain data object for a day (dashboard.html plDayInput, public_pl/app.js dayInput):
//   { date: "2026-12-08", rate: 0.65, since: "2022-02-01",
//     bets: [{ code, cash, bonus, text, gone? }]     (dollars, his order; text = the words as shown, website_export.clean'ed)
//     cash_c, bonus_c, total_c                       (the day's lines in cents, bonus bets at the day's rate)
//     own_c, adj_books: [[code, cents]]              (the day's own adjustment, and the part of it his EDITs put on books)
//     day_books: [[code, cents]]                     (each book's day, by_book's order)
//     book_month: [[code, cents]]                    (each book's month through this day, his EDITs on it included)
//     month_c, overall_c,                            (the month and the overall through the day, as his posts count them)
//     names: {code: name}, colors: {code: hex}, logo: <img> }
// -> PLDay.day(input) = the canvas (null without input). Its helpers (colors, bars, the money) are PLDay's too.
(function () {
  const plMoney = (c) => `$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const plC = (x) => Math.round((+x || 0) * 100);
  const plMD = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}/${d.slice(0, 4)}`;
  const plShown = (b) => (b.shown ?? b.text ?? "");
  // the day's image for Discord (user, Oct 25: "upgrade from the black and white background ... highlight them red if they
  // lost, green if they won ... I click one button and it copies it"; his pick: his own order of bets, each book's totals
  // beside them): drawn on a canvas, so what the card shows is exactly what's copied. The colors: bookcolors.DEFAULTS, his
  // own picks put over them as the log loads (plColors)
  const PL_BOOK_COLORS = { DK: "#53d337", FD: "#1e90ff", CZR: "#d4b26a", MGM: "#c9a46a", BR: "#f5c518", B365: "#1aae75", BOV: "#ff4d55",
    BO: "#e0444e", TS: "#4f8cff", HR: "#b57cff", FAN: "#ff6b6b", CS: "#ff8a3d", FL: "#a78bfa", RE: "#2dd4bf", BB: "#fb7185", ONYX: "#6d28d9",
    ESPN: "#ff5a5a", SB: "#ffb347", BS: "#60a5fa", BF: "#f87171", US: "#38bdf8", UNI: "#34d399", PB: "#f472b6", BRCO: "#fbbf24",
    TIP: "#22d3ee", BW: "#a3e635", CB: "#f472b6", TZ: "#fde047", PP: "#c084fc", SZ: "#93c5fd", "N/A": "#94a3b8" };
  const plRgb = (hex) => { const n = parseInt((hex || "#94a3b8").slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const plTint = (hex, a) => `rgba(${plRgb(hex).join(",")}, ${a})`;
  // white or near-black letters on a book's title bar, whichever reads better on it (contrast at the bar's two ends over the
  // images' navy; Nov 18, measured: black on Caesars, theScore, BetMGM, Fanatics, white on the rest; all black had read worse
  // on twelve books)
  const plBarInk = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), nv = [13, 20, 34];
    const L = (r) => { const v = r.map((u) => { u /= 255; return u <= .03928 ? u / 12.92 : ((u + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    let w = 99, k = 99;
    for (const a of [.88, .55]) { const lb = L(c.map((v, i) => a * v + (1 - a) * nv[i])); w = Math.min(w, 1.05 / (lb + .05)); k = Math.min(k, (lb + .05) / (L([11, 18, 32]) + .05)); }
    return k > w; };
  // every book's name in white (Nov 18, his pick, "I love D": "not sure if I'm still sold on some of the sports books having
  // black text and some having white"): a light book color is drawn a shade deeper on its title bar / plate until white reads
  // on it (theScore, Caesars, BetMGM, Fanatics)
  const plBarHex = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hx = (v) => Math.round(v).toString(16).padStart(2, "0");
    let h2 = hex, t = 0; while (plBarInk(h2) && t < 0.8) { t += 0.04; h2 = `#${hx(c[0] * (1 - t))}${hx(c[1] * (1 - t))}${hx(c[2] * (1 - t))}`; } return h2; };
  // a book's color as letters on the images' navy: lightened only as far as it takes to read (BetRivers' logo navy, Nov 18)
  const plText = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hx = (v) => Math.round(v).toString(16).padStart(2, "0");
    const L = (r) => { const v = r.map((u) => { u /= 255; return u <= .03928 ? u / 12.92 : ((u + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    let f = 0, m = c; while ((L(m) + .05) / (L([13, 20, 34]) + .05) < 3.6 && f < 0.9) { f += 0.05; m = c.map((v) => v + (255 - v) * f); }
    if (!f && Math.min(...c) >= 240) return "#e1e5eb";  // (a white book, Fanatics, a very slightly gray white as letters: Dec 6, his)
    return f ? `#${m.map(hx).join("")}` : hex; };
  const plBarLookHex = (hex, look) => {
    if (["now", "deep", "vivid", "vividup", "gloss", "gloss2"].includes(look)) return plBarHex(hex);
    const [r1, g1, b1] = plRgb(hex), hx = (v) => Math.round(v).toString(16).padStart(2, "0");
    const neutral = Math.max(r1, g1, b1) - Math.min(r1, g1, b1) < 30;  // (Fanatics' white)
    if (neutral && plBarInk(hex)) return `#${hx(r1 * 0.74)}${hx(g1 * 0.74)}${hx(b1 * 0.74)}`;
    if (look === "leftsoft" && plBarInk(hex)) { const [r2, g2, b2] = plRgb(plBarHex(hex)); return `#${hx((r1 + r2) / 2)}${hx((g1 + g2) / 2)}${hx((b1 + b2) / 2)}`; }
    return hex;
  };
  // the sheen over a bar (its top half lighter, its foot a touch darker, a fine light line along the top edge)
  const plGloss = (x, X, Y, w, h, r, strong) => {
    const g = x.createLinearGradient(0, Y, 0, Y + h);
    const t = strong ? 0.24 : 0.15;
    g.addColorStop(0, `rgba(255,255,255,${t})`); g.addColorStop(0.3, `rgba(255,255,255,${t * 0.55})`);
    g.addColorStop(0.62, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.12)");
    x.save(); x.beginPath(); x.roundRect(X, Y, w, h, r); x.clip(); x.fillStyle = g; x.fillRect(X, Y, w, h);
    x.fillStyle = `rgba(255,255,255,${strong ? 0.34 : 0.24})`; x.fillRect(X, Y, w, 2); x.restore();
  };
  const plLightHex = (hex, f) => "#" + plRgb(hex).map((v) => Math.round(v + (255 - v) * f).toString(16).padStart(2, "0")).join("");
  const plGlossBar = (x, X, Y, w, h, r, hex, strong) => {
    x.save(); x.beginPath(); x.roundRect(X, Y, w, h, r); x.clip();
    const v = x.createLinearGradient(0, Y, 0, Y + h);
    v.addColorStop(0, plTint(plLightHex(hex, strong ? 0.2 : 0.13), 0.9)); v.addColorStop(1, plTint(hex, 0.56));
    x.fillStyle = v; x.fillRect(X, Y, w, h);
    const d = x.createLinearGradient(X, 0, X + w, 0);
    d.addColorStop(0, "rgba(0,0,0,0)"); d.addColorStop(0.45, "rgba(0,0,0,.08)"); d.addColorStop(1, "rgba(0,0,0,.42)");
    x.fillStyle = d; x.fillRect(X, Y, w, h);
    x.fillStyle = `rgba(255,255,255,${strong ? 0.3 : 0.2})`; x.fillRect(X, Y, w, 1.5);
    x.restore();
  };
  const plLight = (hex, f) => `rgb(${plRgb(hex).map((v) => Math.round(v + (255 - v) * f)).join(",")})`;
  // the day's recap for Discord (user, Oct 25: "a really cool, high-quality premium Discord daily recap for my bets ... all
  // listed vertically ... similar to my post ... the bets that lost in red ... a color for each book in that little bubble ...
  // all the bets fit in there"): his note, top to bottom (two columns only for a very long day), on a canvas, so what's shown
  // is what's copied
  // where a bet's bonus bets sit on the day's image (window.plBonusStyle tries another for a look: "inline", "below", "right")
  // (user, Oct 26: "center it with the middle of the dollar value lost amount and the book" ... "i like this"; "addon" = "🎁 +$20
  // bonus" after the book's bubble, "below" = under the words, "right" = the row's end, "inline" = after the words)
  // his pick after trying them all (user, Oct 26: "some kind of indicator thats clear how much we got back in bonus bets" ...
  // "take the power"): "sub", a line under the bet's words, "↳ +$20 back in bonus bets"
  const PL_BONUS = () => window.plBonusStyle || "sub";
  const PL_BOOK_ORDER = ["FD", "DK", "CZR", "TS", "B365", "BR", "MGM", "BB", "FAN", "HR", "FL", "RE", "CS", "ONYX", "BRCO", "BO", "BOV"];
  const plBookRank = (code, firstSeen) => { const i = PL_BOOK_ORDER.indexOf(code); return i < 0 ? 100 + (firstSeen[code] ?? 0) : i; };
  // each day drawn both ways, two columns and three, and the one that fills the phone shape with the biggest words kept (Dec 6,
  // his: "make it all fit well. All the outcomes"); window.plCols3 true / false still forces one
  function plDayImage(inp) {
    if (window.plCols3 !== undefined) return plDayImage1(inp);
    let two, three;
    try { window.plCols3 = false; two = plDayImage1(inp); if (two && two._canThree) { window.plCols3 = true; three = plDayImage1(inp); } } finally { window.plCols3 = undefined; }
    if (!three) return two;
    const fits = (c) => c._fill <= 1.001;  // (never taller than the phone shape when the other fits; then the bigger words)
    if (fits(two) !== fits(three)) return fits(two) ? two : three;
    // both fit: the one that fills the picture (no empty band), then the bigger words (Dec 8)
    if (fits(two)) return Math.abs(two._fill - three._fill) > 0.04 ? (two._fill > three._fill ? two : three) : two._txt >= three._txt ? two : three;
    return two._fill <= three._fill ? two : three;
  }
  function plDayImage1(inp) {
    // (user, Oct 26: "get rid of the red and green lines on the side of the bets"; "the one or lost amount in the top right quite
    // a bit bigger as well as the date"; the weekday only under it; "make everything as easy to read as possible"; the books'
    // bubbles "more easy to read"; the month and overall P/L "easy to see"; the stripes between rows a bit more prominent)
    if (!inp) return null;
    // (every number from the data object, cents; each page builds it from its own data: plDayInput / the public page's dayInput)
    const date = inp.date, t = { cash_c: inp.cash_c, bonus_c: inp.bonus_c, total_c: inp.total_c }, monthC = inp.month_c, overallC = inp.overall_c;
    const COL = inp.colors || PL_BOOK_COLORS, PL_LOGO = inp.logo || {}, ownC = inp.own_c || 0;
    const nameOf = (c) => { const n = (inp.names || {})[c]; return n && n !== c ? `${n} (${c})` : c; };  // (as the P/L page's plBook)
    // (his EDITs on a book, adjust.books, count on that book's tile; only the rest is N/A: 37 days had shown it all as N/A)
    const adjBooks = (inp.adj_books || []).map(([c, v]) => [c, v]);
    const dayC = t.total_c + ownC, na = ownC - adjBooks.reduce((a, [, c]) => a + c, 0), bookAdj = ownC - na;
    const C = { text: "#f1f5fb", soft: "#d6deeb", sub: "#93a4bd", faint: "#66788f", line: "rgba(148,163,184,.18)", good: "#34d399", bad: "#f87171",
      even: "#a3b1c4", bonus: "#c084fc", card: "rgba(255,255,255,.04)" };
    const tone = (c) => (c > 0 ? C.good : c < 0 ? C.bad : C.even);
    const sm = (c) => plMoney(Math.abs(c)).replace(/\.00$/, "");
    const sg = (c) => `${c < 0 ? "-" : "+"}${sm(c)}`;
    const font = (w, px) => `${w} ${px}px "Segoe UI", Inter, system-ui, sans-serif`;
    const dt = new Date(date + "T12:00:00"), mon = dt.toLocaleDateString("en-US", { month: "long" });
    // his bets grouped by book, in his books' order; within a book its wins first, then any $0 line, then its losses, each in
    // his own order (user, Oct 26: "put the ones that won first like all the winning bets from that book and then list all the
    // losing ones as we keep them in order"; a lost stake with a bonus bet back is a loss, a bonus-only win a win)
    const firstSeen = {};
    inp.bets.forEach((b, i) => { if (!(b.code in firstSeen)) firstSeen[b.code] = i; });
    const outcome = (b) => { const c = plC(b.cash); return c > 0 || (!c && plC(b.bonus) > 0) ? 0 : c ? 2 : 1; };
    // his EDITs on a book: an "Adjustment" row at the end of its section; the rest of the day not on a book: its own N/A
    // section, last (Nov 18: the book tiles under the bets are gone, each section's title says its book's day, so a tile's
    // number never shows alone)
    const adjRows = adjBooks.filter(([, v]) => v).map(([c, v]) => ({ code: c, cash: v / 100, bonus: 0, text: "Adjustment", _adj: true }));
    // (boostworld.us says "Unassigned" for the money on no book, his page "N/A": inp.public, Nov 19 his pick for the site)
    const NA_NAME = inp.public ? "Unassigned" : "N/A";
    if (na) adjRows.push({ code: "N/A", cash: na / 100, bonus: 0, text: inp.public ? "Recorded without a book" : "Not tied to a book", _adj: true });
    const rankOf = (c) => (c === "N/A" ? 1e6 : plBookRank(c, firstSeen));
    const bets = inp.bets.filter((b) => !b.gone).concat(adjRows).map((b, i) => [b, i]).sort((p, q) => rankOf(p[0].code) - rankOf(q[0].code)
      || !!p[0]._adj - !!q[0]._adj || outcome(p[0]) - outcome(q[0]) || p[1] - q[1]).map(([b]) => b);
    const real = bets.filter((b) => !b._adj);
    // two columns unless it's a light day, the rows spaced out more (Nov 17, his: "have two lines of bets so everything is
    // spaced out better unless there are very few bets"; one tall column had come out tiny in Discord's preview)
    // (Dec 8 image audit: a light day is the regular width too, two columns of books from two books up; its one tall narrow
    // column had come out ~3x as tall as wide, the rankings at the foot crammed together; one book alone: one wide column)
    const two = new Set(bets.map((b) => b.code)).size > 1;
    // three columns on a busy day (Dec 6, his: "super vertical ... are we utilizing our space in the right way?"): Discord fits a
    // picture into its preview, so a tall one comes out small; a third column makes it wider and shorter, the words the same size
    // (his pick: wide only when it's needed; the switch is how tall two columns would come out, THREE_AT px, so long wrapped
    // bets and many books count too; window.plCols3 true / false forces it)
    const THREE_AT = 2200, c3 = window.plCols3, canThree = two && new Set(bets.map((b) => b.code)).size >= 3 && c3 !== false;
    let three = canThree && c3 === true;
    let pad = 44, gap = 40, SEC_GAP = 24;
    const colW = two ? 880 : 880 * 2 + 40;  // (one book alone: the two columns' whole width, Dec 8)
    let W = pad * 2 + colW * (three ? 3 : two ? 2 : 1) + gap * (three ? 2 : two ? 1 : 0);
    // the wide image with less room around everything (Dec 6, his: "less gaps for bigger days"): the edges, the gaps between
    // columns and between books
    const tighten = () => { pad = 30; gap = 24; SEC_GAP = 14; W = pad * 2 + colW * 3 + gap * 2; };
    if (three) tighten();
    // the bets bigger again (user, Oct 26: "we can make the text even slightly bigger for each bet on the daily recaps"; then
    // "even bigger and make sure they fit in the very middle of the box they are in")
    // (the text bigger again in the same rows, user, Nov 1: "I want the text bubbles to stay the same dimensions ... make the text as
    // big as possible to read ... if it still looks professional")
    let amtW = 168; const TAG = 23.5, TAGH = 35;
    let rowPad = 14, lineH = 47, LGAP = 6, STEP = lineH + LGAP, TXT = 41.8, AMT = 40.6, SUB = 35, HDR = 78;  // (SUB 25 -> 35, Dec 6, his: the pink bonus-bet line "definitely too small")
     // (TXT / AMT bigger, Nov 18: 33 -> 34.5 -> 36.2 -> 39.8, his "another 5%", then "another 10%"; the rows the same)
    // the wide image's bets: bigger letters, the rows closer (Dec 6, his: "make the text a little bit bigger and the spacing
    // slightly less" on the big days)
    // the same sizes times f on a regular (two-column) day, so its bets fill the phone shape too (Dec 6)
    const twoRows = (f = 1) => { rowPad = 14 * f; lineH = 47 * f; LGAP = 6 * f; STEP = lineH + LGAP; TXT = 41.8 * f; AMT = 40.6 * f; SUB = 35 * f; HDR = 78 * f; amtW = 168 * f; };
    const bigRows = (f = 1) => { rowPad = 9 * f; lineH = 50 * f; LGAP = 3 * f; STEP = lineH + LGAP; TXT = 46 * f; AMT = 45 * f; SUB = 37 * f; HDR = 74 * f; amtW = 168 * f; };
    if (three) bigRows();
    // measure first: each bet's words wrapped to its column
    const mc = document.createElement("canvas").getContext("2d");
    const wrap = (txt, w, f) => {
      mc.font = f;
      const out = [];
      let cur = "";
      for (const word of String(txt || "").split(/\s+/).filter(Boolean)) {
        const next = cur ? `${cur} ${word}` : word;
        if (mc.measureText(next).width <= w || !cur) cur = next;
        else { out.push(cur); cur = word; }
      }
      out.push(cur);
      return out;
    };
    const mkRows = () => {
      // each book's amount column as wide as its own biggest amount at the full size (Dec 8, his Hard Rock +$258.30 shrunk
      // beside the -$10s: "so they're all the same font size ... without changing up the spacing too much"): a box of -$10s
      // keeps the usual column, a box with a big win moves its words over just enough
      const amtOf = (b) => { const c = plC(b.cash), o = plC(b.bonus); return c || !o ? sg(c) : `+${sm(o)}`; };
      mc.font = font(800, AMT);
      const secAW = {};
      bets.forEach((b) => { secAW[b.code] = Math.max(secAW[b.code] || amtW, Math.ceil(mc.measureText(amtOf(b)).width) + 10); });
      return bets.map((b) => {
      const bc = plC(b.cash), bb = plC(b.bonus), aw = secAW[b.code] || amtW;
      const tagW = 0;  // (no book bubble on a bet: its book is its section's title, Nov 18)
      const addTxt = bb ? (bc ? `🎁 +${sm(bb)} bonus bet` : "🎁 bonus bets") : "";
      mc.font = font(700, 22);
      const addW = bb && PL_BONUS() === "addon" ? mc.measureText(addTxt).width + 14 : 0;
      const textX = aw + 34 + addW;  // (34 px between the amount and the bet, Dec 8: "the dollar values are a little too close")
      // bonus bets at the row's right end, in purple (user, Oct 26: in a bubble they were "easy to mistake as a name for a book";
      // under the amount it "looks kind of weird"): the bet's words wrap before it
      // where a bet's bonus bets go (PL_BONUS: "right" at the row's end, "inline" right after its words, "below" under them)
      const bonusTxt = bb ? (bc ? `+${sm(bb)} bonus` : "in bonus bets") : "";
      mc.font = font(700, 23);
      const bonusW = bb ? mc.measureText(bonusTxt).width + 24 : 0, dotW = mc.measureText("  ·  ").width;
      const avail = colW - 16 - textX - 20, style = bb ? PL_BONUS() : "";  // (the row is the column less its 8 px insets; 20 px kept clear at its right end)
      // a bet that would take one more line at the bigger size than at the old 30.5 px keeps the old row: its words step down
      // just enough to fit as they did (the rows never grow; "Bruins Lightning & Avalanche all" had left "-1.5" on a line alone)
      const wrapW = avail - (style === "right" ? bonusW : 0), was = wrap(plShown(b), wrapW, font(500, 30.5)).length;
      let px = TXT, lines = wrap(plShown(b), wrapW, font(500, px));
      // (at most 10% smaller, then it wraps: Nov 18, at the bigger size a long bet had shrunk to 30.5 px and stood out)
      while (lines.length > was && px > TXT * 0.9) { px -= 0.5; lines = wrap(plShown(b), wrapW, font(500, px)); }
      if (lines.length > was) { px = TXT; lines = wrap(plShown(b), wrapW, font(500, px)); }  // (it wraps anyway: at the full size, like every other bet)
      // a bet on two lines or more: the lines evened out, never a word left alone on the last (Nov 18, at the bigger size
      // "Panthers Lightning & Golden Knights" / "ML"): the narrowest width that keeps the same number of lines
      if (lines.length > 1) {
        let lo = wrapW * 0.5, hi = wrapW;
        for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (wrap(plShown(b), mid, font(500, px)).length > lines.length) lo = mid; else hi = mid; }
        lines = wrap(plShown(b), hi, font(500, px));
      }
      mc.font = font(500, px);
      const lastW = mc.measureText(lines[lines.length - 1] || "").width;
      const inlineNew = style === "inline" && lastW + dotW + bonusW - 24 > avail;  // (no room after the last words: its own line)
      const extra = style === "sub" ? 1 : style === "below" || style === "under-cash" ? 0.8 : inlineNew ? 1 : 0;  // (the bonus line a whole line, Dec 6)
      return { b, bc, bb, tagW, textX, aw, lines, px, bonusTxt, addTxt, style, lastW, inlineNew, h: Math.round((Math.max(1, lines.length) + extra) * lineH + (Math.max(1, lines.length) - 1) * LGAP) + rowPad * 2 };
      });
    };
    let rows = mkRows();
    // a section per book (Nov 18, his pick from an example someone made him: "I honestly like how they categorized it by book
    // per the day. See how there's the title"): a header bar in the book's color with its name, its bets and its day, then its
    // bets; whole sections in two columns of about the same height, his books' order down the first column, then the second
    const SEC_PAD = 10, INSET = 8;
    const mkSections = () => {
      const out = [];
      rows.forEach((r) => {
        const last = out[out.length - 1];
        if (last && last.code === r.b.code) last.rows.push(r); else out.push({ code: r.b.code, rows: [r] });
      });
      out.forEach((sec) => { sec.h = HDR + INSET + sec.rows.reduce((a, r) => a + r.h + 3, 0) - 3 + SEC_PAD; });
      return out;
    };
    let sections = mkSections();
    const stackH = (list) => list.reduce((a, sec, i) => a + (i ? SEC_GAP : 0) + sec.h, 0);
    let cols = [sections];
    if (three) {  // each book, biggest first, to the shortest column; each column then in his books' order
      const C3 = [[], [], []];
      sections.map((sec, i) => [sec, i]).sort((p, q) => q[0].h - p[0].h).forEach(([sec, i]) => {
        const k = [0, 1, 2].sort((a, b) => stackH(C3[a].map((e) => e[0])) - stackH(C3[b].map((e) => e[0])))[0];
        C3[k].push([sec, i]);
      });
      cols = C3.map((c) => c.sort((p, q) => p[1] - q[1]).map((e) => e[0])).sort((p, q) => sections.indexOf(p[0]) - sections.indexOf(q[0]));
    }
    // the columns as even as they can be, each in his books' order: every way of sending the books left or right (up to 16
    // books), the taller column as short as possible, a book sent across the order only when it pays (25 px a switch)
    const place2 = () => {
      const nS = sections.length;
      let best = null;
      if (nS <= 16) {
        for (let mask = 1; mask < (1 << nS) - 1; mask += 2) {  // (the first book always left)
          const L = [], R = [];
          let sw = 0;
          sections.forEach((sec, i) => { (mask >> i & 1 ? L : R).push(sec); if (i && ((mask >> i) & 1) !== ((mask >> (i - 1)) & 1)) sw++; });
          const score = Math.max(stackH(L), stackH(R)) + 25 * (sw - 1);
          if (!best || score < best.score) best = { score, L, R };
        }
      } else {  // (a huge day: each book to the shorter column)
        const L = [], R = [];
        sections.forEach((sec) => (stackH(L) <= stackH(R) ? L : R).push(sec));
        best = { L, R };
      }
      cols = [best.L, best.R];
    };
    if (!three && two && sections.length > 1) place2();
    if (!three && canThree && c3 === undefined && Math.max(...cols.map(stackH)) > THREE_AT) {  // a busy day: three columns
      three = true;
      tighten(); bigRows(); rows = mkRows(); sections = mkSections();
      const C3 = [[], [], []];
      sections.map((sec, i) => [sec, i]).sort((p, q) => q[0].h - p[0].h).forEach(([sec, i]) => {
        const k = [0, 1, 2].sort((a, b) => stackH(C3[a].map((e) => e[0])) - stackH(C3[b].map((e) => e[0])))[0];
        C3[k].push([sec, i]);
      });
      cols = C3.map((c) => c.sort((p, q) => p[1] - q[1]).map((e) => e[0])).sort((p, q) => sections.indexOf(p[0]) - sections.indexOf(q[0]));
    }
    // the three columns, the books placed biggest first in the shortest column
    const place3 = () => {
      const C3 = [[], [], []];
      sections.map((sec, i) => [sec, i]).sort((p, q) => q[0].h - p[0].h).forEach(([sec, i]) => {
        const k = [0, 1, 2].sort((a, b) => stackH(C3[a].map((e) => e[0])) - stackH(C3[b].map((e) => e[0])))[0];
        C3[k].push([sec, i]);
      });
      cols = C3.map((c) => c.sort((p, q) => p[1] - q[1]).map((e) => e[0])).sort((p, q) => sections.indexOf(p[0]) - sections.indexOf(q[0]));
    };
    let colH = Math.max(...cols.map(stackH));
    const K = three ? 1.3 : 1;  // (the wide image's head and foot a size up, Dec 6)
    // each book's day (its section's title) and the part no book carries, his "N/A"
    const byBook = (inp.day_books || []).map(([c, v]) => [c, v]);
    adjBooks.forEach(([c, v]) => { const hit = byBook.find((b) => b[0] === c); if (hit) hit[1] += v; else byBook.push([c, v]); });
    if (na) byBook.push(["N/A", na]);
    const inner = W - pad * 2, tg = 12;
    // best book to worst for the day, N/A last; the bets above keep his books' order (user, Oct 31: "each book today needs to be
    // sorted from the best to worst ... the actual bets themselves can still stay in the same order")
    byBook.sort((p, q) => (p[0] === "N/A") - (q[0] === "N/A") || q[1] - p[1] || plBookRank(p[0], firstSeen) - plBookRank(q[0], firstSeen));
    // (a bar graph, his pick of two on Nov 18 over the tiles: numbered best to worst, down the left column then the right)
    const ML = window.plMonthLook || "split",  // (his pick, Dec 6: today and the month as two lists, bars on both)
      barRowH = ML === "under" ? 108 : 80, barRows = Math.ceil(byBook.length / 2);
    let rankH = barRows * barRowH;  // (taller rows for bigger names, Nov 18; 108 with the month line, Dec 6)
    // each book's month so far under its day (Dec 6, his: "the profit loss for each book for the month below it without taking up
    // too much room"): the month's days through this one, each book's own day plus his EDITs on it (= the month's books to the cent)
    const bookMonth = Object.fromEntries(inp.book_month || []);  // (each page adds it up: the month's days through this one)
    const monShort = new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short" });
    // (Dec 6, his: the month under the day's amount "looks too crowded ... the same color ... blends in": looks to pick from,
    // window.plMonthLook: "under", "cols" a column of its own, "pill" an outlined pill, "header" in each book's title bar,
    // "strip" a block of every book's month under the ranking)
    const stripList = Object.entries(bookMonth).filter(([, v]) => v).sort((p, q) => q[1] - p[1]);
    // two lists side by side, both down the page best to worst (Dec 6, his: "List each book today best to worst, and then ...
    // on the right side ... each book in December ... make both of those vertical"): five looks of it
    const SPLIT = ML.startsWith("split"), SP_BARS = ["split", "splitbox", "splitblue"].includes(ML), SP_BOX = ML === "splitbox" || ML === "splitcompact";
    // the foot on a busy (wide) day, tighter so the bets get the room (Dec 6, his: "the bottom part takes up a little bit too
    // much space ... show me a few examples"): window.plFootLook now / snug / line / slim
    const FL = window.plFootLook || "snug", FT = { now: { row: 78, tk: K, nm: 1.2, box: 1.55, line: false, gap: 22, sep: 34 },
      snug: { row: 66, tk: 1.08, nm: 1.14, box: 1.25, line: false, gap: 12, sep: 18 },
      line: { row: 66, tk: 1.08, nm: 1.14, box: 1, line: true, gap: 12, sep: 18 },
      slim: { row: 58, tk: 0.95, nm: 1.06, box: 0.9, line: true, gap: 8, sep: 12 } }[three ? FL : "now"] || { row: 78, tk: K, nm: 1.2, box: 1.55, line: false, gap: 22, sep: 34 };
    // (a regular two-column day's foot snug too, Dec 6, so its bets get the phone shape's room)
    if (!three && two && SPLIT) Object.assign(FT, { row: 60, tk: 0.92, nm: 1, box: 0.95, gap: 10, sep: 16, two: true });
    const FTON = three || !!FT.two;
    const SP_ROW = FTON ? FT.row : ML === "splitcompact" ? 58 : SP_BARS ? 72 : 62;  // (the wide image's lists: bigger letters, rows a little closer, Dec 6)
    if (SPLIT) rankH = Math.max(byBook.length, stripList.length) * SP_ROW + (SP_BOX ? 20 : 0);
    const STRIP_COLS = 4, STRIP_ROW = 74, stripH = ML === "strip" && stripList.length ? 76 + Math.ceil(stripList.length / STRIP_COLS) * STRIP_ROW + 10 : 0;
    // the head's sizes: the date and the result as big as the top allows (they shrink together only when they'd meet)
    const dateTxt = `${+date.slice(5, 7)}/${+date.slice(8, 10)}/${date.slice(0, 4)}`;
    mc.font = font(800, 128); const dateW = mc.measureText(dateTxt).width;
    mc.font = font(900, 148); const resW = mc.measureText(sg(dayC)).width;
    const hk = Math.min(1, (inner - 70) / (dateW + resW));
    // the day's result bigger on the wide image (Dec 6, his: "make the total ... in the top right even bigger"), never into the date
    // the wide image: everything outside the bets a size up (Dec 6, his: the weekday / stats, the titles and totals at the
    // bottom "too small" on it), K
    const hkD = hk * K;
    const hkR = three ? Math.max(hk, Math.min(1.6, (inner - 140 - dateW * hkD) / resW)) : hk;
    // the stats on the weekday's line (Nov 18: a row of their own had left the head's right half empty)
    // the brand a size up again (Dec 6, his: "make the boost world logo and text in very top left bigger"), BK; the date moved down by what it adds
    const BK = 1.4, dateBase = Math.round(118 * K + 118 * hkD + (three ? 30 : 0) + (BK - 1) * 66 * K), wdBase = dateBase + Math.round(66 * K), chipH = Math.round(58 * K), chipTop = wdBase - Math.round(13 * K) - chipH / 2, headH = chipTop + chipH + Math.round(40 * K);
    const resParts = [[sg(t.cash_c), tone(t.cash_c)]];
    if (t.bonus_c) resParts.push([`+${sm(t.bonus_c)} bonus bets`, C.bonus]);
    if (bookAdj) resParts.push([`${sg(bookAdj)} ${inp.public ? "correction" : "your edit"}`, C.even]);
    if (na) resParts.push([`${sg(na)} N/A`, C.even]);
    // his note's brackets under the head's amount, only when they say more than it: with no bonus bets, edit or N/A the cash is
    // the total ("(+$17.85)" said it twice, Oct 26)
    const showParts = resParts.length > 1;
    // the foot: a divider, each book's day best to worst, then the month and the overall (Nov 18: his "= Won" line gone, the head
    // says it)
    // (Dec 6, his: the two lists' titles "much more clear ... super apparent": window.plMonthTitle banner / big / tabs / panel)
    const TS = window.plMonthTitle || "pv3",  // (his pick, Dec 6 round 2 "C": see-through pills, TODAY with a thicker ring and a white glow)
      T_H = { banner: 78, big: 74, tabs: 70, panel: 80, pill: 92, pillwhite: 92, pillblue: 92, pillwide: 88, pillrange: 92, pv1: 92, pv2: 92, pv3: 92, pv4: 100, pv5: 92 }[TS] * (FTON ? FT.tk : K) || 78;
    const fDiv = 24, fLabel = fDiv + 50, fRank = SPLIT ? fDiv + FT.sep + T_H + (TS === "panel" ? 0 : 6) : fLabel + 18, fTotals = fRank + rankH + FT.gap + stripH;  // (less room under the books, Nov 18)
    const BOXK = FTON ? FT.box : 1, BOXH = Math.round((FT.line ? 118 : 166) * BOXK), footH = fTotals + BOXH + Math.round((t.bonus_c ? 74 : 44) * K);
    // the wide image always one shape (Dec 6, his: "always utilize the maximum size ... perfectly fits the screen ... I don't
    // want to sacrifice the bottom unless we're making up for it by having more room for the bets"): H = W x plShape (2:3 =
    // 1.5, a phone screen inside Discord's viewer, centered, clear of the notch / Dynamic Island and the clock on every iPhone since the X and today's Androids, measured on his iPhone 16 Pro Max screenshot (Discord fits the picture to the whole screen, so a taller one ran under the clock): 1.82, his pick: "most people will use phone anyways", "make it perfectly fit phone", "doesn't have ... any part of their phone screen blocking the image"); the bets grow, up to 60%, until they fill what the head and the foot leave
    let H = headH + colH + footH;
    // every day with two or three columns comes out one phone shape, H = W x plShape (Dec 6, his: "make it all fit well. All
    // the outcomes"): the bets sized (85% to 130% of their usual size) to fill what the head and the foot leave; a regular day
    // that won't fit even at 85% is drawn wide instead
    const fillTo = three || (two && sections.length > 1);
    let FIT = { fill: 1, txt: TXT / W };
    if (fillTo) {
      const want = Math.round(W * (window.plShape || 1.82)), room = want - headH - footH;
      const setF = (f) => { (three ? bigRows : twoRows)(f); rows = mkRows(); sections = mkSections(); three ? place3() : place2(); return Math.max(...cols.map(stackH)); };
      // (Dec 8, his 12/7: 27 bets in three columns left a big empty band above the foot; "I don't want there to be ... too much
      // discrepancy day to day ... the size of everything": the bets 85% to 115% of their size, a light day's picture cut to
      // what it holds below; at 160% they had wrapped onto 3-4 lines and the book titles ran together)
      let lo = 0.85, hi = three ? 1.3 : 1.15;  // (three columns start smaller on the wider picture: up to 130% keeps their words the size of a two-column day's)
      for (let k = 0; k < 10; k++) { const f = (lo + hi) / 2; if (setF(f) <= room) lo = f; else hi = f; }
      colH = setF(lo);
      if (colH < room * 0.98) {  // the bets as big as they go and still room: the rows a little roomier, no gap above the foot
        const base = rowPad, setP = (q) => { rowPad = base * q; rows = mkRows(); sections = mkSections(); three ? place3() : place2(); return Math.max(...cols.map(stackH)); };
        // (scanned, not halved: the books move between columns as the rows grow, so the tallest column jumps)
        let bestQ = 1, bestH = colH;
        for (let q = 1.05; q <= 1.6; q += 0.05) { const h = setP(q); if (h <= room && h > bestH) { bestH = h; bestQ = q; } }  // (1.6 at most, Dec 8: airy rows on a light day looked off)
        colH = setP(bestQ);
      }
      // still short of the phone shape at the biggest size: the picture is cut to what it holds, never an empty band (Dec 8)
      H = colH < room * 0.95 ? headH + colH + footH : Math.max(want, headH + colH + footH);
      FIT = { fill: colH / room, txt: TXT / W };
    }
    // about 2400 px wide (Dec 6 research: phones show at most ~1320 px across and Discord shrinks a 4122 px picture 3-4x, softening
    // its words; 2400 keeps 2x the screen for a pinch zoom and stays well under Discord's preview limits)
    const S = Math.min(1.5, 2400 / W), cv = document.createElement("canvas");
    cv.width = Math.round(W * S); cv.height = Math.round(H * S);
    cv._fill = FIT.fill; cv._txt = FIT.txt; cv._canThree = two && new Set(bets.map((b) => b.code)).size >= 3;
    const x = cv.getContext("2d");
    x.scale(S, S);
    x.textBaseline = "alphabetic";
    const fit = (txt, w, max, weight) => { let px = max; x.font = font(weight, px); while (px > 20 && x.measureText(txt).width > w) { px -= 2; x.font = font(weight, px); } };  // (a big number never runs out of its box)
    const rr = (X, Y, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(X, Y, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1; x.stroke(); } };
    // the background: deep navy, a glow of the day's color behind the result
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0c1526"); g.addColorStop(0.5, "#0a1120"); g.addColorStop(1, "#070c17");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const glow = x.createRadialGradient(W - 190, 130, 10, W - 190, 130, 560);
    glow.addColorStop(0, dayC >= 0 ? "rgba(52,211,153,.22)" : "rgba(248,113,113,.22)"); glow.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = glow; x.fillRect(0, 0, W, 700);
    const glow2 = x.createRadialGradient(80, H, 10, 80, H, 600);
    glow2.addColorStop(0, "rgba(96,165,250,.08)"); glow2.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = glow2; x.fillRect(0, H - 600, W, 600);
    rr(12, 12, W - 24, H - 24, 26, null, "rgba(148,163,184,.18)");
    // the head: the brand, the date (big) and its weekday, the day's result (bigger)
    let bx = pad;
    // the brand bigger (Nov 18, his: "make boost world daily PL and my logo bigger")
    if (PL_LOGO.complete && PL_LOGO.naturalWidth) { x.drawImage(PL_LOGO, pad, 26, 66 * K * BK, 66 * K * BK); bx = pad + 80 * K * BK; }
    x.font = font(800, 38 * K * BK); x.fillStyle = "#7dd3a8"; x.fillText("BOOST WORLD", bx, 26 + 47 * K * BK);
    const bw = x.measureText("BOOST WORLD").width;
    x.font = font(600, 34 * K * BK); x.fillStyle = C.sub; x.fillText("DAILY P/L", bx + bw + 16 * K * BK, 26 + 47 * K * BK);
    x.fillStyle = C.text; x.font = font(800, 128 * hkD); x.fillText(dateTxt, pad - 4, dateBase);
    x.fillStyle = C.sub; x.font = font(600, 36 * K); x.fillText(dt.toLocaleDateString("en-US", { weekday: "long" }), pad, wdBase);
    x.textAlign = "right";
    x.font = font(800, 42 * K); x.fillStyle = tone(dayC);  // (bigger, Dec 6: his "should the won in top right be bigger")
    x.letterSpacing = "10px"; x.fillText(dayC >= 0 ? "WON" : "LOST", W - pad - 10, dateBase - Math.round(112 * hkR) - 8); x.letterSpacing = "0px";
    x.font = font(900, 148 * hkR); x.shadowColor = dayC >= 0 ? "rgba(52,211,153,.5)" : "rgba(248,113,113,.5)"; x.shadowBlur = 36;
    x.fillText(sg(dayC), W - pad, dateBase); x.shadowBlur = 0;
    if (showParts) {  // his note's brackets: the cash, then the bonus bets ... under the big amount
      x.font = font(700, 40 * K);  // (34 -> 40, Dec 6, his: the cash and bonus bets "can be slightly bigger")
      const partsTxt = resParts.map((p) => p[0]);
      let px2 = W - pad - x.measureText(`(${partsTxt.join(", ")})`).width;
      x.textAlign = "left";
      const say2 = (txt, col) => { x.fillStyle = col; x.fillText(txt, px2, wdBase); px2 += x.measureText(txt).width; };
      say2("(", C.sub);
      resParts.forEach(([txt, col], k) => { say2(txt, col); say2(k < resParts.length - 1 ? ", " : ")", C.sub); });
    }
    x.textAlign = "left";
    const capOf = (f) => { x.font = f; return x.measureText("H").actualBoundingBoxAscent || 0; };
    // the bets count on the weekday's line, "Monday · 27 bets" (Dec 8, his: no won / lost counts, long odds lose more often
    // even on a winning day; then "a different way we should display the Monday and the number of bets": one quiet line, no pill)
    {
      x.font = font(600, 36 * K);
      let sx = pad + x.measureText(dt.toLocaleDateString("en-US", { weekday: "long" })).width;
      const say = (txt, f, col) => { x.font = f; x.fillStyle = col; x.fillText(txt, sx, wdBase); sx += x.measureText(txt).width; };
      say("  ·  ", font(600, 36 * K), C.sub);
      say(`${real.length}`, font(800, 36 * K), C.text);
      say(real.length === 1 ? " bet" : " bets", font(600, 36 * K), C.sub);
    }
    // every bet grouped by book in his books' order: the amount (red / green / gray), the book's bubble, the bet (wrapped), its
    // bonus bets a sub-line under its words (never a bubble: a bubble is a book); rows striped, a little space between books
    const capTXT = capOf(font(500, TXT)), capAMT = capOf(font(800, AMT)), capTAG = capOf(font(800, TAG)), capSUB = capOf(font(600, SUB));
    // each book's day (its tile's number below) for its section's title
    const bookTot = Object.fromEntries(byBook);
    const nameOfBook = (c) => c === "N/A" ? NA_NAME : String(nameOf(c) || c).replace(/\s*\([^)]*\)\s*$/, "");
    // (the title bars' words grow with the bets on the wide image, Dec 6)
    const HF = HDR / (three ? 74 : 78), BETF = font(700, 37 * HF), TOTF = font(900, 42 * HF), capHDRn = capOf(BETF), capHDRt = capOf(TOTF);
    cols.forEach((col, ci) => {
      let y = headH;
      const cx0 = pad + ci * (colW + gap);
      col.forEach((sec, si) => {
        if (si) y += SEC_GAP;
        const BAR = window.plBarLook || "gloss", colB = plBarLookHex(COL[sec.code] || COL["N/A"], BAR);
        const hy = y + HDR / 2, n = sec.rows.filter((r) => !r.b._adj).length;  // (an Adjustment row isn't a bet)
        const tot = bookTot[sec.code] ?? sec.rows.reduce((a, r) => a + r.bc, 0);
        // the section: its rim in the book's color, its title bar a deep wash of it (Nov 18, his pick of five: "option one, but
        // fill in the color a little bit more")
        rr(cx0, y, colW, sec.h, 18, "rgba(255,255,255,.025)", plTint(colB, 0.6));
        const VIVID = BAR === "vivid" || BAR === "vividup", GLOSS = BAR === "gloss" || BAR === "gloss2";
        const RIGHTBETS = BAR === "now" || BAR === "deep" || VIVID || GLOSS;
        const hg = VIVID ? x.createLinearGradient(0, y, 0, y + HDR) : x.createLinearGradient(cx0, 0, cx0 + colW, 0);
        if (VIVID) { hg.addColorStop(0, plLight(colB, 0.16)); hg.addColorStop(0.5, colB); hg.addColorStop(1, plTint(colB, 0.72)); }
        else if (BAR === "now") { hg.addColorStop(0, plTint(colB, 0.88)); hg.addColorStop(1, plTint(colB, 0.55)); }
        else if (BAR === "deep") { hg.addColorStop(0, plTint(colB, 0.8)); hg.addColorStop(1, plTint(colB, 0.34)); }
        else if (GLOSS) { hg.addColorStop(0, "rgba(0,0,0,0)"); hg.addColorStop(1, "rgba(0,0,0,0)"); }  // (plGlossBar paints it)
        else { hg.addColorStop(0, plTint(colB, 0.5)); hg.addColorStop(1, plTint(colB, 0.92)); }  // (darker on the left, behind the name)
        x.save(); x.beginPath(); x.roundRect(cx0, y, colW, HDR, [18, 18, 0, 0]); x.clip(); x.fillStyle = hg; x.fillRect(cx0, y, colW, HDR); x.restore();
        if (GLOSS) plGlossBar(x, cx0, y, colW, HDR, [18, 18, 0, 0], colB, BAR === "gloss2");
        // the book's name (its own name, never a sportsbook's logo), then "3 bets" and its day in a dark pill (green / red reads
        // on any book's color)
        // a light book color (Fanatics' white, Nov 18: his pick, "their color structure is white and black"): dark letters on it
        const lightBar = (BAR === "now" || BAR === "deep" || GLOSS) && plBarInk(colB);
        if (VIVID) {  // bigger, bolder, a soft shadow under it
          x.save(); x.beginPath(); x.roundRect(cx0, y, colW, HDR, [18, 18, 0, 0]); x.clip(); x.fillStyle = "rgba(255,255,255,.22)"; x.fillRect(cx0, y, colW, 2); x.restore();
          x.font = `${BAR === "vivid" ? "italic " : ""}${font(900, 45)}`; x.fillStyle = "#ffffff";
          x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 6; x.shadowOffsetY = 2;
          x.fillText(nameOfBook(sec.code), cx0 + 22, hy + capOf(font(900, 45)) / 2); x.shadowBlur = 0; x.shadowOffsetY = 0;
        } else {
          x.font = font(900, 46 * HF); x.fillStyle = lightBar ? "#0b1220" : "#ffffff";
          if (!lightBar) { x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 5; x.shadowOffsetY = 2; }
          x.fillText(nameOfBook(sec.code), cx0 + 22, hy + capOf(font(900, 46 * HF)) / 2); x.shadowBlur = 0; x.shadowOffsetY = 0;
        }
        const nameEnd = cx0 + 24 + x.measureText(nameOfBook(sec.code)).width;
        x.font = TOTF; const totTxt = sg(tot), totW = x.measureText(totTxt).width;
        const inPill = !RIGHTBETS && n, betsTxt = `${n} ${n === 1 ? "bet" : "bets"}`;
        x.font = BETF; const betsW = inPill ? x.measureText(betsTxt).width + 14 * HF : 0;
        const mHead = ML === "header" && sec.code !== "N/A" && sec.code in bookMonth, mHv = bookMonth[sec.code] || 0;
        x.font = font(600, 28); const mHlabW = mHead ? x.measureText(`${monShort} `).width : 0;
        x.font = font(800, 32); const mHamtW = mHead ? x.measureText(sg(mHv)).width : 0;
        const mHw = mHead ? 30 + mHlabW + mHamtW : 0;
        const pillW = totW + 40 * HF + betsW + mHw, pillX = cx0 + colW - 12 - pillW;
        rr(pillX, hy - 30 * HF, pillW, 60 * HF, 30 * HF, inPill ? "rgba(6,10,20,.66)" : "rgba(6,10,20,.62)");
        if (inPill) { x.fillStyle = "rgba(255,255,255,.8)"; x.fillText(betsTxt, pillX + 20 * HF, hy + capHDRn / 2); }
        x.font = TOTF; x.fillStyle = tone(tot); x.fillText(totTxt, pillX + 20 * HF + betsW, hy + capHDRt / 2);
        if (mHead) {  // the month after a thin divider, smaller, white label
          const dx = pillX + 20 + betsW + totW + 15;
          x.fillStyle = "rgba(255,255,255,.22)"; x.fillRect(dx, hy - 18, 2, 36);
          x.font = font(600, 28); x.fillStyle = "rgba(255,255,255,.72)"; x.fillText(`${monShort} `, dx + 14, hy + capOf(font(800, 32)) / 2);
          x.font = font(800, 32); x.fillStyle = tone(mHv); x.fillText(sg(mHv), dx + 14 + mHlabW, hy + capOf(font(800, 32)) / 2);
        }
        x.font = BETF; x.fillStyle = lightBar ? "rgba(11,18,32,.85)" : "rgba(255,255,255,.95)";
        if (!RIGHTBETS) { /* (the bets in the pill, above) */ }
        else { x.textAlign = "right"; if (n) x.fillText(betsTxt, pillX - 16, hy + capHDRn / 2); x.textAlign = "left"; }
        y += HDR + INSET;
        const cx = cx0 + INSET, rowW = colW - INSET * 2;
        sec.rows.forEach((r, i) => {
        const tc = r.bc ? tone(r.bc) : r.bb ? C.bonus : C.even;
        rr(cx, y, rowW, r.h, 10, i % 2 ? "rgba(255,255,255,.022)" : "rgba(255,255,255,.065)");
        // line k's middle; a baseline puts the capital letters' middle there (the row is its lines + equal padding above and
        // below, so a bet sits in the very middle of its box)
        const mid = (k) => y + rowPad + lineH / 2 + k * STEP;
        const by = mid(0) + capTXT / 2;
        // (the amount, the book and the words on one line, the bonus bet under the words: user, Oct 26, "keep the main line in
        // line with itself and keep the bonus bet below")
        const ay = (mid(0) + mid(Math.max(1, r.lines.length) - 1)) / 2 + capAMT / 2;
        const amtTxt = r.bc || !r.bb ? sg(r.bc) : `+${sm(r.bb)}`;
        x.textAlign = "right"; fit(amtTxt, r.aw - 10, AMT, 800); x.fillStyle = tc;  // (its book's own column: full size, Dec 8)
        x.fillText(amtTxt, cx + r.aw, ay);
        if (r.bb && r.style === "right") { x.font = font(700, 23); x.fillStyle = C.bonus; x.fillText(r.bonusTxt, cx + colW - 16, by); }
        x.textAlign = "left";
        const tx = cx + r.aw + 16;
        if (r.bb && r.style === "addon") { x.font = font(700, 22); x.fillStyle = C.bonus; x.fillText(r.addTxt, tx + r.tagW + 12, ay - 1); }
        x.font = font(500, r.px); x.fillStyle = C.soft;
        r.lines.forEach((ln, k) => x.fillText(ln, cx + r.textX, mid(k) + capTXT * r.px / TXT / 2));
        if (r.bb && r.style === "inline") {
          const n = r.lines.length - 1;
          let bx3 = r.inlineNew ? cx + r.textX : cx + r.textX + r.lastW, by3 = r.inlineNew ? by + (n + 1) * STEP : by + n * STEP;
          x.font = font(700, 23);
          if (!r.inlineNew) { x.fillStyle = C.faint; x.fillText("  ·  ", bx3, by3); bx3 += x.measureText("  ·  ").width; }
          x.fillStyle = C.bonus; x.fillText(r.bonusTxt, bx3, by3);
        }
        if (r.bb && r.style === "sub") {  // the bet's own sub-line: what came back, in bonus bets (its 0.8 of a line, centered)
          const sy = y + rowPad + r.lines.length * lineH + (r.lines.length - 1) * LGAP + lineH * 0.45 + capSUB / 2;
          let sx2 = cx + r.textX;
          x.font = font(600, SUB); x.fillStyle = C.faint; x.fillText("↳ ", sx2, sy); sx2 += x.measureText("↳ ").width;
          if (r.bc) { x.font = font(800, SUB); x.fillStyle = C.bonus; x.fillText(`+${sm(r.bb)}`, sx2, sy); sx2 += x.measureText(`+${sm(r.bb)}`).width; }
          x.font = font(600, SUB); x.fillStyle = C.bonus; x.fillText(r.bc ? (r.bc > 0 ? " in bonus bets" : " back in bonus bets") : "paid in bonus bets", sx2, sy);
        }
        if (r.bb && r.style === "under-cash") {  // under the cash and the book, centered on the two (user, Oct 26: "center it with
          // the middle of the dollar value lost amount and the book")
          const t2 = r.bc ? r.bonusTxt : "bonus bets";  // (a bonus-only bet: its purple amount, "bonus bets" under it)
          x.font = font(800, AMT);
          const left = cx + r.aw - x.measureText(r.bc || !r.bb ? sg(r.bc) : `+${sm(r.bb)}`).width, right = cx + r.aw + 16 + r.tagW;
          x.textAlign = "center"; fit(t2, Math.max(r.aw, right - left) + 20, 22, 700); x.fillStyle = C.bonus;
          x.fillText(t2, (left + right) / 2, by + Math.round(lineH * 0.85)); x.textAlign = "left";
        }
        if (r.bb && r.style === "below") { x.font = font(700, 22); x.fillStyle = C.bonus; x.fillText(r.bc ? `${r.bonusTxt} bet` : r.bonusTxt, cx + r.textX, by + (r.lines.length - 1) * STEP + Math.round(lineH * 0.85)); }
        if (r.bb) (cv.bonusRows = cv.bonusRows || []).push({ x: cx, y, w: rowW, h: r.h });
        y += r.h + 3;
        });
        y += -3 + SEC_PAD;
      });
    });
    // the foot: each book's day best to worst, the month and the overall (big)
    const top0 = H - footH;  // (the foot at the very bottom; any room the bets leave sits above it)
    // the divider fades out at both ends
    const dg = x.createLinearGradient(pad, 0, W - pad, 0);
    dg.addColorStop(0, "rgba(148,163,184,0)"); dg.addColorStop(0.5, "rgba(148,163,184,.34)"); dg.addColorStop(1, "rgba(148,163,184,0)");
    x.strokeStyle = dg; x.lineWidth = 1; x.beginPath(); x.moveTo(pad, top0 + fDiv); x.lineTo(W - pad, top0 + fDiv); x.stroke();
    let fy = top0 + fLabel;
    x.font = font(700, 30); x.fillStyle = C.sub; x.letterSpacing = "3px"; if (!SPLIT) x.fillText(ML === "cols" ? "EACH BOOK · BEST TO WORST" : "EACH BOOK TODAY · BEST TO WORST", pad, fy);
    else {  // the two titles, big: TODAY on the left, <MONTH> SO FAR on the right
      const hw = (inner - 40) / 2, yT = top0 + fDiv + FT.sep - 12, lists = [byBook.length, stripList.length];
      [["TODAY", "each book · best to worst"], [`${mon.toUpperCase()} SO FAR`, "each book · best to worst"]].forEach(([title, sub], k) => {
        const lx = pad + k * (hw + 40), blue = k === 1;
        const edge = blue ? "rgba(96,165,250,.55)" : "rgba(226,232,240,.35)", wash = blue ? "rgba(96,165,250,.16)" : "rgba(255,255,255,.08)";
        x.letterSpacing = "0px";
        if (TS === "banner") {
          rr(lx, yT, hw, T_H, 18, wash, edge);
          x.font = font(900, 46); x.fillStyle = "#ffffff"; x.letterSpacing = "3px"; x.fillText(title, lx + 26, yT + T_H / 2 + capOf(font(900, 46)) / 2); x.letterSpacing = "0px";
          x.font = font(600, 26); x.fillStyle = C.sub; x.textAlign = "right"; x.fillText(sub, lx + hw - 24, yT + T_H / 2 + capOf(font(600, 26)) / 2); x.textAlign = "left";
        } else if (TS === "big") {
          x.font = font(900, 56); x.fillStyle = "#ffffff"; x.letterSpacing = "2px"; x.fillText(title, lx + 4, yT + 52); x.letterSpacing = "0px";
          x.font = font(600, 26); x.fillStyle = C.sub; x.textAlign = "right"; x.fillText(sub, lx + hw - 6, yT + 52); x.textAlign = "left";
          x.fillStyle = blue ? "rgba(96,165,250,.75)" : "rgba(226,232,240,.55)"; x.fillRect(lx, yT + 66, hw, 4);
        } else if (/^pv\d$/.test(TS)) {  // (Dec 6, his round 2: #1 the favorite; TODAY should stand out more than the month)
          const V = {  // each side: kind glass / gloss, its colors, a glow, the letter size
            pv1: [{ k: "glass", wash: "rgba(255,255,255,.13)", edge: "rgba(255,255,255,.7)", glow: "rgba(255,255,255,.22)", f: 48 },
                  { k: "glass", wash: "rgba(96,165,250,.08)", edge: "rgba(96,165,250,.35)", f: 48, ink: "#dbe7f7" }],
            pv2: [{ k: "gloss", top: "#ffffff", bot: "#cbd5e1", ink: "#0b1220", glow: "rgba(255,255,255,.25)", f: 48 },
                  { k: "glass", wash: "rgba(255,255,255,.06)", edge: "rgba(148,163,184,.45)", f: 48, ink: "#e2e8f0" }],
            pv3: [{ k: "glass", wash: "rgba(255,255,255,.08)", edge: "rgba(226,232,240,.45)", glow: "rgba(255,255,255,.45)", ring: true, f: 48 },
                  { k: "glass", wash: "rgba(96,165,250,.1)", edge: "rgba(96,165,250,.4)", f: 48, ink: "#dbe7f7" }],
            pv4: [{ k: "glass", wash: "rgba(255,255,255,.1)", edge: "rgba(226,232,240,.55)", f: 56, h: 1 },
                  { k: "glass", wash: "rgba(96,165,250,.08)", edge: "rgba(96,165,250,.35)", f: 42, h: 0.82, ink: "#dbe7f7" }],
            pv5: [{ k: "gloss", top: "#7c8ba1", bot: "#3b4658", ink: "#ffffff", glow: "rgba(255,255,255,.18)", edge: "rgba(255,255,255,.45)", f: 48 },
                  { k: "gloss", top: "#2b3f63", bot: "#172238", ink: "#c7d7ee", edge: "rgba(96,165,250,.3)", f: 48 }],
          }[TS][k];
          const H = Math.round((T_H - 8) * (V.h || 1)), ty = yT + 2 + Math.round((T_H - 8 - H) / 2), F = font(900, V.f * (FTON ? FT.tk : K));
          x.font = F; x.letterSpacing = "4px";
          const tw = x.measureText(title).width + 120 * (FTON ? FT.tk : K), px0 = lx + hw / 2 - tw / 2;
          if (V.glow) { x.shadowColor = V.glow; x.shadowBlur = 26; }
          if (V.k === "gloss") {
            const g2 = x.createLinearGradient(0, ty, 0, ty + H); g2.addColorStop(0, V.top); g2.addColorStop(1, V.bot);
            x.beginPath(); x.roundRect(px0, ty, tw, H, H / 2); x.fillStyle = g2; x.fill(); x.shadowBlur = 0;
            x.fillStyle = "rgba(255,255,255,.12)"; x.beginPath(); x.roundRect(px0 + 18, ty + 3, tw - 36, H * 0.18, H * 0.09); x.fill();
            if (V.edge) rr(px0, ty, tw, H, H / 2, null, V.edge);
          } else {
            x.beginPath(); x.roundRect(px0, ty, tw, H, H / 2); x.fillStyle = V.wash; x.fill(); x.shadowBlur = 0;
            x.lineWidth = V.ring ? 2.5 : 1.5; x.strokeStyle = V.edge; x.stroke(); x.lineWidth = 1;
          }
          x.shadowBlur = 0;
          x.fillStyle = V.ink || "#ffffff"; x.textAlign = "center"; x.fillText(title, lx + hw / 2 + 2, ty + H / 2 + capOf(F) / 2 - 1);
          x.textAlign = "left"; x.letterSpacing = "0px";
        } else if (TS.startsWith("pill")) {  // (Dec 6, his pick of four: "the centered pill is the best ... make it even bigger")
          const H = T_H - 8, ty = yT + 2, F = font(900, 48);
          x.font = F; x.letterSpacing = "4px";
          const range = blue ? `${+date.slice(5, 7)}/1 – ${+date.slice(5, 7)}/${+date.slice(8, 10)}` : `${+date.slice(5, 7)}/${+date.slice(8, 10)}`;
          let tw = TS === "pillwide" ? hw : x.measureText(title).width + 120;
          if (TS === "pillrange") { x.font = font(700, 32); x.letterSpacing = "1px"; tw += x.measureText(range).width + 50; x.font = F; x.letterSpacing = "4px"; }
          const px0 = lx + hw / 2 - tw / 2;
          let ink = "#ffffff";
          if (TS === "pillwhite") {  // solid white, navy letters
            x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 18; x.shadowOffsetY = 4;
            rr(px0, ty, tw, H, H / 2, "#f8fafc"); x.shadowBlur = 0; x.shadowOffsetY = 0;
            if (blue) rr(px0 + 3, ty + 3, tw - 6, H - 6, (H - 6) / 2, null, "rgba(37,99,235,.9)");
            ink = blue ? "#1d4ed8" : "#0b1220";
          } else if (TS === "pillblue" || TS === "pillwide") {  // filled, lighter at the top: today slate, the month blue
            const g2 = x.createLinearGradient(0, ty, 0, ty + H);
            g2.addColorStop(0, blue ? "#3b82f6" : "#64748b"); g2.addColorStop(1, blue ? "#1e40af" : "#334155");
            x.shadowColor = blue ? "rgba(59,130,246,.45)" : "rgba(0,0,0,.4)"; x.shadowBlur = 22;
            x.beginPath(); x.roundRect(px0, ty, tw, H, H / 2); x.fillStyle = g2; x.fill(); x.shadowBlur = 0;
            rr(px0, ty, tw, H, H / 2, null, "rgba(255,255,255,.35)");
            x.fillStyle = "rgba(255,255,255,.18)"; x.beginPath(); x.roundRect(px0 + 10, ty + 4, tw - 20, H * 0.36, H * 0.18); x.fill();
          } else {  // "pill" and "pillrange": the glass pill, bigger
            rr(px0, ty, tw, H, H / 2, wash, edge);
          }
          const mid = ty + H / 2 + capOf(F) / 2 - 1;
          x.fillStyle = ink;
          if (TS === "pillrange") {
            x.textAlign = "left"; x.fillText(title, px0 + 50, mid); const t1 = x.measureText(title).width;
            x.letterSpacing = "0px"; x.fillStyle = "rgba(255,255,255,.3)"; x.fillRect(px0 + 50 + t1 + 22, ty + 18, 2, H - 36);
            x.font = font(700, 32); x.letterSpacing = "1px"; x.fillStyle = blue ? "#93c5fd" : C.sub; x.fillText(range, px0 + 50 + t1 + 48, ty + H / 2 + capOf(font(700, 32)) / 2 - 1);
          } else { x.textAlign = "center"; x.fillText(title, lx + hw / 2 + 2, mid); }
          x.textAlign = "left"; x.letterSpacing = "0px";
        } else if (TS === "tabs") {
          x.font = font(900, 42); x.letterSpacing = "3px"; const tw = x.measureText(title).width + 90;
          rr(lx + hw / 2 - tw / 2, yT + 2, tw, T_H - 6, (T_H - 6) / 2, wash, edge);
          x.fillStyle = "#ffffff"; x.textAlign = "center"; x.fillText(title, lx + hw / 2 + 2, yT + T_H / 2 + capOf(font(900, 42)) / 2 - 1); x.textAlign = "left"; x.letterSpacing = "0px";
        } else {  // panel: the list in its own box, the title its header
          const ph = T_H + lists[k] * SP_ROW + 16;
          rr(lx - 8, yT, hw + 16, ph, 20, "rgba(255,255,255,.025)", edge);
          x.save(); x.beginPath(); x.roundRect(lx - 8, yT, hw + 16, T_H, [20, 20, 0, 0]); x.clip(); x.fillStyle = blue ? "rgba(96,165,250,.22)" : "rgba(255,255,255,.1)"; x.fillRect(lx - 8, yT, hw + 16, T_H); x.restore();
          x.font = font(900, 44); x.fillStyle = "#ffffff"; x.letterSpacing = "3px"; x.textAlign = "center"; x.fillText(title, lx + hw / 2, yT + T_H / 2 + capOf(font(900, 44)) / 2); x.textAlign = "left"; x.letterSpacing = "0px";
        }
      });
      if (TS !== "panel") { x.fillStyle = "rgba(148,163,184,.22)"; x.fillRect(pad + hw + 19, yT, 2, T_H + 12 + Math.max(...lists) * SP_ROW); }
    }
    x.letterSpacing = "0px";
    const MCF = font(700, 34);
    x.font = MCF; const mcolW = Math.max(130, ...byBook.filter(([c]) => c in bookMonth).map(([c]) => x.measureText(sg(bookMonth[c])).width)) + 36;
    if (ML === "cols") {  // the two columns' heads over each half: TODAY, DECEMBER
      const bw3 = (inner - 40) / 2;
      [0, 1].forEach((k) => {
        if (k * barRows >= byBook.length) return;
        const r0 = pad + k * (bw3 + 40) + bw3 - 14;
        x.font = font(700, 22); x.letterSpacing = "2px"; x.textAlign = "right";
        x.fillStyle = C.faint; x.fillText(mon.toUpperCase(), r0, fy); x.fillText("TODAY", r0 - mcolW - 18, fy);
        x.letterSpacing = "0px"; x.textAlign = "left";
      });
    }
    fy = top0 + fRank;
    // N/A is just "N/A" (user, Nov 1: "keep it as just NA. So it's more subtle. Update that everywhere")
    const bookName = (c) => c === "N/A" ? NA_NAME : String(nameOf(c) || c).replace(/\s*\([^)]*\)\s*$/, "");
    // a bar each, best to worst down the left column then the right: the rank, the book in its color, a bar as long as its
    // day against the day's biggest, green up / red down, the amount at the end
    const bw2 = (inner - 40) / 2, maxAbs = Math.max(1, ...byBook.map(([, v]) => Math.abs(v)));
    // the names bigger (Nov 18, his: "make the text a little bit bigger so we utilize that space a little bit better"), the bars
    // starting after the longest
    // (bigger again, Nov 18: his "make it easier to read the content at the bottom ... utilize our space perfectly")
    const NM = 44, RK = 36, AM = 44;
    x.font = font(700, NM); const nameW = Math.max(...byBook.map(([c]) => x.measureText(bookName(c)).width));
    (SPLIT ? [] : byBook).forEach(([c, v], i) => {
      const col = Math.floor(i / barRows), row = i % barRows;
      const bx0 = pad + col * (bw2 + 40), by0 = fy + row * barRowH, mid0 = by0 + 42;  // (the day's line; the month's under it)
      const col0 = COL[c] || COL["N/A"];
      if (row % 2 === 0) rr(bx0, by0 + 4, bw2, barRowH - 8, 12, "rgba(255,255,255,.035)");
      x.font = font(800, RK); x.fillStyle = C.faint; x.textAlign = "right"; x.fillText(`${i + 1}`, bx0 + 50, mid0 + capOf(font(800, RK)) / 2); x.textAlign = "left";
      // the name in the book's own color, not lightened (Nov 18, his: "match the actual color of the book")
      x.font = font(700, NM); x.fillStyle = plText(col0); x.fillText(bookName(c), bx0 + 70, mid0 + capOf(font(700, NM)) / 2);
      // (more room between the names and their bars, and the bars shorter, Nov 18: his "a little bit more spacing between the
      // sportsbooks and their bars ... the bars don't have to be that long")
      x.font = font(800, AM); const amtW2 = Math.max(...byBook.map(([, w]) => x.measureText(sg(w)).width));
      const mPillW = ML === "pill" ? mcolW + 56 : 0, mColW = ML === "cols" ? mcolW + 12 : 0;
      // (Dec 6, his: with the month beside it "the actual like bar ... you literally can't even tell": less space around the bar
      // when the month takes room, and its length by the square root of the day's share, so a small day still shows a bar)
      const tight = ML === "cols" || ML === "pill";
      const barX = bx0 + 70 + nameW + (tight ? 26 : 56), amtR = bx0 + bw2 - 14 - mPillW - mColW, barMax = Math.max(60, amtR - amtW2 - (tight ? 22 : 40) - barX);
      const len = Math.max(18, barMax * Math.sqrt(Math.abs(v) / maxAbs));
      rr(barX, mid0 - 16, len, 32, 16, v >= 0 ? "rgba(52,211,153,.55)" : "rgba(248,113,113,.55)");
      x.font = font(800, AM); x.fillStyle = tone(v); x.textAlign = "right"; x.fillText(sg(v), amtR, mid0 + capOf(font(800, AM)) / 2);
      if (ML === "cols" && c !== "N/A" && c in bookMonth) {  // its own column: a faint cell, the amount in soft white
        const mv = bookMonth[c], cr = bx0 + bw2 - 14;
        rr(cr - mcolW + 4, mid0 - 27, mcolW, 54, 12, "rgba(255,255,255,.05)", "rgba(148,163,184,.16)");
        x.font = MCF; x.fillStyle = mv < 0 ? "#f3b4b4" : mv > 0 ? "#b9ecd6" : C.soft; x.fillText(sg(mv), cr - 14, mid0 + capOf(MCF) / 2);
      }
      if (ML === "pill" && c !== "N/A" && c in bookMonth) {  // an outlined pill: "DEC" then the month in white
        const mv = bookMonth[c], pr = bx0 + bw2 - 14, pw = mPillW - 20, pl = pr - pw;
        rr(pl, mid0 - 25, pw, 50, 25, "rgba(6,10,20,.55)", mv > 0 ? "rgba(52,211,153,.55)" : mv < 0 ? "rgba(248,113,113,.55)" : C.line);
        x.font = font(700, 22); x.letterSpacing = "2px"; x.fillStyle = C.sub; x.textAlign = "left"; x.fillText(monShort.toUpperCase(), pl + 20, mid0 + capOf(font(700, 22)) / 2); x.letterSpacing = "0px";
        x.font = font(800, 30); x.fillStyle = "#e8eef7"; x.textAlign = "right"; x.fillText(sg(mv), pr - 20, mid0 + capOf(font(800, 30)) / 2);
      }
      if (ML === "under" && c !== "N/A" && c in bookMonth) {  // "Dec +$1,223.55", small, under the day's amount
        const mv = bookMonth[c], mTxt = sg(mv);
        x.font = font(800, 28); x.fillStyle = tone(mv); x.fillText(mTxt, amtR, mid0 + 48);
        const mw = x.measureText(mTxt).width;
        x.font = font(600, 26); x.fillStyle = C.sub; x.fillText(`${monShort} so far`, amtR - mw - 12, mid0 + 48);
      }
      x.textAlign = "left";
    });
    if (SPLIT) {
      const hw = (inner - 40) / 2, nmF = (ML === "splitcompact" ? 38 : SP_BARS ? 42 : 40) * (FTON ? FT.nm : 1), amF = nmF;
      [[byBook, true], [stripList, false]].forEach(([list, today], k) => {
        const lx = pad + k * (hw + 40), top = fy + (SP_BOX ? 10 : 0);
        if (SP_BOX) rr(lx - 6, fy - 4, hw + 12, list.length * SP_ROW + 28, 18, today ? "rgba(255,255,255,.03)" : "rgba(96,165,250,.05)", today ? C.line : "rgba(96,165,250,.28)");
        x.font = font(700, nmF); const nW = Math.max(0, ...list.map(([c]) => x.measureText(bookName(c)).width));
        x.font = font(800, amF); const aW = Math.max(0, ...list.map(([, w]) => x.measureText(sg(w)).width));
        const mx = Math.max(1, ...list.map(([, w]) => Math.abs(w)));
        list.forEach(([c, v], i) => {
          const ry = top + i * SP_ROW, mid = ry + SP_ROW / 2, col0 = COL[c] || COL["N/A"];
          if (i % 2 === 0) rr(lx, ry + 3, hw, SP_ROW - 6, 12, "rgba(255,255,255,.035)");
          x.font = font(800, nmF - 8); x.fillStyle = C.faint; x.textAlign = "right"; x.fillText(`${i + 1}`, lx + 46, mid + capOf(font(800, nmF - 8)) / 2); x.textAlign = "left";
          x.font = font(700, nmF); x.fillStyle = plText(col0); x.fillText(bookName(c), lx + 62, mid + capOf(font(700, nmF)) / 2);
          const ar = lx + hw - 16;
          if (SP_BARS) {
            const b0 = lx + 62 + nW + 26, bMax = Math.max(40, ar - aW - 24 - b0), bl = Math.max(16, bMax * Math.sqrt(Math.abs(v) / mx));
            const fillB = !today && ML === "splitblue" ? "rgba(96,165,250,.55)" : v >= 0 ? "rgba(52,211,153,.55)" : "rgba(248,113,113,.55)";
            // (Dec 8, his: "the bar start in the middle ... goes to the right if a book is profitable, and ... to the left, and turns
            // red if a book is negative"; window.plSplitBar "center" (by the square root, as the edge bars) / "centerlin" (in
            // proportion), else the bars from the left edge)
            const SB = window.plSplitBar || "edge";
            if (SB === "center" || SB === "centerlin") {
              const cX = b0 + (bMax + 8) / 2, half = (bMax + 8) / 2 - 4;
              const f = Math.abs(v) / mx, cl = v === 0 ? 0 : Math.max(10, half * (SB === "center" ? Math.sqrt(f) : f));
              x.fillStyle = "rgba(148,163,184,.45)"; x.fillRect(cX - 1, ry + 10, 2, SP_ROW - 20);
              if (cl) { x.beginPath(); x.roundRect(v >= 0 ? cX + 2 : cX - 2 - cl, mid - 14, cl, 28, v >= 0 ? [0, 14, 14, 0] : [14, 0, 0, 14]); x.fillStyle = fillB; x.fill(); }
            } else rr(b0, mid - 14, bl, 28, 14, fillB);
          }
          x.font = font(800, amF); x.fillStyle = tone(v); x.textAlign = "right"; x.fillText(sg(v), ar, mid + capOf(font(800, amF)) / 2); x.textAlign = "left";
        });
      });
    }
    if (stripH) {  // every book's month so far, a chip each, best to worst
      let sy = top0 + fRank + rankH + 22 + 40;
      x.font = font(700, 30); x.fillStyle = C.sub; x.letterSpacing = "3px"; x.fillText(`EACH BOOK IN ${mon.toUpperCase()} SO FAR`, pad, sy); x.letterSpacing = "0px";
      sy += 26;
      const cw = (inner - 16 * (STRIP_COLS - 1)) / STRIP_COLS;
      stripList.forEach(([c, v], i) => {
        const cx3 = pad + (i % STRIP_COLS) * (cw + 16), cy3 = sy + Math.floor(i / STRIP_COLS) * STRIP_ROW;
        const col0 = COL[c] || COL["N/A"];
        rr(cx3, cy3, cw, STRIP_ROW - 14, 14, "rgba(255,255,255,.04)", plTint(col0, 0.55));
        x.fillStyle = col0; x.fillRect(cx3 + 1, cy3 + 10, 5, STRIP_ROW - 34);
        const m3 = cy3 + (STRIP_ROW - 14) / 2;
        x.font = font(700, 30); x.fillStyle = plText(col0); fit(bookName(c), cw * 0.55, 30, 700); x.fillText(bookName(c), cx3 + 22, m3 + capOf(font(700, 30)) / 2);
        x.font = font(800, 32); x.fillStyle = tone(v); x.textAlign = "right"; x.fillText(sg(v), cx3 + cw - 18, m3 + capOf(font(800, 32)) / 2); x.textAlign = "left";
      });
    }
    fy = top0 + fTotals;
    const half2 = (inner - tg) / 2;
    // (Dec 6, his: the month's box under the month's list, the overall under today's)
    (SPLIT ? [[`Overall P/L since ${plMD(inp.since)}`, overallC], [`${mon} P/L`, monthC]] : [[`${mon} P/L`, monthC], [`Overall P/L since ${plMD(inp.since)}`, overallC]]).forEach(([label, v], i) => {
      const bx2 = pad + i * (half2 + tg);
      // a faint wash of its own color: green up, red down, like the book tiles above
      const wash = v > 0 ? "52,211,153" : v < 0 ? "248,113,113" : "148,163,184";
      rr(bx2, fy, half2, BOXH, 18, `rgba(${wash},.075)`, `rgba(${wash},.30)`);
      // (centered, the title a shade brighter, like the month recap's boxes; user, Nov 1)
      // (the titles bigger, Nov 18: his "with the extra space ... make those titles just a little bit bigger")
      // the title and the amount as one block, centered in the box by their letters' real heights (Dec 6, his: the amounts sat
      // low; the titles a bit bigger)
      const LF = font(700, 35 * BOXK);
      if (FT.line) {  // one line: the title left, the amount right, centered in a shorter box
        const LF2 = font(700, 38 * BOXK * (three ? 1.15 : 1)), my = fy + BOXH / 2;
        x.font = LF2; x.letterSpacing = "2px"; x.fillStyle = "#b3c1d5"; x.fillText(label.toUpperCase(), bx2 + 40, my + capOf(LF2) / 2); x.letterSpacing = "0px";
        const lw = x.measureText(label.toUpperCase()).width + label.length * 2;
        fit(sg(v), half2 - 120 - lw, 84 * BOXK * (three ? 1.15 : 1), 900); const af = x.font;
        x.fillStyle = tone(v); x.textAlign = "right"; x.fillText(sg(v), bx2 + half2 - 40, my + capOf(af) / 2); x.textAlign = "left";
        return;
      }
      x.textAlign = "center"; fit(sg(v), half2 - 50, 72 * BOXK, 900);
      const aM = x.measureText(sg(v)), aUp = aM.actualBoundingBoxAscent, aDn = aM.actualBoundingBoxDescent;
      x.font = LF; x.letterSpacing = "2px"; const lUp = x.measureText(label.toUpperCase()).actualBoundingBoxAscent;
      const gapL = 30 * BOXK, blockH = lUp + gapL + aUp + aDn, top = fy + (BOXH - blockH) / 2;
      x.fillStyle = "#b3c1d5"; x.fillText(label.toUpperCase(), bx2 + half2 / 2 + 1, top + lUp); x.letterSpacing = "0px";
      fit(sg(v), half2 - 50, 72 * BOXK, 900); x.fillStyle = tone(v); x.fillText(sg(v), bx2 + half2 / 2, top + lUp + gapL + aUp); x.textAlign = "left";
    });
    if (t.bonus_c) { x.font = font(500, 24 * K); x.fillStyle = C.sub; x.textAlign = "right"; x.fillText(`Bonus bets tracked conservatively at ${Math.round((inp.rate || 0.65) * 100)}% value`, W - pad, H - 36 * K); x.textAlign = "left"; }
    return cv;
  }

  window.PLDay = { day: plDayImage, money: plMoney, C: plC, COLORS: PL_BOOK_COLORS, ORDER: PL_BOOK_ORDER, rank: plBookRank,
    bonusStyle: PL_BONUS, rgb: plRgb, tint: plTint, barInk: plBarInk, barHex: plBarHex, text: plText, barLookHex: plBarLookHex,
    gloss: plGloss, lightHex: plLightHex, glossBar: plGlossBar, light: plLight };
})();
