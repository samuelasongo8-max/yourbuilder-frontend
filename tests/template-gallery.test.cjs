"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const registry = require("../templates/registry.js");

const appSource = fs.readFileSync(require.resolve("../js/app.js"), "utf8");
const originalSite = {
  email: "gallery@example.test",
  plan: "free",
  design: "simple",
  name: "Existing site",
  tagline: "Existing tagline",
  about: "Existing about",
  pages: [{
    id: "home-existing",
    name: "Home",
    hero: { title: "Existing hero", text: "Existing hero text", imageKey: "hero-image" },
    sections: [{ id: "section-existing", title: "Existing section", text: "Existing section text", imageKey: "section-image" }]
  }],
  activePage: "home-existing",
  templateData: { business: { products: [{ id: "product-1", name: "Existing product" }] } },
  footer: { text: "Existing footer" },
  customField: "preserve me"
};

const storage = new Map([["sitebuilder_v1_state", JSON.stringify({
  users: [{ email: originalSite.email, password: "pass" }],
  current: originalSite.email,
  sites: { [originalSite.email]: originalSite }
})]]);
const appElement = { innerHTML: "" };
const window = { YourBuilderTemplates: registry, addEventListener() {} };
const document = {
  getElementById(id) { return id === "app" ? appElement : null; },
  createElement() { throw new Error("Unexpected registry script creation in test"); },
  head: { appendChild() {} }
};
const context = {
  console, document, window, registry,
  localStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, String(value)); }
  },
  structuredClone, Date, Math, JSON, String, Number, Boolean, Array, Object,
  Map, Set, WeakMap, RegExp, Error, Promise,
  confirm: () => true, alert: () => {}
};
context.globalThis = context;
vm.runInNewContext(appSource, context, { filename: "js/app.js" });

const ids = registry.getAllTemplates().map(template => template.id);
const names = registry.getAllTemplates().map(template => template.name);
const galleryHtml = vm.runInNewContext(
  "registry.getAllTemplates().map(template => galleryCard(template, 'simple', false)).join('')",
  { registry, galleryCard: vm.runInNewContext("galleryCard", context) }
);
assert.equal(ids.length, 10);
for (const name of names) assert.match(galleryHtml, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
assert.doesNotMatch(galleryHtml, /PREMIUM|Upgrade to select/);
assert.match(galleryHtml, /Simple/);

const gallery = vm.runInNewContext("registry.getAllTemplates().map(template => galleryCard(template, 'simple', false)).join('')", context);
assert.equal(gallery, galleryHtml);
for (const template of registry.getAllTemplates()) {
  assert.match(gallery, new RegExp(`Use this template|Selected|Upgrade to select`));
}

const selectedFree = vm.runInNewContext("registry.canAccessTemplate('simple', 'free')", context);
assert.equal(selectedFree, true);
for (const template of registry.getAllTemplates()) {
  assert.equal(template.access, "free");
  assert.equal(registry.canAccessTemplate(template.id, "free"), true);
  assert.match(gallery, new RegExp(`selectDesign\\('${template.id}'\\)`));
}

assert.equal(registry.getTemplateById("not-real"), null);
assert.equal(registry.canAccessTemplate("not-real", "premium"), false);

const before = structuredClone(vm.runInNewContext("currentSite()", context));
for (const template of registry.getAllTemplates()) {
  const result = vm.runInNewContext(`selectDesign(${JSON.stringify(template.id)})`, context);
  result.catch(() => {});
}
// Selection is asynchronous because the browser loader is asynchronous by design.
Promise.resolve(vm.runInNewContext("selectDesign('simple')", context)).then(() => {
  const after = vm.runInNewContext("currentSite()", context);
  assert.equal(after.design, "simple");
  assert.equal(after.plan, before.plan);
  assert.equal(JSON.stringify(after.pages), JSON.stringify(before.pages));
  assert.equal(JSON.stringify(after.templateData), JSON.stringify(before.templateData));
  assert.equal(after.customField, before.customField);
  assert.deepEqual(after.pages.map(page => page.id), before.pages.map(page => page.id));
  assert.equal(after.pages[0].hero.imageKey, before.pages[0].hero.imageKey);
  assert.equal(after.pages[0].sections[0].imageKey, before.pages[0].sections[0].imageKey);

  const premiumSite = vm.runInNewContext("currentSite(); currentSite().plan = 'premium'; currentSite()", context);
  assert.equal(premiumSite.plan, "premium");
  return Promise.all(registry.getAllTemplates().map(template => vm.runInNewContext(`selectDesign(${JSON.stringify(template.id)})`, context))).then(() => {
    const selected = vm.runInNewContext("currentSite()", context);
    assert.ok(ids.includes(selected.design));
    assert.equal(selected.plan, "premium");
    assert.deepEqual(selected.templateData, before.templateData);
    console.log("Template gallery: PASS");
  });
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
