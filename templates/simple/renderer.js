(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderSimpleTemplate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const content = typeof require === "function" ? require("../public-content.js") : globalThis.YourBuilderPublicContent;

  function text(value) {
    return value === null || value === undefined ? "" : String(value);
  }

  function escapeHtml(value) {
    return text(value).replace(/[&<>'"]/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;"
    }[character]));
  }

  function safeUrl(value, options) {
    const raw = text(value).trim();
    if (!raw) return null;
    const allowed = options && options.allowedImageProtocols
      ? options.allowedImageProtocols : ["http:", "https:", "blob:"];
    try {
      const parsed = new URL(raw, "http://yourbuilder.local");
      if (parsed.protocol === "data:" && !/^data:image\/(?:gif|jpe?g|png|webp|svg\+xml);/i.test(raw)) return null;
      return allowed.includes(parsed.protocol) ? raw : null;
    } catch (_) {
      return null;
    }
  }

  function pageRoute(pageId) {
    return `simple-page-${text(pageId).replace(/[^a-zA-Z0-9_-]/g, "-") || "page"}`;
  }

  function imageUrl(reference, options) {
    return safeUrl(reference && reference.url, options);
  }

  function renderNavigation(viewModel) {
    const items = viewModel.navigation && Array.isArray(viewModel.navigation.items)
      ? viewModel.navigation.items : [];
    return items.map(item => {
      const id = text(item.id);
      return `<a href="#${escapeHtml(pageRoute(id))}" data-simple-page="${escapeHtml(id)}"${item.active ? " aria-current=\"page\"" : ""}>${escapeHtml(item.name)}</a>`;
    }).join("");
  }

  function renderHero(page, options) {
    const hero = page && page.hero ? page.hero : {};
    if (!content.heroHasContent(hero)) return "";
    const url = imageUrl(hero.image, options);
    const style = url ? ` style=\"background-image:url('${escapeHtml(url)}')\"` : "";
    const heading = content.text(hero.title) ? `<h1>${escapeHtml(hero.title)}</h1>` : "";
    const supportingText = content.text(hero.text) ? `<p>${escapeHtml(hero.text)}</p>` : "";
    const button = content.text(hero.button)
      ? `<a class=\"simple-button\" href=\"#contact\">${escapeHtml(hero.button)}</a>` : "";
    const copy = heading + supportingText + button;
    const imageClass = `${url ? " has-image" : ""}${url && !copy ? " image-only" : ""}`;
    return `<section class=\"simple-hero${imageClass}\"${style}>
      ${copy ? `<div class=\"simple-hero-copy\">${copy}</div>` : ""}
    </section>`;
  }

  function renderSections(page, options) {
    const sections = page && Array.isArray(page.sections) ? page.sections : [];
    if (!sections.length) return "";
    let imageTextIndex = 0;
    return sections.filter(content.sectionHasContent).map(section => {
      const url = imageUrl(section.image, options);
      const image = url ? `<img class=\"simple-section-image\" src=\"${escapeHtml(url)}\" alt=\"${escapeHtml(section.title)}\" loading=\"lazy\">` : "";
      const copy = `${content.text(section.title) ? `<h2>${escapeHtml(section.title)}</h2>` : ""}${content.text(section.text) ? `<p>${escapeHtml(section.text)}</p>` : ""}`;
      const hasImageText = Boolean(url && copy);
      const reversed = hasImageText && imageTextIndex % 2 === 1;
      if (hasImageText) imageTextIndex++;
      const copyMarkup = copy ? `<div class=\"simple-section-copy\">${copy}</div>` : "";
      const className = `simple-section${url ? " has-image" : ""}${url && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}`;
      return `<section class=\"${className}\">${reversed ? `${copyMarkup}${image}` : `${image}${copyMarkup}`}</section>`;
    }).join("");
  }

  function renderPage(page, viewModel, options) {
    const id = text(page && page.id);
    const about = content.text(page && page.about);
    const aboutBlock = about ? `<section class=\"simple-about\"><h2>About</h2><p>${escapeHtml(about)}</p></section>` : "";
    const body = renderHero(page, options) + aboutBlock + renderSections(page, options);
    if (!body) return "";
    return `<article class=\"simple-page${id === text(viewModel.navigation && viewModel.navigation.activePageId) ? " is-active" : ""}\" id=\"${escapeHtml(pageRoute(id))}\" data-simple-page-content=\"${escapeHtml(id)}\">${body}</article>`;
  }

  function renderTemplate(viewModel, options) {
    const model = viewModel && typeof viewModel === "object" ? viewModel : {};
    const site = model.site || {};
    const contact = site.contact || {};
    const pages = model.navigation && Array.isArray(model.navigation.pages) ? model.navigation.pages : (model.page ? [model.page] : []);
    const activeId = text(model.navigation && model.navigation.activePageId) || text(model.page && model.page.id);
    const footer = model.footer || {};
    const name = content.text(site.name);
    const email = text(footer.email || contact.email).trim();
    const location = content.siteText(footer.location || site.location, site);
    const footerText = text(footer.text).trim();
    const css = options && typeof options.css === "string" ? options.css : "";
    const javascript = options && typeof options.javascript === "string" ? options.javascript : "";
    const pageMarkup = pages.map(page => renderPage(page, { ...model, navigation: { ...(model.navigation || {}), activePageId: activeId } }, options)).join("");
    const visibleIds = new Set(pages.filter(page => renderPage(page, model, options)).map(page => text(page.id)));
    const navigationItems = (model.navigation && model.navigation.items || []).filter(item => visibleIds.has(text(item.id)));
    const footerContact = content.text(email) ? `<a href=\"mailto:${escapeHtml(email)}\">${escapeHtml(email)}</a>` : "";
    const activeVisible = visibleIds.has(activeId);
    const brand = name ? activeVisible ? `<a class="simple-brand" href="#${escapeHtml(pageRoute(activeId))}">${escapeHtml(name)}</a>` : `<span class="simple-brand">${escapeHtml(name)}</span>` : "";
    const footerMarkup = [content.text(footerText) ? `<p>${escapeHtml(footerText)}</p>` : "", content.text(email) ? `<p>${footerContact}</p>` : "", content.text(location) ? `<p>${escapeHtml(location)}</p>` : ""].filter(Boolean).join("");
    const navigation = renderNavigation({ ...model, navigation: { ...(model.navigation || {}), items: navigationItems } });
    const footerNavigation = navigationItems.length
      ? `<nav class="simple-footer-nav" aria-label="Footer navigation">${renderNavigation({ ...model, navigation: { ...(model.navigation || {}), items: navigationItems.map(item => ({ ...item, active: text(item.id) === activeId })) } })}</nav>`
      : "";
    const renderedFooter = footerMarkup + footerNavigation;
    return {
      html: `<div class=\"yb-simple simple-site\"><header class=\"simple-header\"><div class=\"simple-header-inner\">${brand}${navigation ? `<button class=\"simple-menu\" type=\"button\" data-simple-menu aria-expanded=\"false\" aria-label=\"Open navigation\">Menu</button><nav class=\"simple-nav\" data-simple-nav aria-label=\"Main navigation\">${renderNavigation({ ...model, navigation: { ...(model.navigation || {}), items: navigationItems.map(item => ({ ...item, active: text(item.id) === activeId })) } })}</nav>` : ""}</div></header><main class=\"simple-main\">${pageMarkup}</main>${renderedFooter ? `<footer class=\"simple-footer\" id=\"contact\">${renderedFooter}</footer>` : ""}</div>`,
      css,
      javascript
    };
  }

  return Object.freeze({ renderTemplate, escapeHtml, safeUrl });
});
