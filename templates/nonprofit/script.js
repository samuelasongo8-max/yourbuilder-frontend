(function () {
  "use strict";
  function initStats(site) {
    const sections = site.querySelectorAll("[data-stats-section]");
    if (!sections.length) return;
    const formatter = new Intl.NumberFormat("en-US");
    const showFinalValues = section => {
      section.querySelectorAll("[data-stat-count]").forEach(number => {
        number.textContent = formatter.format(Number(number.dataset.statTarget));
      });
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      sections.forEach(showFinalValues);
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const section = entry.target;
        observer.unobserve(section);
        if (section.dataset.counted === "true") return;
        section.dataset.counted = "true";
        const counters = Array.from(section.querySelectorAll("[data-stat-count]"));
        const start = performance.now();
        const duration = 2000;
        const animate = now => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - (1 - progress) ** 3;
          counters.forEach(number => {
            const target = Number(number.dataset.statTarget);
            number.textContent = formatter.format(Math.floor(target * eased));
          });
          if (progress < 1) requestAnimationFrame(animate);
          else showFinalValues(section);
        };
        requestAnimationFrame(animate);
      });
    }, { threshold: 0.25 });
    sections.forEach(section => observer.observe(section));
  }

  function initNonprofit(root) {
    const scope = root || document;
    const site = scope.querySelector(".yb-nonprofit");
    if (!site || site.dataset.ready === "true") return;
    site.dataset.ready = "true";
    const nav = site.querySelector(".nonprofit-nav");
    const menu = site.querySelector(".nonprofit-menu");
    initStats(site);

    site.querySelectorAll("[data-partner-image]").forEach(image => {
      const showFallback = () => {
        image.hidden = true;
        const fallback = image.parentElement.querySelector(".nonprofit-partner-fallback");
        if (fallback) fallback.hidden = false;
      };
      image.addEventListener("error", showFallback, { once: true });
      if (image.complete && image.naturalWidth === 0) showFallback();
    });

    function select(id) {
      const pages = site.querySelectorAll("[data-page-content]");
      let found = false;
      pages.forEach(page => {
        const active = page.getAttribute("data-page-content") === id;
        page.classList.toggle("is-active", active);
        found = found || active;
      });
      site.querySelectorAll("a[data-page]").forEach(link => {
        if (link.getAttribute("data-page") === id) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
      return found;
    }

    function closeMenu() {
      nav.classList.remove("is-open");
      menu.setAttribute("aria-expanded", "false");
    }

    function fromHash() {
      const hash = window.location.hash;
      const match = hash.match(/^#nonprofit-page-(.*)$/);
      if (match) {
        try { select(decodeURIComponent(match[1])); } catch (_) { select(""); }
      }
    }

    menu.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      menu.setAttribute("aria-expanded", String(open));
    });
    site.addEventListener("click", event => {
      const pageLink = event.target.closest("a[data-page]");
      if (!pageLink || !site.contains(pageLink)) return;
      const id = pageLink.getAttribute("data-page");
      select(id);
      window.history.replaceState(null, "", "#nonprofit-page-" + encodeURIComponent(id));
      closeMenu();
    });
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }
  const api = { initNonprofit };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") {
    globalThis.YourBuilderNonprofitTemplateScript = api;
    globalThis.YourBuilderTemplateInit = () => initNonprofit(document);
  }
  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", () => initNonprofit(document));
})();
