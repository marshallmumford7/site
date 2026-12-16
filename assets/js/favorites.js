// Favorite creatures: each card slowly cycles through its photos.
// Starts at a random photo, loads only the photo shown and the next one,
// pauses while hovered or off screen, and holds still for reduced motion.
(() => {
  const shows = [...document.querySelectorAll("[data-slides]")];
  if (!shows.length) return;
  const STEP = 5000;      // time on each photo
  const OFFSET = 1700;    // the cards change at different moments
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const load = (a) => new Promise((resolve) => {
    const img = a.querySelector("img");
    if (img.src) return img.complete ? resolve() : img.addEventListener("load", resolve, { once: true });
    img.addEventListener("load", resolve, { once: true });
    img.addEventListener("error", resolve, { once: true });
    img.src = img.dataset.src;
  });

  shows.forEach((show, n) => {
    const slides = [...show.querySelectorAll("a.photo")];
    let i = Math.floor(Math.random() * slides.length);
    slides.forEach((a, k) => a.classList.toggle("is-active", k === i));
    load(slides[i]);
    if (still || slides.length < 2) return;

    let visible = true, hovered = false;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(show);
    show.addEventListener("mouseenter", () => { hovered = true; });
    show.addEventListener("mouseleave", () => { hovered = false; });
    show.addEventListener("focusin", () => { hovered = true; });
    show.addEventListener("focusout", () => { hovered = false; });

    const next = () => slides[(i + 1) % slides.length];
    load(next()); // have the next photo ready

    function advance() {
      if (document.hidden || !visible || hovered) return setTimeout(advance, 1000);
      const upcoming = next();
      load(upcoming).then(() => {
        slides[i].classList.remove("is-active");
        i = (i + 1) % slides.length;
        upcoming.classList.add("is-active");
        load(next());
        setTimeout(advance, STEP);
      });
    }
    setTimeout(advance, STEP + n * OFFSET);
  });
})();
