(function () {
  "use strict";
  function initBusinessTemplate(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-business");
    if (site && site.dataset.scriptReady === "true") return;
    const menu = scope.querySelector("[data-business-menu]");
    const nav = scope.querySelector("[data-business-nav]");
    if (!menu || !nav) return;
    if (site) site.dataset.scriptReady = "true";
    function selectPage(id) {
      scope.querySelectorAll("[data-business-page-content]").forEach(page => page.classList.toggle("is-active", page.getAttribute("data-business-page-content") === id));
      site.querySelectorAll("a[data-business-page]").forEach(link => link.toggleAttribute("aria-current", link.getAttribute("data-business-page") === id));
    }
    function selectFromHash() {
      const id = window.location.hash.replace(/^#business-page-/, "");
      if (id) selectPage(id);
    }
    menu.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      menu.setAttribute("aria-expanded", String(open));
    });
    site.addEventListener("click", event => {
      const link = event.target.closest("a[data-business-page]");
      if (!link) return;
      selectPage(link.getAttribute("data-business-page"));
      nav.classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    });
    window.addEventListener("hashchange", selectFromHash);
    selectFromHash();
  }
  const api = { initBusinessTemplate };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") globalThis.YourBuilderBusinessTemplateScript = api;
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => initBusinessTemplate(document));
})();
