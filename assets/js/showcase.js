// Showcase grids: photos in justified rows at their full shape, titles from
// file names, a few photos loading at a time. A grid with data-rows shows only
// that many rows (and loads only what it needs); data-shuffle picks a random mix.
(() => {
  const grids = document.querySelectorAll("[data-showcase]");
  if (!grids.length) return;
  const GAP = 6;
  const SMALL = new Set(["a", "an", "and", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);

  // "03-barn-owl-hunting-at-dusk" -> "Barn Owl Hunting at Dusk"; camera names -> none
  function titleFrom(name) {
    const base = name.replace(/^(\d+[-_ .]*)+/, "").replace(/[-_]+/g, " ").trim();
    if (!base || /^_?(dsc|dscf|dscn|img|mg|p|pxl|gopr|dji|r\d|z\d|pic)[\s_-]?\d+/i.test(name) || /^\d+$/.test(base)) return "";
    return base.split(/\s+/).map((w, i) => (i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1))).join(" ");
  }

  grids.forEach((grid) => {
    let items = [...grid.children];
    if (!items.length) return;
    if (grid.hasAttribute("data-shuffle")) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      items.forEach((li) => grid.appendChild(li));
    }
    const maxRows = parseInt(grid.dataset.rows, 10) || 0;

    // Titles: hover label and full-screen caption
    items.forEach((li) => {
      const a = li.querySelector("a");
      const title = a.dataset.caption || titleFrom(a.dataset.name || "");
      if (!title) return;
      a.dataset.caption = title;
      a.querySelector("img").alt = title;
      const label = document.createElement("span");
      label.className = "showcase-title";
      label.textContent = title;
      a.appendChild(label);
    });

    const ratio = (li) => {
      const img = li.querySelector("img");
      return img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0;
    };

    // Lay out the loaded photos (in order) into rows that fill the width.
    let full = false;
    function layout() {
      const W = grid.clientWidth;
      if (!W) return;
      const H = W < 640 ? 160 : W < 1000 ? 230 : 290; // target row height
      let row = [], rows = 0, count = 0;
      full = false;
      const place = (list, h, show) => {
        let used = 0;
        list.forEach((li, i) => {
          const w = i === list.length - 1 && show === "fill" ? W - GAP * (list.length - 1) - used : Math.floor(ratio(li) * h);
          li.style.width = w + "px";
          li.style.height = Math.round(h) + "px";
          li.hidden = false;
          used += w;
        });
      };
      for (const li of items) {
        const r = ratio(li);
        if (!r || (maxRows && rows >= maxRows)) { li.hidden = true; continue; }
        row.push(li);
        count++;
        const sum = row.reduce((s, x) => s + ratio(x), 0);
        if (sum * H + GAP * (row.length - 1) >= W) {
          place(row, (W - GAP * (row.length - 1)) / sum, "fill");
          row = [];
          rows++;
          if (maxRows && rows >= maxRows) full = true;
        }
      }
      if (row.length) {
        const allLoaded = items.every((li) => ratio(li) || li.dataset.failed);
        if (maxRows) row.forEach((li) => (li.hidden = true)); // previews show complete rows only
        else if (allLoaded) place(row, H, "natural");
        else row.forEach((li) => (li.hidden = true)); // wait until the row can be filled
      }
      grid.classList.add("is-ready");
    }

    // Load a few at a time, in order; a preview stops once its rows are full.
    const queue = items.map((li) => li.querySelector("img"));
    let next = 0, active = 0, queued = false;
    const relayout = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; layout(); pump(); });
    };
    function pump() {
      while (active < 4 && next < queue.length && !full) {
        const img = queue[next++];
        active++;
        const done = () => { active--; relayout(); };
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", () => { img.closest("li").dataset.failed = "1"; done(); }, { once: true });
        img.src = img.dataset.src;
      }
    }
    items.forEach((li) => (li.hidden = true));
    pump();

    let lastW = grid.clientWidth;
    window.addEventListener("resize", () => {
      if (grid.clientWidth !== lastW) { lastW = grid.clientWidth; relayout(); }
    });
  });
})();
