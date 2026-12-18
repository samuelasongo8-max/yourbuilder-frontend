(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderNonprofitFreeTemplate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const content = typeof require === "function" ? require("../../public-content.js") : globalThis.YourBuilderPublicContent;
  const value = input => input == null ? "" : String(input);
  const esc = input => value(input).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[char]));
  const list = input => Array.isArray(input) ? input : [];

  function safeImageUrl(input) {
    const raw = value(input).trim();
    if (!/^(https?:|blob:)/i.test(raw)) return "";
    try {
      const url = new URL(raw);
      return ["http:", "https:", "blob:"].includes(url.protocol) ? raw : "";
    } catch (_) {
      return "";
    }
  }

  function safeActionUrl(input) {
    const raw = value(input).trim();
    if (/^#[A-Za-z][A-Za-z0-9_-]*$/.test(raw)) return raw;
    try {
      const url = new URL(raw);
      return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? raw : "";
    } catch (_) {
      return "";
    }
  }

  function safeWebsiteUrl(input) {
    const raw = value(input).trim();
    try {
      const url = new URL(raw);
      return ["http:", "https:"].includes(url.protocol) ? raw : "";
    } catch (_) {
      return "";
    }
  }

  function image(item, alt) {
    const url = safeImageUrl(item && (item.url || item.image && item.image.url));
    if (!url) return "";
    return `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">`;
  }

  function pageLinks(model, active) {
    return list(model.navigation && model.navigation.items).map(item => {
      const id = value(item.id);
      return `<a href="#nonprofit-page-${esc(id)}" data-page="${esc(id)}"${id === active ? ' aria-current="page"' : ""}>${esc(item.name)}</a>`;
    }).join("");
  }

  function nav(model, active, donationUrl) {
    const donateHref = safeActionUrl(donationUrl);
    return `<nav class="nonprofit-nav" aria-label="Main navigation">${pageLinks(model, active)}
      ${donateHref ? `<a class="nonprofit-donate" href="${esc(donateHref)}">DONATE</a>` : ""}</nav>`;
  }

  function cards(items, titleKey, textKey, kind) {
    return content.validItems(items, [titleKey, textKey, "image"]).map(item => `<article class="nonprofit-card nonprofit-${kind}">
      ${image(item, item[titleKey])}<div class="nonprofit-card-copy">
      ${content.text(item[titleKey]) ? `<h3>${esc(item[titleKey])}</h3>` : ""}${content.text(item[textKey]) ? `<p>${esc(item[textKey])}</p>` : ""}</div></article>`).join("");
  }

  function customSections(page) {
    let imageTextIndex = 0;
    return list(page.sections).filter(content.sectionHasContent).map(section => {
      const photo = image(section.image, section.title);
      const copy = `${content.text(section.title) ? `<h2>${esc(section.title)}</h2>` : ""}${content.text(section.text) ? `<p>${esc(section.text)}</p>` : ""}`;
      const hasImageText = Boolean(photo && copy);
      const reversed = hasImageText && imageTextIndex % 2 === 1;
      if (hasImageText) imageTextIndex++;
      const copyMarkup = copy ? `<div>${copy}</div>` : "";
      return `<section class="nonprofit-story${photo && !copy ? " image-only" : ""}${hasImageText ? " image-text" : ""}${reversed ? " is-reversed" : ""}">${reversed ? `${copyMarkup}${photo}` : `${photo}${copyMarkup}`}</section>`;
    });
  }

  function partnerCards(partners) {
    return partners.map(partner => {
      const name = value(partner.name);
      const imageUrl = safeImageUrl(partner.image && partner.image.url);
      const logo = imageUrl
        ? `<img data-partner-image src="${esc(imageUrl)}" alt="${esc(name)} logo" loading="lazy"><span class="nonprofit-partner-fallback" hidden>${esc(name)}</span>`
        : `<span class="nonprofit-partner-fallback">${esc(name)}</span>`;
      const href = safeWebsiteUrl(partner.link);
      const content = `<span class="nonprofit-partner-logo">${logo}</span>`;
      return `<article class="nonprofit-partner">${href
        ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(name)} website">${content}</a>`
        : content}</article>`;
    }).join("");
  }

  function partnerSection(partners, homeCount) {
    if (!partners.length) return "";
    return `<section class="nonprofit-partners" aria-labelledby="nonprofit-partners-heading">
      <h2 id="nonprofit-partners-heading">Meet our partners</h2><span class="nonprofit-partners-rule" aria-hidden="true"></span>
      <div class="nonprofit-partner-grid">${partnerCards(partners.slice(0, homeCount))}</div>
      <a class="nonprofit-partners-more" href="#nonprofit-page-partners-directory" data-page="partners-directory">View more partners</a>
    </section>`;
  }

  function statsSection(section) {
    if (section && section.enabled === false) return "";
    const stats = list(section && section.stats)
      .filter(stat => stat && Number.isSafeInteger(stat.value) && stat.value >= 0 && value(stat.label).trim());
    if (!stats.length) return "";
    const heading = content.text(section && section.heading);
    return `<section class="nonprofit-stats" aria-labelledby="nonprofit-stats-heading" data-stats-section>
      ${heading ? `<h2 id="nonprofit-stats-heading">${esc(heading)}</h2>` : ""}
      <div class="nonprofit-stats-grid">${stats.map(stat => `<article class="nonprofit-stat">
        <span class="nonprofit-stat-value" data-stat-count data-stat-target="${stat.value}" aria-label="${stat.value.toLocaleString("en-US")}">0</span>
        <p>${esc(stat.label)}</p>
      </article>`).join("")}</div>
    </section>`;
  }

  async function renderTemplate(input, options) {
    const model = input && typeof input === "object" ? input : {};
    const site = model.site || {};
    const pages = list(model.navigation && model.navigation.pages);
    const active = value(model.navigation && model.navigation.activePageId);
    const email = value(model.footer && model.footer.email || site.contact && site.contact.email);
    const homePage = pages.find(page => value(page.id) === "home")
      || pages.find(page => value(page.name).trim().toLowerCase() === "home")
      || pages[0];
    const homeData = content.pageTemplateData(homePage, "nonprofit", model, active);
    const donationUrl = homeData.donationUrl;
    const logoUrl = safeImageUrl(site.logoImage && site.logoImage.url) || safeImageUrl(site.logo);
    const partners = list(homeData.partners)
      .filter(partner => partner && partner.visible !== false && value(partner.name).trim())
      .map((partner, index) => ({ partner, index }))
      .sort((a, b) => {
        const orderA = Number.isSafeInteger(Number(a.partner.order)) ? Number(a.partner.order) : a.index;
        const orderB = Number.isSafeInteger(Number(b.partner.order)) ? Number(b.partner.order) : b.index;
        return orderA - orderB || a.index - b.index;
      })
      .map(entry => entry.partner);
    const partnersEnabled = homeData.partnersEnabled !== false;
    const homeCountValue = Number(homeData.partnersHomeCount);
    const partnersHomeCount = Number.isSafeInteger(homeCountValue) && homeCountValue > 0
      ? homeCountValue : 4;
    const homePageId = pages.some(page => value(page.id) === "home")
      ? "home"
      : (pages.find(page => value(page.name).trim().toLowerCase() === "home") || pages[0] || {}).id;
    const pageMarkup = pages.map(page => {
      const hero = page.hero || {};
      const current = value(page.id) === active;
      const isHome = value(page.id) === value(homePageId);
      const data = content.pageTemplateData(page, "nonprofit", model, active);
      const heroImageUrl = safeImageUrl(hero.image && hero.image.url);
      const heroImageStyle = heroImageUrl
        ? ` style="--nonprofit-hero-image:url('${esc(heroImageUrl)}')"`
        : "";
      const heroAction = safeActionUrl(data.donationUrl) || "#nonprofit-contact";
      const heroCopy = [
        content.text(hero.title) ? `<h1>${esc(hero.title)}</h1>` : "",
        content.text(hero.text) ? `<p>${esc(hero.text)}</p>` : "",
        content.text(hero.button) ? `<a class="nonprofit-cta" href="${esc(heroAction)}">${esc(hero.button)}</a>` : ""
      ].filter(Boolean).join("");
      const sections = [
        content.heroHasContent(hero) ? `<section class="nonprofit-hero${heroImageUrl && !heroCopy ? " image-only" : ""}"${heroImageStyle}>${heroCopy ? `<div class="nonprofit-hero-copy">${heroCopy}</div>` : ""}</section>` : "",
        content.text(page.about) ? `<section class="nonprofit-story"><div><h2>About</h2><p>${esc(page.about)}</p></div></section>` : "",
        (data.mission || data.vision) ? `<section class="nonprofit-purpose" id="who-we-are">
          ${data.mission ? `<article id="why-water"><span>Our purpose</span><h2>Mission</h2><p>${esc(data.mission)}</p></article>` : ""}
          ${data.vision ? `<article><span>Our direction</span><h2>Vision</h2><p>${esc(data.vision)}</p></article>` : ""}
        </section>` : "",
        cards(data.programmes, "title", "description", "programme") ? `<section class="nonprofit-programmes" id="what-we-do"><p class="nonprofit-kicker">How we serve</p><h2>Programmes</h2><div class="nonprofit-grid">${cards(data.programmes, "title", "description", "programme")}</div></section>` : "",
        cards(data.team, "name", "role", "person") ? `<section class="nonprofit-team" id="team"><p class="nonprofit-kicker">The people behind the work</p><h2>Our team</h2><div class="nonprofit-grid">${cards(data.team, "name", "role", "person")}</div></section>` : "",
        ...customSections(page)
      ].filter(Boolean);
      if (isHome) {
        const purposeIndex = sections.findIndex(section => section.includes('class="nonprofit-purpose"'));
        const statsIndex = purposeIndex >= 0 ? purposeIndex + 1 : Math.min(2, sections.length);
        sections.splice(statsIndex, 0, statsSection(data.statsSection));
      }
      if (isHome && partnersEnabled) sections.push(partnerSection(partners, partnersHomeCount));
      const renderedSections = sections.filter(Boolean);
      return renderedSections.length ? `<article class="nonprofit-page${current ? " is-active" : ""}" data-page-content="${esc(page.id)}">
        ${renderedSections.join("\n")}
      </article>` : "";
    }).join("");
    const partnersPage = partnersEnabled && partners.length
      ? `<article class="nonprofit-page" data-page-content="partners-directory">
        <section class="nonprofit-partners nonprofit-partners-directory" aria-labelledby="nonprofit-partners-directory-heading">
          <h1 id="nonprofit-partners-directory-heading">Meet our partners</h1><span class="nonprofit-partners-rule" aria-hidden="true"></span>
          <div class="nonprofit-partner-grid">${partnerCards(partners)}</div>
        </section></article>`
      : "";
    const visibleItems = list(model.navigation && model.navigation.items).filter(item =>
      pageMarkup.includes(`data-page-content="${esc(item.id)}"`)
    );
    const visibleModel = { ...model, navigation: { ...(model.navigation || {}), items: visibleItems } };
    const activeVisible = pageMarkup.includes(`data-page-content="${esc(active)}"`);
    const contact = email && content.text(email) ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : "";
    const copyright = content.text(model.footer && model.footer.text);
    const organizationName = content.text(site.name);
    const brand = logoUrl
      ? `<img src="${esc(logoUrl)}" alt="${esc(organizationName)} logo">`
      : organizationName ? `<span>${esc(organizationName)}</span>` : "";
    const navigationBrand = `${logoUrl
      ? `<img src="${esc(logoUrl)}" alt="" aria-hidden="true">`
      : ""}${organizationName ? `<span class="nonprofit-brand-name">${esc(organizationName)}</span>` : ""}`;
    const footerBrand = Boolean(brand || copyright);
    const footerLinks = pageLinks(visibleModel, active);
    const location = content.siteText(site.location, site);
    const footerContact = contact || location;
    const footer = footerBrand || footerLinks || footerContact ? `<footer class="nonprofit-footer" id="nonprofit-contact">
          ${footerBrand ? `<div class="nonprofit-footer-branding">${brand ? activeVisible ? `<a class="nonprofit-footer-logo" href="#nonprofit-page-${esc(active)}">${brand}</a>` : `<span class="nonprofit-footer-logo">${brand}</span>` : ""}${copyright ? `<p class="nonprofit-footer-copyright">${esc(copyright)}</p>` : ""}</div>` : ""}
          ${footerLinks ? `<div class="nonprofit-footer-explore"><h2>QUICK LINKS</h2><nav class="nonprofit-footer-nav" aria-label="Footer navigation">${footerLinks}</nav></div>` : ""}
          ${footerContact ? `<div class="nonprofit-footer-contact">${contact ? `<h2>Contact</h2>${contact}` : ""}${location ? `<p>${esc(location)}</p>` : ""}</div>` : ""}
        </footer>` : "";
    return {
      html: `<div class="yb-nonprofit nonprofit-site"><header class="nonprofit-header"><div class="nonprofit-header-inner">
        ${navigationBrand ? activeVisible ? `<a class="nonprofit-brand" href="#nonprofit-page-${esc(active)}">${navigationBrand}</a>` : `<span class="nonprofit-brand">${navigationBrand}</span>` : ""}
        ${visibleItems.length ? `<button class="nonprofit-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button>${nav(visibleModel, active, donationUrl)}` : ""}
        </div></header>
        <main>${pageMarkup}${partnersPage}</main>${footer}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
