"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const registry = require("../templates/registry.js");

const appSource = fs.readFileSync(path.resolve(__dirname, "../js/app.js"), "utf8");
const templates = registry.getAllTemplates();
const appContext = {
  esc(value) {
    return String(value).replace(/[&<>'"]/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;"
    }[character]));
  }
};
const galleryCard = vm.runInNewContext(
  `${appSource.match(/function galleryCard\(template,selected,isPremium,selectedNonprofitVersion\)\{[^\n]+\}/)[0]}; galleryCard`,
  appContext
);

assert.equal(templates.length, 10);
const paths = new Set();
for (const template of templates) {
  assert.ok(template.previewImagePath, `${template.id} has no preview path`);
  assert.equal(template.previewImagePath, `templates/${template.id}/preview.svg`);
  assert.ok(fs.existsSync(path.resolve(__dirname, "..", template.previewImagePath)), `${template.id} preview is missing`);
  assert.match(fs.readFileSync(path.resolve(__dirname, "..", template.previewImagePath), "utf8"), /<svg\b/);
  assert.ok(!paths.has(template.previewImagePath), `${template.id} shares another template's preview`);
  paths.add(template.previewImagePath);

  const html = galleryCard(template, "", true);
  assert.equal(html.match(/<img\b[^>]*src="([^"]+)"/)[1], template.previewImagePath);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /class="gallery-placeholder" aria-hidden="true" hidden/);
}
assert.equal(paths.size, 10);
assert.match(appSource, /src="'\+esc\(template\.previewImagePath\)/);

const brokenImageHtml = galleryCard({
  id: "missing", name: "Missing preview", description: "", access: "free",
  previewImagePath: "templates/missing/preview.svg"
}, "", true);
const onError = brokenImageHtml.match(/onerror="([^"]+)"/);
assert.ok(onError, "preview image has no error fallback");
const brokenImage = { hidden: false, nextElementSibling: { hidden: true } };
new Function(onError[1]).call(brokenImage);
assert.equal(brokenImage.hidden, true);
assert.equal(brokenImage.nextElementSibling.hidden, false);

const noPathHtml = galleryCard({
  id: "missing", name: "Missing preview", description: "", access: "free", previewImagePath: ""
}, "", true);
assert.doesNotMatch(noPathHtml, /<img\b/);
assert.match(noPathHtml, /class="gallery-placeholder" aria-hidden="true"><span>M<\/span>/);

for (const template of templates) {
  assert.equal(template.access, "free");
  assert.equal(registry.canAccessTemplate(template.id, "free"), true);
  const freeCard = galleryCard(template, "", false);
  assert.doesNotMatch(freeCard, /gallery-card locked|Upgrade to select|PREMIUM/);
  assert.match(freeCard, new RegExp(`selectDesign\\('${template.id}'\\)`));
}
assert.match(galleryCard(templates[0], templates[0].id, false), /Selected/);
assert.match(appSource, /function selectDesign\(id\)/);
assert.doesNotMatch(appSource, /Try Premium demo|View Premium options/);

console.log("Template gallery previews: PASS");
