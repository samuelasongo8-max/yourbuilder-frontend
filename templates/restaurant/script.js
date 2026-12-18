(function () {
  "use strict";
  function initRestaurant(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-restaurant");
    if (!site || site.dataset.ready === "true") return;
    site.dataset.ready = "true";
    const nav = site.querySelector(".restaurant-nav");
    const menu = site.querySelector(".restaurant-menu-toggle");
    function activate(id) {
      let matched = false;
      site.querySelectorAll(".restaurant-page").forEach(page => {
        const current = page.getAttribute("data-page-content") === id;
        page.classList.toggle("is-active", current);
        matched = matched || current;
      });
      site.querySelectorAll("[data-page]").forEach(link => {
        if (link.getAttribute("data-page") === id) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
      return matched;
    }
    function readHash() {
      const match = window.location.hash.match(/^#restaurant-page-(.*)$/);
      if (match) {
        try { activate(decodeURIComponent(match[1])); } catch (_) { activate(""); }
      }
    }
    menu.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      menu.setAttribute("aria-expanded", String(open));
    });
    site.addEventListener("click", event => {
      const link = event.target.closest("a[data-page]");
      if (!link) return;
      const id = link.getAttribute("data-page");
      activate(id);
      window.history.replaceState(null, "", "#restaurant-page-" + encodeURIComponent(id));
      nav.classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    });
    window.addEventListener("hashchange", readHash);
    readHash();
  }
  const api = { initRestaurant };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") {
    globalThis.YourBuilderRestaurantTemplateScript = api;
    globalThis.YourBuilderTemplateInit = () => initRestaurant(document);
  }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => initRestaurant(document));
})();
