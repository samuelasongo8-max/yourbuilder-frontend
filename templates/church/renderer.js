(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderChurchTemplate = api;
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
      return `<a href="#church-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }
  function cards(entries, titleKey, copyKey, type) {
    return publicContent.validItems(entries, [titleKey, copyKey, "image"]).map(entry => `<article class="church-card church-${type}">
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
      return `<section class="church-story${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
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
      const data = publicContent.pageTemplateData(page, "church", model, active);
      const ministries = cards(data.ministries, "name", "description", "ministry");
      const leaders = cards(data.leadership, "name", "role", "leader");
      const events = cards(data.events, "title", "text", "event");
      const times = publicContent.validItems(data.serviceTimes, ["day", "time", "location"]);
      const about = publicContent.text(page.about);
      const heroVisible = publicContent.heroHasContent(hero);
      const heroImage = image(hero.image, hero.title);
      const heroCopy = [
        publicContent.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        publicContent.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        publicContent.text(hero.button) ? `<a class="church-button" href="#church-contact">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const stories = customSections(page);
      if (!heroVisible && !about && !ministries && !leaders && !events && !times.length && !stories) return "";
      return `<article class="church-page${current ? " is-active" : ""}" id="church-page-${esc(page.id)}" data-page-content="${esc(page.id)}">
        ${heroVisible ? `<section class="church-hero${heroImage && !heroCopy ? " image-only" : ""}">${heroCopy ? `<div class="church-hero-copy">${heroCopy}</div>` : ""}${heroImage}</section>` : ""}
        ${about ? `<section class="church-welcome"><span class="church-kicker">About</span><p>${esc(about)}</p></section>` : ""}
        ${ministries ? `<section class="church-ministries"><header><span class="church-kicker">Grow together</span><h2>Ministries</h2></header><div class="church-ministry-list">${ministries}</div></section>` : ""}
        ${times.length ? `<section class="church-times"><div><span class="church-kicker">Gather with us</span><h2>Service times</h2></div><ul>${times.map(item => `<li>${publicContent.text(item.day) ? `<strong>${esc(item.day)}</strong>` : ""}${publicContent.text(item.time) ? `<span>${esc(item.time)}</span>` : ""}${publicContent.text(item.location) ? `<small>${esc(item.location)}</small>` : ""}</li>`).join("")}</ul></section>` : ""}
        ${leaders ? `<section class="church-leadership"><span class="church-kicker">Serving our community</span><h2>Leadership</h2><div class="church-people">${leaders}</div></section>` : ""}
        ${events ? `<section class="church-events"><span class="church-kicker">Life together</span><h2>Events</h2><div class="church-event-grid">${events}</div></section>` : ""}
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
      ? `<nav class="church-footer-nav" aria-label="Footer navigation">${nav(visibleModel, active)}</nav>` : "";
    const footerMarkup = [footer, footerNavigation].filter(Boolean).join("");
    const activeVisible = content.includes(`data-page-content="${active}"`);
    const brand = `<span class="church-mark" aria-hidden="true">+</span><span>${publicContent.text(site.name) ? esc(site.name) : ""}${location ? `<small>${esc(location)}</small>` : ""}</span>`;
    return {
      html: `<div class="yb-church church-site"><header class="church-header">${activeVisible ? `<a class="church-brand" href="#church-page-${esc(active)}">${brand}</a>` : `<span class="church-brand">${brand}</span>`}
        ${visibleItems.length ? `<button class="church-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button><nav class="church-nav" aria-label="Main navigation">${nav(visibleModel, active)}</nav>` : ""}</header>
        <main>${content}</main>
        ${footerMarkup ? `<footer class="church-footer" id="church-contact">${footerMarkup}</footer>` : ""}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
