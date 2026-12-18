"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const registry = require("../templates/registry.js");

const root = path.resolve(__dirname, "..");
const appSource = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const site = {
  email: "free-user@example.test",
  plan: "free",
  design: "simple",
  name: "Saved website",
  tagline: "Saved tagline",
  about: "Saved about text",
  contact: "owner@example.test",
  pages: [{
    id: "home",
    name: "Home",
    hero: { title: "Saved hero", text: "Saved hero text", button: "Contact", imageKey: "hero-blob-key" },
    sections: [{ id: "section-stable", title: "Saved section", text: "Saved section text", imageKey: "section-blob-key" }]
  }],
  activePage: "home",
  templateData: {
    business: { products: [{ id: "product-stable", name: "Saved product", imageKey: "product-blob-key" }], unknownField: "preserve" }
  },
  subscription: { status: "inactive", metadata: { keep: true } },
  customField: "preserve"
};
const originalSite = structuredClone(site);
const users = [{ email: site.email, password: "unchanged-password", accountField: "preserve" }];
const storage = new Map([["sitebuilder_v1_state", JSON.stringify({
  users: structuredClone(users),
  current: site.email,
  sites: { [site.email]: site }
})]]);
const appElement = { innerHTML: "" };
const galleryLoading = { outerHTML: "" };
const window = { YourBuilderTemplates: registry, addEventListener() {} };
const document = {
  getElementById(id) {
    if (id === "app") return appElement;
    if (id === "template-gallery-loading") return galleryLoading;
    return null;
  },
  createElement() { throw new Error("Unexpected script injection in test"); },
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
  confirm: () => true,
  alert(message) { throw new Error(`Unexpected access-blocking message: ${message}`); }
};
context.globalThis = context;
vm.runInNewContext(appSource, context, { filename: "js/app.js" });

;(async () => {
const templates = registry.getAllTemplates();
assert.equal(templates.length, 10);
assert.deepEqual(templates.map(template => template.id), [
  "simple", "business", "portfolio", "nonprofit", "restaurant",
  "photography", "school", "hotel", "church", "real-estate"
]);
for (const template of templates) {
  assert.equal(template.access, "free", `${template.id} is not marked free`);
  assert.equal(registry.canAccessTemplate(template.id, "free"), true, `${template.id} is blocked for free users`);
}

assert.equal(vm.runInNewContext("ACCESS_POLICY.allFeaturesFree", context), true);
assert.match(appSource, /function hasFeatureAccess\(site\)/);
assert.match(appSource, /registry\.canAccessTemplate\(id,site\.plan\)/);
assert.doesNotMatch(appSource, /Try Premium demo|View Premium options|Free plan includes one page/i);

for (const template of templates) {
  const result = await vm.runInNewContext(`selectDesign(${JSON.stringify(template.id)})`, context);
  assert.notEqual(result, false, `Free user could not select ${template.id}`);
  assert.equal(vm.runInNewContext("currentSite().design", context), template.id);
  assert.equal(vm.runInNewContext("currentSite().plan", context), "free");
}

const selectedGallery = vm.runInNewContext(
  "registry.getAllTemplates().map(template => galleryCard(template, currentSite().design, false)).join('')",
  context
);
assert.doesNotMatch(selectedGallery, /gallery-card locked|PREMIUM|Upgrade to select/);
assert.equal((selectedGallery.match(/Use this template/g) || []).length, 9);
assert.equal((selectedGallery.match(/Selected/g) || []).length, 1);
vm.runInNewContext("design()", context);
await Promise.resolve();
assert.match(galleryLoading.outerHTML, /Free templates and Premium Nonprofit are available during development/);
assert.match(galleryLoading.outerHTML, /Premium Nonprofit/);
assert.doesNotMatch(galleryLoading.outerHTML, /Upgrade to select|View Premium options/);

vm.runInNewContext("pages()", context);
assert.match(appElement.innerHTML, /Add page/);
assert.doesNotMatch(appElement.innerHTML, /upgrade|Premium/i);
vm.runInNewContext("addPage()", context);
let savedSite = vm.runInNewContext("currentSite()", context);
assert.equal(savedSite.pages.length, 2);
const addedPage = savedSite.pages[1];
assert.ok(addedPage.id);
assert.match(appElement.innerHTML, /Delete/);
vm.runInNewContext(`deletePage(${JSON.stringify(addedPage.id)})`, context);

savedSite = vm.runInNewContext("currentSite()", context);
assert.equal(savedSite.pages.length, 1);
assert.deepEqual(savedSite.pages.map(page => page.id), ["home"]);
assert.equal(savedSite.pages[0].hero.imageKey, "hero-blob-key");
assert.equal(savedSite.pages[0].sections[0].id, "section-stable");
assert.equal(savedSite.pages[0].sections[0].imageKey, "section-blob-key");
assert.deepEqual(savedSite.templateData, originalSite.templateData);
assert.deepEqual(savedSite.subscription, originalSite.subscription);
assert.equal(savedSite.customField, originalSite.customField);
assert.equal(savedSite.plan, originalSite.plan);
assert.deepEqual(JSON.parse(storage.get("sitebuilder_v1_state")).users, users);

vm.runInNewContext("plans()", context);
assert.match(appElement.innerHTML, /No upgrade required/);
assert.match(appElement.innerHTML, /All ten templates/);
assert.match(appElement.innerHTML, /subscription data are retained/);
assert.doesNotMatch(appElement.innerHTML, /Try Premium demo|Upgrade to select/i);

console.log("All templates free: PASS (10 templates, free selection, page tools, and data preservation)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
