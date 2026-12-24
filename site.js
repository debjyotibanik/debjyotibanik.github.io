const $ = s => document.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Dark/light button: follows the visitor's system until they choose, then remembers the choice. */
{
  const root = document.documentElement, system = matchMedia("(prefers-color-scheme: dark)"), button = $("#mode");
  const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
  const moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.6A8.4 8.4 0 0 1 9.4 4a8.4 8.4 0 1 0 10.6 10.6z"/></svg>';
  const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : system.matches;
  const draw = () => { const d = dark(); button.innerHTML = d ? sun : moon; button.title = d ? "Light mode" : "Dark mode"; button.setAttribute("aria-label", d ? "Switch to light mode" : "Switch to dark mode"); };
  button.onclick = () => { root.dataset.theme = dark() ? "light" : "dark"; try { localStorage.setItem("theme", root.dataset.theme); } catch {} draw(); };
  system.addEventListener("change", draw); button.hidden = false; draw();
}
/* ------------------------------------------------------------------ *
 * 1. Live chip: 2D Maxwell solver (E field out of the plane)
 *    u_tt = (c/n)^2 lap(u), solved for a complex field so the page can
 *    show the wave crests moving slowly while the light spreads quickly.
 * ------------------------------------------------------------------ */
{
  const LAM = 28, NM = 1550 / LAM;          // grid cells per 1550 nm, and nm per cell
  const N1 = 2.2, N0 = 1.44, W = 7;         // core index, glass index, guide width (cells)
  const DT = 0.9, PAD = 18, RATE = 640;     // time step, absorbing border, steps per second
  const bench = $("#bench");
  const guides = document.createElement("canvas"), view = document.createElement("canvas");
  bench.append(guides, view);
  const small = document.createElement("canvas"), sctx = small.getContext("2d");
  const mask = document.createElement("canvas"), mctx = mask.getContext("2d", { willReadFrequently: true });

  let NX, NY, S, wide, ur, ui, pr, pi, C, A1, A2, img, geo, colors;
  let phase = 0, show = 0, ramp = 0, running = !calm, visible = true, last = 0, clicks = [], smooth = null;
  let name = "ring";
  const values = { ring: 1550, dc: 340, gc: 1000 };

  /* TE mode of a slab: gives the source its shape. Also used for the materials chart. */
  window.slab = (n1, n0, w, lam) => {
    const k = 2 * Math.PI / lam; let a = n0, b = n1;
    for (let i = 0; i < 60; i++) {
      const n = (a + b) / 2, h = k * Math.sqrt(n1 * n1 - n * n), q = k * Math.sqrt(n * n - n0 * n0);
      (h * w / 2 < Math.PI / 2 && h * Math.tan(h * w / 2) < q) ? b = n : a = n;
    }
    const n = (a + b) / 2, h = k * Math.sqrt(n1 * n1 - n * n), q = k * Math.sqrt(n * n - n0 * n0), e = Math.cos(h * w / 2);
    const inside = w / 2 + Math.sin(h * w) / (2 * h), outside = e * e / q;
    return { n, held: inside / (inside + outside), at: y => { y = Math.abs(y); return y < w / 2 ? Math.cos(h * y) : e * Math.exp(-q * (y - w / 2)); } };
  };
  const mode = slab(N1, N0, W, LAM);

  const devices = {
    ring: {
      knob: ["Laser wavelength", 1500, 1600, 1, v => v + " nm"], bars: ["Straight on", "Dropped"],
      what: "Live simulation: your browser is solving Maxwell's equations in 2D. When a whole number of waves fits around the ring, light builds up in it and leaves through the upper guide. Light missing from the two bars has leaked out of the tight bends. Click the chip to add a flash of light.",
      make(g) {
        const gap = 2, d = W + gap, y = g.yb;
        const Rm = Math.max(32, Math.min(58, (y - PAD - 2 * d - 26) / 2, (g.x1 - g.x0) * .3)), R = 55.6 - 2.41 * Math.ceil((55.6 - Rm) / 2.41 - 1e-6);   // radii that resonate at 1550 nm
        const cx = (g.x0 + g.x1) / 2 + 12, cy = y - d - R, yt = cy - R - d, B = Math.max(24, Math.min(36, yt - PAD));
        const xd = cx - 12 - B;
        return {
          draw(c) {
            line(c, [0, y], [NX, y]);
            c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
            c.beginPath(); c.moveTo(cx + 26, yt); c.lineTo(cx - 12, yt); c.arc(cx - 12, yt - B, B, Math.PI / 2, Math.PI); c.lineTo(xd, -9); c.stroke();
          },
          y, out: [[g.x1, y, 0], [xd, Math.max(PAD + 3, yt - B - 2), 1]],
          text: [[g.x1 - 14, y + 13, "Straight on"], [xd - 24, Math.max(PAD + 12, yt - B), "Dropped"]]
        };
      }
    },
    dc: {
      knob: ["Gap between the guides", 160, 500, 10, v => v + " nm"], bars: ["Straight on", "Crossed over"],
      what: "Two guides run side by side, and light leaks from one into the other. The gap sets how much crosses over, so one drawing change turns this device into a 50:50 splitter or a full switch-over.",
      make(g, v) {
        const y = g.yb, z = g.x1 - g.x0, L = Math.max(64, Math.min(96, z * .46)), B = Math.min(84, z * .4), h = 38;
        const yb = y - W - v / NM, xs = g.x0 + Math.max(4, (z - L - B) / 2), xe = xs + L + B, xm = Math.min(xe + 5, NX - PAD - 3);
        return {
          draw(c) {
            line(c, [0, y], [NX, y]);
            c.beginPath(); c.moveTo(xs - 34, yb - 13); c.bezierCurveTo(xs - 17, yb - 13, xs - 17, yb, xs, yb); c.lineTo(xs + L, yb);
            c.bezierCurveTo(xs + L + B / 2, yb, xs + L + B / 2, yb - h, xe, yb - h); c.lineTo(NX, yb - h); c.stroke();
          },
          y, out: [[xm, y, 0], [xm, yb - h, 0]],
          text: [[xe - 12, y + 13, "Straight on"], [xe - 12, yb - h - 13, "Crossed over"]]
        };
      }
    },
    gc: {
      knob: ["Spacing of the teeth", 800, 1100, 10, v => v + " nm"], bars: null,
      what: "A side view through the chip. Small teeth cut into the guide tip the light upward, toward an optical fibre. The spacing of the teeth sets the angle, measured here from straight up.",
      make(g, v) {
        const P = v / NM, y = g.yb - 8, xs = g.x0 + 6, N = Math.floor((g.x1 - xs) / P), t = y - W / 2;
        return {
          draw(c) {
            c.fillRect(0, t, xs, W); c.fillRect(xs, t + 3.5, N * P, W - 3.5); c.fillRect(xs + N * P, t, NX, W);
            for (let i = 0; i < N; i++) c.fillRect(xs + i * P + P / 2, t, P / 2, 4);
          },
          y, beam: [xs, Math.min(NX - PAD, xs + N * P), Math.round(y - Math.min(52, (y - PAD) * .5))],
          text: [[xs + N * P / 2, y + 17, "Teeth"]]
        };
      }
    }
  };
  const line = (c, a, b) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };

  const readColors = () => {
    const probe = document.createElement("i"); bench.append(probe);
    const get = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
    const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
    colors = { pos: rgb(get("--pos")), neg: rgb(get("--neg")), guide: get("--guide"), edge: get("--edge") };
    probe.remove();
  };

  function place() {                       // draw the device and turn it into an index map
    geo = devices[name].make({ x0: PAD + (wide ? .52 : .1) * (NX - 2 * PAD), x1: NX - PAD - .05 * (NX - 2 * PAD), yb: Math.round(PAD + (NY - 2 * PAD) * .84) }, values[name]);
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, NX, NY);
    mctx.lineWidth = W; mctx.strokeStyle = mctx.fillStyle = "#000"; geo.draw(mctx);
    const a = mctx.getImageData(0, 0, NX, NY).data;
    for (let i = 0; i < C.length; i++) C[i] = DT * DT / (N0 * N0 + a[4 * i + 3] / 255 * (N1 * N1 - N0 * N0));
    const c = guides.getContext("2d"), k = guides.width / NX;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, guides.width, guides.height); c.setTransform(k, 0, 0, k, 0, 0);
    c.strokeStyle = c.fillStyle = colors.edge; c.lineWidth = W + 1.1; geo.draw(c);
    c.strokeStyle = c.fillStyle = colors.guide; c.lineWidth = W; if (name === "gc") { c.clearRect(0, 0, NX, NY); } geo.draw(c);
    bench.querySelectorAll("span").forEach(s => s.remove());
    for (const [x, y, t] of geo.text) {
      const s = document.createElement("span"); s.textContent = t; bench.append(s);
      s.style.left = Math.min(bench.clientWidth - s.offsetWidth / 2 - 10, (x - PAD) * S) + "px"; s.style.top = (y - PAD) * S + "px";
    }
  }

  function size() {
    const w = bench.clientWidth, h = bench.clientHeight; if (!w || !h) return;
    wide = innerWidth >= 900; S = Math.max(1.55, Math.min(3.6, w / (wide ? 440 : 250)));
    NX = Math.ceil(w / S) + 2 * PAD; NY = Math.ceil(h / S) + 2 * PAD;
    const n = NX * NY; [ur, ui, pr, pi, C, A1, A2] = Array.from({ length: 7 }, () => new Float32Array(n));
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const e = Math.max(0, PAD - Math.min(x, y, NX - 1 - x, NY - 1 - y)) / PAD, s = .11 * e * e;
      A2[y * NX + x] = 1 / (1 + s); A1[y * NX + x] = (1 - s) / (1 + s);
    }
    small.width = mask.width = NX; small.height = mask.height = NY; img = sctx.createImageData(NX, NY);
    const dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [guides, view]) {
      c.width = Math.round(NX * S * dpr); c.height = Math.round(NY * S * dpr);
      Object.assign(c.style, { width: NX * S + "px", height: NY * S + "px", left: -PAD * S + "px", top: -PAD * S + "px" });
    }
    ramp = 0; clicks = []; smooth = null; place();
    if (!running) { for (let i = 0; i < 2600; i++) step(); paint(); measure(true); }
  }

  function step() {
    for (let y = 1; y < NY - 1; y++) {
      let i = y * NX + 1; const end = i + NX - 2;
      for (; i < end; i++) {
        const c = C[i], a = A1[i], b = A2[i], r = ur[i], m = ui[i];
        pr[i] = b * (2 * r + c * (ur[i - 1] + ur[i + 1] + ur[i - NX] + ur[i + NX] - 4 * r)) - a * pr[i];
        pi[i] = b * (2 * m + c * (ui[i - 1] + ui[i + 1] + ui[i - NX] + ui[i + NX] - 4 * m)) - a * pi[i];
      }
    }
    [ur, pr] = [pr, ur];[ui, pi] = [pi, ui];
    const lam = name === "ring" ? LAM * values.ring / 1550 : LAM;
    phase += 2 * Math.PI / lam * DT; ramp = Math.min(1, ramp + .006);
    const c = Math.cos(phase), s = -Math.sin(phase); launch(ur, ui, NX, NY, geo.y, phase, ramp, lam);
    clicks = clicks.filter(k => k.t < 130);
    for (const k of clicks) {
      const a = .16 * Math.exp(-(((k.t++ - 60) / 24) ** 2));
      for (let j = -3; j <= 3; j++) for (let l = -3; l <= 3; l++) { const g = a * Math.exp(-(j * j + l * l) / 5), i = (k.y + j) * NX + k.x + l; ur[i] += g * c; ui[i] += g * s; }
    }
  }

  /* A row of sources in step with the guided wave, so light starts in the guide and little spills out. */
  function launch(a, b, nx, ny, y0, ph, amp, lam) {
    const beta = 2 * Math.PI / lam * mode.n;
    for (let m = 0; m < 16; m++) {
      const g = .026 * amp * Math.sin(Math.PI * (m + .5) / 16) ** 2, f = beta * m - ph, c = g * Math.cos(f), s = g * Math.sin(f), x = PAD - 9 + m;
      for (let j = -44; j <= 44; j++) { const y = Math.floor(y0) + j; if (y < 1 || y > ny - 2) continue; const w = mode.at(y + .5 - y0); a[y * nx + x] += w * c; b[y * nx + x] += w * s; }
    }
  }

  function paint() {
    const d = phase - show, c = Math.cos(d), s = Math.sin(d), px = img.data, [r1, g1, b1] = colors.pos, [r2, g2, b2] = colors.neg;
    for (let i = 0, k = 0; i < ur.length; i++, k += 4) {
      const v = ur[i] * c - ui[i] * s;
      if (v > 0) { px[k] = r1; px[k + 1] = g1; px[k + 2] = b1; px[k + 3] = 300 * v / (1 + .25 * v); }
      else { px[k] = r2; px[k + 1] = g2; px[k + 2] = b2; px[k + 3] = -300 * v / (1 - .25 * v); }
    }
    sctx.putImageData(img, 0, 0);
    const o = view.getContext("2d"); o.clearRect(0, 0, view.width, view.height); o.imageSmoothingQuality = "high"; o.drawImage(small, 0, 0, view.width, view.height);
  }

  const power = (x, y, vertical) => {      // sum of |E|^2 across a guide
    let p = 0; x = Math.round(x); y = Math.floor(y);
    for (let j = -10; j <= 10; j++) { const i = vertical ? y * NX + x + j : (y + j) * NX + x; p += ur[i] ** 2 + ui[i] ** 2; }
    return p;
  };
  function measure(now) {
    let v;
    if (geo.beam) {                        // beam angle from the phase of the light above the teeth
      const [a, b, y] = geo.beam; let num = 0, den = 0;
      for (let x = Math.round(a); x < b; x++) { const i = y * NX + x; num += ur[i] * (ui[i + 1] - ui[i - 1]) - ui[i] * (ur[i + 1] - ur[i - 1]); den += 2 * (ur[i] ** 2 + ui[i] ** 2); }
      v = [Math.asin(Math.max(-1, Math.min(1, num / (den + 1e-9) / (2 * Math.PI / LAM * N0)))) * 180 / Math.PI];
    } else {
      const p = P0(); v = geo.out.map(o => 100 * power(...o) / p);
    }
    smooth = !smooth || now || smooth.length !== v.length ? v : smooth.map((s, i) => s + .08 * (v[i] - s));
    if (geo.beam) { const a = Math.round(smooth[0]); $("#read").innerHTML = `<div class="ang"><b>${Math.abs(a)}°</b>${a === 0 ? "straight up" : a > 0 ? "leaning forward" : "leaning back"}</div>`; }
    else document.querySelectorAll("#read div").forEach((e, i) => { const q = Math.max(0, Math.min(100, Math.round(smooth[i]))); e.querySelector("i").style.setProperty("--p", q + "%"); e.querySelector("b").textContent = q + "%"; });
  }
  let p0 = 0; const P0 = () => p0 || (p0 = calibrate());
  function calibrate() {                   // power of the source in a plain straight guide
    const nx = 150, ny = 121, n = nx * ny, y0 = 60, c = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n); let u = new Float32Array(n), p = new Float32Array(n), v = new Float32Array(n), q = new Float32Array(n);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const f = Math.max(0, Math.min(1, W / 2 + .5 - Math.abs(y + .5 - y0))), e = Math.max(0, PAD - Math.min(x, y, nx - 1 - x, ny - 1 - y)) / PAD, s = .11 * e * e, i = y * nx + x;
      c[i] = DT * DT / (N0 * N0 + f * (N1 * N1 - N0 * N0)); a[i] = (1 - s) / (1 + s); b[i] = 1 / (1 + s);
    }
    let ph = 0; for (let t = 0; t < 900; t++) {
      for (let y = 1; y < ny - 1; y++) for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
        p[i] = b[i] * (2 * u[i] + c[i] * (u[i - 1] + u[i + 1] + u[i - nx] + u[i + nx] - 4 * u[i])) - a[i] * p[i];
        q[i] = b[i] * (2 * v[i] + c[i] * (v[i - 1] + v[i + 1] + v[i - nx] + v[i + nx] - 4 * v[i])) - a[i] * q[i];
      }
      [u, p] = [p, u];[v, q] = [q, v]; ph += 2 * Math.PI / LAM * DT; const r = Math.min(1, t * .006);
      launch(u, v, nx, ny, y0, ph, r, LAM);
    }
    let s = 0; for (let j = -10; j <= 10; j++) { const i = (y0 + j) * nx + 110; s += u[i] ** 2 + v[i] ** 2; } return s;
  }

  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(40, t - last); last = t; if (!running || !visible || !ur) return;
    const n = Math.max(1, Math.round(RATE * dt / 1000)), t0 = performance.now();
    for (let i = 0; i < n && performance.now() - t0 < 13; i++) step();
    show += dt / 1000 * 2 * Math.PI * .8; paint(); measure();
  }

  function choose(d) {
    name = d; const v = devices[d], [n, lo, hi, st, f] = v.knob, k = $("#knob");
    document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.d === d));
    $("#knobname").textContent = n; k.min = lo; k.max = hi; k.step = st; k.value = values[d]; $("#knobval").textContent = f(values[d]); $("#what").textContent = v.what;
    $("#read").innerHTML = v.bars ? v.bars.map(b => `<div>${b}<i></i><b>0%</b></div>`).join("") : "";
    if (ur) { for (const a of [ur, ui, pr, pi]) a.fill(0); ramp = 0; smooth = null; place(); if (!running) { for (let i = 0; i < 2600; i++) step(); paint(); measure(true); } }
  }

  readColors(); choose("ring"); size();
  $("#tabs").onclick = e => e.target.dataset.d && choose(e.target.dataset.d);
  $("#knob").oninput = e => { values[name] = +e.target.value; $("#knobval").textContent = devices[name].knob[4](values[name]); if (name !== "ring") place(); if (!running) { for (let i = 0; i < 1500; i++) step(); paint(); measure(true); } };
  $("#play").onclick = () => { running = !running; $("#play").textContent = running ? "Pause" : "Play"; };
  if (!running) $("#play").textContent = "Play";
  bench.onpointerdown = e => { const b = bench.getBoundingClientRect(), q = (v, m) => Math.max(PAD + 4, Math.min(m - PAD - 5, Math.round(v / S) + PAD)); clicks.push({ x: q(e.clientX - b.left, NX), y: q(e.clientY - b.top, NY), t: 0 }); };
  let w0 = 0, h0 = 0; const benchSize = new ResizeObserver(() => { if (Math.abs(bench.clientWidth - w0) + Math.abs(bench.clientHeight - h0) > 2) { w0 = bench.clientWidth; h0 = bench.clientHeight; size(); } }); benchSize.observe(bench);
  const onScreen = new IntersectionObserver(e => visible = e[0].isIntersecting); onScreen.observe(bench);
  const recolor = () => { readColors(); place(); paint(); };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
  const themeWatch = new MutationObserver(recolor); themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ *
 * 2. Circulator diagram
 * ------------------------------------------------------------------ */
{
  const cx = 230, cy = 190, R = 74, r = 46, ends = [180, -48, 48].map(a => a * Math.PI / 180);
  const at = (a, d) => [cx + d * Math.cos(a), cy + d * Math.sin(a)], L = 176, n = v => v.map(x => x.toFixed(1)).join(" ");
  const route = (i, j) => `M${n(at(ends[i], L))}L${n(at(ends[i], r))}A${r} ${r} 0 0 1 ${n(at(ends[j], r))}L${n(at(ends[j], L))}`;
  $("#circ").innerHTML = ends.map(a => `<path d="M${n(at(a, L))}L${n(at(a, R - 6))}" stroke="#ffffff38" stroke-width="30"/>`).join("") +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffffff26"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ffffff30" stroke-width="16"/>
     <path id="beam" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><g id="tip"><path d="M-9 -13L13 0L-9 13Z" fill="#ff5a43"/></g>
     <g id="sink" hidden><rect x="-15" y="-24" width="30" height="48" rx="5" fill="#0c1a5c"/></g>` +
    ends.map((a, i) => { const [x, y] = at(a, L + (i ? 38 : 28)); return `<text x="${x}" y="${y + 9}" text-anchor="middle" font-size="26" font-weight="680" fill="#fff">${i + 1}</text>`; }).join("");
  const beam = $("#beam"), tip = $("#tip"), sink = $("#sink"), iso = $("#iso"); let from = 0, run = 0;
  sink.setAttribute("transform", `translate(${n(at(ends[2], L - 4))}) rotate(48)`);
  function send() {
    const to = (from + 1) % 3, id = ++run; beam.setAttribute("d", route(from, to));
    document.querySelectorAll("#ports button").forEach((b, i) => { b.setAttribute("aria-pressed", i === from); b.disabled = iso.checked && i === 2; });
    iso.checked ? sink.removeAttribute("hidden") : sink.setAttribute("hidden", ""); sink.style.display = iso.checked ? "" : "none";
    $("#circtext").textContent = iso.checked
      ? (from ? "Light coming back into port 2 is sent to an absorber at port 3, so nothing returns to port 1." : "Light from port 1 passes straight to port 2.")
      : `Light into port ${from + 1} leaves at port ${to + 1}. It does not come back out of port ${from + 1}.`;
    const len = beam.getTotalLength(), t0 = performance.now(); beam.style.strokeDasharray = len;
    const go = t => {
      if (id !== run) return; const f = calm ? 1 : Math.min(1, (t - t0) / 1100), s = len * (1 - (1 - f) ** 2), a = beam.getPointAtLength(Math.max(0, s - 2)), b = beam.getPointAtLength(s);
      beam.style.strokeDashoffset = len - s; tip.setAttribute("transform", `translate(${b.x} ${b.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI})`);
      if (f < 1) requestAnimationFrame(go);
    }; go(t0 + 16);
  }
  $("#ports").onclick = e => { if (e.target.dataset.p) { from = +e.target.dataset.p; send(); } };
  iso.onchange = () => { if (iso.checked && from === 2) from = 1; send(); }; send();
}

/* ------------------------------------------------------------------ *
 * 3. Materials: guided light in three common films at 1550 nm
 * ------------------------------------------------------------------ */
{
  const films = [
    ["Silicon", 3.48, 220, "Holds light tightest, so circuits can be the smallest."],
    ["Silicon nitride", 2.0, 400, "Holds light more loosely and loses very little of it along the way."],
    ["Thin-film lithium niobate", 2.14, 400, "Its refractive index changes with voltage, which makes fast modulators possible."]
  ];
  $("#mats").innerHTML = films.map(([name, n, t, text]) => {
    const m = slab(n, 1.444, t, 1550), y = z => 100 - z / 12, H = t / 12; let d = "M0 0";
    for (let z = 1200; z >= -1200; z -= 20) d += `L${(292 * m.at(z) ** 2).toFixed(1)} ${y(z).toFixed(1)}`;
    return `<div><svg viewBox="0 0 300 200" preserveAspectRatio="none" role="img" aria-label="Light profile in ${name}"><rect y="${100 - H / 2}" width="300" height="${H}" fill="#ffffff4d"/><path d="${d}L0 200Z" fill="#ff5a43" fill-opacity=".85"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
      <h3 style="margin-top:16px">${name}</h3><strong>${Math.round(100 * m.held)}%</strong>of the light stays inside a ${t} nm film<p>${text}</p></div>`;
  }).join("");
}

/* ------------------------------------------------------------------ *
 * 4. SPR sensor: reflection from prism / silver / sample at 633 nm
 * ------------------------------------------------------------------ */
{
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const root = a => { const m = Math.hypot(...a), r = Math.sqrt((m + a[0]) / 2), i = Math.sqrt((m - a[0]) / 2); return [r, a[1] < 0 ? -i : i]; };
  const reflect = (deg, n) => {
    const k = 2 * Math.PI / 633, eps = [[1.515 ** 2, 0], [.056 ** 2 - 4.276 ** 2, 2 * .056 * 4.276], [n * n, 0]], kx = 1.515 * Math.sin(deg * Math.PI / 180);
    const kz = eps.map(e => root([e[0] - kx * kx, e[1]])), rij = (i, j) => { const a = mul(eps[j], kz[i]), b = mul(eps[i], kz[j]); return div(sub(a, b), add(a, b)); };
    const p = mul([0, 2 * k * 50], kz[1]), ph = [Math.exp(p[0]) * Math.cos(p[1]), Math.exp(p[0]) * Math.sin(p[1])], r1 = rij(0, 1), r2 = mul(rij(1, 2), ph), r = div(add(r1, r2), add([1, 0], mul(r1, r2)));
    return r[0] ** 2 + r[1] ** 2;
  };
  const dipAt = n => { let b = 0, m = 9; for (let a = 62; a < 85; a += .02) { const r = reflect(a, n); if (r < m) { m = r; b = a; } } return b; };
  const water = dipAt(1.33), svg = $("#sprplot"), A0 = 62, A1 = 82;
  function draw() {
    const w = svg.clientWidth, h = svg.clientHeight, l = 46, b = 48, x = a => l + (a - A0) / (A1 - A0) * (w - l - 8), y = r => 12 + (1 - r) * (h - b - 12), n = +$("#ri").value, dip = dipAt(n);
    const curve = n => { let d = ""; for (let a = A0; a <= A1 + .001; a += .1) d += (d ? "L" : "M") + x(a).toFixed(1) + " " + y(reflect(a, n)).toFixed(1); return d; };
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.innerHTML = `<g font-size="14" fill="var(--soft)">${[0, .5, 1].map(r => `<path d="M${l} ${y(r)}H${w - 8}" stroke="var(--line)"/><text x="${l - 8}" y="${y(r) + 5}" text-anchor="end">${r * 100}%</text>`).join("")}
      ${[65, 70, 75, 80].map(a => `<text x="${x(a)}" y="${h - 26}" text-anchor="middle">${a}°</text>`).join("")}<text x="${l}" y="${h - 4}">Angle of the light, with reflected light on the vertical axis</text></g>
      <path d="${curve(1.33)}" fill="none" stroke="var(--neg)" stroke-width="2" stroke-dasharray="5 5"/><path d="${curve(n)}" fill="none" stroke="var(--pos)" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="${x(dip)}" cy="${y(reflect(dip, n))}" r="7" fill="var(--pos)" stroke="var(--bg)" stroke-width="3"/>
      <g font-size="15" font-weight="650"><text x="${x(water) - 14}" y="${y(.32)}" text-anchor="end" fill="var(--neg)">Water</text><text x="${x(dip) + 22}" y="${y(.32)}" fill="var(--hot)">Sample</text></g>`;
    $("#rival").textContent = n.toFixed(3); $("#dip").textContent = dip.toFixed(1) + "°"; $("#shift").textContent = (dip - water).toFixed(1) + "°";
  }
  $("#ri").oninput = draw; const plotSize = new ResizeObserver(draw); plotSize.observe(svg);
}

/* ------------------------------------------------------------------ *
 * 4b. Band gap of Ba3PCl3 against strain (values from the EICT 2025 paper)
 * ------------------------------------------------------------------ */
{
  const D = [[-6, .45], [-4, .679], [-2, .875], [0, 1.038], [2, 1.173], [4, 1.278], [6, 1.264]];
  const X = s => 62 + (s + 6) * 23, Y = v => 166 - 100 * v, box = $("#strain"), pct = s => (s > 0 ? "+" : s < 0 ? "−" : "") + Math.abs(s) + "%";
  const about = s => s ? `${Math.abs(s)}% ${s < 0 ? "squeeze" : "stretch"}` : "no strain";
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", "Band gap in electronvolts against strain: " + D.map(([s, v]) => `${v} at ${pct(s)}`).join(", "));
  box.innerHTML = [0, .5, 1, 1.5].map(v => `<path class="grid" d="M46 ${Y(v)}H350"/><text x="38" y="${Y(v) + 5}" text-anchor="end">${v}</text>`).join("")
    + D.filter(d => d[0] % 6 === 0).map(([s]) => `<text x="${X(s)}" y="188" text-anchor="middle">${pct(s)}</text>`).join("")
    + `<text x="${X(0)}" y="206" text-anchor="middle">Strain</text><path class="gap" d="M${D.map(([s, v]) => X(s) + " " + Y(v)).join("L")}"/>`
    + D.map(([s, v]) => `<circle cx="${X(s)}" cy="${Y(v)}" r="5"/>`).join("") + `<text class="val" x="344" y="94" text-anchor="end"></text><text class="sub" x="344" y="110" text-anchor="end"></text>`;
  const show = i => { box.querySelectorAll("circle").forEach((c, j) => { c.classList.toggle("on", i === j); c.setAttribute("r", i === j ? 7 : 5); });
    box.querySelector(".val").textContent = D[i][1].toFixed(2) + " eV"; box.querySelector(".sub").textContent = "band gap, " + about(D[i][0]); };
  const at = e => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 360; show(Math.max(0, Math.min(6, Math.round((x - 62) / 46)))); };
  box.onpointermove = at; box.onpointerdown = at; show(3);
}

/* ------------------------------------------------------------------ *
 * 5. Publications (data in publications.js)
 * ------------------------------------------------------------------ */
{
  const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), P = PUBLICATIONS, first = P.filter(p => p.authors[0] === ME).length;
  const kinds = [["All", () => true], ["Journal", p => p.type === "journal"], ["Conference", p => p.type === "conference"], ["First author", p => p.authors[0] === ME], ...[...new Set(P.map(p => p.topic))].map(t => [t, p => p.topic === t])];
  let pick = 0;
  $("#counts").innerHTML = `<div><b>${P.length}</b>papers</div><div><b>${first}</b>as first author</div>`;
  $("#filters").innerHTML = kinds.map(([n, f], i) => `<button data-i="${i}" aria-pressed="${!i}">${safe(n)} (${P.filter(f).length})</button>`).join("") + `<input id="find" type="search" placeholder="Search titles and authors" aria-label="Search publications">`;
  function list() {
    const q = $("#find").value.trim().toLowerCase(), hit = P.filter(kinds[pick][1]).filter(p => (p.title + p.authors.join(" ") + p.venue + p.year).toLowerCase().includes(q));
    $("#list").innerHTML = hit.map(p => `<li><time>${p.year}</time><div><h3>${p.doi ? `<a href="https://doi.org/${safe(p.doi)}">${safe(p.title)}</a>` : safe(p.title)}</h3><p>${p.authors.map(a => a === ME ? `<b>${safe(a)}</b>` : safe(a)).join(", ")}</p><p><em>${p.presented ? "Presented at " : ""}${safe(p.venue)}</em>, ${safe(p.detail)}</p></div><button data-n="${P.indexOf(p)}">Copy BibTeX</button></li>`).join("");
    $("#none").hidden = hit.length > 0;
  }
  const plain = s => s.replace(/[₀-₉]/g, c => `$_${c.charCodeAt(0) - 8320}$`).replace(/–/g, "--");
  const bib = p => { const j = p.type === "journal", g = r => (p.detail.match(r) || [])[1]; const f = { title: `{${plain(p.title)}}`, author: p.authors.join(" and "), [p.presented ? "howpublished" : j ? "journal" : "booktitle"]: p.presented ? `Presented at ${p.venue}, ${p.detail}` : p.venue, volume: g(/vol\. (\d+)/), number: g(/no\. (\d+)/), pages: plain(g(/pp\. ([\d–]+)/) || g(/, (\d+)$/) || ""), year: p.year, doi: p.doi };
    return `@${p.presented ? "misc" : j ? "article" : "inproceedings"}{${p.authors[0].split(" ").pop().toLowerCase()}${p.year}${p.title.split(/\W/)[0].toLowerCase()},\n` + Object.entries(f).filter(e => e[1]).map(([k, v]) => `  ${k} = {${v}}`).join(",\n") + "\n}"; };
  window.copyText = async (text, b) => { const old = b.textContent; let ok = true; try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); ok = document.execCommand("copy"); t.remove(); } b.textContent = ok ? "Copied" : "Copy failed"; setTimeout(() => b.textContent = old, 1600); };
  $("#filters").onclick = e => { if (e.target.dataset.i) { pick = +e.target.dataset.i; document.querySelectorAll("#filters button").forEach((b, i) => b.setAttribute("aria-pressed", i === pick)); list(); } };
  $("#find").oninput = list; $("#list").onclick = e => { if (e.target.dataset.n) copyText(bib(P[e.target.dataset.n]), e.target); };
  $("#copy").onclick = e => copyText("debjyoti@udel.edu", e.target); list();
}
