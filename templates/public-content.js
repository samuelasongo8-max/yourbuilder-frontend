(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.YourBuilderPublicContent = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const placeholders = new Set([
    "add useful information for your visitors.",
    "tell visitors about yourself, your organization or your business.",
    "tell visitors why they should choose you.",
    "our services and activities will appear here.",
    "welcome to my website",
    "my new website",
    "hello@example.com",
    "your website",
    "your business",
    "portfolio",
    "restaurant",
    "hotel",
    "school",
    "church",
    "photography",
    "real estate",
    "organization",
    "no information available",
    "no page content is available.",
    "no portfolio content is available.",
    "no content available"
  ]);
  const defaultMission = "Our mission is to remove barriers to education and opportunity for vulnerable girls, teenage mothers and young women by providing educational support, literacy, mentorship, health support, practical skills and pathways toward economic empowerment and self-reliance.";

  function text(value) {
    const result = value == null ? "" : String(value).trim();
    return result && !placeholders.has(result.toLowerCase())
      && !/^section\s+\d+$/i.test(result)
      && !/^(?:©|Â©)\s*\d{4}\s*my new website\. all rights reserved\.$/i.test(result) ? result : "";
  }

  function siteText(value, site) {
    const source = site || {};
    if (String(value == null ? "" : value).trim().toLowerCase() === "kenya"
      && String(source.name || "").trim() === "My New Website"
      && String(source.tagline || "").trim() === "Welcome to my website"
      && String(source.about || "").trim() === "Tell visitors about yourself, your organization or your business.") return "";
    return text(value);
  }

  function image(value) {
    const url = typeof value === "string" ? value : value && (value.url || value.image && value.image.url);
    return typeof url === "string" && /^(https?:|blob:)/i.test(url.trim());
  }

  function itemHasContent(item, fields) {
    if (!item || typeof item !== "object") return false;
    return fields.some(field => {
      const value = item[field];
      if (field === "image" || field === "imageKey") return image(item.image) || image(value);
      if (typeof value === "number") return Number.isFinite(value);
      return Boolean(text(value));
    });
  }

  function validItems(items, fields) {
    return (Array.isArray(items) ? items : []).filter(item => itemHasContent(item, fields));
  }

  function heroHasContent(hero) {
    const value = hero || {};
    return Boolean(text(value.title) || text(value.text) || image(value.image));
  }

  function sectionHasContent(section) {
    const value = section || {};
    if (String(value.title || "").trim() === "Our mission"
      && String(value.text || "").trim() === defaultMission
      && !image(value.image)) return false;
    return Boolean(text(value.title) || text(value.text) || image(value.image));
  }

  function visibleNavigationItems(items, markup) {
    const source = typeof markup === "string" ? markup : "";
    return (Array.isArray(items) ? items : []).filter(item => {
      const id = item && item.id != null ? String(item.id) : "";
      const escaped = id.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return [
        `data-simple-page-content="${escaped}"`,
        `data-business-page-content="${escaped}"`,
        `data-portfolio-page-content="${escaped}"`,
        `data-page-content="${escaped}"`
      ].some(marker => source.includes(marker));
    });
  }

  function pageTemplateData(page, templateId, model, activePageId) {
    const pageData = page && page.templateData && page.templateData[templateId];
    if (pageData && typeof pageData === "object") return pageData;
    return String(page && page.id) === String(activePageId)
      ? model && model.activeTemplateData || {}
      : {};
  }

  return Object.freeze({ text, siteText, image, itemHasContent, validItems, heroHasContent, sectionHasContent, visibleNavigationItems, pageTemplateData });
});
