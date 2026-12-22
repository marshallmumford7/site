// Full-screen photo viewer for any list marked data-gallery.
// The photo grows out of its thumbnail when opened and shrinks back when closed,
// slides when changing photos, and follows your finger on touch screens
// (swipe sideways for the next photo, down to close).
(() => {
  const grids = document.querySelectorAll("[data-gallery]");
  if (!grids.length || typeof HTMLDialogElement !== "function") return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
  const OPEN_MS = still ? 0 : 420;
  const SLIDE_MS = still ? 0 : 260;

  const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const dialog = document.createElement("dialog");
  dialog.className = "lightbox lb-fluid";
  dialog.setAttribute("aria-label", "Photo viewer");
  dialog.innerHTML = `
    <div class="lb-stage"><img alt="" draggable="false"></div>
    <div class="lb-bar"><span class="lb-caption"></span><span class="lb-count"></span></div>
    <button class="lb-btn lb-prev" type="button" aria-label="Previous photo">${icon("M15 5l-7 7 7 7")}</button>
    <button class="lb-btn lb-next" type="button" aria-label="Next photo">${icon("M9 5l7 7-7 7")}</button>
    <button class="lb-btn lb-close" type="button" aria-label="Close" autofocus>${icon("M6 6l12 12M18 6L6 18")}</button>`;
  document.body.appendChild(dialog);

  const stage = dialog.querySelector(".lb-stage");
  const img = stage.querySelector("img");
  const caption = dialog.querySelector(".lb-caption");
  const count = dialog.querySelector(".lb-count");
  const chrome = [...dialog.querySelectorAll(".lb-bar, .lb-btn")];
  let items = [], index = 0, busy = false;

  // Remember what was actually pressed (carousel copies pass clicks to originals).
  let pressed = null;
  document.addEventListener("pointerdown", (e) => { pressed = e.target.closest("a"); }, true);

  const visibleRect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
    return r;
  };
  const thumbOf = (link) => visibleRect(link) || (pressed && visibleRect(pressed));

  const shade = (on, ms) => dialog.animate(
    [{ backgroundColor: "rgba(0,0,0,0)" }, { backgroundColor: "rgba(0,0,0,0.95)" }],
    { duration: ms, easing: "ease", fill: "both", direction: on ? "normal" : "reverse" }
  ).finished;
  const showChrome = (on, ms) => chrome.forEach((el) => el.animate(
    [{ opacity: 0 }, { opacity: 1 }], { duration: ms, fill: "both", direction: on ? "normal" : "reverse" }
  ));

  // Transform that puts the full-screen image exactly over a thumbnail,
  // cropped the way the thumbnail is.
  function fromThumb(t) {
    const f = img.getBoundingClientRect();
    if (!t || !f.width) return null;
    const s = Math.max(t.width / f.width, t.height / f.height);
    const dx = t.left + t.width / 2 - (f.left + f.width / 2);
    const dy = t.top + t.height / 2 - (f.top + f.height / 2);
    const cx = Math.max(0, (f.width - t.width / s) / 2), cy = Math.max(0, (f.height - t.height / s) / 2);
    return [
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, clipPath: `inset(${cy}px ${cx}px)` },
      { transform: "none", clipPath: "inset(0px 0px)" },
    ];
  }

  function fill(i) {
    index = (i + items.length) % items.length;
    const link = items[index];
    img.src = link.href;
    img.alt = link.querySelector("img")?.alt || "";
    caption.textContent = link.dataset.caption || "";
    count.textContent = items.length > 1 ? `${index + 1} of ${items.length}` : "";
    dialog.querySelectorAll(".lb-prev, .lb-next").forEach((b) => (b.hidden = items.length < 2));
    [index + 1, index - 1].forEach((n) => { const l = items[(n + items.length) % items.length]; if (l) new Image().src = l.href; });
    return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
  }

  async function open(list, i, link) {
    if (busy) return;
    busy = true;
    items = list;
    const t = thumbOf(link);
    dialog.style.backgroundColor = "rgba(0,0,0,0)";
    img.style.opacity = "0";
    dialog.showModal();
    await fill(i);
    img.style.opacity = "";
    const frames = fromThumb(t);
    shade(true, OPEN_MS);
    showChrome(true, OPEN_MS);
    if (frames) await img.animate(frames, { duration: OPEN_MS, easing: EASE }).finished.catch(() => {});
    else await img.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: OPEN_MS, easing: EASE }).finished.catch(() => {});
    busy = false;
  }

  async function close() {
    if (busy || !dialog.open) return;
    busy = true;
    const frames = fromThumb(visibleRect(items[index]));
    shade(false, OPEN_MS);
    showChrome(false, OPEN_MS * 0.6);
    const anim = frames
      ? img.animate(frames, { duration: OPEN_MS, easing: EASE, direction: "reverse", fill: "forwards" })
      : img.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.96)" }], { duration: OPEN_MS * 0.7, easing: EASE, fill: "forwards" });
    await anim.finished.catch(() => {});
    dialog.close();
    anim.cancel();
    img.style.transform = "";
    items[index]?.focus({ preventScroll: true });
    busy = false;
  }

  async function go(step, fromX = 0) {
    if (busy || items.length < 2) return;
    busy = true;
    const dist = Math.min(120, innerWidth * 0.15);
    await img.animate(
      [{ transform: `translateX(${fromX}px)`, opacity: 1 }, { transform: `translateX(${-step * dist}px)`, opacity: 0 }],
      { duration: SLIDE_MS * 0.6, easing: "ease-in", fill: "forwards" }
    ).finished.catch(() => {});
    img.style.opacity = "0";
    img.getAnimations().forEach((a) => a.cancel());
    await fill(index + step);
    img.style.opacity = "";
    await img.animate(
      [{ transform: `translateX(${step * dist}px)`, opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: SLIDE_MS, easing: EASE }
    ).finished.catch(() => {});
    busy = false;
  }

  grids.forEach((grid) => {
    const links = [...grid.querySelectorAll("a.photo")];
    links.forEach((link, i) => link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(links, i, link);
    }));
  });

  dialog.querySelector(".lb-prev").addEventListener("click", () => go(-1));
  dialog.querySelector(".lb-next").addEventListener("click", () => go(1));
  dialog.querySelector(".lb-close").addEventListener("click", close);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Esc
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  });

  // Dragging: the photo follows the pointer. Sideways = next/previous, down = close.
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (busy || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    if (Math.abs(drag.dx) + Math.abs(drag.dy) > 6) drag.moved = true;
    if (!drag.moved) return;
    const down = drag.dy > 0 && Math.abs(drag.dy) > Math.abs(drag.dx);
    img.style.transform = down
      ? `translateY(${drag.dy}px) scale(${Math.max(0.8, 1 - drag.dy / 1500)})`
      : `translateX(${items.length > 1 ? drag.dx : drag.dx / 4}px)`;
    if (down) dialog.style.backgroundColor = `rgba(0,0,0,${Math.max(0.35, 0.95 - drag.dy / 600)})`;
  });
  const endDrag = () => {
    if (!drag) return;
    const { dx, dy, moved } = drag;
    drag = null;
    if (!moved) return;
    const down = dy > 0 && Math.abs(dy) > Math.abs(dx);
    if (down && dy > 110) { img.style.transform = ""; dialog.style.backgroundColor = "rgba(0,0,0,0.95)"; close(); return; }
    if (!down && Math.abs(dx) > 60 && items.length > 1) { img.style.transform = ""; go(dx < 0 ? 1 : -1, dx); return; }
    const from = img.style.transform;
    img.style.transform = "";
    dialog.style.backgroundColor = "rgba(0,0,0,0.95)";
    img.animate([{ transform: from }, { transform: "none" }], { duration: 220, easing: EASE });
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);
  // A tap on the dark area around the photo closes it.
  stage.addEventListener("click", (e) => { if (e.target === stage && !busy) close(); });
})();
