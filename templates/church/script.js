(function () {
  "use strict";
  function initChurch(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-church");
    if (!site || site.dataset.ready === "true") return;
    site.dataset.ready = "true";
    const nav = site.querySelector(".church-nav");
    const menu = site.querySelector(".church-menu");
    function activate(id) {
      site.querySelectorAll(".church-page").forEach(page =>
        page.classList.toggle("is-active", page.getAttribute("data-page-content") === id));
      site.querySelectorAll("[data-page]").forEach(link => {
        if (link.getAttribute("data-page") === id) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }
    function readHash() {
      const match = window.location.hash.match(/^#church-page-(.*)$/);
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
      window.history.replaceState(null, "", "#church-page-" + encodeURIComponent(id));
      nav.classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    });
    window.addEventListener("hashchange", readHash);
    readHash();
  }
  const api = { initChurch };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") {
    globalThis.YourBuilderChurchTemplateScript = api;
    globalThis.YourBuilderTemplateInit = () => initChurch(document);
  }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => initChurch(document));
})();
