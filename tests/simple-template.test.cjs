"use strict";

const assert = require("assert");
const { buildTemplateViewModel } = require("../templates/content-normalizer.js");
const { renderTemplate, safeUrl } = require("../templates/simple/renderer.js");
const registry = require("../templates/registry.js");

(async () => {
  const site = {
    name: "<Northstar>",
    tagline: "A clear starting point",
    about: "About <our> work",
    contact: "hello@example.com",
    location: "Nairobi",
    logo: "",
    pages: [
      {
        id: "home",
        name: "Home",
        hero: {
          title: "Welcome & grow",
          text: "A safe <message>",
          button: "Contact us",
          imageKey: "hero-1"
        },
        sections: [
          { id: "with-image", title: "Image section", text: "Image text", imageKey: "section-1" },
          { id: "without-image", title: "Text section", text: "No image here", imageKey: "" }
        ]
      },
      {
        id: "about",
        name: "About",
        hero: { title: "About page", text: "Second page", button: "", imageKey: "" },
        sections: []
      }
    ],
    activePage: "about",
    footer: { text: "© 2026 Northstar", email: "footer@example.com", location: "Kenya" }
  };

  const model = await buildTemplateViewModel(site, "simple", async key => ({
    "hero-1": "https://cdn.example.test/hero.jpg",
    "section-1": "blob:https://example.test/section"
  }[key] || null));
  const result = renderTemplate(model);

  assert.strictEqual(registry.getTemplateById("simple").access, "free");
  assert.ok(result.html.includes("&lt;Northstar&gt;"));
  assert.ok(result.html.includes("Welcome &amp; grow"));
  assert.ok(!result.html.includes("<Northstar>"));
  assert.ok(result.html.includes("simple-page-about"));
  assert.ok(result.html.includes('data-simple-page="home"'));
  assert.ok(result.html.includes("https://cdn.example.test/hero.jpg"));
  assert.ok(result.html.includes("blob:https://example.test/section"));
  assert.ok(result.html.includes("Image section"));
  assert.ok(result.html.includes("Text section"));
  assert.strictEqual((result.html.match(/simple-section-image/g) || []).length, 1);
  assert.ok(result.html.includes("mailto:footer@example.com"));
  assert.ok(result.html.includes("id=\"contact\""));
  assert.ok(!result.html.includes("localStorage"));
  assert.ok(!result.html.includes("yourbuilder_images"));

  const empty = renderTemplate({ site: {}, navigation: {}, footer: {} });
  assert.ok(!empty.html.includes("No page content is available."));
  assert.doesNotThrow(() => renderTemplate(null));
  assert.strictEqual(safeUrl("javascript:alert(1)"), null);
  assert.strictEqual(safeUrl("data:text/html,unsafe"), null);

  const sourceSnapshot = JSON.stringify(site);
  await buildTemplateViewModel(site, "simple");
  assert.strictEqual(JSON.stringify(site), sourceSnapshot);

  console.log("Simple template renderer: PASS");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
