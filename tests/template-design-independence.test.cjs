"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const registry = require("../templates/registry.js");
const normalizer = require("../templates/content-normalizer.js");

const root = path.resolve(__dirname, "..");
const designs = {
  simple: "simple-hero",
  business: "business-hero",
  portfolio: "portfolio-hero",
  nonprofit: "nonprofit-purpose",
  restaurant: "restaurant-menu",
  photography: "photography-gallery",
  school: "school-programmes",
  hotel: "hotel-rooms",
  church: "church-ministries",
  "real-estate": "real-estate-properties"
};
const templateData = {
  business: { products: [{ name: "Product" }] },
  portfolio: { professionalTitle: "Designer", projects: [], skills: [], experience: [] },
  nonprofit: { mission: "Mission", vision: "Vision", programmes: [], impactStories: [], team: [] },
  restaurant: { menuCategories: [{ name: "Menu", items: [{ name: "Dish", price: "$1" }] }], openingHours: [] },
  photography: { gallery: [{ title: "Photo", category: "Work", image: { url: "https://images.example/photo.jpg" } }], services: [] },
  school: { programmes: [{ title: "Programme", description: "Learning" }], facilities: [], staff: [], announcements: [] },
  hotel: { rooms: [{ name: "Room", description: "Stay" }], amenities: [], gallery: [] },
  church: { ministries: [{ name: "Ministry", description: "Community" }], leadership: [], serviceTimes: [], events: [] },
  "real-estate": { properties: [{ title: "Property", description: "Home" }], agents: [] }
};

(async () => {
  const cssFiles = [];
  const scriptFiles = [];
  for (const [id, feature] of Object.entries(designs)) {
    const folder = path.join(root, "templates", id);
    const template = registry.getTemplateById(id);
    assert.ok(template, `${id} must be registered`);
    assert.equal(template.access, "free", `${id} must remain free`);
    for (const name of ["index.html", "style.css", "renderer.js", "script.js", "template.json", "preview.svg"]) {
      assert.ok(fs.existsSync(path.join(folder, name)), `${id}/${name} is missing`);
    }

    const css = fs.readFileSync(path.join(folder, "style.css"), "utf8");
    const script = fs.readFileSync(path.join(folder, "script.js"), "utf8");
    cssFiles.push(css);
    scriptFiles.push(script);
    assert.ok(css.includes(`.yb-${id}`), `${id} stylesheet is not rooted in its own namespace`);

    const renderer = require(path.join(folder, "renderer.js"));
    const viewModel = await normalizer.buildTemplateViewModel({
      name: "Design test",
      tagline: "Distinct design",
      about: "Preserved site copy",
      contact: { email: "hello@example.test" },
      pages: [{ id: "home", name: "Home", hero: { title: "Home", text: "Welcome" }, sections: [] }],
      activePage: "home",
      templateData
    }, id);
    const result = await renderer.renderTemplate(viewModel, { css: "style.css", javascript: "script.js" });
    assert.ok(result.html.includes(`yb-${id}`), `${id} renderer must use its unique root`);
    assert.ok(result.html.includes(feature), `${id} renderer must emit its purpose-specific structure`);
    assert.equal(result.css, "style.css");
    assert.equal(result.javascript, "script.js");
  }

  assert.equal(new Set(cssFiles).size, 10, "each template must own its stylesheet");
  assert.equal(new Set(scriptFiles).size, 10, "each template must own its script");
  console.log("Template design independence: PASS (10 roots, renderers, stylesheets, scripts, and specialized layouts)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
