(function () {
  "use strict";
  function initPhotography(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-photography");
    if (!site || site.dataset.ready === "true") return;
    site.dataset.ready = "true";
    const nav = site.querySelector(".photography-nav");
    const menu = site.querySelector(".photography-menu");
    function activate(id) {
      site.querySelectorAll(".photography-page").forEach(page =>
        page.classList.toggle("is-active", page.getAttribute("data-page-content") === id));
      site.querySelectorAll("[data-page]").forEach(link => {
        if (link.getAttribute("data-page") === id) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }
    function readHash() {
      const match = window.location.hash.match(/^#photography-page-(.*)$/);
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
      window.history.replaceState(null, "", "#photography-page-" + encodeURIComponent(id));
      nav.classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    });
    const filters = site.querySelector(".photography-filters");
    if (filters) filters.addEventListener("click", event => {
      const button = event.target.closest("[data-category-filter]");
      if (!button) return;
      const selected = button.getAttribute("data-category-filter");
      filters.querySelectorAll("[data-category-filter]").forEach(filter =>
        filter.setAttribute("aria-pressed", String(filter === button)));
      site.querySelectorAll(".photography-frame").forEach(frame => {
        frame.hidden = selected !== "all" && frame.getAttribute("data-gallery-category") !== selected;
      });
    });
    window.addEventListener("hashchange", readHash);
    readHash();
  }
  const api = { initPhotography };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") {
    globalThis.YourBuilderPhotographyTemplateScript = api;
    globalThis.YourBuilderTemplateInit = () => initPhotography(document);
  }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => initPhotography(document));
})();
