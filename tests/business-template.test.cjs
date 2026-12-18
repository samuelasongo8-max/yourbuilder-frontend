"use strict";
const assert = require("node:assert/strict");
const { buildTemplateViewModel } = require("../templates/content-normalizer.js");
const { renderTemplate, safeUrl } = require("../templates/business/renderer.js");
const registry = require("../templates/registry.js");

(async () => {
  const site = {
    name: "<Acme & Co>", about: "Company <description>", contact: "hello@acme.test", location: "Nairobi",
    pages: [
      { id: "home", name: "Home", hero: { title: "Grow & deliver", text: "A <trusted> partner", button: "Contact us", imageKey: "hero" }, sections: [
        { id: "services", title: "Our services", text: "Clear service text", imageKey: "section" },
        { id: "plain", title: "Why us", text: "No image section", imageKey: "" }
      ] },
      { id: "about", name: "About", hero: { title: "Our team", text: "Second page", button: "", imageKey: "" }, sections: [] }
    ], activePage: "about", services: "Strategy <operations>",
    templateData: { business: { products: [
      { id: "product-1", name: "Plan <better>", description: "Product description", imageKey: "product" },
      { id: "product-2", name: "Delivery", description: "No product image", imageKey: "" }
    ], futureField: "preserved" } },
    footer: { text: "© 2026 Acme", email: "footer@acme.test", location: "Kenya" }
  };
  const before = JSON.stringify(site);
  const model = await buildTemplateViewModel(site, "business", async key => ({ hero: "https://cdn.test/hero.jpg", section: "blob:https://cdn.test/section" }[key] || null));
  const result = renderTemplate(model, { imageUrls: { product: "https://cdn.test/product.jpg" } });

  assert.equal(registry.getTemplateById("business").access, "free");
  assert.ok(result.html.includes("&lt;Acme &amp; Co&gt;"));
  assert.ok(result.html.includes("Grow &amp; deliver"));
  assert.ok(result.html.includes("Strategy &lt;operations&gt;"));
  assert.ok(result.html.includes("Plan &lt;better&gt;"));
  assert.ok(result.html.includes("https://cdn.test/hero.jpg"));
  assert.ok(result.html.includes("blob:https://cdn.test/section"));
  assert.ok(result.html.includes("https://cdn.test/product.jpg"));
  assert.ok(result.html.includes('data-business-page="home"'));
  assert.ok(result.html.includes('data-business-page="about"'));
  assert.ok(result.html.includes('data-business-page-content="about"'));
  assert.equal((result.html.match(/business-product/g) || []).length >= 2, true);
  assert.equal((result.html.match(/business-product"><img/g) || []).length, 1);
  assert.ok(result.html.includes("mailto:footer@acme.test"));
  assert.ok(!result.html.includes("<Acme & Co>"));
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("data:text/html,unsafe"), null);
  assert.ok(!renderTemplate({ site: {}, navigation: {}, footer: {} }).html.includes("No page content is available."));
  assert.doesNotThrow(() => renderTemplate(null));
  assert.equal(JSON.stringify(site), before);
  assert.ok(!result.html.includes("localStorage"));
  assert.ok(!result.html.includes("yourbuilder_images"));
  assert.ok(!result.html.includes("currentSite"));
  console.log("Business template renderer: PASS");
})().catch(error => { console.error(error); process.exitCode = 1; });
