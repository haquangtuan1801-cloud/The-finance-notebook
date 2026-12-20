// Load before styles so the browser paints the chosen palette first.
(() => {
  const key = "finance-notebook-theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  let preference, timer;
  try { preference = localStorage.getItem(key); } catch {}
  function apply() {
    const theme = ["light","dark"].includes(preference) ? preference : system.matches ? "dark" : "light";
    root.dataset.theme = theme;
    for (const icon of document.querySelectorAll("link[data-favicon]")) {
      const href = "/The-finance-notebook/assets/editorial-f/" + theme + icon.dataset.favicon;
      if (icon.getAttribute("href") !== href) icon.setAttribute("href", href);
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#10100f" : "#faf7ef");
    label();
  }
  function label(){
    const dark = root.dataset.theme === "dark";
    const title = root.lang === "en" ? (dark ? "Switch to light mode" : "Switch to dark mode")
      : (dark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối");
    for (const button of document.querySelectorAll(".theme-toggle")) {
      button.hidden = false;
      button.title = title;
      button.setAttribute("aria-label", title);
    }
  }
  apply();
  document.addEventListener("DOMContentLoaded", label);
  document.addEventListener("click", event => {
    if (!event.target.closest(".theme-toggle")) return;
    root.classList.add("changing-theme");
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove("changing-theme"), 300);
    preference = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem(key,preference); } catch {}
    apply();
  });
  system.addEventListener?.("change", apply);
  window.addEventListener("storage", e => {
    if (e.key === key || e.key === null) { preference = e.newValue; apply(); }
  });
  window.addEventListener("pageshow", () => {
    try { preference = localStorage.getItem(key); } catch {}
    apply();
  });
  document.addEventListener("reader-mounted",label);
})();
