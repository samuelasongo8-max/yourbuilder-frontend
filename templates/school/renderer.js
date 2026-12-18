(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderSchoolTemplate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const publicContent = typeof require === "function" ? require("../public-content.js") : globalThis.YourBuilderPublicContent;
  const text = value => value == null ? "" : String(value);
  const esc = value => text(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[char]));
  const list = value => Array.isArray(value) ? value : [];
  function image(item, alt) {
    const url = item && (item.url || item.image && item.image.url);
    return url && /^(https?:|blob:)/i.test(String(url))
      ? `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">` : "";
  }
  function nav(model, active) {
    return list(model.navigation && model.navigation.items).map(item => {
      const id = text(item.id);
      return `<a href="#school-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }
  function cards(entries, titleKey, copyKey, className) {
    return publicContent.validItems(entries, [titleKey, copyKey, "image"]).map(entry => `<article class="school-card school-${className}">
      ${image(entry, entry[titleKey])}<div>${publicContent.text(entry[titleKey]) ? `<h3>${esc(entry[titleKey])}</h3>` : ""}${publicContent.text(entry[copyKey]) ? `<p>${esc(entry[copyKey])}</p>` : ""}</div></article>`).join("");
  }
  function customSections(page) {
    let imageTextIndex = 0;
    return list(page.sections).filter(publicContent.sectionHasContent).map(section => {
      const photo = image(section.image, section.title);
      const copy = `${publicContent.text(section.title) ? `<h2>${esc(section.title)}</h2>` : ""}${publicContent.text(section.text) ? `<p>${esc(section.text)}</p>` : ""}`;
      const hasImageText = Boolean(photo && copy);
      const reversed = hasImageText && imageTextIndex % 2 === 1;
      if (hasImageText) imageTextIndex++;
      const copyMarkup = copy ? `<div>${copy}</div>` : "";
      return `<section class="school-story${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
    }).join("");
  }
  async function renderTemplate(input, options) {
    const model = input && typeof input === "object" ? input : {};
    const site = model.site || {};
    const pages = list(model.navigation && model.navigation.pages);
    const active = text(model.navigation && model.navigation.activePageId);
    const email = text(model.footer && model.footer.email || site.contact && site.contact.email);
    const content = pages.map(page => {
      const hero = page.hero || {}, current = text(page.id) === active;
      const data = publicContent.pageTemplateData(page, "school", model, active);
      const programmes = cards(data.programmes, "title", "description", "programme");
      const facilities = cards(data.facilities, "name", "description", "facility");
      const staff = cards(data.staff, "name", "role", "staff");
      const notices = cards(data.announcements, "title", "text", "notice");
      const about = publicContent.text(page.about);
      const heroVisible = publicContent.heroHasContent(hero);
      const heroImage = image(hero.image, hero.title);
      const heroCopy = [
        publicContent.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        publicContent.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        publicContent.text(hero.button) ? `<a class="school-button" href="#school-contact">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const stories = customSections(page);
      if (!heroVisible && !about && !programmes && !facilities && !staff && !notices && !stories) return "";
      return `<article class="school-page${current ? " is-active" : ""}" id="school-page-${esc(page.id)}" data-page-content="${esc(page.id)}">
        ${heroVisible ? `<section class="school-hero${heroImage && !heroCopy ? " image-only" : ""}">${heroCopy ? `<div class="school-hero-copy">${heroCopy}</div>` : ""}${heroImage}</section>` : ""}
        ${about ? `<section class="school-story school-about"><div><h2>About</h2><p>${esc(about)}</p></div></section>` : ""}
        ${programmes ? `<section class="school-programmes"><header><span class="school-kicker">Learning pathways</span><h2>Programmes</h2></header><div class="school-grid">${programmes}</div></section>` : ""}
        ${facilities ? `<section class="school-facilities"><header><span class="school-kicker">Campus life</span><h2>Facilities</h2></header><div class="school-grid">${facilities}</div></section>` : ""}
        ${staff ? `<section class="school-people"><header><span class="school-kicker">Meet the community</span><h2>Our staff</h2></header><div class="school-grid">${staff}</div></section>` : ""}
        ${notices ? `<section class="school-notices"><span class="school-kicker">From the school</span><h2>Announcements</h2><div class="school-notice-list">${notices}</div></section>` : ""}
        ${stories}
      </article>`;
    }).join("");
    const contact = email && publicContent.text(email) ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : "";
    const location = publicContent.siteText(site.location, site);
    const footerText = publicContent.text(model.footer && model.footer.text);
    const footer = [publicContent.text(site.name) ? `<h2>${esc(site.name)}</h2>` : "", contact, location ? `<p>${esc(location)}</p>` : "", footerText ? `<p>${esc(footerText)}</p>` : ""].filter(Boolean).join("");
    const visibleItems = publicContent.visibleNavigationItems(model.navigation && model.navigation.items, content);
    const visibleModel = { ...model, navigation: { ...(model.navigation || {}), items: visibleItems } };
    const footerNavigation = visibleItems.length
      ? `<nav class="school-footer-nav" aria-label="Footer navigation">${nav(visibleModel, active)}</nav>` : "";
    const footerMarkup = [footer, footerNavigation].filter(Boolean).join("");
    const activeVisible = content.includes(`data-page-content="${active}"`);
    return {
      html: `<div class="yb-school school-site">${location ? `<div class="school-topline">${esc(location)}</div>` : ""}
        <header class="school-header">${activeVisible ? `<a class="school-brand" href="#school-page-${esc(active)}">` : `<span class="school-brand">`}<span class="school-crest" aria-hidden="true">${esc((site.name || "S").slice(0, 1))}</span>
        <span>${publicContent.text(site.name) ? esc(site.name) : ""}${publicContent.text(site.tagline) ? `<small>${esc(site.tagline)}</small>` : ""}</span>${activeVisible ? `</a>` : `</span>`}
        ${visibleItems.length ? `<button class="school-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button><nav class="school-nav" aria-label="Main navigation">${nav(visibleModel, active)}</nav>` : ""}</header>
        <main>${content}</main>
        ${footerMarkup ? `<footer class="school-footer" id="school-contact">${footerMarkup}</footer>` : ""}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
