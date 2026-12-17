(() => {
  "use strict";
  const app = document.getElementById("app"), tipEl = document.getElementById("tip");
  const embedded = window.parent !== window;
  if (embedded) { document.body.classList.add("embedded"); document.documentElement.classList.add("embedded"); }
  let D = null;                      // data/pl.json
  const monthFiles = {};             // "2025-12" -> its days (data/m/2025-12.json)
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  // ---------------------------------------------------------------- formatting
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cents = (v) => Math.round((v || 0) * 100);
  const tone = (v) => (cents(v) > 0 ? "up" : cents(v) < 0 ? "down" : "flat");
  const money = (v, opts = {}) => {
    const c = cents(v), whole = opts.whole || (opts.trim && c % 100 === 0), a = Math.abs(c) / 100;  // trim: "-$25" (his day image)
    const body = a.toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
    if (opts.plain) return `$${body}`;
    return c > 0 ? `+$${body}` : c < 0 ? `-$${body}` : `$${body}`;
  };
  const TAP = matchMedia("(hover: none)").matches ? "tap" : "click";
  const climbMonth = (iso) => iso.slice(8) === "01" && iso.slice(5, 7) !== "01" ? `${iso.slice(0, 5)}${String(+iso.slice(5, 7) - 1).padStart(2, "0")}` : null;
  const plural = (n, w) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`;
  const M = (v, opts) => `<span class="${tone(v)}">${money(v, opts)}</span>`;
  const dt = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const mdy = (iso) => { const d = dt(iso); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`; };
  const monthName = (m) => `${MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
  const dayLong = (iso) => { const d = dt(iso); return `${WD[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
  const dayShort = (iso) => { const d = dt(iso); return `${WD[d.getUTCDay()].slice(0, 3)}, ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`; };
  const pct = (r) => `${Math.round(r * 100)}%`;
  // one rate, or the range a month / year spans as "60–70%" (Nov 9 audit: "60%–70%" broke over two lines on June / July 2022)
  const rateText = (rates) => !rates || !rates.length ? "" : rates.length === 1 ? `${pct(rates[0])} value`
    : `${Math.round(Math.min(...rates) * 100)}–${pct(Math.max(...rates))} value`;
  // how long since his first day, as his own P/L page says it (pnl's plSince: whole months, a month not yet full not counted;
  // Nov 9 audit: this page had counted both end months whole, "4 years, 10 months" where his page said 4 years, 9 months)
  const sinceText = (from, to) => {
    const [a, b] = [from, to].map((d) => d.split("-").map(Number));
    const n = (b[0] - a[0]) * 12 + (b[1] - a[1]) - (b[2] < a[2] ? 1 : 0), y = Math.floor(n / 12), m = n % 12;
    if (n < 1) return "under a month";
    return [y ? `${y} year${y === 1 ? "" : "s"}` : "", m ? `${m} month${m === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ");
  };
  const bookName = (c) => (D.books[c] || {}).name || c;
  const bookColor = (c) => (D.books[c] || {}).color || "#94a3b8";
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const shade = (v, max) => {  // a day square's color: deeper the bigger the day
    if (!cents(v)) return "rgba(148,163,184,.12)";
    const k = Math.min(1, Math.sqrt(Math.abs(v) / (max || 1)));
    return v > 0 ? `rgba(34,197,94,${(0.12 + 0.4 * k).toFixed(3)})` : `rgba(239,68,68,${(0.11 + 0.3 * k).toFixed(3)})`;
  };

  // ---------------------------------------------------------------- lookups
  const yearOf = (y) => D.years.find((x) => x.y === +y);
  const monthOf = (m) => D.months.find((x) => x.m === m);
  const allDays = () => D.months.flatMap((m) => m.days.map((d) => d[0]));
  const dayRow = (iso) => { const m = monthOf(iso.slice(0, 7)); return m && m.days.find((d) => d[0] === iso); };
  async function loadMonth(m) {
    // (a month that failed isn't kept: the next look asks again, so "Try again in a moment" can work; Dec 17 audit)
    if (!monthFiles[m]) monthFiles[m] = fetch(`data/m/${m}.json`, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch((e) => { delete monthFiles[m]; throw e; });
    return monthFiles[m];
  }

  // ---------------------------------------------------------------- routing: #/2025/12/14
  function route() {
    const p = (location.hash.replace(/^#\/?/, "") || "").split("/").filter(Boolean);
    const y = p[0] && yearOf(p[0]) ? +p[0] : null;
    const m = y && p[1] && monthOf(`${y}-${p[1].padStart(2, "0")}`) ? `${y}-${p[1].padStart(2, "0")}` : null;
    const d = m && p[2] && dayRow(`${m}-${p[2].padStart(2, "0")}`) ? `${m}-${p[2].padStart(2, "0")}` : null;
    return { y, m, d, level: d ? "day" : m ? "month" : y ? "year" : "all" };
  }
  const href = (y, m, d) => "#/" + [y, m && m.slice(5, 7), d && d.slice(8, 10)].filter(Boolean).join("/");
  const go = (h) => { if (location.hash !== h) location.hash = h; else render(); };

  // ---------------------------------------------------------------- shared pieces
  // the top row, as boostworld.us's own section looked (user, Nov 1: "I want the bottom one for the initial display, but I want
  // it to where they can click inside everything"): where you are as pills, and a menu of the level under this one
  const CHEV = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function header(r) {
    const pills = r.level === "all" ? [] : [`<button class="pill" data-go="#/">All time</button>`];
    if (r.y) pills.push(`<span class="sep">›</span><button class="pill${r.level === "year" ? " on" : ""}" data-go="${href(r.y)}">${r.y}</button>`);
    if (r.m) pills.push(`<span class="sep">›</span><button class="pill${r.level === "month" ? " on" : ""}" data-go="${href(r.y, r.m)}">${MONTHS[+r.m.slice(5) - 1]}</button>`);
    if (r.d) pills.push(`<span class="sep">›</span><button class="pill on" data-go="${href(r.y, r.m, r.d)}">${esc(dayShort(r.d))}</button>`);
    let ph, opts;
    if (r.level === "all") { ph = "Pick a year"; opts = D.years.map((y) => [href(y.y), String(y.y)]); }
    else if (r.level === "year") { ph = "Pick a month"; opts = D.months.filter((m) => m.m.startsWith(`${r.y}-`)).map((m) => [href(r.y, m.m), MONTHS[+m.m.slice(5) - 1]]); }
    else { ph = "Pick a day"; opts = monthOf(r.m).days.map((d) => [href(r.y, r.m, d[0]), dayShort(d[0])]); }
    const here = href(r.y, r.m, r.d);
    return `<div class="nav"><nav class="pills" aria-label="Where you are">${pills.join("")}</nav>
      <label class="pick"><select data-pick aria-label="${ph}"><option value="">${ph}</option>${opts.map(([h, l]) =>
        `<option value="${h}"${h === here ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>${CHEV}</label></div>`;
  }
  function steps(r) {  // the level before / after
    let list, key, label, val, link;
    if (r.level === "year") { list = D.years.map((y) => String(y.y)); key = String(r.y); label = (k) => k; val = (k) => yearOf(k).pl; link = (k) => href(k); }
    else if (r.level === "month") { list = D.months.map((m) => m.m); key = r.m; label = monthName; val = (k) => monthOf(k).pl; link = (k) => href(k.slice(0, 4), k); }
    else if (r.level === "day") { list = allDays(); key = r.d; label = dayShort; val = (k) => dayRow(k)[1]; link = (k) => href(k.slice(0, 4), k.slice(0, 7), k); }
    else return "";
    const i = list.indexOf(key), prev = list[i - 1], next = list[i + 1];
    const title = r.level === "year" ? r.y : r.level === "month" ? monthName(r.m) : dayLong(r.d);
    const btn = (k, cls) => k ? `<button class="step ${cls}" data-go="${link(k)}" data-step="${cls}">${cls === "prev" ? '<span class="arrow">‹</span>' : ""}
        <span><span class="s-l">${esc(label(k))}</span><br><span class="s-v ${tone(val(k))}">${money(val(k))}</span></span>${cls === "next" ? '<span class="arrow">›</span>' : ""}</button>`
      : `<span class="step ${cls}" hidden></span>`;
    return `<div class="titlebar">${btn(prev, "prev")}<h2>${esc(title)}</h2>${btn(next, "next")}</div>
      <div class="keys">← / → before / after · Esc: up a level</div>`;
  }
  function cashBonus(o, rates) {
    return `<div class="cb"><div class="row"><span>Cash</span><b class="${tone(o.cash)}">${money(o.cash)}</b></div>
      <div class="row"><span>Bonus bets</span><b class="bonus">${money(o.worth)}</b></div>
      <div class="note">${money(o.bonus, { plain: true, trim: true })} in bonus bets, <span class="nw">tracked at ${esc(rateText(rates).replace(" value", ""))}</span></div></div>`;
  }
  function miniBars(values) {  // a year card's months: rounded bars from the bottom, a small month a dot, a losing one a red dot
    const max = Math.max(1, ...values);
    return `<div class="bars">${values.map((v) => `<i class="${v < 0 ? "neg" : ""}" style="height:${v > 0 ? Math.max(14, (v / max) * 100).toFixed(1) : 14}%"></i>`).join("")}</div>`;
  }
  function booksTable(rows, opts = {}) {
    // rows: [[code, pl, bets, won, lost]]; opts.second: {head, of(code)} a second amount column; opts.title / sub
    const books = rows.filter((r) => r[0] !== "N/A" && r[0] !== "NB"), na = rows.filter((r) => r[0] === "N/A" || r[0] === "NB");
    // (losers biggest loss first, as his page lists them; a book that broke even is its own group, never "down")
    const ups = books.filter((r) => cents(r[1]) > 0), downs = books.filter((r) => cents(r[1]) < 0).sort((a, b) => a[1] - b[1]);
    const evens = books.filter((r) => cents(r[1]) === 0);
    // $0 where the numbers put it: the biggest win to its right, the biggest loss to its left (all time: a $140 loss against
    // $17,624, so the bars start right by the names; it had sat in the middle, half the bar empty)
    const pos = Math.max(0, ...rows.map((r) => r[1])), neg = Math.max(0, ...rows.map((r) => -r[1])), span = Math.max(1, pos + neg);
    const zero = neg ? Math.max(3, (neg / span) * 100) : 0, room = 100 - zero;
    const total = rows.reduce((t, r) => t + cents(r[1]), 0) / 100, bets = rows.reduce((t, r) => t + (r[2] || 0), 0);
    const line = (r, cls = "") => {
      const fill = cents(r[1]) >= 0 ? `left:${zero.toFixed(2)}%;width:${(pos ? (r[1] / pos) * room : 0).toFixed(2)}%;background:linear-gradient(90deg,#16a34a,#4ade80)`
        : `right:${room.toFixed(2)}%;width:${(neg ? (-r[1] / neg) * zero : 0).toFixed(2)}%;background:linear-gradient(90deg,#fb7185,#ef4444)`;
      const open = opts.more ? `<tr class="more" data-more="${esc(r[0])}" hidden><td colspan="${opts.second ? 5 : 4}">${opts.more(r)}</td></tr>` : "";
      return `<tr class="row ${cls}" data-book="${esc(r[0])}"><td><span class="bk"><span class="dot" style="background:${bookColor(r[0])}"></span>${esc(r[0] === "N/A" ? NA_NAME : bookName(r[0]))}</span></td>
        <td class="wide-only"><div class="track"><span class="fill" style="${fill}"></span></div></td>
        <td class="r amt ${tone(r[1])}">${money(r[1])}</td>${opts.second ? `<td class="r sec">${opts.second.of(r[0])}</td>` : ""}
        <td class="r sec">${r[2] ? r[2].toLocaleString("en-US") : ""}</td></tr>${open}`;
    };
    const cols = opts.second ? 5 : 4;
    const grp = (label, list, cls) => list.length ? `<tr class="grp"><td colspan="${cols}"><span class="${cls}">${label}</span> <span class="${cls}">${money(list.reduce((t, r) => t + cents(r[1]), 0) / 100)}</span> <span class="faint" style="font-weight:600">· ${list.length} book${list.length === 1 ? "" : "s"}</span></td></tr>${list.map((r) => line(r)).join("")}` : "";
    // flat (all time): one list, the winners, N/A, then the losers best to worst, no group headers (user, Nov 1: "don't
    // categorize them as up all time, down all time ... doesn't draw so much attention to the red ones")
    if (opts.flat) {
      // every row by its amount, N/A among them (user, Nov 1: "fit the NA book ... where it actually would be ... sorted in profit total")
      const order = [...ups, ...na, ...evens, ...downs].sort((x, y) => y[1] - x[1]);
      return `<table class="books${opts.second ? " two" : ""}"><thead><tr><th class="c-name">Book</th><th class="wide-only c-bar"></th><th class="r c-amt">${esc(opts.head || "P/L")}</th>${opts.second ? `<th class="r c-two">${esc(opts.second.head)}</th>` : ""}<th class="r c-bets">Bets</th></tr></thead>
        <tbody>${order.map((r) => line(r, r[0] === "N/A" || r[0] === "NB" ? "na" : "")).join("")}
        <tr class="total"><td>Total</td><td class="wide-only"></td><td class="r amt ${tone(total)}">${money(total)}</td>${opts.second ? `<td class="r sec">${opts.second.total || ""}</td>` : ""}<td class="r sec">${bets.toLocaleString("en-US")}</td></tr></tbody></table>`;
    }
    return `<table class="books${opts.second ? " two" : ""}"><thead><tr><th class="c-name">Book</th><th class="wide-only c-bar"></th><th class="r c-amt">${esc(opts.head || "P/L")}</th>${opts.second ? `<th class="r c-two">${esc(opts.second.head)}</th>` : ""}<th class="r c-bets">Bets</th></tr></thead>
      <tbody>${grp(`▲ ${opts.upLabel || "Up"}`, ups, "up")}${grp(`▼ ${opts.downLabel || "Down"}`, downs, "down")}${grp("● Even", evens, "flat")}${na.map((r) => line(r, "na")).join("")}
      <tr class="total"><td>Total</td><td class="wide-only"></td><td class="r amt ${tone(total)}">${money(total)}</td>${opts.second ? `<td class="r sec">${opts.second.total || ""}</td>` : ""}<td class="r sec">${bets.toLocaleString("en-US")}</td></tr></tbody></table>`;
  }
  // ---------------------------------------------------------------- charts
  function attachTip(root) {
    root.querySelectorAll("[data-tip]").forEach((el) => {
      el.addEventListener("mousemove", (e) => { tipEl.innerHTML = el.dataset.tip; tipEl.classList.add("on");
        const w = tipEl.offsetWidth; tipEl.style.left = `${Math.min(window.innerWidth - w - 8, e.clientX + 14)}px`; tipEl.style.top = `${e.clientY + 14}px`; });
      el.addEventListener("mouseleave", () => tipEl.classList.remove("on"));
    });
  }
  function barChart(points, opts = {}) {
    // points: [{key, label, v, tip, go, axis, slot}], opts.line: running total; opts.slots: the whole span's places (a month's
    // days, a year's months) with each point in its own (p.slot) and opts.axis(slot) its label, so a month with one day so far
    // is one bar in its place, not the whole width (user, Nov 2: "the day-by-day does look a little wonky when there's only
    // one day so far ... it's literally just all green")
    const el = document.createElement("div");
    el.className = "chart";
    el.dataset.chart = "1";
    el._draw = () => {
      const W = Math.max(280, el.clientWidth || 900), H = opts.h || 280, pad = { l: 58, r: opts.line ? 58 : 10, t: 14, b: 30 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const vals = points.map((p) => p.v), maxUp = Math.max(0, ...vals), maxDn = Math.max(0, ...vals.map((v) => -v));
      const slots = opts.slots || points.length, at = (p, i) => (opts.slots ? p.slot : i);
      const bw = iw / slots, gap = Math.min(6, bw * .22);
      let run = 0;
      const runs = points.map((p) => (run += p.v));
      const rMax = Math.max(0, ...runs), rMin = Math.min(0, ...runs);
      // the bars and the running total share one $0 line (Nov 9 audit: the line had its own scale with $0 at the chart's foot,
      // so a month up +$558.63 after day 1 was drawn under the bars' $0): where $0 sits is picked so both fit as large as they can
      const share = (up, dn) => (up + dn ? up / (up + dn) : 1);  // (the part of the height a series needs above $0)
      const fit = (f, up, dn) => Math.min(up ? f / share(up, dn) : 9, dn ? (1 - f) / (1 - share(up, dn)) : 9);
      let f = share(maxUp, maxDn);
      if (opts.line && (rMax || rMin)) {
        let best = -1;
        for (let k = 0; k <= 100; k++) { const g = k / 100, s = Math.min(fit(g, maxUp, maxDn), fit(g, rMax, -rMin)); if (s > best + 1e-9) { best = s; f = g; } }
      }
      const y0 = pad.t + ih * f, sc = Math.min(maxUp ? (ih * f) / maxUp : Infinity, maxDn ? (ih * (1 - f)) / maxDn : Infinity, maxUp || maxDn ? Infinity : 1);
      const rs = Math.min(rMax ? (ih * f) / rMax : Infinity, rMin ? (ih * (1 - f)) / -rMin : Infinity, rMax || rMin ? Infinity : 1);
      const ry = (v) => y0 - v * rs;
      const nice = (v) => (v < 0 ? "-" : "") + (Math.abs(v) >= 1000 ? `$${(Math.abs(v) / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1)}k` : `$${Math.round(Math.abs(v))}`);
      let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || "chart")}">`;
      [maxUp, maxUp / 2, 0, -maxDn].filter((v, i, a) => (v || i === 2) && a.indexOf(v) === i).forEach((v) => {
        const y = y0 - v * sc;
        svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="rgba(148,163,184,${v === 0 ? .32 : .09})" ${v === 0 ? "" : 'stroke-dasharray="3 5"'}/>
          <text x="${pad.l - 10}" y="${y + 4}" text-anchor="end">${v === 0 ? "$0" : (v < 0 ? "-" : "") + nice(Math.abs(v))}</text>`;
      });
      // the running total's own axis on the right: its top, its $0 (the bars' $0 line), its low (a label too close to $0 left out)
      if (opts.line) [0, rMax, rMin].filter((v, i) => i === 0 || (v && Math.abs(ry(v) - y0) >= 14)).forEach((v) => {
        svg += `<text x="${W - pad.r + 8}" y="${ry(v) + 4}" fill="#a5b4fc" style="fill:#a5b4fc">${nice(v)}</text>`; });
      if (opts.axis) for (let k = 0; k < slots; k++) {
        const t = opts.axis(k);
        if (t) svg += `<text x="${pad.l + k * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${esc(bw < 34 && /^[A-Z]/.test(t) ? t[0] : t)}</text>`;
      }
      points.forEach((p, i) => {
        const x = pad.l + at(p, i) * bw + gap / 2, w = Math.max(1, bw - gap), h = Math.abs(p.v) * sc;
        const y = p.v >= 0 ? y0 - h : y0;
        svg += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(p.v ? 1.5 : 0, h)}" rx="${Math.min(4, w / 3)}" fill="${p.v >= 0 ? "url(#gUp)" : "url(#gDn)"}"/>`;
        if (p.axis && !opts.axis) svg += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(bw < 34 && /^[A-Z]/.test(p.axis) ? p.axis[0] : p.axis)}</text>`;
      });
      if (opts.line) {
        const path = runs.map((v, i) => `${i ? "L" : "M"}${(pad.l + at(points[i], i) * bw + bw / 2).toFixed(1)},${ry(v).toFixed(1)}`).join("");
        svg += `<path d="${path}" fill="none" stroke="#a5b4fc" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
        const lx = pad.l + at(points[points.length - 1], points.length - 1) * bw + bw / 2;  // (where the running total is now)
        if (points.length) svg += `<circle cx="${lx.toFixed(1)}" cy="${ry(runs[runs.length - 1]).toFixed(1)}" r="3.5" fill="#a5b4fc"/>`;
      }
      points.forEach((p, i) => {
        svg += `<rect class="hit" x="${pad.l + at(p, i) * bw}" y="${pad.t}" width="${bw}" height="${ih}" fill="transparent" data-go="${p.go || ""}"
          data-tip="${esc(`${p.label}<br><b class='${tone(p.v)}'>${money(p.v)}</b>${opts.line ? `<br><span class='muted'>running total</span> <b style='color:#a5b4fc'>${money(runs[i])}</b>` : ""}${p.tip ? `<br><span class='muted'>${p.tip}</span>` : ""}`)}"/>`;
      });
      svg += `<defs><linearGradient id="gUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4ade80"/><stop offset="1" stop-color="#16a34a"/></linearGradient>
        <linearGradient id="gDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#fb7185"/></linearGradient></defs></svg>`;
      el.innerHTML = svg;
      attachTip(el);
    };
    return el;
  }
  // The climb (user, Nov 1: "one graph the whole way through, that you can hover over each month and see the monthly total, as
  // well as the all-time total at that given time"; it loads first, right under boostworld.us's All-Time Total; "click on ...
  // a certain month ... and then be taken to that month"): the overall P/L at each month's end as one smooth line over a soft
  // fill, a marker where each year starts, a readout that follows the pointer (mouse or finger), a click (or a tap on the
  // readout) opens that month.
  function climbChart() {
    const el = document.createElement("div");
    el.className = "climb";
    el.dataset.chart = "1";
    const pts = D.months.map((m) => ({ m: m.m, pl: m.pl, od: m.od }));
    el._focus = null;  // the page's place ({y, m}): a year open below is shaded
    el._draw = () => {
      const W = Math.max(300, el.clientWidth - 44 || 1000), narrow = W < 640, H = narrow ? 270 : 460;  // (big, like his old chart)
      const pad = { l: narrow ? 46 : 62, r: narrow ? 14 : 24, t: 20, b: 40 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, n = pts.length;
      const hi = Math.max(1, ...pts.map((p) => p.od)), lo = Math.min(0, ...pts.map((p) => p.od));
      const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
      const step = [1, 2, 2.5, 4, 5, 10].map((k) => k * mag).find((k) => k >= raw) || 10 * mag;  // ($40k steps: 0 to $160k)
      const top = Math.ceil(hi / step) * step, bot = Math.floor(lo / step) * step;
      const X = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw), Y = (v) => pad.t + ih * (1 - (v - bot) / (top - bot || 1));
      const k = (v) => (Math.abs(v) >= 1000 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v)}`);
      // a smooth line that never bends past a point (monotone cubic)
      const xs = pts.map((_, i) => X(i)), ys = pts.map((p) => Y(p.od));
      const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
      const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2) || 0);
      for (let i = 0; i < n - 1; i++) {
        if (!d[i]) { m[i] = m[i + 1] = 0; continue; }
        const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
        if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
      }
      let line = `M${xs[0].toFixed(1)},${ys[0].toFixed(1)}`;
      for (let i = 0; i < n - 1; i++) {
        const dx = (xs[i + 1] - xs[i]) / 3;
        line += `C${(xs[i] + dx).toFixed(1)},${(ys[i] + m[i] * dx).toFixed(1)} ${(xs[i + 1] - dx).toFixed(1)},${(ys[i + 1] - m[i + 1] * dx).toFixed(1)} ${xs[i + 1].toFixed(1)},${ys[i + 1].toFixed(1)}`;
      }
      const base = Y(Math.max(bot, 0)).toFixed(1);
      const area = `${line}L${xs[n - 1].toFixed(1)},${base}L${xs[0].toFixed(1)},${base}Z`;
      let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Overall P/L at the end of every month since ${mdy(D.since)}">
        <defs><linearGradient id="clFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22c55e" stop-opacity=".32"/><stop offset=".7" stop-color="#22c55e" stop-opacity=".06"/><stop offset="1" stop-color="#22c55e" stop-opacity="0"/></linearGradient>
        <filter id="clGlow" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
      for (let v = bot; v <= top + 1e-6; v += step) {
        svg += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(148,163,184,${v === 0 ? .28 : .1})" ${v === 0 ? "" : 'stroke-dasharray="3 6"'}/>
          <text x="${pad.l - 12}" y="${Y(v) + 4}" text-anchor="end">${k(v)}</text>`;
      }
      // each year where it starts: a quiet marker, and its name under the axis; the first one (the start, Feb 2022) only when
      // there's room before the next (a phone had lost "2023" to it)
      const starts = pts.map((p, i) => (p.m.endsWith("-01") || i === 0 ? i : -1)).filter((i) => i >= 0);
      starts.forEach((i, k) => {
        if (i !== 0) svg += `<line x1="${X(i)}" x2="${X(i)}" y1="${pad.t}" y2="${pad.t + ih}" stroke="rgba(148,163,184,.14)"/>`;
        if (i === 0 && starts[k + 1] !== undefined && X(starts[k + 1]) - X(0) < 60) return;
        svg += `<text x="${X(i)}" y="${H - 12}" text-anchor="${i === 0 ? "start" : "middle"}" class="yr">${pts[i].m.slice(0, 4)}</text>`;
      });
      const f = el._focus || {}, fy = f.y && !f.m ? pts.map((p, i) => (p.m.startsWith(`${f.y}-`) ? i : -1)).filter((i) => i >= 0) : [];
      if (fy.length) {  // a year open below: its stretch of the line shaded
        const x0 = fy[0] === 0 ? pad.l : (X(fy[0] - 1) + X(fy[0])) / 2, x1 = fy[fy.length - 1] === n - 1 ? W - pad.r : (X(fy[fy.length - 1]) + X(fy[fy.length - 1] + 1)) / 2;
        svg += `<rect x="${x0}" y="${pad.t}" width="${x1 - x0}" height="${ih}" fill="rgba(34,197,94,.07)" rx="6"/>`;
      }
      svg += `<path d="${area}" fill="url(#clFill)"/><path class="cl-line${el._drawn ? "" : " anim"}" d="${line}" fill="none" stroke="#22c55e" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" filter="url(#clGlow)"/>
        <circle cx="${xs[n - 1]}" cy="${ys[n - 1]}" r="4.5" fill="#4ade80" class="cl-end"/>`;
      // (a month open below isn't marked on the line: user, Nov 1, "let's get rid of that line that's stuck on the graph
      // showing which one they clicked on")
      svg += `
        <line class="cl-guide" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + ih}" stroke="rgba(226,232,240,.5)" stroke-width="1" visibility="hidden"/>
        <circle class="cl-dot" r="6" fill="#0b1322" stroke="#4ade80" stroke-width="3" visibility="hidden"/>
        <rect class="cl-hit" x="${pad.l - 8}" y="0" width="${iw + 16}" height="${H}" fill="transparent"/></svg>`;
      el._drawn = true;
      el.innerHTML = `<div class="cl-head"><div><h3>All-time P/L, month by month</h3><div class="s">since ${mdy(D.since)} · ${matchMedia("(hover: none)").matches ? "hold to see a month · tap to open it" : "hover a month · click to open it"}</div></div></div>
        <div class="cl-plot">${svg}<button type="button" class="cl-tip" hidden></button></div>`;
      const plot = el.querySelector(".cl-plot"), tip = el.querySelector(".cl-tip"), guide = el.querySelector(".cl-guide"), dot = el.querySelector(".cl-dot");
      const at = (e) => { const r = plot.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) - pad.l) / (iw / Math.max(1, n - 1))))); };
      const show = (i) => {
        const p = pts[i];
        guide.setAttribute("x1", xs[i]); guide.setAttribute("x2", xs[i]); guide.setAttribute("visibility", "visible");
        dot.setAttribute("cx", xs[i]); dot.setAttribute("cy", ys[i]); dot.setAttribute("visibility", "visible");
        // (his old chart's way: "May 2024 P/L" and its number, then All-Time; user, Nov 1: "you don't need May 2024 to then month PL")
        tip.innerHTML = `<div class="t">${esc(`${MONTHS[+p.m.slice(5) - 1].slice(0, 3)} ${p.m.slice(0, 4)}`)} P/L</div><b class="v ${tone(p.pl)}">${money(p.pl)}</b>
          <div class="t sep">All-Time</div><b class="v sm ${tone(p.od)}">${money(p.od)}</b>`;
        tip.dataset.go = href(p.m.slice(0, 4), p.m);
        tip.hidden = false;
        const tw = tip.offsetWidth, want = xs[i] + 16 + tw > W ? xs[i] - 16 - tw : xs[i] + 16;
        const left = Math.max(0, Math.min(W - tw, want));  // (never past the chart's edges: a phone had cut it off)
        tip.style.left = `${left}px`; tip.style.top = `${Math.max(4, Math.min(H - tip.offsetHeight - 4, ys[i] - tip.offsetHeight / 2))}px`;
      };
      const hide = () => { tip.hidden = true; guide.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); };
      const hit = el.querySelector(".cl-hit");
      // a finger: the readout only while it's on the chart, sliding along the months; lifted, it's gone; a quick tap opens the
      // month (user, Nov 1: "only if they're pushing and holding on the graph"; it had stayed up after the finger left)
      let touch = null, touchEnded = 0;
      hit.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch") touch = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false };
        show(at(e));
      });
      hit.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") {
          if (!touch) return;
          if (Math.abs(e.clientX - touch.x) > 8 || Math.abs(e.clientY - touch.y) > 8) touch.moved = true;
        }
        show(at(e));
      });
      const lift = (e) => {
        if (e.pointerType !== "touch") return;
        const tap = e.type === "pointerup" && touch && !touch.moved && Date.now() - touch.t < 300;
        touch = null; touchEnded = Date.now(); hide();
        if (tap) { const p = pts[at(e)]; if (p) go(href(p.m.slice(0, 4), p.m)); }
      };
      hit.addEventListener("pointerup", lift);
      hit.addEventListener("pointercancel", lift);
      hit.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") hide(); });
      // a mouse's click on the line opens that month (a finger's is the tap above)
      hit.addEventListener("click", (e) => {
        if (e.pointerType === "touch" || Date.now() - touchEnded < 700) return;
        const p = pts[at(e)]; if (p) go(href(p.m.slice(0, 4), p.m));
      });
      hit.style.cursor = "pointer";
    };
    return el;
  }
  function mountCharts(nodes) {
    app.querySelectorAll("[data-chart-slot]").forEach((slot) => { const c = nodes[slot.dataset.chartSlot]; if (c) { slot.replaceWith(c); c._draw(); } });
  }

  // ---------------------------------------------------------------- views
  // a year opened on All time: its months under the cards, two columns, each a bar by its size (user, Nov 1, of the section
  // boostworld.us had built itself: "I do like how this part displays here"); a month opens its own page, and the year's
  // whole page (calendars, sportsbooks) is one click more
  let openYear = null;
  function yearPanel(y) {
    if (!y) return "";
    const ms = D.months.filter((m) => m.m.startsWith(`${y.y}-`)), max = Math.max(1, ...ms.map((m) => Math.abs(m.pl)));
    return `<div class="ypanel fade"><div class="yp-h"><div><b>${y.y}</b> <span class="muted">· ${ms.length} month${ms.length === 1 ? "" : "s"}</span></div>
        <b class="${tone(y.pl)}">${money(y.pl)}</b></div>
      <div class="yp-grid" style="--rows:${Math.ceil(ms.length / 2)}">${ms.map((m) => `<button class="yp-row" data-go="${href(y.y, m.m)}"><span class="mn">${MONTHS[+m.m.slice(5) - 1].slice(0, 3)}</span>
        <span class="track"><i class="${m.pl < 0 ? "neg" : ""}" style="width:${Math.max(2, (Math.abs(m.pl) / max) * 100).toFixed(1)}%"></i></span>
        <b class="${tone(m.pl)}">${money(m.pl)}</b></button>`).join("")}</div>
      ${outsideSum(y, ms)}<div class="yp-f"><button class="yp-open" data-go="${href(y.y)}">Open ${y.y}: every month's calendar and sportsbooks ›</button></div></div>`;
  }
  function viewAll() {
    const years = D.years;
    const yearsSpan = sinceText(D.since, D.through);
    const cards = years.map((y) => {
      const ms = D.months.filter((m) => m.m.startsWith(`${y.y}-`));
      return `<button class="ycard${openYear === y.y ? " on" : ""}" data-year="${y.y}" aria-expanded="${openYear === y.y}"><div class="yh"><span class="yn">${y.y}</span>${CHEV}</div>
        <div class="yt ${tone(y.pl)}">${money(y.pl)}</div><div class="ym">${ms.length} month${ms.length === 1 ? "" : "s"}</div>${miniBars(ms.map((m) => m.pl))}</button>`;
    }).join("");
    const html = `<div class="hero2"><div class="big ${tone(D.overall)}">${money(D.overall)}</div>
        <div class="sub">All time · since ${mdy(D.since)}</div><div class="sub">${yearsSpan} · ${TAP} a year to open it</div></div>
      <div class="ycards">${cards}</div>${openYear ? yearPanel(yearOf(openYear)) : ""}
      <details class="panel drop"><summary><div><h3>Every sportsbook · all time</h3><div class="s">${D.all_books.filter((b) => b[0] !== "N/A").length} books<span class="when-closed"> · ${TAP} to open</span></div></div>${CHEV}</summary>
        ${booksTable(D.all_books, { head: "All time", flat: true, more: (r) => {
          if (r[0] === "N/A") return naLedger(true);
          const ys = D.years.map((y) => [y.y, (y.books.find((b) => b[0] === r[0]) || [])[1]]).filter((x) => x[1] !== undefined);
          const span = (D.books[r[0]] || {}).span || [];
          return `<div class="yrs">${ys.map(([y, v]) => `<span>${y} ${M(v)}</span>`).join("")}${span[0] ? `<span class="muted">${mdy(span[0])} – ${mdy(span[1])}</span>` : ""}</div>`;
        } })}</details>`;
    return { html, charts: {} };
  }

  // a phone's day square: the exact amount, its dollars over its cents ("+$558" / ".63"; user, Nov 2: "I want the numbers to be
  // exact ... plus and then a dollar sign"), sized to the square (no comma: "+$1234")
  const tiny = (v) => {
    const c = cents(v), dollars = `${c > 0 ? "+" : c < 0 ? "-" : ""}$${Math.floor(Math.abs(c) / 100)}`;
    return `<b style="--n:${dollars.length}">${dollars}</b><i>.${String(Math.abs(c) % 100).padStart(2, "0")}</i>`;
  };
  const naNote = (rows) => rows.some((b) => b[0] === "N/A" && cents(b[1])) ? `<div class="dnote na-note">${NA_NAME}: ${naLedger().replace(/<[^>]+>/g, "")}</div>` : "";
  // N/A in one calm line (user, Nov 1: "very transparent ... but I also don't want it to look like I made too many errors ... as
  // much as we can do to be vague about the NA"); its pieces stay in the log on his PC. Shown as "Unassigned" with how small it
  // is (his pick, Nov 19: the old "recorded as a day's or month's total" line was "a little confusing ... doesn't make me look
  // stupid for basically having a few errors over the years"); the data keeps the key "N/A".
  const NA_NAME = "Unassigned";
  function naLedger(withYears) {
    const na = cents((D.all_books.find((b) => b[0] === "N/A") || [])[1]), all = Math.abs(cents(D.overall));
    const share = all ? Math.floor(Math.abs(na) / all * 1000 + 1) / 10 : 0;
    const ys = D.years.filter((y) => cents((y.books.find((b) => b[0] === "N/A") || [])[1])).map((y) => y.y);
    const span = withYears && ys.length ? ` (${ys[0]}${ys.length > 1 ? `-${ys[ys.length - 1]}` : ""})` : "";
    return `<div class="naled"><p>Combined amounts from a small number of days and months${span} that were posted as one total without naming the sportsbook. They count toward every total${share && share < 5 ? `: under ${share}% of the all-time P/L` : ""}.</p></div>`;
  }
  // an amount outside the year's months (FanDuel's Dinger Tuesday, 2022): a quiet line at the foot of its year only (user, Nov 1:
  // "a note or something saying ... that there is the FanDuel Dinger Tuesday, but I don't want that to be so like blaring obvious")
  function outsideNote(y) {  // (Nov 1: "say that I was tracking it separately and then decided to just add it all into the overall")
    if (!(y.outside || []).length) return "";
    return `<div class="fine">${y.y}'s total is its months plus ${outsideWords(y)}, which aren't part of any one month.</div>${outsideSum(y, D.months.filter((m) => m.m.startsWith(`${y.y}-`)))}`;
  }
  const outsideWords = (y) => (y.outside || []).map((o) => o.book === "FD"
    ? `FanDuel's Dinger Tuesday promo (${money(o.pl)}, tracked separately at first and added to the overall P/L on ${mdy(o.d)})`
    : `an adjustment (${money(o.pl)})`).join(" and ");
  function outsideSum(y, ms) {  // months + what's outside them = the year, in whole cents
    if (!(y.outside || []).length) return "";
    const mc = ms.reduce((t, m) => t + cents(m.pl), 0) / 100;
    const row = (label, v, cls = "") => `<div class="os-row ${cls}"><span>${label}</span><b class="${tone(v)}">${money(v)}</b></div>`;
    return `<div class="outsum">${row(`${ms.length} months`, mc)}${y.outside.map((o) => row(o.book === "FD"
      ? `FanDuel Dinger Tuesday promo <small>tracked separately, added ${mdy(o.d)}</small>` : "Adjustment", o.pl)).join("")}${row(`${y.y} total`, y.pl, "tot")}</div>`;
  }
  function viewYear(r) {
    const y = yearOf(r.y), ms = D.months.filter((m) => m.m.startsWith(`${r.y}-`));
    const lastDay = ms.length ? ms[ms.length - 1].days.slice(-1)[0][0] : null;
    const overallThen = lastDay ? (D.months.filter((m) => m.m <= lastDay.slice(0, 7)).reduce((t, m) => t + cents(m.pl), 0)
      + D.years.filter((x) => x.y <= r.y).flatMap((x) => x.outside || []).reduce((t, o) => t + cents(o.pl), 0)) / 100 : 0;
    const full = r.y < +D.through.slice(0, 4) || D.through.endsWith("-12-31");
    const cards = ms.map((m) => {
      const first = dt(`${m.m}-01`).getUTCDay(), n = new Date(Date.UTC(+m.m.slice(0, 4), +m.m.slice(5, 7), 0)).getUTCDate();
      const by = Object.fromEntries(m.days.map((d) => [+d[0].slice(8), d])), max = Math.max(1, ...m.days.map((d) => Math.abs(d[1])));
      let cells = ["S", "M", "T", "W", "T", "F", "S"].map((h) => `<span class="h">${h}</span>`).join("") + "<span></span>".repeat(first);
      for (let i = 1; i <= n; i++) {
        const d = by[i];
        cells += d ? `<span class="c has" data-go="${href(r.y, m.m, d[0])}" style="background:${shade(d[1], max)}" data-tip="${esc(`${dayShort(d[0])}<br><b class='${tone(d[1])}'>${money(d[1])}</b>${d[3] ? `<br><span class='muted'>${plural(d[3], "bet")}</span>` : ""}`)}">${i}</span>`
          : `<span class="c none">${i}</span>`;
      }
      return `<div class="card${m.pl < 0 ? " neg" : ""}" role="button" tabindex="0" data-go="${href(r.y, m.m)}"><div class="name">${MONTHS[+m.m.slice(5) - 1]}</div>
        <div class="total ${tone(m.pl)}">${money(m.pl)}</div>${cashBonus(m, m.rates)}<div class="meta">${plural(m.days.length, "day")}${m.full ? "" : " so far"}</div><div class="mcal">${cells}</div></div>`;
    }).join("");
    const pts = ms.map((m) => ({ label: monthName(m.m), v: m.pl, go: href(r.y, m.m), slot: +m.m.slice(5) - 1 }));
    const html = `${steps(r)}<div class="hero"><div><div class="k">${full ? "Full year" : `So far · through ${mdy(D.through)}`}</div><div class="big ${tone(y.pl)}">${money(y.pl)}</div>
        <div class="sub">Cash ${M(y.cash)} · <span class="bonus">Bonus bets ${money(y.worth)}</span> <span class="muted">(${money(y.bonus, { plain: true, trim: true })} in bonus bets tracked at ${esc(rateText(y.rates).replace(" value", ""))})</span></div></div>
        <div class="side"><div class="kv"><div class="k">Winning months</div><div class="v">${ms.filter((m) => m.pl > 0).length} of ${ms.length}</div></div>
        <div class="kv"><div class="k">${full ? `Overall P/L at the end of ${r.y}` : "Overall P/L to date"}</div><div class="v ${tone(overallThen)}">${money(overallThen)}</div></div></div></div>
      <div class="cards months">${cards}</div>
      <div class="panel"><div class="ph"><div><h3>Each month · ${r.y}</h3><div class="s">${TAP} a month to open it</div></div></div><div data-chart-slot="months"></div></div>
      <div class="panel"><div class="ph"><div><h3>Sportsbooks · ${r.y}</h3></div></div>${booksTable(y.books, { head: String(r.y), flat: true })}${naNote(y.books)}</div>
      ${outsideNote(y)}`;
    return { html, charts: { months: barChart(pts, { h: 260, label: `${r.y} by month`, slots: 12, axis: (k) => MONTHS[k].slice(0, 3) }) } };
  }

  function viewMonth(r) {
    const m = monthOf(r.m), y = yearOf(r.y);
    const strip = MONTHS.map((nm, i) => {
      const k = `${r.y}-${String(i + 1).padStart(2, "0")}`, x = monthOf(k);
      return x ? `<button class="${k === r.m ? "on" : ""}" data-go="${href(r.y, k)}"><div class="m">${nm.slice(0, 3)}</div><div class="v ${tone(x.pl)}">${money(x.pl)}</div></button>`
        : `<button class="off" disabled><div class="m">${nm.slice(0, 3)}</div><div class="v">–</div></button>`;
    }).join("");
    const last = m.days.slice(-1)[0][0];
    const inTo = (o) => o.d <= last || climbMonth(o.d) === r.m;  // (Dinger Tuesday, 8/1/2022: in July's end, as his July post)
    const ytdThen = (D.months.filter((x) => x.m.startsWith(`${r.y}-`) && x.m <= r.m).reduce((t, x) => t + cents(x.pl), 0)
      + (y.outside || []).filter(inTo).reduce((t, o) => t + cents(o.pl), 0)) / 100;
    const overallThen = (D.months.filter((x) => x.m <= r.m).reduce((t, x) => t + cents(x.pl), 0)
      + D.years.flatMap((x) => x.outside || []).filter(inTo).reduce((t, o) => t + cents(o.pl), 0)) / 100;
    const ups = m.days.filter((d) => d[1] > 0).length, downs = m.days.filter((d) => d[1] < 0).length;
    const first = dt(`${r.m}-01`).getUTCDay(), n = new Date(Date.UTC(+r.y, +r.m.slice(5), 0)).getUTCDate();
    const by = Object.fromEntries(m.days.map((d) => [+d[0].slice(8), d])), max = Math.max(1, ...m.days.map((d) => Math.abs(d[1])));
    let cal = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((h) => `<div class="h">${h}</div>`).join("") + `<div class="h wkh">Week</div>`;
    let week = 0, wdays = 0, col = 0;
    const flush = () => {  // (a week with no day logged yet stays empty: never "$0.00 · 0 days")
      cal += wdays ? `<div class="wk"><div class="v ${tone(week)}">${money(week)}</div><div class="k">${wdays} day${wdays === 1 ? "" : "s"}</div></div>` : `<div class="wk"></div>`;
      week = 0; wdays = 0;
    };
    for (let i = 0; i < first; i++, col++) cal += `<div class="d empty"></div>`;
    for (let i = 1; i <= n; i++) {
      const d = by[i];
      if (d) {
        week += d[1] + d[2]; wdays++;
        cal += `<div class="d has" role="button" tabindex="0" data-go="${href(r.y, r.m, d[0])}" style="background:${shade(d[1], max)}"><span class="n">${i}</span>
          <span class="v ${tone(d[1])}">${money(d[1])}</span><span class="vs ${tone(d[1])}">${tiny(d[1])}</span>${d[3] ? `<span class="x">${plural(d[3], "bet")}${d[4] ? ` · ${money(d[4], { trim: true })} bonus` : ""}</span>` : ""}${cents(d[2]) ? `<span class="adj">adj. ${money(d[2])}</span>` : ""}</div>`;
      } else cal += `<div class="d empty"><span class="n faint">${i}</span></div>`;
      if (++col % 7 === 0) flush();
    }
    if (col % 7) { for (; col % 7; col++) cal += `<div class="d empty"></div>`; flush(); }
    let run = 0;
    const pts = m.days.map((d) => ({ label: dayLong(d[0]), v: d[1] + d[2], go: href(r.y, r.m, d[0]), slot: +d[0].slice(8) - 1, tip: d[3] ? plural(d[3], "bet") : "" }));
    const yb = Object.fromEntries(y.books.map((b) => [b[0], b[1]]));
    const adjTotal = m.days.reduce((t, d) => t + cents(d[2]), 0) / 100;
    const html = `${steps(r)}<div class="mstrip">${strip}</div>
      <div class="hero"><div><div class="k">${esc(monthName(r.m))} P/L${m.full ? "" : " so far"}</div><div class="big ${tone(m.pl)}">${money(m.pl)}</div>
        <div class="sub">${plural(m.days.length, "day")} · ${ups} up · ${downs} down</div></div>
        <div class="side"><div class="kv small"><div class="k">${r.y} through ${MONTHS[+r.m.slice(5) - 1].slice(0, 3)}</div><div class="v ${tone(ytdThen)}">${money(ytdThen)}</div></div>
          <div class="kv small"><div class="k">${m.full ? `Overall P/L at the end of ${MONTHS[+r.m.slice(5) - 1]}` : `Overall P/L through ${mdy(last)}`}</div><div class="v ${tone(overallThen)}">${money(overallThen)}</div></div>
          <div class="split">Cash <b class="${tone(m.cash)}">${money(m.cash)}</b><br><span class="bonus">Bonus bets <b>${money(m.worth)}</b></span> <span class="muted">(${money(m.bonus, { plain: true, trim: true })} tracked at ${esc(rateText(m.rates).replace(" value", ""))})</span></div></div></div>
      <div class="cal">${cal}</div>
      ${cents(adjTotal) ? (() => { const n = m.days.filter((d) => cents(d[2])).length;  // (also on a phone, where the squares hide "adj.": Nov 9 audit)
        return `<div class="dnote adjnote">This month's total includes a month adjustment of ${M(adjTotal)}<span class="wide-only">, shown as “adj.” on ${n === 1 ? "its day and counted in that week" : "those days and counted in those weeks"}</span>.</div>`; })() : ""}
      <div class="panel"><div class="ph"><div><h3>Day by day · ${esc(monthName(r.m))}</h3><div class="s">${TAP} a day to open it · the line is the month's running total</div></div></div><div data-chart-slot="days"></div></div>
      <div class="panel"><div class="ph"><div><h3>Sportsbooks · ${esc(monthName(r.m))}</h3><div class="s wide-only">the right column is each book's ${r.y}</div></div></div>
        ${booksTable(m.books, { head: MONTHS[+r.m.slice(5) - 1], flat: true, second: { head: String(r.y), of: (c) => yb[c] !== undefined ? M(yb[c]) : "", total: M(y.pl) } })}${naNote(m.books)}</div>
      <details class="everyday"><summary>Every day · ${esc(monthName(r.m))} (${m.days.length})</summary><div class="dlist">${m.days.map((d) => `<button data-go="${href(r.y, r.m, d[0])}"><span>${dayShort(d[0])}</span><b class="${tone(d[1])}">${money(d[1])}</b></button>`).join("")}</div></details>`;
    loadMonth(r.m).catch(() => {});  // ready for a day
    return { html, charts: { days: barChart(pts, { line: true, h: 240, label: `${monthName(r.m)} by day`, slots: n,
                                                   axis: (k) => (k === 0 || (k + 1) % 5 === 0 ? String(k + 1) : "") }) } };
  }

  // (since Dec 9 a day shows his Discord picture itself, drawn by plday.js: dayInput / viewDay below; this HTML card is left
  // only for a day his post gave as a total with no bets, which has no picture)
  // a day as his Discord image draws it (Nov 18, his pick: "implement this into every screenshot for every day"): the date
  // and the result, the stats beside the weekday, the cash / bonus bets under the result; a box per book (its title bar in its
  // color, its bets and its day), then each book ranked best to worst as bars, then the month and the overall
  // (dark letters where they read better than white on the bar: Caesars, theScore, BetMGM, Fanatics; Nov 18, measured)
  const lightHex = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), nv = [13, 20, 34];
    const L = (r) => { const v = r.map((u) => { u /= 255; return u <= .03928 ? u / 12.92 : ((u + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    let w = 99, k = 99;
    for (const a of [.88, .55]) { const lb = L(c.map((v, i) => a * v + (1 - a) * nv[i])); w = Math.min(w, 1.05 / (lb + .05)); k = Math.min(k, (lb + .05) / (L([11, 18, 32]) + .05)); }
    return k > w; };
  // every name white: a light book color a shade deeper on its bar (Nov 18, his pick, as the Discord image)
  const barHex = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hx = (v) => Math.round(v).toString(16).padStart(2, "0");
    let h2 = hex, t = 0; while (lightHex(h2) && t < 0.8) { t += 0.04; h2 = `#${hx(c[0] * (1 - t))}${hx(c[1] * (1 - t))}${hx(c[2] * (1 - t))}`; } return h2; };
  const whiter = (hex, f) => "#" + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * f).toString(16).padStart(2, "0"); }).join("");
  const textHex = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hx = (v) => Math.round(v).toString(16).padStart(2, "0");
    const L = (r) => { const v = r.map((u) => { u /= 255; return u <= .03928 ? u / 12.92 : ((u + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    let f = 0, m = c; while ((L(m) + .05) / (L([13, 20, 34]) + .05) < 3.6 && f < 0.9) { f += 0.05; m = c.map((v) => v + (255 - v) * f); }
    return f ? `#${m.map(hx).join("")}` : hex; };  // (a dark book color lightened to read as letters: BetRivers' navy)
  function lineHtml(l) {
    const [cash, bonus, code, text, own] = l;
    const bb = money(bonus, { trim: true }).replace(/^\+/, "");
    const amt = cents(cash) ? money(cash, { trim: true }) : cents(bonus) ? "" : "$0";
    const sub = cents(bonus) ? (cents(cash) < 0 ? `↳ +${bb} back in bonus bets` : cents(cash) > 0 ? `↳ +${bb} in bonus bets` : "↳ paid in bonus bets") : "";
    const main = !cents(cash) && cents(bonus) ? `<span class="bonus">+${bb}</span>` : `<span class="${tone(cash)}">${amt}</span>`;
    return `<div class="line${own ? " own" : ""}"><span class="amt">${main}</span><span class="tx">${esc(text)}${sub ? `<span class="sub">${sub}</span>` : ""}</span></div>`;
  }
  function dayCard(day, row) {
    const order = D.order, idx = (c) => { const i = order.indexOf(c); return i < 0 ? 100 : i; };
    const groups = {};
    (day.lines || []).forEach((l, i) => (groups[l[2]] = groups[l[2]] || []).push([l, i]));
    const codes = Object.keys(groups).sort((a, b) => (a === "NB") - (b === "NB") || idx(a) - idx(b) || groups[a][0][1] - groups[b][0][1]);
    const sortIn = (g) => g.slice().sort((a, b) => { const k = (l) => (l[4] ? 3 : cents(l[0]) > 0 || (!cents(l[0]) && cents(l[1]) > 0) ? 0 : !cents(l[0]) ? 1 : 2); return k(a[0]) - k(b[0]) || a[1] - b[1]; });
    const bookDay = Object.fromEntries((day.books || []).map((b) => [b[0], b[1]]));
    const nameOf = (c) => (c === "NB" ? "No book written" : c === "N/A" ? NA_NAME : bookName(c));
    const amtLen = Math.max(0, ...(day.lines || []).map((l) => (cents(l[0]) ? money(l[0], { trim: true }) : cents(l[1]) ? money(l[1], { trim: true }) : "$0").length));
    const secs = codes.map((c) => {
      const col = barHex(c === "NB" ? "#94a3b8" : bookColor(c)), dark = lightHex(col), rows = sortIn(groups[c]), n = rows.filter(([l]) => !l[4]).length;
      const tot = bookDay[c] !== undefined ? bookDay[c] : rows.reduce((t, [l]) => t + cents(l[0]), 0) / 100;
      return `<div class="sec" style="border-color:${rgba(col, .6)}"><div class="sh" style="background:linear-gradient(90deg,rgba(0,0,0,0),rgba(0,0,0,.08) 45%,rgba(0,0,0,.42)),linear-gradient(180deg,${rgba(whiter(col, .13), .9)},${rgba(col, .56)});box-shadow:inset 0 1.5px 0 rgba(255,255,255,.2)">
          <span class="nm"${dark ? ' style="color:#0b1220"' : ""}>${esc(nameOf(c))}</span>${n ? `<span class="n"${dark ? ' style="color:rgba(11,18,32,.82)"' : ""}>${plural(n, "bet")}</span>` : ""}<span class="bpill ${tone(tot)}">${money(tot, { trim: true })}</span></div>
        <div class="rows">${rows.map(([l]) => lineHtml(l)).join("")}</div></div>`;
    }).join("");
    const pl = day.pl, won = cents(pl) >= 0;
    const cash = (day.lines || []).reduce((t, l) => t + cents(l[0]), 0) / 100, bonus = (day.lines || []).reduce((t, l) => t + cents(l[1]), 0) / 100;
    const paren = cents(bonus) && day.lines && day.lines.length ? `<div class="paren">(<span class="${tone(cash)}">${money(cash, { trim: true })}</span>, <span class="bonus">${money(bonus, { trim: true })} bonus bets</span>)</div>` : "";
    // each book today, best to worst (N/A last): a numbered bar each, one scale
    const rank = (day.books || []).slice().sort((p, q) => (p[0] === "N/A") - (q[0] === "N/A") || q[1] - p[1]);
    const big = Math.max(0.01, ...rank.map((b) => Math.abs(b[1])));
    const bars = rank.map((b, i) => { const col = b[0] === "N/A" || b[0] === "NB" ? "#94a3b8" : bookColor(b[0]);
      return `<div class="rk"><span class="no">${i + 1}</span><span class="bn" style="color:${textHex(col)}">${esc(nameOf(b[0]))}</span>
        <span class="track"><span class="fill ${tone(b[1])}" style="width:${Math.max(3, Math.abs(b[1]) / big * 100).toFixed(1)}%"></span></span><span class="bv ${tone(b[1])}">${money(b[1], { trim: true })}</span></div>`; }).join("");
    const nBooks = (day.books || []).filter((b) => b[0] !== "N/A" && b[0] !== "NB").length;
    // a day posted at $0 with no bets listed is a day off (7/18/2024, his #daily post: "No bets today!")
    const noBets = !(day.lines && day.lines.length) && !day.bets && !cents(pl);
    return `<div class="daycard${won ? "" : " neg"} fade">
      <div class="dc-brand">BOOST WORLD <span>DAILY P/L</span></div>
      <div class="dc-top"><div><div class="dc-date">${mdy(day.d)}</div>
          <div class="dc-sub"><span class="dc-wd">${WD[dt(day.d).getUTCDay()]}</span>${day.bets ? `<span class="chips"><span class="chip"><b>${day.bets}</b>${day.bets === 1 ? "bet" : "bets"}</span><span class="chip"><b class="up">${day.won}</b>won</span><span class="chip"><b class="down">${day.lost}</b>lost</span><span class="chip"><b>${nBooks}</b>book${nBooks === 1 ? "" : "s"}</span></span>` : ""}</div></div>
        <div class="dc-res"><div class="w ${won ? "up" : "down"}">${cents(pl) > 0 ? "WON" : cents(pl) < 0 ? "LOST" : noBets ? "NO BETS" : "EVEN"}</div><div class="a ${tone(pl)}">${money(pl)}</div>${paren}</div></div>
      ${day.lines && day.lines.length ? `<div class="secs"${amtLen > 8 ? ` style="--an:${amtLen}"` : ""}>${secs}</div>` : noBets ? `<div class="dnote">No bets this day.</div>` : `<div class="dnote">This day is its posted total; its bets weren't listed one by one.</div>`}
      ${rank.length ? `<div class="eyebrow rk-h">Each book today · best to worst</div><div class="ranks" style="--rr:${Math.ceil(rank.length / 2)}">${bars}</div>` : ""}
      ${(() => { const notes = [];
        if (cents(row[2])) notes.push(`Month adjustment ${money(row[2])}, counted in the month's total.`);
        D.years.flatMap((x) => x.outside || []).filter((o) => o.d === day.d && o.book).forEach((o) =>
          notes.push(`The overall P/L also takes ${bookName(o.book)}'s Dinger Tuesday promo today (${money(o.pl)}), tracked separately until now; it isn't in any one day or month.`));
        return notes.length ? `<div class="dnote">${notes.join("<br>")}</div>` : ""; })()}
      <div class="boxes"><div class="box${day.md < 0 ? " neg" : ""}"><div class="k">${MONTHS[+day.d.slice(5, 7) - 1]} P/L</div><div class="v ${tone(day.md)}">${money(day.md)}</div></div>
        <div class="box${day.od < 0 ? " neg" : ""}"><div class="k">Overall P/L since ${mdy(D.since)}</div><div class="v ${tone(day.od)}">${money(day.od)}</div></div></div>
      ${cents(bonus) ? `<div class="dc-foot">Bonus bets tracked conservatively at ${pct(day.rate)} value</div>` : ""}</div>`;
  }
  // a day as his Discord image: the very picture his P/L page draws and he copies (Dec 9, his: the day card above had stayed
  // the Nov 18 design while his image moved on), drawn by the same file (plday.js, loaded before this one) from this day's
  // data. dayCard above is only for a day his post gave as a total with no bets (posted_only: no image there either).
  const LOGO = new Image();
  LOGO.src = "logo.png";
  function dayInput(day) {
    const img = day.img;
    if (!img || !window.PLDay) return null;
    const c = (v) => Math.round((+v || 0) * 100), pairs = (l) => (l || []).map(([k, v]) => [k, c(v)]);
    const colors = Object.assign({}, window.PLDay.COLORS);  // (his book colors over the defaults, as his page's plColors)
    Object.entries(D.books || {}).forEach(([k, b]) => { if (b.color) colors[k] = b.color; });
    return { public: true, date: day.d, rate: day.rate, since: D.since,
      bets: (day.lines || []).filter((l) => !l[4]).map((l) => ({ code: l[2], cash: l[0], bonus: l[1], text: l[3] })),  // (never the "Adjustment" lines this page adds)
      cash_c: c(day.cash), bonus_c: c(day.bonus), total_c: c(day.cash) + c(day.worth),
      own_c: c(img.own), adj_books: pairs(img.adj), day_books: pairs(img.books), book_month: pairs(img.month),
      month_c: c(day.md), overall_c: c(day.od), names: D.names || {}, colors, logo: LOGO };
  }
  // the image's fonts and logo first (a phone has no Segoe UI: Inter, the page's own font, in every weight the image uses),
  // so the picture is drawn once, whole
  let dayReady = null;
  const dayAssets = () => dayReady || (dayReady = Promise.all([
    LOGO.decode ? LOGO.decode().catch(() => {}) : Promise.resolve(),
    ...(document.fonts ? [500, 600, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px Inter`).catch(() => {})) : []),
  ]));
  window.plPublic = { dayInput, months: (m) => loadMonth(m) };  // (for the checks that compare it with his P/L page's)
  function dayNotes(day, row) {  // (what the picture doesn't say: a month gap the log placed on the day, Dinger Tuesday)
    const notes = [];
    if (cents(row[2])) notes.push(`Month adjustment ${money(row[2])}, counted in the month's total.`);
    D.years.flatMap((x) => x.outside || []).filter((o) => o.d === day.d && o.book).forEach((o) =>
      notes.push(`The overall P/L also takes ${bookName(o.book)}'s Dinger Tuesday promo today (${money(o.pl)}), tracked separately until now; it isn't in any one day or month.`));
    return notes.length ? `<div class="dnote">${notes.join("<br>")}</div>` : "";
  }
  function viewDay(r) {
    const m = monthOf(r.m), row = dayRow(r.d), max = Math.max(1, ...m.days.map((d) => Math.abs(d[1])));
    const n = new Date(Date.UTC(+r.y, +r.m.slice(5), 0)).getUTCDate(), by = Object.fromEntries(m.days.map((d) => [+d[0].slice(8), d]));
    let strip = "";
    for (let i = 1; i <= n; i++) {
      const d = by[i];
      strip += d ? `<button class="${d[0] === r.d ? "on" : ""}" style="background:${shade(d[1], max)}" data-go="${href(r.y, r.m, d[0])}" data-tip="${esc(`${dayShort(d[0])}<br><b class='${tone(d[1])}'>${money(d[1])}</b>`)}">${i}</button>`
        : `<button class="none" disabled>${i}</button>`;
    }
    const html = `${steps(r)}<div class="dstrip" style="--n:${n}">${strip}</div><div id="daycard"><div class="loading">Loading ${esc(dayLong(r.d))}…</div></div>`;
    loadMonth(r.m).then((md) => {
      const day = md.days.find((d) => d.d === r.d), slot = document.getElementById("daycard");
      if (!slot || route().d !== r.d) return;
      const inp = day && dayInput(day);
      if (!inp) {
        slot.innerHTML = day ? dayCard(day, row) : `<div class="dnote">This day couldn't be loaded.</div>`;
        sendHeight();
        return;
      }
      return dayAssets().then(() => {
        const cv = window.PLDay.day(inp), here = document.getElementById("daycard");
        if (!here || route().d !== r.d) return;
        if (!cv) { here.innerHTML = dayCard(day, row); sendHeight(); return; }
        cv.className = "dayimg";
        cv.setAttribute("role", "img");
        cv.setAttribute("aria-label", `Boost World daily P/L, ${dayLong(day.d)}: ${money(day.pl)}`);
        cv.dataset.drawn = "1";
        here.innerHTML = "";
        here.appendChild(cv);
        here.insertAdjacentHTML("beforeend", dayNotes(day, row));
        sendHeight();
      });
    }).catch(() => { const slot = document.getElementById("daycard"); if (slot) slot.innerHTML = `<div class="dnote">This day couldn't be loaded. Try again in a moment.</div>`; });
    return { html, charts: {} };
  }

  // ---------------------------------------------------------------- render + events
  let lastLevelKey = null, climbEl = null;
  const climbSlot = document.createElement("div");
  climbSlot.id = "climb-slot";
  app.parentNode.insertBefore(climbSlot, app);
  function render() {
    if (!D) return;
    const r = route();
    const v = r.level === "all" ? viewAll() : r.level === "year" ? viewYear(r) : r.level === "month" ? viewMonth(r) : viewDay(r);
    // the climb stays above every view (user, Nov 1: "I want the chart to stay above ... Don't minimize the graph when they click
    // on a month"): made once, its focus redrawn
    if (!climbEl) { climbEl = climbChart(); climbSlot.appendChild(climbEl); }
    climbEl._focus = { y: r.y, m: r.m };
    climbEl._draw();
    app.innerHTML = `${header(r)}<div class="fade">${v.html}</div>`;  // (no footer line: user, Nov 1, "we can just remove all that info there")
    mountCharts(v.charts);
    attachTip(app);
    const key = `${r.level}:${r.y}:${r.m}:${r.d}`;
    if (lastLevelKey !== null && key !== lastLevelKey) {
      // to the view under the chart ("take them down to ... the calendar ... but actually leave the graph still above"): the frame
      // gets how far down this page it starts (offset); boostworld.us scrolls to it
      // (Nov 19, his: "it doesn't scroll quite as far down as I'd like ... I don't need that leftover bottom part of the other box":
      // boostworld.us's own scroll puts the offset 40 px under its header on a computer (10 on a phone, its script read), so the
      // climb box's bottom edge showed above the "All time › 2026 › ..." row; on a computer the offset is 24 px further, the row
      // 16 px under the header)
      const navEl = app.querySelector(".nav") || app, extra = window.innerWidth > 820 ? 24 : 0;
      if (embedded) parent.postMessage({ type: "boostworld-pl-top", offset: Math.round(navEl.getBoundingClientRect().top + window.scrollY + extra) }, "*");
      else app.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    lastLevelKey = key;
    tipEl.classList.remove("on");
    sendHeight();
  }
  app.addEventListener("click", (e) => {
    const yc = e.target.closest("[data-year]");
    if (yc) { openYear = openYear === +yc.dataset.year ? null : +yc.dataset.year; render(); return; }
    const more = e.target.closest("tr.row[data-book]");
    if (more) { const x = app.querySelector(`tr.more[data-more="${CSS.escape(more.dataset.book)}"]`); if (x) { x.hidden = !x.hidden; sendHeight(); } return; }
    const t = e.target.closest("[data-go]");
    if (t && t.dataset.go) { e.preventDefault(); go(t.dataset.go); }
  });
  app.addEventListener("change", (e) => {
    if (e.target.matches("[data-pick]") && e.target.value) go(e.target.value);
  });
  app.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button][data-go]")) { e.preventDefault(); go(e.target.dataset.go); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
    const r = route();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const b = app.querySelector(`.step[data-step="${e.key === "ArrowLeft" ? "prev" : "next"}"]`);
      if (b) { e.preventDefault(); go(b.dataset.go); }
    } else if (e.key === "Escape") {
      const up = r.level === "day" ? href(r.y, r.m) : r.level === "month" ? href(r.y) : r.level === "year" ? "#/" : null;
      if (up) { e.preventDefault(); go(up); }
    }
  });
  window.addEventListener("hashchange", render);
  let rz = null;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { app.querySelectorAll("[data-chart]").forEach((c) => c._draw()); if (climbEl) climbEl._draw(); sendHeight(); }, 120); });

  // the frame's height follows the page (Base44 listens for "boostworld-pl-height")
  let lastH = 0;
  function sendHeight() {
    if (!embedded) return;
    requestAnimationFrame(() => {
      // the content's own height (Nov 1: documentElement.scrollHeight is never less than the frame itself, so the frame stayed
      // at its starting 1,800 px with a big empty gap under the page)
      const wrap = document.querySelector(".wrap");
      const h = Math.ceil(wrap ? wrap.getBoundingClientRect().bottom + window.scrollY : document.body.scrollHeight) + 2;  // (+2: never a pixel short)
      if (Math.abs(h - lastH) > 2) { lastH = h; parent.postMessage({ type: "boostworld-pl-height", height: h }, "*"); }
    });
  }
  if (embedded && "ResizeObserver" in window) new ResizeObserver(sendHeight).observe(document.querySelector(".wrap") || document.body);
  document.addEventListener("toggle", sendHeight, true);

  (window.__PL ? Promise.resolve(window.__PL) : fetch("data/pl.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }))
    .then((d) => { D = d; render(); })
    .catch(() => { app.innerHTML = `<div class="loading">The P/L couldn't be loaded. Refresh in a moment.</div>`; sendHeight(); });
})();
