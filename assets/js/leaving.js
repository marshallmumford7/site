// Asks before following a link to Instagram.
(() => {
  const isInstagram = (a) => /(^|\.)instagram\.com$|^ig\.me$/.test(a.hostname);

  const dialog = document.createElement("dialog");
  dialog.className = "leaving";
  dialog.innerHTML = `
    <p class="leaving-title">You're leaving this site</p>
    <p class="leaving-text">This link opens Instagram.</p>
    <p class="leaving-actions">
      <button class="button button-quiet" type="button" value="stay">Stay here</button>
      <a class="button" href="#" data-go>Continue to Instagram</a>
    </p>`;
  document.body.appendChild(dialog);
  const go = dialog.querySelector("[data-go]");
  dialog.querySelector("[value=stay]").addEventListener("click", () => dialog.close());
  go.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || a === go || !isInstagram(a)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab/window: let it go
    e.preventDefault();
    go.href = a.href;
    dialog.showModal();
    go.focus();
  });
})();