"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const registry = require("../templates/registry.js");
const runtime = require("../js/template-runtime.js");

const appSource = fs.readFileSync(path.resolve(__dirname, "../js/app.js"), "utf8");
const ids = registry.getAllTemplates().map(template => template.id);
const site = {
  email: "preview@example.test",
  plan: "premium",
  design: "business",
  name: "Preserved <site>",
  tagline: "Existing tagline",
  about: "Existing about",
  activePage: "about-page",
  pages: [
    { id: "home-page", name: "Home", hero: { title: "Home hero", text: "Home text", imageKey: "hero-home" }, sections: [{ id: "home-section", title: "Home section", text: "Home content", imageKey: "section-home" }] },
    { id: "about-page", name: "About", hero: { title: "About hero", text: "About text", imageKey: "hero-about" }, sections: [{ id: "about-section", title: "About section", text: "About content", imageKey: "section-about" }] }
  ],
  templateData: { business: { products: [{ id: "product-1", name: "Existing product", imageKey: "product-image" }] } },
  customField: "must remain"
};

(async () => {
  runtime.clearCache();
  assert.equal(ids.length, 10);
  const before = JSON.stringify(site);
  const resolved = [];
  const imageResolver = async (key, context) => {
    resolved.push({ key, context });
    return key === "hero-about" ? null : `data:image/png;base64,${key}`;
  };

  for (const id of ids) {
    const preview = await runtime.buildTemplatePreview(site, id, imageResolver, { baseUrl: "https://builder.test/" });
    assert.equal(preview.templateId, id);
    assert.equal(preview.viewModel.template.id, id);
    assert.equal(preview.viewModel.navigation.activePageId, "about-page");
    const assetFolder = id === "nonprofit" ? "templates/nonprofit/free" : `templates/${id}`;
    assert.ok(preview.document.includes(`https://builder.test/${assetFolder}/style.css`), `${id} CSS missing`);
    assert.ok(preview.document.includes(`https://builder.test/${assetFolder}/script.js`), `${id} JavaScript missing`);
    assert.ok(!preview.document.includes("<base "), `${id} preview must preserve fragment navigation`);
    assert.match(preview.document, /document\.addEventListener\('click'/, `${id} preview must intercept fragment links`);
  }

  assert.equal(JSON.stringify(site), before);
  assert.ok(resolved.some(item => item.key === "hero-about" && item.context.type === "hero"));
  assert.ok(resolved.some(item => item.key === "section-about" && item.context.type === "section"));
  assert.deepEqual(site.pages.map(page => page.id), ["home-page", "about-page"]);
  assert.deepEqual(site.pages.flatMap(page => page.sections.map(section => section.id)), ["home-section", "about-section"]);
  assert.equal(site.templateData.business.products[0].id, "product-1");

  await assert.rejects(() => runtime.buildTemplatePreview(site, "invalid-template", imageResolver), error => error.code === "UNKNOWN_TEMPLATE");
  const fallback = await runtime.renderWithFallback(site, "invalid-template", () => "legacy-document", imageResolver);
  assert.equal(fallback.fallback, true);
  assert.equal(fallback.result, "legacy-document");

  const runtimeSource = fs.readFileSync(path.resolve(__dirname, "../js/template-runtime.js"), "utf8");
  assert.equal(/localStorage|indexedDB|sitebuilder_v1_state/.test(runtimeSource), false);
  assert.match(appSource, /async function siteHTML\(\)/);
  assert.match(appSource, /runtime\.renderWithFallback/);
  assert.match(appSource, /legacySiteHTML/);
  assert.match(appSource, /async function openPublic\(\)\{\s+const tab=window\.open/);
  assert.match(appSource, /tab\.document\.write\(html\)/);
  const publicPreviewSource = appSource.slice(appSource.indexOf("async function openPublic()"), appSource.indexOf("function render()", appSource.indexOf("async function openPublic()")));
  assert.doesNotMatch(publicPreviewSource, /createObjectURL|blob:/);
  assert.match(appSource, /function selectDesign\(id\)/);
  console.log("Template preview integration: PASS (10 renderers, assets, images, preservation, fallback, storage isolation)");
})().catch(error => { console.error(error); process.exitCode = 1; });
