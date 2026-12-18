(function () {
  "use strict";
  function initSchool(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-school");
    if (!site || site.dataset.ready === "true") return;
    site.dataset.ready = "true";
    const nav = site.querySelector(".school-nav");
    const menu = site.querySelector(".school-menu");
    function activate(id) {
      site.querySelectorAll(".school-page").forEach(page =>
        page.classList.toggle("is-active", page.getAttribute("data-page-content") === id));
      site.querySelectorAll("[data-page]").forEach(link => {
        if (link.getAttribute("data-page") === id) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }
    function readHash() {
      const match = window.location.hash.match(/^#school-page-(.*)$/);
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
      window.history.replaceState(null, "", "#school-page-" + encodeURIComponent(id));
      nav.classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    });
    window.addEventListener("hashchange", readHash);
    readHash();
  }
  const api = { initSchool };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") {
    globalThis.YourBuilderSchoolTemplateScript = api;
    globalThis.YourBuilderTemplateInit = () => initSchool(document);
  }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => initSchool(document));
})();
