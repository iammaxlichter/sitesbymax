/* =========================================================
   SITES BY MAX: light/dark theme (shared across pages)
   Light is the default; dark only applies once a visitor picks it.
   Loaded WITHOUT defer in <head> so a saved dark choice applies before first paint.
   build.js inlines this into each page, so it doesn't cost a render-blocking request,
   and adds its hash to the CSP in _headers.
   ========================================================= */

(function () {
  const KEY = "sbm_theme";
  const root = document.documentElement;
  const BROWSER_BAR = { light: "#f6f3ec", dark: "#161412" }; // matches --ink in styles.css

  function apply(theme) {
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = BROWSER_BAR[theme];
  }

  // storage can throw when the browser blocks it; the toggle still works for the page view
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  apply(saved === "dark" ? "dark" : "light");

  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.getElementById("themeToggle");
    if (!toggle) return;

    // the button names the mode it switches TO
    const label = toggle.querySelector(".theme-toggle-label");
    const sync = () => {
      const next = root.dataset.theme === "dark" ? "light mode" : "dark mode";
      label.textContent = next;
      toggle.setAttribute("aria-label", "Switch to " + next);
    };
    sync();

    toggle.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      apply(next);
      sync();
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  });
})();
