"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const appSource = fs.readFileSync(require.resolve("../js/app.js"), "utf8");
const storedSite = {
  email: "owner@example.test",
  plan: "premium",
  design: "business",
  name: "Preserved site",
  tagline: "Existing tagline",
  about: "Existing about",
  services: "Existing services",
  contact: "contact@example.test",
  location: "Nairobi",
  logo: "logo-key",
  activePage: "about",
  footer: { text: "Existing footer", customFooterField: true },
  updated: "2026-01-01T00:00:00.000Z",
  siteUnknown: { keep: true },
  templateData: {
    business: {
      products: [{ id: "product-1", name: "Existing product", custom: "keep" }]
    }
  },
  pages: [
    {
      id: "home-existing",
      name: "Home",
      content: "Legacy content",
      hero: { title: "Hero title", text: "Hero text", imageKey: "hero-image", heroUnknown: "keep" },
      pageUnknown: "keep",
      sections: [
        { id: "section-1", title: "One", text: "First", imageKey: "image-1", sectionUnknown: "keep" },
        { id: "section-2", title: "Two", text: "Second", imageKey: "image-2" },
        { id: "section-6", title: "Six", text: "Extra", imageKey: "image-6", sectionUnknown: "extra" }
      ]
    },
    { id: "about", name: "About", sections: [] }
  ]
};

const storage = new Map([["sitebuilder_v1_state", JSON.stringify({
  users: [{ email: storedSite.email, password: "pass" }],
  current: storedSite.email,
  sites: { [storedSite.email]: storedSite }
})]]);
const appElement = { innerHTML: "" };
const document = { getElementById(id) { return id === "app" ? appElement : null; } };
const window = { addEventListener() {} };
const context = {
  console,
  document,
  window,
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, String(value)); }
  },
  structuredClone,
  Date,
  Math,
  JSON,
  String,
  Number,
  Boolean,
  Array,
  Object,
  Map,
  Set,
  WeakMap,
  RegExp,
  Error,
  confirm: () => true,
  alert: () => {}
};
context.globalThis = context;
vm.runInNewContext(appSource, context, { filename: "js/app.js" });

const normalized = vm.runInNewContext("normalizeSite(state.sites[state.current])", context);
assert.deepEqual(normalized.templateData, storedSite.templateData);
assert.equal(normalized.email, storedSite.email);
assert.equal(normalized.plan, "premium");
assert.equal(normalized.design, "business");
assert.equal(normalized.siteUnknown.keep, true);
assert.equal(normalized.pages[0].id, "home-existing");
assert.equal(normalized.pages[0].pageUnknown, "keep");
assert.equal(normalized.pages[0].hero.heroUnknown, "keep");
assert.equal(normalized.pages[0].hero.imageKey, "hero-image");
assert.equal(normalized.pages[0].sections.length, 3);
assert.equal(normalized.pages[0].sections[2].id, "section-6");
assert.equal(normalized.pages[0].sections[2].sectionUnknown, "extra");
assert.deepEqual(normalized.pages[0].sections.map(section => section.id), ["section-1", "section-2", "section-6"]);
assert.equal(normalized.pages[1].sections.length, 0);
assert.deepEqual(storedSite.pages[0].sections.map(section => section.id), ["section-1", "section-2", "section-6"]);

const first = vm.runInNewContext("normalizeSite(state.sites[state.current])", context);
const second = vm.runInNewContext("normalizeSite(normalizeSite(state.sites[state.current]))", context);
assert.deepEqual(second.pages, first.pages);
assert.deepEqual(second.templateData, first.templateData);

const current = vm.runInNewContext("currentSite()", context);
assert.equal(current.design, "business");
assert.equal(current.plan, "premium");
assert.deepEqual(JSON.parse(storage.get("sitebuilder_v1_state")).sites[storedSite.email].templateData, storedSite.templateData);

const fresh = vm.runInNewContext("defaultSite('new@example.test')", context);
assert.equal(JSON.stringify(fresh.templateData), "{}");
assert.equal(fresh.pages[0].sections.length, 5);

console.log("Template-data integration: PASS");
