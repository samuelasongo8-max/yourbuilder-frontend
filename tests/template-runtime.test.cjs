"use strict";
const assert = require("node:assert/strict");
const registry = require("../templates/registry.js");
const runtime = require("../js/template-runtime.js");

const ids = ["simple", "business", "portfolio", "nonprofit", "restaurant", "photography", "school", "hotel", "church", "real-estate"];
const site = {
  name: "Runtime <site>", activePage: "about", unknownField: { preserved: true },
  pages: [
    { id: "home", name: "Home", hero: { title: "Home", imageKey: "hero" }, sections: [] },
    { id: "about", name: "About", hero: { title: "About", imageKey: "missing" }, sections: [{ id: "section-7", title: "Section", imageKey: "section" }], templateData: { business: { products: [{ id: "p1", name: "Product", imageKey: "product" }], future: "kept" } } }
  ],
  templateData: { business: { products: [{ id: "p1", name: "Product", imageKey: "product" }], future: "kept" }, church: { events: [] } }
};

(async () => {
  runtime.clearCache();
  assert.deepEqual(ids, registry.getAllTemplates().map(x => x.id));
  const loaded = await Promise.all(ids.map(id => runtime.loadTemplateRenderer(id)));
  loaded.forEach((entry, i) => {
    assert.equal(entry.templateId, ids[i]);
    assert.equal(typeof entry.renderer.renderTemplate, "function");
    assert.ok(entry.paths.renderer.endsWith("renderer.js"));
  });
  assert.strictEqual(await runtime.loadTemplateRenderer("simple"), await runtime.loadTemplateRenderer("simple"));
  await assert.rejects(() => runtime.loadTemplateRenderer("unknown"), e => e.code === "UNKNOWN_TEMPLATE");

  const inactiveRegistry = { getTemplateById: id => ({ id: String(id), status: "inactive", folderPath: "templates/simple/" }) };
  runtime.configure({ registry: inactiveRegistry });
  await assert.rejects(() => runtime.loadTemplateRenderer("simple"), e => e.code === "INACTIVE_TEMPLATE");
  runtime.configure({});

  const before = JSON.stringify(site);
  const contexts = [];
  const preview = await runtime.buildTemplatePreview(site, "business", async (key, context) => {
    contexts.push({ key, context });
    return key === "missing" ? null : "https://images.test/" + key + ".jpg";
  });
  assert.equal(JSON.stringify(site), before);
  assert.equal(preview.viewModel.template.id, "business");
  assert.equal(preview.viewModel.navigation.activePageId, "about");
  assert.equal(preview.viewModel.navigation.pages[1].id, "about");
  assert.equal(preview.viewModel.activeTemplateData.future, "kept");
  assert.ok(preview.viewModel.legacy.unknownField.preserved);
  assert.ok(contexts.some(x => x.key === "hero" && x.context.type === "hero" && x.context.pageId === "home"));
  assert.ok(contexts.some(x => x.key === "section" && x.context.type === "section" && x.context.sectionIndex === 0));
  assert.ok(preview.document.includes("<!doctype html>") && preview.document.includes("templates/business/style.css"));
  assert.ok(preview.document.includes("templates/business/script.js"));

  const inline = { renderer: { renderTemplate: () => ({ html: "<main>safe</main>", css: ".x{color:red}", javascript: "window.inlineLoaded=true;" }) }, templateId: "inline", basePath: "templates/simple/" };
  const inlineDoc = await runtime.renderTemplateDocument({}, inline);
  assert.ok(inlineDoc.includes("<style>" + "\n.x{color:red}"));
  assert.ok(inlineDoc.includes("<script>" + "\nwindow.inlineLoaded=true;"));
  const files = await runtime.renderTemplateDocument({}, { renderer: { renderTemplate: () => ({ html: "x", css: "style.css", javascript: "script.js" }) }, templateId: "simple", basePath: "templates/simple/" });
  assert.ok(files.includes('href="templates/simple/style.css"'));
  assert.ok(files.includes('src="templates/simple/script.js"'));

  runtime.configure({ loadRenderer: () => { throw new Error("broken renderer"); } });
  await assert.rejects(() => runtime.loadTemplateRenderer("simple"), e => e.message.includes("broken renderer"));
  let fallbackCalled = false;
  const fallback = await runtime.renderWithFallback(site, "simple", value => { fallbackCalled = value === site; return "legacy"; });
  assert.equal(fallback.fallback, true);
  assert.equal(fallback.result, "legacy");
  assert.equal(fallbackCalled, true);
  runtime.configure({});

  let failure = false;
  try { await runtime.renderTemplateDocument({}, { templateId: "x", renderer: { renderTemplate: () => { throw new Error("boom"); } } }); } catch (e) { failure = e.code === "RENDER_FAILED" && e.cause.message === "boom"; }
  assert.equal(failure, true);
  assert.equal(/localStorage|indexedDB/i.test(require("node:fs").readFileSync(require("node:path").resolve(__dirname, "../js/template-runtime.js"), "utf8")), false);
  console.log("Template runtime: PASS (10 templates, loading, cache, view model, images, assets, errors, fallback, storage isolation)");
})().catch(error => { console.error(error); process.exitCode = 1; });
