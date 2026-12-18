(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderRealEstateTemplate = api;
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
      return `<a href="#real-estate-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }
  function listings(data, email) {
    return publicContent.validItems(data.properties, ["title", "description", "location", "price", "image"]).map(property => `<article class="real-estate-listing">
      ${image(property, property.title)}
      <div class="real-estate-listing-info">${publicContent.text(property.location) ? `<span class="real-estate-listing-location">${esc(property.location)}</span>` : ""}
      ${publicContent.text(property.title) ? `<h3>${esc(property.title)}</h3>` : ""}${publicContent.text(property.description) ? `<p>${esc(property.description)}</p>` : ""}<div class="real-estate-listing-bottom">
      ${publicContent.text(property.price) ? `<strong>${esc(property.price)}</strong>` : ""}
      ${email ? `<a href="mailto:${esc(email)}?subject=${encodeURIComponent("Property enquiry: " + text(property.title))}">Enquire</a>` : ""}
      </div></div></article>`).join("");
  }
  function agents(data) {
    return publicContent.validItems(data.agents, ["name", "role", "phone", "image"]).map(agent => `<article class="real-estate-agent">
      ${image(agent, agent.name)}<div>${publicContent.text(agent.name) ? `<h3>${esc(agent.name)}</h3>` : ""}${publicContent.text(agent.role) ? `<p>${esc(agent.role)}</p>` : ""}
      ${publicContent.text(agent.phone) ? `<a href="tel:${esc(agent.phone)}">${esc(agent.phone)}</a>` : ""}</div></article>`).join("");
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
      return `<section class="real-estate-story${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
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
      const data = publicContent.pageTemplateData(page, "real-estate", model, active);
      const properties = listings(data, email);
      const team = agents(data);
      const about = publicContent.text(page.about);
      const heroVisible = publicContent.heroHasContent(hero);
      const heroImage = image(hero.image, hero.title);
      const heroCopy = [
        publicContent.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        publicContent.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        publicContent.text(hero.button) ? `<a class="real-estate-button" href="#real-estate-contact">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const stories = customSections(page);
      if (!heroVisible && !about && !properties && !team && !stories) return "";
      return `<article class="real-estate-page${current ? " is-active" : ""}" id="real-estate-page-${esc(page.id)}" data-page-content="${esc(page.id)}">
        ${heroVisible ? `<section class="real-estate-hero${heroImage && !heroCopy ? " image-only" : ""}">${heroCopy ? `<div class="real-estate-hero-copy">${heroCopy}</div>` : ""}${heroImage}</section>` : ""}
        ${about ? `<section class="real-estate-story"><div><h2>About</h2><p>${esc(about)}</p></div></section>` : ""}
        ${properties ? `<section class="real-estate-properties"><header><span class="real-estate-kicker">Find your place</span><h2>Featured properties</h2></header>
          <div class="real-estate-listings">${properties}</div></section>` : ""}
        ${team ? `<section class="real-estate-team"><span class="real-estate-kicker">Local knowledge, personal service</span><h2>Meet the agents</h2>
          <div class="real-estate-agent-list">${team}</div></section>` : ""}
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
      ? `<nav class="real-estate-footer-nav" aria-label="Footer navigation">${nav(visibleModel, active)}</nav>` : "";
    const footerMarkup = [footer, footerNavigation].filter(Boolean).join("");
    const activeVisible = content.includes(`data-page-content="${active}"`);
    return {
      html: `<div class="yb-real-estate real-estate-site"><header class="real-estate-header">
        ${activeVisible ? `<a class="real-estate-brand" href="#real-estate-page-${esc(active)}">` : `<span class="real-estate-brand">`}<span class="real-estate-mark" aria-hidden="true">R</span>
        <span>${publicContent.text(site.name) ? esc(site.name) : ""}${location ? `<small>${esc(location)}</small>` : ""}</span>${activeVisible ? `</a>` : `</span>`}
        ${visibleItems.length ? `<button class="real-estate-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button><nav class="real-estate-nav" aria-label="Main navigation">${nav(visibleModel, active)}</nav>` : ""}</header>
        <main>${content}</main>
        ${footerMarkup ? `<footer class="real-estate-footer" id="real-estate-contact">${footerMarkup}</footer>` : ""}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
