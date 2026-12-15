// Homepage: random "Recent trips" + featured carousel.
(() => {
  /* ---------- Recent trips: show 3 random galleries ---------- */
  const recent = document.querySelector("[data-shuffle]");
  if (recent) {
    const items = [...recent.children];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    items.forEach((li) => recent.appendChild(li)); // CSS shows the first 3
  }

  /* ---------- Featured carousel ---------- */
  // One continuous wall of ROWS rows. Each folder (group) fills a stretch of
  // every row; where groups meet, each row switches at a slightly different
  // point, like the layers of a lasagna.
  // Each pass through the colors takes a few photos from every folder (see
  // PER_COLOR below); each visit starts at a random color.
  // Photos load a few at a time, in that order; the wall appears once the
  // first screenful is ready and grows as more groups arrive.
  const root = document.querySelector("[data-carousel]");
  if (!root) return;
  const track = root.querySelector(".carousel-track");
  const baseSet = track.querySelector(".carousel-set");
  const toggle = document.querySelector(".carousel-toggle");
  const speed = parseFloat(root.dataset.speed) || 40; // pixels per second
  const ROWS = parseInt(root.dataset.rows, 10) || 3;
  const STAGGER = 0.35;     // how far seams may shift, as a fraction of row height
  const GAP = 6;            // space between photos
  const PARALLEL = 4;       // photos downloading at once
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let groups = [...baseSet.querySelectorAll(".cgroup")].filter((g) => g.querySelector("img"));
  if (!groups.length) return;

  // Random starting color, same order after it (wrapping around).
  const start = Math.floor(Math.random() * groups.length);
  groups = groups.slice(start).concat(groups.slice(0, start));

  const wallHeight = () =>
    Math.round(Math.min(600, Math.max(300, window.innerHeight * 0.62), window.innerWidth * 1.1));
  const rowHeight = (H) => (H - GAP * (ROWS - 1)) / ROWS;
  const ratio = (img) => {
    const known = parseFloat(img.closest("a").dataset.ratio);
    if (known) return known;
    return img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.5;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  root.style.setProperty("--wall", wallHeight() + "px"); // reserve the space straight away

  /* --- Rainbow passes ---
     Each pass takes a few photos from every color folder, in folder order; the
     next pass takes the next photos, so photos only repeat once a folder has run
     out. How many a color takes depends on the photos' shapes: it picks the
     count and the row for each photo that fill its three rows most evenly, so
     two vertical photos can share a row instead of one being stretched and
     cropped. Each folder starts at a random photo. */
  // Up to PER_COLOR photos per color per pass (carousel_per_color, default 6).
  const PER_COLOR = Math.max(ROWS, parseInt(root.dataset.perColor, 10) || 6);
  const MAX_TAKE = PER_COLOR;                // most photos one color may take per pass
  const TARGET = PER_COLOR * 0.45;           // aimed-for row width per color, in row heights
  const folders = groups.map((g) => [...g.querySelectorAll("a")]);
  groups.forEach((g) => g.remove());
  groups = [];                               // the blocks of the wall, formed as photos load
  const pointer = folders.map((list) => Math.floor(Math.random() * list.length));
  const used = folders.map(() => 0);         // photos taken so far, per folder
  const placed = new Set();
  let pass = 0, colorIdx = 0, finished = false;

  // Best way to place the next k photos into ROWS rows (each row keeps folder order).
  function bestFit(ratios) {
    let best = null;
    for (let k = ROWS; k <= ratios.length; k++) {
      const assign = new Array(k).fill(0);
      const total = Math.pow(ROWS, k);
      for (let code = 0; code < total; code++) {
        let c = code;
        const widths = new Array(ROWS).fill(0);
        for (let i = 0; i < k; i++) { assign[i] = c % ROWS; c = Math.floor(c / ROWS); widths[assign[i]] += ratios[i]; }
        if (widths.some((w) => w === 0)) continue;
        const avg = widths.reduce((x, y) => x + y, 0) / ROWS;
        // How much each row would be stretched or squeezed, plus distance from the target width.
        const crop = widths.reduce((sum, w) => sum + Math.abs(avg - w) / w, 0) / ROWS;
        const cost = crop * 3 + Math.abs(Math.log(avg / TARGET)) * 0.6;
        if (!best || cost < best.cost) best = { cost, k, assign: assign.slice() };
      }
    }
    return best;
  }

  // Form the next blocks, in order, for as long as their photos have loaded.
  function formBlocks() {
    let formed = false;
    while (!finished) {
      const list = folders[colorIdx];
      const n = Math.min(MAX_TAKE, list.length);
      const candidates = Array.from({ length: n }, (_, i) => list[(pointer[colorIdx] + i) % list.length]);
      if (!candidates.every((a) => a.dataset.ratio)) break; // still loading
      // A folder with fewer photos than rows just takes them all.
      const fit = n >= ROWS ? bestFit(candidates.map((a) => +a.dataset.ratio)) : { k: n, assign: null };
      const fig = document.createElement("figure");
      fig.className = "cgroup";
      fig.hidden = true;
      const box = document.createElement("div");
      box.className = "cgroup-box";
      const rows = Array.from({ length: ROWS }, () => []);
      for (let i = 0; i < fit.k; i++) {
        const a = candidates[i];
        let el = a;
        if (placed.has(a)) { // a repeat, once the folder ran out
          el = a.cloneNode(true);
          el.classList.add("is-repeat", "is-loaded");
          const img = el.querySelector("img");
          img.src = img.dataset.src;
          el.addEventListener("click", (e) => { e.preventDefault(); a.click(); });
        }
        placed.add(a);
        box.appendChild(el);
        if (fit.assign) rows[fit.assign[i]].push(i);
      }
      if (fit.assign) fig.dataset.rows = JSON.stringify(rows);
      fig.appendChild(box);
      baseSet.appendChild(fig);
      groups.push(fig);
      formed = true;
      pointer[colorIdx] += fit.k;
      used[colorIdx] += fit.k;
      colorIdx++;
      if (colorIdx === folders.length) {
        colorIdx = 0;
        pass++;
        // Done once every photo of every folder has been shown at least once.
        if (folders.every((list, f) => used[f] >= list.length)) finished = true;
      }
    }
    return formed;
  }

  /* --- Loading, a few photos at a time, in the order they'll be used --- */
  const queue = [];
  {
    const at = folders.map((list, f) => pointer[f]);
    const left = folders.map((list) => list.length);
    while (left.some((n) => n > 0)) {
      folders.forEach((list, f) => {
        for (let i = 0; i < MAX_TAKE && left[f] > 0; i++) {
          queue.push(list[at[f] % list.length].querySelector("img"));
          at[f]++;
          left[f]--;
        }
      });
    }
  }
  let active = 0, nextImg = 0;
  function pump() {
    while (active < PARALLEL && nextImg < queue.length) {
      const img = queue[nextImg++];
      active++;
      const done = () => {
        active--;
        const a = img.closest("a");
        a.dataset.ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.5;
        a.classList.add("is-loaded");
        pump();
        if (formBlocks()) onProgress();
      };
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      img.src = img.dataset.src;
    }
  }
  // Every block in the wall is formed only once its photos have loaded.
  const readyCount = () => groups.length;

  /* --- Layout --- */
  function split(weights, count) {
    const total = weights.reduce((s, w) => s + w, 0);
    const runs = [];
    let run = [], sum = 0;
    weights.forEach((w, i) => {
      const left = weights.length - i;
      const runsStillNeeded = count - runs.length - 1;
      const target = ((runs.length + 1) * total) / count;
      if (run.length && runsStillNeeded > 0 &&
          (left <= runsStillNeeded || Math.abs(sum + w - target) > Math.abs(sum - target))) {
        runs.push(run);
        run = [];
      }
      run.push(i);
      sum += w;
    });
    runs.push(run);
    return runs;
  }

  function measure(list, h) {
    return list.map((g) => {
      const ratios = [...g.querySelectorAll("a:not(.is-extra)")].map((a) => ratio(a.querySelector("img")));
      let rows;
      if (g.dataset.rows) {
        rows = JSON.parse(g.dataset.rows);
      } else {
        const idx = ratios.map((_, i) => i);
        while (idx.length < ROWS) idx.push(idx[idx.length % ratios.length]);
        rows = split(idx.map((i) => ratios[i]), ROWS).map((run) => run.map((k) => idx[k]));
      }
      const natural = rows.map((row) => row.reduce((s, i) => s + ratios[i] * h, 0) + GAP * (row.length - 1));
      const width = natural.reduce((s, n) => s + n, 0) / ROWS;
      return { ratios, rows, natural, width };
    });
  }

  function layout(seq, info, H) {
    const h = rowHeight(H);
    const maxShift = h * STAGGER;
    // Where each row of the first group starts. This depends only on the row,
    // so the start of the wall never moves when more groups are added; the
    // last group in the loop is fitted to meet it.
    const firstStart = Array.from({ length: ROWS }, (_, r) => [0.5, -0.5, 0][r % 3] * maxShift);
    let consensus = 0;
    const natural = new Array(ROWS).fill(0);
    // The last few blocks ease their row edges toward the first block's, so
    // the loop closes seamlessly without bending any single block much.
    const EASE = Math.min(4, info.length - 1);
    const ends = info.map((m, g) => {
      consensus += (g ? GAP : 0) + m.width;
      const t = EASE > 0 ? clamp((g - (info.length - 1 - EASE)) / EASE, 0, 1) : 1;
      return m.natural.map((n, r) => {
        natural[r] += (g ? GAP : 0) + n;
        const nudge = [-0.5, 0.5, 0][(g + r) % 3] * maxShift;
        const free = clamp(natural[r] - consensus + nudge, -maxShift, maxShift);
        return consensus + free + (firstStart[r] - free) * t;
      });
    });
    const setWidth = consensus + GAP;
    seq.forEach((groupEl, g) => {
      const m = info[g];
      const links = [...groupEl.querySelectorAll("a:not(.is-extra)")];
      const used = new Set();
      m.rows.forEach((row, r) => {
        const start = g ? ends[g - 1][r] + GAP : firstStart[r];
        const end = ends[g][r];
        const room = end - start - GAP * (row.length - 1);
        const sum = row.reduce((s, i) => s + m.ratios[i], 0);
        let x = start;
        const y = r * (h + GAP);
        row.forEach((i, k) => {
          const w = k === row.length - 1 ? end - x : Math.round((m.ratios[i] / sum) * room);
          let a = links[i];
          if (used.has(i)) {
            a = links[i].cloneNode(true);
            a.classList.add("is-extra");
            a.addEventListener("click", (e) => { e.preventDefault(); links[i].click(); });
            groupEl.querySelector(".cgroup-box").appendChild(a);
          }
          used.add(i);
          Object.assign(a.style, { left: x + "px", top: y + "px", width: w + "px", height: Math.round(h) + "px" });
          x += w + GAP;
        });
      });
    });
    return { setWidth, lead: Math.max(...firstStart) };
  }

  function copyOf(group) {
    const c = group.cloneNode(true);
    c.hidden = false;
    c.classList.add("is-copy");
    c.setAttribute("aria-hidden", "true");
    c.querySelectorAll(".is-extra").forEach((n) => n.remove());
    const src = group.querySelectorAll("a:not(.is-extra)");
    c.querySelectorAll("a").forEach((a, i) => {
      a.tabIndex = -1;
      a.addEventListener("click", (e) => { e.preventDefault(); src[i].click(); });
    });
    return c;
  }

  /* --- Building and moving the wall --- */
  let shown = 0;          // groups currently in the wall
  let setWidth = 0;       // width of one full loop
  let firstCycle = 0;     // where the first pass through the shown groups ends
  let safeEdge = 0;       // the screen's right edge must stay left of this to grow
  let lead = 0;
  let offset = 0;         // how far the wall has scrolled, in pixels
  let lastWidth = window.innerWidth;

  function build(n) {
    const H = wallHeight();
    const h = rowHeight(H);
    root.style.setProperty("--wall", H + "px");
    track.querySelectorAll(".is-copy, .is-extra, .carousel-set.copy").forEach((el) => el.remove());
    groups.forEach((g, i) => { g.hidden = i >= n; });

    const list = groups.slice(0, n);
    const base = measure(list, h);
    const seq = [...list];
    const info = [...base];
    firstCycle = base.reduce((s, m) => s + m.width + GAP, 0);
    let repeated = false;
    if (!still) {
      // Repeat whole passes until one loop is comfortably wider than the screen.
      while (info.reduce((s, m) => s + m.width + GAP, 0) < window.innerWidth + h * 2) {
        list.forEach((g, i) => {
          const c = copyOf(g);
          baseSet.appendChild(c);
          seq.push(c);
          info.push(base[i]);
        });
        repeated = true;
      }
    }
    // Groups that will change when more arrive: the repeats (if any), or else
    // the last group, which is fitted to close the loop.
    safeEdge = (repeated ? firstCycle : firstCycle - base[base.length - 1].width - GAP) - lead - 40;
    const before = lead;
    const result = layout(seq, info, H);
    setWidth = result.setWidth;
    lead = result.lead;
    baseSet.style.width = setWidth + "px";
    track.style.marginLeft = -Math.round(lead) + "px";
    if (shown) offset += before - lead; // keep what's on screen in place
    if (offset < 0) offset = 0;
    if (setWidth) offset %= setWidth;

    if (!still) {
      const second = document.createElement("div");
      second.className = "carousel-set copy";
      second.setAttribute("aria-hidden", "true");
      second.style.width = setWidth + "px";
      seq.forEach((g, i) => second.appendChild(copyOf(list[i % list.length])));
      track.appendChild(second);
      layout([...second.children], info, H);
    }
    shown = n;
    lastWidth = window.innerWidth;
    root.classList.add("is-ready");
  }

  // Start once a screenful is loaded (or everything, or after a wait).
  let waited = false;
  setTimeout(() => { waited = true; onProgress(); }, 6000);
  function onProgress() {
    const n = readyCount();
    if (!shown) {
      if (!n) return;
      const h = rowHeight(wallHeight());
      const width = measure(groups.slice(0, n), h).reduce((s, m) => s + m.width + GAP, 0);
      if (finished || width >= window.innerWidth + h || waited) build(n);
    } else if (n > shown) {
      growPending = true; // added in the animation loop, when it won't cause a jump
    }
  }

  // Add newly loaded groups only while the screen shows the first pass of the
  // wall, so nothing on screen changes.
  // On a very slow connection the wall may start with less than a screenful,
  // so adding groups can't be hidden off-screen; then it fades over instead.
  let growPending = false;
  let pendingSince = 0;
  let swapping = false;
  function tryGrow(now) {
    if (!growPending || swapping) return;
    if (!pendingSince) pendingSince = now;
    if (still || offset + window.innerWidth <= safeEdge) {
      growPending = false;
      pendingSince = 0;
      build(readyCount());
    } else if (now - pendingSince > 2500) {
      swapping = true;
      root.classList.add("is-swapping");
      setTimeout(() => {
        growPending = false;
        pendingSince = 0;
        build(readyCount());
        root.classList.remove("is-swapping");
        setTimeout(() => { swapping = false; }, 2500);
      }, 400);
    }
  }

  const paused = () =>
    document.hidden || root.classList.contains("is-paused") ||
    root.matches(":hover") || root.contains(document.activeElement);

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(now - last, 100) / 1000;
    last = now;
    if (shown && !still) {
      if (!paused()) offset = (offset + speed * dt) % setWidth;
      tryGrow(now);
      track.style.transform = `translate3d(${-offset.toFixed(2)}px,0,0)`;
    } else if (shown) {
      tryGrow(now);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  pump();

  let t;
  window.addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(() => { if (shown && window.innerWidth !== lastWidth) build(shown); }, 250);
  });

  if (toggle && !still) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      const isPaused = root.classList.toggle("is-paused");
      toggle.textContent = isPaused ? "Play" : "Pause";
      toggle.setAttribute("aria-pressed", String(isPaused));
    });
  }
})();
