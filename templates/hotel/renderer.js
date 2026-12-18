(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderHotelTemplate = api;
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
      return `<a href="#hotel-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }
  function roomCards(data) {
    return publicContent.validItems(data.rooms, ["name", "description", "price", "image"]).map(room => `<article class="hotel-room">
      ${image(room, room.name)}<div class="hotel-room-copy">${publicContent.text(room.name) ? `<h3>${esc(room.name)}</h3>` : ""}
      ${publicContent.text(room.description) ? `<p>${esc(room.description)}</p>` : ""}${publicContent.text(room.price) ? `<strong>${esc(room.price)}</strong>` : ""}</div></article>`).join("");
  }
  function gallery(data) {
    return publicContent.validItems(data.gallery, ["title", "image"]).map(photo => `<figure class="hotel-photo">
      ${image(photo, photo.title)}${photo.title ? `<figcaption>${esc(photo.title)}</figcaption>` : ""}</figure>`).join("");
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
      return `<section class="hotel-story${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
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
      const data = publicContent.pageTemplateData(page, "hotel", model, active);
      const rooms = roomCards(data);
      const amenities = publicContent.validItems(data.amenities, ["name", "description"]);
      const photos = gallery(data);
      const about = publicContent.text(page.about);
      const heroVisible = publicContent.heroHasContent(hero);
      const heroImage = image(hero.image, hero.title);
      const heroCopy = [
        publicContent.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        publicContent.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        publicContent.text(hero.button) ? `<a class="hotel-button" href="#hotel-contact">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const stories = customSections(page);
      if (!heroVisible && !about && !rooms && !amenities.length && !photos && !stories) return "";
      return `<article class="hotel-page${current ? " is-active" : ""}" id="hotel-page-${esc(page.id)}" data-page-content="${esc(page.id)}">
        ${heroVisible ? `<section class="hotel-hero${heroImage && !heroCopy ? " image-only" : ""}">${heroCopy ? `<div class="hotel-hero-copy">${heroCopy}</div>` : ""}${heroImage}</section>` : ""}
        ${about ? `<section class="hotel-intro"><span class="hotel-kicker">About</span><p>${esc(about)}</p></section>` : ""}
        ${rooms ? `<section class="hotel-rooms"><header><span class="hotel-kicker">Rest well</span><h2>Rooms &amp; suites</h2></header><div class="hotel-room-grid">${rooms}</div></section>` : ""}
        ${amenities.length ? `<section class="hotel-amenities"><span class="hotel-kicker">The details</span><h2>Amenities</h2><ul>${amenities.map(item => `<li>${publicContent.text(item.name) ? `<strong>${esc(item.name)}</strong>` : ""}${publicContent.text(item.description) ? `<span>${esc(item.description)}</span>` : ""}</li>`).join("")}</ul></section>` : ""}
        ${photos ? `<section class="hotel-gallery"><header><span class="hotel-kicker">Explore the property</span><h2>Gallery</h2></header><div class="hotel-gallery-grid">${photos}</div></section>` : ""}
        ${stories}
      </article>`;
    }).join("");
    const contact = email && publicContent.text(email) ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : "";
    const location = publicContent.siteText(site.location, site);
    const footerText = publicContent.text(model.footer && model.footer.text);
    const footerContent = [publicContent.text(site.name) ? `<h2>${esc(site.name)}</h2>` : "", contact, location ? `<p>${esc(location)}</p>` : "", footerText ? `<p>${esc(footerText)}</p>` : ""].filter(Boolean).join("");
    const visibleItems = publicContent.visibleNavigationItems(model.navigation && model.navigation.items, content);
    const visibleModel = { ...model, navigation: { ...(model.navigation || {}), items: visibleItems } };
    const footerNavigation = visibleItems.length
      ? `<nav class="hotel-footer-nav" aria-label="Footer navigation">${nav(visibleModel, active)}</nav>` : "";
    const footerMarkup = [footerContent, footerNavigation].filter(Boolean).join("");
    const activeVisible = content.includes(`data-page-content="${active}"`);
    const brandName = publicContent.text(site.name);
    const brand = brandName ? activeVisible
      ? `<a class="hotel-brand" href="#hotel-page-${esc(active)}">${esc(brandName)}</a>`
      : `<span class="hotel-brand">${esc(brandName)}</span>` : "";
    return {
      html: `<div class="yb-hotel hotel-site">${location ? `<div class="hotel-utility">${esc(location)}</div>` : ""}
        <header class="hotel-header">${brand}
        ${visibleItems.length ? `<button class="hotel-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button><nav class="hotel-nav" aria-label="Main navigation">${nav(visibleModel, active)}</nav>` : ""}</header>
        <main>${content}</main>
        ${footerMarkup ? `<footer class="hotel-footer" id="hotel-contact">${footerMarkup}</footer>` : ""}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
