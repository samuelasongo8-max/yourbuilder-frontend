(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderRestaurantTemplate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const publicContent = typeof require === "function" ? require("../public-content.js") : globalThis.YourBuilderPublicContent;
  const text = value => value == null ? "" : String(value);
  const esc = value => text(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[char]));
  const items = value => Array.isArray(value) ? value : [];
  function image(item, alt) {
    const url = item && (item.url || item.image && item.image.url);
    return url && /^(https?:|blob:)/i.test(String(url))
      ? `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">` : "";
  }
  function nav(model, active) {
    return items(model.navigation && model.navigation.items).map(item => {
      const id = text(item.id);
      return `<a href="#restaurant-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }
  function menu(data) {
    return items(data.menuCategories).map(category => {
      const dishes = publicContent.validItems(category.items, ["name", "description", "price", "image"]).map(dish => `<li class="restaurant-dish">
        ${image(dish, dish.name)}<div class="restaurant-dish-copy"><h3>${esc(dish.name)}</h3>
        ${dish.description ? `<p>${esc(dish.description)}</p>` : ""}</div>
        ${dish.price ? `<strong>${esc(dish.price)}</strong>` : ""}
      </li>`).join("");
      return dishes ? `<section class="restaurant-menu-category">${publicContent.text(category.name) ? `<h3>${esc(category.name)}</h3>` : ""}<ul>${dishes}</ul></section>` : "";
    }).join("");
  }
  function customSections(page) {
    let imageTextIndex = 0;
    return items(page.sections).filter(publicContent.sectionHasContent).map(section => {
      const photo = image(section.image, section.title);
      const copy = `${publicContent.text(section.title) ? `<h2>${esc(section.title)}</h2>` : ""}${publicContent.text(section.text) ? `<p>${esc(section.text)}</p>` : ""}`;
      const hasImageText = Boolean(photo && copy);
      const reversed = hasImageText && imageTextIndex % 2 === 1;
      if (hasImageText) imageTextIndex++;
      const copyMarkup = copy ? `<div>${copy}</div>` : "";
      return `<section class="restaurant-story${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
    }).join("");
  }
  async function renderTemplate(input, options) {
    const model = input && typeof input === "object" ? input : {};
    const site = model.site || {};
    const pages = items(model.navigation && model.navigation.pages);
    const active = text(model.navigation && model.navigation.activePageId);
    const email = text(model.footer && model.footer.email || site.contact && site.contact.email);
    const content = pages.map(page => {
      const hero = page.hero || {}, current = text(page.id) === active;
      const data = publicContent.pageTemplateData(page, "restaurant", model, active);
      const hours = publicContent.validItems(data.openingHours, ["day", "hours"]).map(row =>
        `<li>${publicContent.text(row.day) ? `<span>${esc(row.day)}</span>` : ""}${publicContent.text(row.hours) ? `<strong>${esc(row.hours)}</strong>` : ""}</li>`).join("");
      const menuMarkup = menu(data);
      const aboutText = publicContent.text(page.about);
      const about = aboutText ? `<section class="restaurant-about"><span class="restaurant-overline">About</span><h2>${esc(aboutText)}</h2></section>` : "";
      const heroVisible = publicContent.heroHasContent(hero);
      const heroImage = image(hero.image, hero.title);
      const heroCopy = [
        publicContent.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        publicContent.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        publicContent.text(hero.button) ? `<a class="restaurant-button" href="#restaurant-contact">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const extras = customSections(page);
      if (!heroVisible && !about && !menuMarkup && !hours && !extras) return "";
      return `<article class="restaurant-page${current ? " is-active" : ""}" id="restaurant-page-${esc(page.id)}" data-page-content="${esc(page.id)}">
        ${heroVisible ? `<section class="restaurant-hero${heroImage && !heroCopy ? " image-only" : ""}">${heroCopy ? `<div class="restaurant-hero-copy">${heroCopy}</div>` : ""}${heroImage}</section>` : ""}
        ${about}
        ${menuMarkup ? `<section class="restaurant-menu"><header><span class="restaurant-overline">Made with care</span><h2>Menu</h2></header><div class="restaurant-menu-columns">${menuMarkup}</div></section>` : ""}
        ${hours ? `<section class="restaurant-hours"><div><span class="restaurant-overline">Plan your visit</span><h2>Opening hours</h2></div><ul>${hours}</ul></section>` : ""}
        ${extras}
      </article>`;
    }).join("");
    const contact = email && publicContent.text(email) ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : "";
    const location = publicContent.siteText(site.location, site);
    const footerText = publicContent.text(model.footer && model.footer.text);
    const footer = [publicContent.text(site.name) ? `<h2>${esc(site.name)}</h2>` : "", footerText ? `<p>${esc(footerText)}</p>` : "", contact, location ? `<p>${esc(location)}</p>` : ""].filter(Boolean).join("");
    const visibleItems = publicContent.visibleNavigationItems(model.navigation && model.navigation.items, content);
    const visibleModel = { ...model, navigation: { ...(model.navigation || {}), items: visibleItems } };
    const footerNavigation = visibleItems.length
      ? `<nav class="restaurant-footer-nav" aria-label="Footer navigation">${nav(visibleModel, active)}</nav>` : "";
    const footerMarkup = [footer, footerNavigation].filter(Boolean).join("");
    const activeVisible = content.includes(`data-page-content="${active}"`);
    const brandName = publicContent.text(site.name);
    const brand = brandName ? activeVisible
      ? `<a class="restaurant-brand" href="#restaurant-page-${esc(active)}">${esc(brandName)}</a>`
      : `<span class="restaurant-brand">${esc(brandName)}</span>` : "";
    return {
      html: `<div class="yb-restaurant restaurant-site">${location ? `<div class="restaurant-ribbon">${esc(location)}</div>` : ""}
        <header class="restaurant-header">${brand}
        ${visibleItems.length ? `<button class="restaurant-menu-toggle" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button><nav class="restaurant-nav" aria-label="Main navigation">${nav(visibleModel, active)}</nav>` : ""}</header>
        <main>${content}</main>
        ${footerMarkup ? `<footer class="restaurant-footer" id="restaurant-contact"><div>${footerMarkup}</div></footer>` : ""}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
