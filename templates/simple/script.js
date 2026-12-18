(function () {
  "use strict";

  function initSimpleTemplate(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-simple");
    if (site && site.dataset.scriptReady === "true") return;
    const menu = scope.querySelector("[data-simple-menu]");
    const nav = scope.querySelector("[data-simple-nav]");
    if (!menu || !nav) return;
    if (site) site.dataset.scriptReady = "true";

    function selectPage(pageId) {
      const pages = scope.querySelectorAll("[data-simple-page-content]");
      let selected = false;
      pages.forEach(function (page) {
        const active = page.getAttribute("data-simple-page-content") === pageId;
        page.classList.toggle("is-active", active);
        if (active) selected = true;
      });
      site.querySelectorAll("a[data-simple-page]").forEach(function (link) {
        const active = link.getAttribute("data-simple-page") === pageId;
        link.toggleAttribute("aria-current", active);
      });
      return selected;
    }

    function selectFromHash() {
      const hash = window.location.hash.replace(/^#simple-page-/, "");
      if (hash) selectPage(hash);
    }

    menu.addEventListener("click", function () {
      const open = nav.classList.toggle("is-open");
      menu.setAttribute("aria-expanded", String(open));
    });

    site.addEventListener("click", function (event) {
      const link = event.target.closest("a[data-simple-page]");
      if (link) {
        selectPage(link.getAttribute("data-simple-page"));
        nav.classList.remove("is-open");
        menu.setAttribute("aria-expanded", "false");
      }
    });

    window.addEventListener("hashchange", selectFromHash);
    selectFromHash();
  }

  const api = { initSimpleTemplate };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") globalThis.YourBuilderSimpleTemplateScript = api;
  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () { initSimpleTemplate(document); });
  }
})();
