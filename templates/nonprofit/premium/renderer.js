(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderNonprofitPremiumTemplate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const content = typeof require === "function" ? require("../../public-content.js") : globalThis.YourBuilderPublicContent;
  const value = input => input == null ? "" : String(input);
  const esc = input => value(input).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[char]));
  const list = input => Array.isArray(input) ? input : [];

  const defaultIntroHighlights = { show: true, intro: "" };

  function introHighlightsMarkup(homePage) {
    const premiumData = homePage && homePage.templateData && homePage.templateData.nonprofitPremium;
    const saved = premiumData && premiumData.introHighlights;
    const section = saved && typeof saved === "object" ? saved : defaultIntroHighlights;
    if (section.show === false) return "";
    const cards = Array.isArray(section.cards) && section.cards.length
      ? section.cards
      : [1, 2, 3].map(index => section[`card${index}`] || {});
    const visibleCards = cards.filter(card => card && value(card.title).trim()).map(card => {
      const imageUrl = safeImageUrl(card.image && (card.image.url || card.image))
        || safeImageUrl(card.imageKey && (card.imageKey.url || card.imageKey))
        || safeImageUrl(card.imageUrl);
      const imageCredentials = imageUrl && imageUrl.includes("/api/websites/") ? ' crossorigin="use-credentials"' : "";
      const title = value(card.title).trim();
      const paragraph = value(card.paragraph).trim();
      const highlight = value(card.highlight).trim();
      const source = value(card.source).trim();
      return `<article class="nonprofit-intro-card">${imageUrl ? `<img class="nonprofit-intro-photo" src="${esc(imageUrl)}"${imageCredentials} alt="${esc(title)}" loading="lazy">` : ""}${title ? `<h3>${esc(title)}</h3>` : ""}${paragraph ? `<p>${esc(paragraph)}</p>` : ""}${highlight ? `<strong>${esc(highlight)}</strong>` : ""}${source ? `<span>${esc(source)}</span>` : ""}</article>`;
    }).join("");
    const intro = value(section.intro).trim();
    if (!intro && !visibleCards) return "";
    return `<section class="nonprofit-intro-highlights" aria-label="Intro and highlights">${intro ? `<p class="nonprofit-intro-copy">${esc(intro)}</p>` : ""}${visibleCards ? `<div class="nonprofit-intro-grid">${visibleCards}</div>` : ""}</section>`;
  }

  function safeImageUrl(input) {
    const raw = value(input).trim();
    if (/^assets\/[a-z0-9_./-]+$/i.test(raw) || /^\/api\/websites\/[a-f\d]{24}\/media\/[a-f\d]{24}$/i.test(raw)) return raw;
    if (!/^(https?:|blob:)/i.test(raw)) return "";
    try {
      const url = new URL(raw);
      return ["http:", "https:", "blob:"].includes(url.protocol) ? raw : "";
    } catch (_) {
      return "";
    }
  }

  function safeVideoUrl(input) {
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

  function defaultHighlightPage(donationUrl) {
    const fallbackAction = safeActionUrl(donationUrl) || "#nonprofit-contact";
    return {
      customized: false,
      showHeroButton: true,
      heroButtonLabel: "Our Guarantee",
      heading: "Our Community Guarantee",
      intro: "We believe every neighbor deserves transparent support, lasting opportunity, and a clear path forward without financial barriers standing in the way.",
      leadIn: "To be considered, you must:",
      bullets: [
        "Reside within our partner communities or participate in a local outreach program.",
        "Submit a brief community support or scholarship inquiry before the seasonal deadline.",
        "Commit to working alongside a mentor or program coordinator throughout the term."
      ],
      closingText: "Have questions about eligibility or timelines? Reach out to our team for one-on-one guidance.",
      closingLinkText: "Read full program guidelines",
      closingLinkUrl: "#nonprofit-contact",
      photoBand: { imageKey: "", imageUrl: "", alt: "Community members supported by our programs" },
      ctaHeading: "Take the Next Step",
      ctaSubtext: "Connect with our team, support the fund, or start your application today.",
      ctaButtons: [
        { label: "Apply Now", url: "#nonprofit-contact" },
        { label: "Support the Fund", url: fallbackAction },
        { label: "Ask a Question", url: "#nonprofit-contact" }
      ]
    };
  }

  function resolveHighlightData(data) {
    const raw = data && data.highlightPage && typeof data.highlightPage === "object"
      ? data.highlightPage : null;
    if (!raw || raw.customized !== true) {
      return defaultHighlightPage(data && data.donationUrl);
    }
    const photoBand = raw.photoBand && typeof raw.photoBand === "object" ? raw.photoBand : {};
    const imageUrl = safeImageUrl(photoBand.image && photoBand.image.url) || safeImageUrl(photoBand.url);
    return {
      customized: true,
      showHeroButton: raw.showHeroButton !== false,
      heroButtonLabel: value(raw.heroButtonLabel).trim(),
      heading: value(raw.heading).trim(),
      intro: value(raw.intro).trim(),
      leadIn: value(raw.leadIn).trim(),
      bullets: list(raw.bullets).map(item => value(item).trim()).filter(Boolean),
      closingText: value(raw.closingText).trim(),
      closingLinkText: value(raw.closingLinkText).trim(),
      closingLinkUrl: safeActionUrl(raw.closingLinkUrl),
      photoBand: {
        imageKey: value(photoBand.imageKey),
        imageUrl,
        alt: value(photoBand.alt || raw.heading || "Featured program photo").trim()
      },
      ctaHeading: value(raw.ctaHeading).trim(),
      ctaSubtext: value(raw.ctaSubtext).trim(),
      ctaButtons: list(raw.ctaButtons).slice(0, 3).map(button => ({
        label: value(button && button.label).trim(),
        url: safeActionUrl(button && button.url)
      })).filter(button => button.label && button.url)
    };
  }

  function highlightActionAttrs(url) {
    const pageMatch = value(url).match(/^#nonprofit-page-([A-Za-z0-9_-]+)$/);
    const pageAttr = pageMatch ? ` data-page="${esc(pageMatch[1])}"` : "";
    const externalAttr = /^https?:/i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `href="${esc(url)}"${pageAttr}${externalAttr}`;
  }

  function highlightClosingMarkup(highlight) {
    const text = highlight.closingText;
    const linkText = highlight.closingLinkText;
    const linkUrl = highlight.closingLinkUrl;
    const linkHtml = linkText && linkUrl
      ? `<a class="nonprofit-highlight-inline-link" ${highlightActionAttrs(linkUrl)}>${esc(linkText)}</a>`
      : "";
    if (!text && !linkHtml) return "";
    if (text && linkHtml) {
      if (text.includes("{{link}}")) {
        const parts = text.split("{{link}}");
        return `<p class="nonprofit-highlight-closing">${parts.map(esc).join(linkHtml)}</p>`;
      }
      return `<p class="nonprofit-highlight-closing">${esc(text)} ${linkHtml}</p>`;
    }
    if (text) return `<p class="nonprofit-highlight-closing">${esc(text)}</p>`;
    return `<p class="nonprofit-highlight-closing">${linkHtml}</p>`;
  }

  function highlightPageMarkup(highlight, isActive) {
    const closingHtml = highlightClosingMarkup(highlight);
    const hasContentSection = Boolean(
      highlight.heading || highlight.intro || highlight.leadIn || highlight.bullets.length || closingHtml
    );
    const contentSection = hasContentSection
      ? `<section class="nonprofit-highlight-content" aria-labelledby="${highlight.heading ? "nonprofit-highlight-heading" : ""}">
        <div class="nonprofit-highlight-inner">
          ${highlight.heading ? `<h1 id="nonprofit-highlight-heading" class="nonprofit-highlight-heading">${esc(highlight.heading)}</h1>` : ""}
          ${highlight.intro ? `<p class="nonprofit-highlight-intro">${esc(highlight.intro)}</p>` : ""}
          ${highlight.leadIn ? `<p class="nonprofit-highlight-leadin">${esc(highlight.leadIn)}</p>` : ""}
          ${highlight.bullets.length ? `<ul class="nonprofit-highlight-bullets">${highlight.bullets.map(item => `<li>${esc(item)}</li>`).join("")}</ul>` : ""}
          ${closingHtml}
        </div>
      </section>`
      : "";
    const photoUrl = highlight.photoBand && highlight.photoBand.imageUrl;
    const photoCredentials = photoUrl && photoUrl.includes("/api/websites/") ? ' crossorigin="use-credentials"' : "";
    const photoBandSection = photoUrl
      ? `<section class="nonprofit-highlight-photo-band" aria-label="${esc(highlight.heading || "Featured program photo")}">
        <img src="${esc(photoUrl)}"${photoCredentials} alt="${esc(highlight.photoBand.alt)}" loading="lazy">
      </section>`
      : "";
    const hasCtaSection = Boolean(
      highlight.ctaHeading || highlight.ctaSubtext || highlight.ctaButtons.length
    );
    const ctaBandSection = hasCtaSection
      ? `<section class="nonprofit-highlight-cta-band" aria-labelledby="${highlight.ctaHeading ? "nonprofit-highlight-cta-heading" : ""}">
        <div class="nonprofit-highlight-cta-inner">
          ${highlight.ctaHeading ? `<h2 id="nonprofit-highlight-cta-heading" class="nonprofit-highlight-cta-heading">${esc(highlight.ctaHeading)}</h2>` : ""}
          ${highlight.ctaSubtext ? `<p class="nonprofit-highlight-cta-subtext">${esc(highlight.ctaSubtext)}</p>` : ""}
          ${highlight.ctaButtons.length ? `<div class="nonprofit-highlight-cta-buttons">${highlight.ctaButtons.map(button => `<a class="nonprofit-highlight-cta-btn" ${highlightActionAttrs(button.url)}>${esc(button.label)}</a>`).join("")}</div>` : ""}
        </div>
      </section>`
      : "";
    if (!contentSection && !photoBandSection && !ctaBandSection) return "";
    return `<article class="nonprofit-page nonprofit-highlight-page${isActive ? " is-active" : ""}" id="nonprofit-page-highlight" data-page-content="highlight">${contentSection}${photoBandSection}${ctaBandSection}</article>`;
  }

  function homepageVideoHero(page, data, highlight) {
    const settings = data.homepageVideoHero && typeof data.homepageVideoHero === "object"
      ? data.homepageVideoHero : {};
    const hero = page.hero || {};
    const videoUrl = safeVideoUrl(settings.video && settings.video.url);
    const heading = content.text(settings.heading) ? settings.heading : hero.title;
    const paragraph = content.text(settings.paragraph) ? settings.paragraph : hero.text;
    const heroImageUrl = safeImageUrl(hero.image && hero.image.url);
    if (!videoUrl && !content.heroHasContent(hero) && !content.text(heading) && !content.text(paragraph)) return "";
    const videoType = ["video/mp4", "video/webm"].includes(settings.videoType) ? settings.videoType : "video/mp4";
    const background = heroImageUrl ? ` style="--nonprofit-hero-image:url('${esc(heroImageUrl)}')"` : "";
    const action = safeActionUrl(data.donationUrl) || "#nonprofit-contact";
    const primaryCta = content.text(hero.button) ? `<a class="nonprofit-cta" href="${esc(action)}">${esc(hero.button)}</a>` : "";
    const highlightCta = highlight && highlight.showHeroButton !== false && highlight.heroButtonLabel
      ? `<a class="nonprofit-cta nonprofit-cta-highlight" href="#nonprofit-page-highlight" data-page="highlight">${esc(highlight.heroButtonLabel)}</a>`
      : "";
    const actionsMarkup = primaryCta || highlightCta
      ? `<div class="nonprofit-hero-actions">${primaryCta}${highlightCta}</div>`
      : "";
    return `<section class="nonprofit-video-hero${videoUrl ? " has-video" : " is-fallback"}"${background} aria-label="Homepage introduction">
      ${videoUrl ? `<video class="nonprofit-video-hero-media" autoplay muted loop playsinline preload="metadata" crossorigin="use-credentials" aria-hidden="true" tabindex="-1"><source src="${esc(videoUrl)}" type="${videoType}"></video>` : ""}
      <div class="nonprofit-video-hero-overlay" aria-hidden="true"></div>
      <div class="nonprofit-video-hero-copy">${content.text(heading) ? `<h1>${esc(heading)}</h1>` : ""}${content.text(paragraph) ? `<p>${esc(paragraph)}</p>` : ""}${actionsMarkup}</div>
    </section>`;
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

  function nav(model, active, donationUrl, subpages, parentPageId) {
    const donateHref = safeActionUrl(donationUrl);
    const children = list(subpages).filter(item => item && /^subpage-[123]$/.test(value(item.id)) && value(item.name).trim());
    if (typeof globalThis !== "undefined") {
      globalThis.YourBuilderSubpageDiagnostics?.log(
        "saved subpages passed to nav",
        parentPageId,
        children
      );
    }
    const links = list(model.navigation && model.navigation.items).map(item => {
      const id = value(item.id);
      if (id !== parentPageId) return pageLinks({ navigation: { items: [item] } }, active);
      if (!children.length) return pageLinks({ navigation: { items: [item] } }, active);
      const childLinks = children.map(child => `<a href="#nonprofit-page-${esc(child.id)}" data-page="${esc(child.id)}">${esc(child.name)}</a>`).join("");
      return `<details class="nonprofit-nav-dropdown" data-parent-page="${esc(id)}"><summary${id === active || children.some(child => value(child.id) === active) ? ' aria-current="page"' : ""}>${esc(item.name)}</summary><div class="nonprofit-submenu"><a href="#nonprofit-page-${esc(id)}" data-page="${esc(id)}">${esc(item.name)} overview</a>${childLinks}</div></details>`;
    }).join("");
    return `<nav class="nonprofit-nav" aria-label="Main navigation">${links}
      ${donateHref ? `<a class="nonprofit-donate" href="${esc(donateHref)}">DONATE</a>` : ""}</nav>`;
  }

  function subpageSections(subpage) {
    return list(subpage.sections).map(section => {
      const imageUrl = safeImageUrl(section.resolvedImage || section.imageKey);
      const linkUrl = safeActionUrl(section.linkUrl);
      const photo = imageUrl ? `<img src="${esc(imageUrl)}" crossorigin="use-credentials" alt="${esc(section.heading || "")}" loading="lazy">` : "";
      const copy = `${content.text(section.heading) ? `<h2>${esc(section.heading)}</h2>` : ""}${content.text(section.paragraph) ? `<p>${esc(section.paragraph)}</p>` : ""}${content.text(section.linkText) && linkUrl ? `<a href="${esc(linkUrl)}">${esc(section.linkText)}</a>` : ""}`;
      if (!photo && !copy) return "";
      return `<section class="nonprofit-story nonprofit-subpage-section">${photo}${copy ? `<div>${copy}</div>` : ""}</section>`;
    }).join("");
  }

  function subpageMarkup(item) {
    const hero = item.hero || {};
    const mediaUrl = hero.resolvedMedia || hero.mediaKey;
    const isVideo = String(hero.mediaType || "").startsWith("video/") && safeVideoUrl(mediaUrl);
    const imageUrl = !isVideo ? safeImageUrl(mediaUrl) : "";
    const media = isVideo
      ? `<video class="nonprofit-video-hero-media nonprofit-subpage-hero-video" data-subpage-video muted loop playsinline preload="metadata" crossorigin="use-credentials"><source src="${esc(isVideo)}" type="${esc(hero.mediaType)}"></video>`
      : "";
    const background = imageUrl ? ` style="--nonprofit-hero-image:url('${esc(imageUrl)}')"` : "";
    const buttonUrl = safeActionUrl(hero.buttonUrl);
    const heroMarkup = content.text(hero.heading) || content.text(hero.paragraph) || media || imageUrl
      ? `<section class="nonprofit-video-hero nonprofit-subpage-hero${media || imageUrl ? " has-media" : " is-fallback"}"${background} aria-label="${esc(item.name)} introduction">${media}<div class="nonprofit-video-hero-overlay" aria-hidden="true"></div><div class="nonprofit-video-hero-copy">${content.text(hero.heading) ? `<h1>${esc(hero.heading)}</h1>` : `<h1>${esc(item.name)}</h1>`}${content.text(hero.paragraph) ? `<p>${esc(hero.paragraph)}</p>` : ""}${content.text(hero.buttonText) && buttonUrl ? `<a class="nonprofit-cta" href="${esc(buttonUrl)}">${esc(hero.buttonText)}</a>` : ""}</div></section>`
      : `<section class="nonprofit-subpage-title"><h1>${esc(item.name)}</h1></section>`;
    return `<article class="nonprofit-page" id="nonprofit-page-${esc(item.id)}" data-page-content="${esc(item.id)}">${heroMarkup}${subpageSections(item)}</article>`;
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

  function storySlug(input) {
    return value(input).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "story";
  }

  function storyCards(stories, archive) {
    return stories.map(story => {
      const title = value(story.title);
      const imageUrl = safeImageUrl(story.resolvedImage || story.image || story.imageKey);
      const credentials = imageUrl.includes("/api/websites/") ? ' crossorigin="use-credentials"' : "";
      const summary = value(archive ? story.body || story.excerpt : story.excerpt || story.body);
      const imageMarkup = imageUrl
        ? `<img src="${esc(imageUrl)}"${credentials} alt="${esc(story.imageAlt || title)}" loading="lazy">`
        : `<div class="nonprofit-community-image-placeholder" aria-hidden="true">Community story</div>`;
      const target = storySlug(story.id);
      const link = `<a class="nonprofit-community-read-more" href="#nonprofit-page-community-updates" data-page="community-updates" data-story-target="community-story-${esc(target)}">Read more <span aria-hidden="true">›</span></a>`;
      return archive
        ? `<article class="nonprofit-community-archive-card" id="community-story-${esc(target)}">${imageMarkup}<div><h2>${esc(title)}</h2><p>${esc(summary)}</p></div></article>`
        : `<article class="nonprofit-community-card" data-story-category="${esc(value(story.category).trim())}">${imageMarkup}<div class="nonprofit-community-card-copy"><h3>${esc(title)}</h3><p>${esc(summary)}</p>${link}</div></article>`;
    }).join("");
  }

  function communitySection(stories) {
    if (!stories.length) return "";
    const featured = stories.slice(0, 3);
    const categories = [...new Set(stories.map(story => value(story.category).trim()).filter(Boolean))].slice(0, 6);
    const spotlight = stories.length > 3 ? stories[3] : null;
    const spotlightImage = spotlight && safeImageUrl(spotlight.resolvedImage || spotlight.image || spotlight.imageKey);
    const spotlightCredentials = spotlightImage && spotlightImage.includes("/api/websites/") ? ' crossorigin="use-credentials"' : "";
    const spotlightTarget = spotlight ? storySlug(spotlight.id) : "";
    return `<section class="nonprofit-community" aria-labelledby="nonprofit-community-heading">
      <h2 id="nonprofit-community-heading">Impact Stories<span class="nonprofit-community-heading-accessible">Community Updates &amp; Stories</span></h2>
      <ul class="nonprofit-community-categories" role="tablist" aria-label="Story categories">${categories.map((category, index) => `<li><button type="button" class="nonprofit-community-tab${index === 0 ? " is-active" : ""}" role="tab" aria-selected="${index === 0}" data-story-filter="${esc(category)}">${esc(category)}</button></li>`).join("")}<li><button type="button" class="nonprofit-community-tab${categories.length ? "" : " is-active"}" role="tab" aria-selected="${categories.length ? "false" : "true"}" data-story-filter="all">All</button></li></ul>
      <p class="nonprofit-community-intro">Every story reflects the strength, courage, and determination of people working to build a fairer future in their communities.</p>
      <div class="nonprofit-community-carousel"><button class="nonprofit-community-arrow nonprofit-community-arrow-prev" type="button" aria-label="Previous stories" data-story-scroll="-1">‹</button><div class="nonprofit-community-grid">${storyCards(featured, false)}</div><button class="nonprofit-community-arrow nonprofit-community-arrow-next" type="button" aria-label="Next stories" data-story-scroll="1">›</button></div>
      ${spotlight ? `<article class="nonprofit-community-spotlight">${spotlightImage ? `<img src="${esc(spotlightImage)}"${spotlightCredentials} alt="${esc(spotlight.imageAlt || spotlight.title)}" loading="lazy">` : ""}<div><h3>${esc(spotlight.title)}</h3><p>${esc(value(spotlight.body || spotlight.excerpt))}</p><a href="#nonprofit-page-community-updates" data-page="community-updates" data-story-target="community-story-${esc(spotlightTarget)}">Read this story</a></div></article>` : ""}
      <a class="nonprofit-community-view-all" href="#nonprofit-page-community-updates" data-page="community-updates">View all stories <span aria-hidden="true">→</span></a>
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
    const parentMainPageId = value(model.premiumSubpagesParentPageId)
      || (pages[1] ? value(pages[1].id) : "");
    const hasSubpages = list(model.premiumSubpages).some(item => item && /^subpage-[123]$/.test(value(item.id)) && value(item.name).trim());
    const homeData = content.pageTemplateData(homePage, "nonprofit", model, active);
    const highlightData = resolveHighlightData(homeData);
    const communityStories = list(model.communityStories).filter(story => story && story.published !== false);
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
        isHome ? homepageVideoHero(page, data, highlightData) : content.heroHasContent(hero) ? `<section class="nonprofit-hero${heroImageUrl && !heroCopy ? " image-only" : ""}"${heroImageStyle}>${heroCopy ? `<div class="nonprofit-hero-copy">${heroCopy}</div>` : ""}</section>` : "",
        isHome ? introHighlightsMarkup(page) : "",
        content.text(page.about) ? `<section class="nonprofit-story"><div><h2>About</h2><p>${esc(page.about)}</p></div></section>` : "",
        cards(data.programmes, "title", "description", "programme") ? `<section class="nonprofit-programmes" id="what-we-do"><p class="nonprofit-kicker">How we serve</p><h2>Our Programs</h2><div class="nonprofit-grid">${cards(data.programmes, "title", "description", "programme")}</div></section>` : "",
        isHome ? communitySection(communityStories) : "",
        cards(data.impactHighlights, "title", "description", "impact") ? `<section class="nonprofit-impact"><p class="nonprofit-kicker">Our impact</p><h2>Impact highlights</h2><div class="nonprofit-grid">${cards(data.impactHighlights, "title", "description", "impact")}</div></section>` : "",
        (data.mission || data.vision) ? `<section class="nonprofit-purpose" id="who-we-are">
          ${data.mission ? `<article id="why-water"><span>Our purpose</span><h2>Mission</h2><p>${esc(data.mission)}</p></article>` : ""}
          ${data.vision ? `<article><span>Our direction</span><h2>Vision</h2><p>${esc(data.vision)}</p></article>` : ""}
        </section>` : "",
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
      return renderedSections.length || (value(page.id) === parentMainPageId && hasSubpages) ? `<article class="nonprofit-page${current ? " is-active" : ""}" data-page-content="${esc(page.id)}">
        ${renderedSections.join("\n")}
      </article>` : "";
    }).join("");
    const communityArchive = communityStories.length
      ? `<article class="nonprofit-page" data-page-content="community-updates"><section class="nonprofit-community-archive"><p class="nonprofit-kicker">Every update</p><h1>Community Updates &amp; Stories</h1><div class="nonprofit-community-archive-list">${storyCards(communityStories, true)}</div></section></article>`
      : "";
    const partnersPage = partnersEnabled && partners.length
      ? `<article class="nonprofit-page" data-page-content="partners-directory">
        <section class="nonprofit-partners nonprofit-partners-directory" aria-labelledby="nonprofit-partners-directory-heading">
          <h1 id="nonprofit-partners-directory-heading">Meet our partners</h1><span class="nonprofit-partners-rule" aria-hidden="true"></span>
          <div class="nonprofit-partner-grid">${partnerCards(partners)}</div>
        </section></article>`
      : "";
    const parentPageId = parentMainPageId;
    const savedSubpages = parentPageId
      ? list(model.premiumSubpages).filter(item => item && /^subpage-[123]$/.test(value(item.id)) && value(item.name).trim())
      : [];
    const subpagesMarkup = savedSubpages.map(subpageMarkup).join("");
    const highlightPage = pageMarkup ? highlightPageMarkup(highlightData, active === "highlight") : "";
    const allPagesMarkup = pageMarkup + subpagesMarkup + highlightPage;
    const visibleItems = list(model.navigation && model.navigation.items).filter(item =>
      pageMarkup.includes(`data-page-content="${esc(item.id)}"`)
    );
    const visibleModel = { ...model, navigation: { ...(model.navigation || {}), items: visibleItems } };
    const activeVisible = allPagesMarkup.includes(`data-page-content="${esc(active)}"`);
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
    const navigationMarkup = visibleItems.length
      ? `<button class="nonprofit-menu" type="button" aria-expanded="false" aria-label="Toggle navigation">Menu</button>${nav(visibleModel, active, donationUrl, savedSubpages, parentPageId)}`
      : "";
    if (typeof globalThis !== "undefined") {
      globalThis.YourBuilderSubpageDiagnostics?.log(
        "final generated navigation HTML",
        parentPageId,
        savedSubpages,
        navigationMarkup.match(/<nav class="nonprofit-nav"[\s\S]*?<\/nav>/)?.[0] || ""
      );
    }
    const footer = footerBrand || footerLinks || footerContact ? `<footer class="nonprofit-footer" id="nonprofit-contact">
          ${footerBrand ? `<div class="nonprofit-footer-branding">${brand ? activeVisible ? `<a class="nonprofit-footer-logo" href="#nonprofit-page-${esc(active)}">${brand}</a>` : `<span class="nonprofit-footer-logo">${brand}</span>` : ""}${copyright ? `<p class="nonprofit-footer-copyright">${esc(copyright)}</p>` : ""}</div>` : ""}
          ${footerLinks ? `<div class="nonprofit-footer-explore"><h2>QUICK LINKS</h2><nav class="nonprofit-footer-nav" aria-label="Footer navigation">${footerLinks}</nav></div>` : ""}
          ${footerContact ? `<div class="nonprofit-footer-contact">${contact ? `<h2>Contact</h2>${contact}` : ""}${location ? `<p>${esc(location)}</p>` : ""}</div>` : ""}
        </footer>` : "";
    return {
      html: `<div class="yb-nonprofit nonprofit-site nonprofit-site-premium"><header class="nonprofit-header"><div class="nonprofit-header-inner">
        ${navigationBrand ? activeVisible ? `<a class="nonprofit-brand" href="#nonprofit-page-${esc(active)}">${navigationBrand}</a>` : `<span class="nonprofit-brand">${navigationBrand}</span>` : ""}
        ${navigationMarkup}
        </div></header>
        <main>${allPagesMarkup}${communityArchive}${partnersPage}</main>${footer}
      </div>`,
      css: options && options.css || "style.css",
      javascript: options && options.javascript || "script.js"
    };
  }
  return Object.freeze({ renderTemplate });
});
