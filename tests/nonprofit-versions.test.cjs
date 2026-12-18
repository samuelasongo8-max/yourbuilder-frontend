"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const runtime = require("../js/template-runtime.js");
const normalizer = require("../templates/content-normalizer.js");
const dashboard = require("../js/template-dashboard.js");
const configs = require("../templates/dashboard-configs.js");
const templateData = require("../templates/template-data.js");

const root = path.resolve(__dirname, "..");
const files = ["index.html", "style.css", "renderer.js", "script.js"];

(async () => {
  for (const version of ["free", "premium"]) {
    for (const file of files) {
      assert.ok(fs.existsSync(path.join(root, "templates", "nonprofit", version, file)), `${version}/${file} exists`);
    }
  }

  const legacyFreeData = {
    mission: "Existing free mission", vision: "Existing free vision",
    programmes: [{ id: "free-programme", title: "Free programme", description: "Keep me" }],
    impactStories: [], partners: [], team: [], statsSection: { enabled: true, heading: "", stats: [] }
  };
  const premiumData = {
    impactHighlights: [{ id: "premium-highlight", title: "Premium highlight", description: "Separate content" }],
    programmes: [{ id: "premium-programme", title: "Premium programme", description: "Premium copy" }],
    donationUrl: "https://example.test/give"
  };
  const site = {
    design: "nonprofit", templateVariants: { nonprofit: "free" },
    name: "Version test", tagline: "A purpose led organization", contact: "hello@example.test",
    pages: [{ id: "home", name: "Home", hero: { title: "Welcome", text: "A message", button: "Give" }, sections: [], templateData: { nonprofit: legacyFreeData, nonprofitPremium: premiumData } }],
    activePage: "home", templateData: { nonprofit: legacyFreeData }
  };
  const before = JSON.stringify(site);

  const freePreview = await runtime.buildTemplatePreview(site, "nonprofit");
  assert.equal(freePreview.rendererAssets.variant, "free");
  assert.equal(freePreview.rendererAssets.basePath, "templates/nonprofit/free/");
  assert.ok(freePreview.document.includes("templates/nonprofit/free/style.css"));
  assert.ok(freePreview.document.includes("templates/nonprofit/free/script.js"));
  assert.ok(freePreview.document.includes("Existing free mission"));
  assert.ok(!freePreview.document.includes("Premium highlight"));

  site.templateVariants.nonprofit = "premium";
  const premiumPreview = await runtime.buildTemplatePreview(site, "nonprofit");
  assert.equal(premiumPreview.rendererAssets.variant, "premium");
  assert.equal(premiumPreview.rendererAssets.basePath, "templates/nonprofit/premium/");
  assert.ok(premiumPreview.document.includes("templates/nonprofit/premium/style.css"));
  assert.ok(premiumPreview.document.includes("templates/nonprofit/premium/script.js"));
  assert.ok(premiumPreview.document.includes("nonprofit-site-premium"));
  assert.ok(premiumPreview.document.includes("Premium highlight"));
  assert.ok(premiumPreview.document.includes("Existing free mission"));
  assert.ok(premiumPreview.document.includes("Free programme"));
  assert.ok(premiumPreview.document.includes("https://example.test/give"));

  const freeConfig = configs.getDashboardConfig("nonprofit", "free");
  const premiumConfig = configs.getDashboardConfig("nonprofit", "premium");
  assert.equal(freeConfig.variant, "free");
  assert.equal(premiumConfig.variant, "premium");
  assert.ok(freeConfig.sections.some(section => section.fields.some(field => field.id.includes("templateData.nonprofit.mission"))));
  assert.ok(premiumConfig.sections.some(section => section.fields.some(field => field.id.includes("templateData.nonprofitPremium.impactHighlights"))));
  assert.ok(premiumConfig.sections.some(section => section.fields.some(field => field.id.includes("templateData.nonprofit.programmes"))));
  assert.notDeepEqual(freeConfig, premiumConfig);

  const editorSite = {
    design: "nonprofit", activePage: "home",
    pages: [{ id: "home", name: "Home", sections: [], templateData: { nonprofitPremium: premiumData } }]
  };
  const premiumEditor = dashboard.render({ site: editorSite, configs, templateData, variant: "premium" });
  assert.match(premiumEditor, /Premium · Impact highlights/);
  assert.ok(premiumEditor.includes("nonprofitPremium") && premiumEditor.includes("impactHighlights"));
  const premiumCollection = dashboard.repeaterItems(editorSite, { id: "page.templateData.nonprofitPremium.impactHighlights" });
  const added = templateData.createRepeatableItem("nonprofit", "premium.impactHighlights", { title: "Added premium" }, premiumCollection);
  assert.equal(added.title, "Added premium");
  assert.ok(added.id);
  assert.equal(premiumCollection[0].id, "premium-highlight");

  const freeCss = fs.readFileSync(path.join(root, "templates/nonprofit/free/style.css"), "utf8");
  const premiumCss = fs.readFileSync(path.join(root, "templates/nonprofit/premium/style.css"), "utf8");
  const freeScript = fs.readFileSync(path.join(root, "templates/nonprofit/free/script.js"), "utf8");
  const premiumScript = fs.readFileSync(path.join(root, "templates/nonprofit/premium/script.js"), "utf8");
  assert.notEqual(freeCss, premiumCss);
  assert.notEqual(freeScript, premiumScript);

  const freeViewModel = await normalizer.buildTemplateViewModel(site, "nonprofit", null, "free");
  const premiumViewModel = await normalizer.buildTemplateViewModel(site, "nonprofit", null, "premium");
  assert.equal(freeViewModel.activeTemplateData.mission, "Existing free mission");
  assert.equal(premiumViewModel.activeTemplateData.impactHighlights[0].title, "Premium highlight");
  assert.equal(premiumViewModel.page.templateData.nonprofit.mission, "Existing free mission");
  assert.equal(premiumViewModel.page.templateData.nonprofit.programmes[0].title, "Free programme");
  assert.equal(premiumViewModel.page.templateData.nonprofitPremium.impactHighlights[0].title, "Premium highlight");
  assert.equal(JSON.stringify({ ...site, templateVariants: { nonprofit: "free" } }), before);
  console.log("Nonprofit versions: PASS (independent files, dashboards, data, and selected preview routing)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
