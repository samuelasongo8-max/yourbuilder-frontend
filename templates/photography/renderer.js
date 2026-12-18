(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderPhotographyTemplate = api;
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
      return `<a href="#photography-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }
  function gallery(data) {
    const photos = publicContent.validItems(data.gallery, ["image"]);
    if (!photos.length) return "";
    const categories = [...new Set(photos.map(photo => text(photo.category).trim()).filter(Boolean))];
    const filters = categories.length > 1 ? `<div class="photography-filters" aria-label="Filter photographs">
      <button type="button" data-category-filter="all" aria-pressed="true">All work</button>
      ${categories.map(category => `<button type="button" data-category-filter="${esc(category)}" aria-pressed="false">${esc(category)}</button>`).join("")}
    </div>` : "";
    return `<section class="photography-gallery"><header><span class="photography-kicker">A selection of moments</span><h2>Photographs</h2></header>
      ${filters}<div class="photography-grid">${photos.map((photo, index) => {
        const category = text(photo.category);
        return `<figure class="photography-frame${index % 4 === 1 ? " photography-frame-tall" : ""}" data-gallery-category="${esc(category)}">
          ${image(photo, photo.title)}
          ${publicContent.text(photo.title) || publicContent.text(photo.description) ? `<figcaption>${publicContent.text(photo.title) ? `<strong>${esc(photo.title)}</strong>` : ""}${publicContent.text(photo.description) ? `<span>${esc(photo.description)}</span>` : ""}</figcaption>` : ""}
        </figure>`;
      }).join("")}</div></section>`;
  }
  function services(data) {
    const entries = publicContent.validItems(data.services, ["name", "description", "price"]);
    return entries.length ? `<section class="photography-services"><span class="photography-kicker">Working together</span><h2>Photography services</h2>
      <div class="photography-service-list">${entries.map(item => `<article><div>${publicContent.text(item.name) ? `<h3>${esc(item.name)}</h3>` : ""}${publicContent.text(item.description) ? `<p>${esc(item.description)}</p>` : ""}</div>
      ${publicContent.text(item.price) ? `<strong>${esc(item.price)}</strong>` : ""}</article>`).join("")}</div></section>` : "";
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
      return `<section class="photography-note${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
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
      const data = publicContent.pageTemplateData(page, "photography", model, active);
      const heroVisible = publicContent.heroHasContent(hero);
      const heroImage = image(hero.image, hero.title);
      const heroCopy = [
        publicContent.text(data.professionalTitle) ? `<span class="photography-kicker">${esc(data.professionalTitle)}</span>` : "",
        publicContent.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        publicContent.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        publicContent.text(hero.button) ? `<a class="photography-button" href="#photography-contact">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const galleryMarkup = gallery(data);
      const servicesMarkup = services(data);
      const about = publicContent.text(page.about);
      const notes = customSections(page);
      if (!heroVisible && !galleryMarkup && !servicesMarkup && !about && !notes) return "";
      return `<article class="photography-page${current ? " is-active" : ""}" id="photography-page-${esc(page.id)}" data-page-content="${esc(page.id)}">
        ${heroVisible ? `<section class="photography-hero${heroImage && !heroCopy ? " image-only" : ""}">${heroCopy ? `<div class="photography-hero-copy">${heroCopy}</div>` : ""}${heroImage}</section>` : ""}
        ${galleryMarkup}${servicesMarkup}
        ${about ? `<section class="photography-about"><span class="photography-kicker">About</span><p>${esc(about)}</p></section>` : ""}
        ${notes}
      </article>`;
    }).join("");
    const contact = email && publicContent.text(email) ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : "";
    const location = publicContent.siteText(site.location, site);
    const footer = [publicContent.text(site.name) ? `<h2>${esc(site.name)}</h2>` : "", contact, location ? `<p>${esc(location)}</p>` : ""].filter(Boolean).join("");
    const visibleItems = publicContent.visibleNavigationItems(model.navigation && model.navigation.items, content);
    const visibleModel = { ...model, navigation: { ...(model.navigation || {}), items: visibleItems } };
    const footerNavigation = visibleItems.length
      ? `<nav class="photography-footer-nav" aria-label="Footer navigation">${nav(visibleModel, active)}</nav>` : "";
    const footerMarkup = [footer, footerNavigation].filter(Boolean).join("");
    const activeVisible = content.includes(`data-page-content="${active}"`);
    return {
      html: `<div class="yb-photography photography-site"><header class="photography-header">
        ${activeVisible ? `<a class="photography-brand" href="#photography-page-${esc(active)}">${publicContent.text(site.name) ? esc(site.name) : ""}</a>` : `<span class="photography-brand">${publicContent.text(site.name) ? esc(site.name) : ""}</span>`}
        ${visibleItems.length ? `<button class="photography-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button><nav class="photography-nav" aria-label="Main navigation">${nav(visibleModel, active)}</nav>` : ""}</header>
        <main>${content}</main>
        ${footerMarkup ? `<footer class="photography-footer" id="photography-contact">${footerMarkup}</footer>` : ""}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
