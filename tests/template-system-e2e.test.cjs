"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const registry = require("../templates/registry.js");
const content = require("../templates/content-normalizer.js");
const dashboard = require("../js/template-dashboard.js");
const configs = require("../templates/dashboard-configs.js");
const templateData = require("../templates/template-data.js");
const runtime = require("../js/template-runtime.js");

const root = path.resolve(__dirname, "..");
const appSource = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const ids = ["simple", "business", "portfolio", "nonprofit", "restaurant", "photography", "school", "hotel", "church", "real-estate"];
const imageBlobUrl = "blob:https://builder.example/e2e-image";

const namespaces = {
  business: { products: [{ id: "product-1", name: "E2E product", description: "Preserved product", imageKey: "template-business", unknownProduct: true }], unknownBusiness: "keep" },
  portfolio: { professionalTitle: "E2E designer", skills: [{ id: "skill-1", name: "Research", level: "Expert" }], projects: [{ id: "project-1", title: "E2E project", description: "Preserved project", url: "https://example.test/work", imageKey: "template-portfolio" }], experience: [{ id: "experience-1", role: "Designer", organization: "Studio", description: "E2E experience" }], unknownPortfolio: "keep" },
  nonprofit: { mission: "E2E mission", vision: "E2E vision", programmes: [{ id: "programme-1", title: "E2E programme", description: "Programme detail", imageKey: "template-nonprofit" }], impactStories: [{ id: "story-1", title: "E2E story", text: "Impact detail", imageKey: "" }], team: [{ id: "team-1", name: "E2E team member", role: "Coordinator", imageKey: "" }] },
  restaurant: { menuCategories: [{ id: "category-1", name: "E2E menu", items: [{ id: "menu-item-1", name: "E2E dish", description: "Fresh ingredients", price: "$12", imageKey: "template-restaurant" }] }], openingHours: [{ id: "hours-1", day: "Monday", hours: "9:00–17:00" }] },
  photography: { gallery: [{ id: "photo-1", title: "E2E photograph", description: "Gallery detail", category: "Portraits", imageKey: "template-photography" }], services: [{ id: "service-1", name: "E2E service", description: "Session details", price: "$100" }] },
  school: { programmes: [{ id: "school-programme-1", title: "E2E learning", description: "Programme details", imageKey: "template-school" }], facilities: [{ id: "facility-1", name: "E2E facility", description: "Facility details", imageKey: "" }], staff: [{ id: "staff-1", name: "E2E teacher", role: "Teacher", imageKey: "" }], announcements: [{ id: "announcement-1", title: "E2E announcement", text: "School update", imageKey: "" }] },
  hotel: { rooms: [{ id: "room-1", name: "E2E suite", description: "Suite detail", price: "$200", imageKey: "template-hotel" }], amenities: [{ id: "amenity-1", name: "E2E amenity", description: "Amenity detail" }], gallery: [{ id: "hotel-photo-1", title: "E2E hotel photo", imageKey: "" }] },
  church: { ministries: [{ id: "ministry-1", name: "E2E ministry", description: "Ministry detail", imageKey: "template-church" }], leadership: [{ id: "leader-1", name: "E2E leader", role: "Pastor", imageKey: "" }], serviceTimes: [{ id: "service-time-1", day: "Sunday", time: "10:00", location: "Main hall" }], events: [{ id: "event-1", title: "E2E event", text: "Event detail", imageKey: "" }] },
  "real-estate": { properties: [{ id: "property-1", title: "E2E property", description: "Property detail", location: "Nairobi", price: "$300,000", imageKey: "template-real-estate" }], agents: [{ id: "agent-1", name: "E2E agent", role: "Broker", phone: "555-0100", imageKey: "" }] }
};

const expectedContent = {
  simple: "E2E hero",
  business: "E2E product",
  portfolio: "E2E project",
  nonprofit: "E2E mission",
  restaurant: "E2E dish",
  photography: "E2E photograph",
  school: "E2E learning",
  hotel: "E2E suite",
  church: "E2E ministry",
  "real-estate": "E2E property"
};

const site = {
  email: "e2e@example.test",
  plan: "premium",
  design: "business",
  name: "<Cedar & Finch>",
  tagline: "A thoughtful welcome",
  about: "A <script>alert(1)</script> must stay text.",
  services: "Services remain attached to the site.",
  contact: "contact@cedar.example",
  location: "Nairobi",
  activePage: "about-page",
  footer: { text: "E2E footer", email: "footer@cedar.example", location: "Kenya", unknownFooter: true },
  pages: [
    { id: "home-page", name: "Home", hero: { title: "Home hero", text: "Home copy", button: "Explore", imageKey: "hero-home" }, sections: [{ id: "section-home", title: "Home section", text: "Home section copy", imageKey: "section-home" }] },
    { id: "about-page", name: "About", hero: { title: "E2E hero", text: "About copy", button: "Contact", imageKey: "hero-about" }, sections: [{ id: "section-about", title: "About section", text: "About section copy", imageKey: "section-about" }], templateData: namespaces }
  ],
  templateData: {
    ...namespaces,
    unknownNamespace: { keep: true }
  },
  unknownSite: { keep: true }
};
const originalSite = JSON.stringify(site);

function templateConfig(id) {
  return JSON.parse(fs.readFileSync(path.join(root, "templates", id, "template.json"), "utf8"));
}

function createAppContext(initialSite) {
  const storage = new Map([["sitebuilder_v1_state", JSON.stringify({
    users: [{ email: initialSite.email, password: "e2e-password" }],
    current: initialSite.email,
    sites: { [initialSite.email]: initialSite }
  })]]);
  const appElement = { innerHTML: "" };
  const dashboardRoot = { innerHTML: "", addEventListener() {} };
  let dashboardOptions = null;
  const window = { YourBuilderTemplates: registry, addEventListener() {} };
  window.YourBuilderDashboardConfigs = configs;
  window.YourBuilderTemplateData = templateData;
  window.YourBuilderTemplateDashboard = {
    mount(rootElement, options) { dashboardOptions = options; }
  };
  const document = {
    getElementById(id) {
      if (id === "app") return appElement;
      if (id === "template-dashboard-root") return dashboardRoot;
      return null;
    }
  };
  const alerts = [];
  const context = {
    console, document, window,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    structuredClone, Date, Math, JSON, String, Number, Boolean, Array, Object,
    Map, Set, WeakMap, RegExp, Error, Promise,
    confirm: () => true, alert: message => alerts.push(message)
  };
  context.globalThis = context;
  vm.runInNewContext(appSource, context, { filename: "js/app.js" });
  return { context, storage, alerts, getDashboardOptions: () => dashboardOptions };
}

(async () => {
  assert.deepEqual(registry.getAllTemplates().map(item => item.id), ids);
  for (const id of ids) {
    const metadata = registry.getTemplateById(id);
    const folder = path.join(root, "templates", id);
    const manifest = templateConfig(id);
    assert.equal(manifest.id, id);
    for (const file of ["renderer.js", "style.css", "script.js", "index.html"]) {
      assert.ok(fs.existsSync(path.join(folder, file)), `${id}/${file} is missing`);
    }
    assert.ok(metadata.previewImagePath);
    assert.ok(fs.existsSync(path.join(root, metadata.previewImagePath)), `${id} preview is missing`);
    assert.equal(configs.dashboardConfigExists(id), true, `${id} dashboard config is missing`);
    assert.ok(templateData.getAllTemplateIds().includes(id), `${id} data namespace is missing`);

    const loaded = await runtime.loadTemplateRenderer(id);
    assert.equal(loaded.templateId, id);
    assert.equal(typeof loaded.renderer.renderTemplate, "function");
    assert.equal(loaded.metadata.folderPath, `templates/${id}/`);
    assert.ok(loaded.paths.css.endsWith(`${id}${path.sep}style.css`));
    assert.ok(loaded.paths.javascript.endsWith(`${id}${path.sep}script.js`));

    const dashboardConfig = configs.getDashboardConfig(id);
    const editorHtml = dashboard.render({ site: { ...site, design: id }, configs, templateData });
    assert.ok(editorHtml.includes("Template content"), `${id} editor did not render`);
    for (const section of dashboardConfig.sections) {
      assert.ok(editorHtml.includes(section.label), `${id} editor section missing: ${section.label}`);
    }
    assert.match(editorHtml, /data-field="site\.contact"[^>]*value="contact@cedar\.example"/);
    if (id === "restaurant") {
      assert.match(editorHtml, /data-nested-repeater="items"/);
      assert.match(editorHtml, /E2E dish/);
    }

    for (const section of dashboardConfig.sections) {
      for (const field of section.fields) {
        if (field.type !== "repeater") continue;
        const items = dashboard.repeaterItems({ ...site, design: id }, field);
        const beforeIds = items.map(item => item.id);
        const added = field.id.startsWith("templateData.")
          ? templateData.createRepeatableItem(id, field.id.split(".")[2], {}, items)
          : { id: "new-section", title: "Added section", text: "", imageKey: "" };
        assert.ok(added && added.id, `${id} could not create an item for ${field.id}`);
        items.push(added);
        assert.deepEqual(items.slice(0, beforeIds.length).map(item => item.id), beforeIds);
        if (field.id.startsWith("templateData.")) {
          assert.equal(templateData.validateTemplateData(id, site.templateData[id]).valid, true, `${id} collection validation failed`);
        }
        added.title = "Edited item";
        assert.equal(added.title, "Edited item");
        items.pop();
        assert.deepEqual(items.map(item => item.id), beforeIds);
      }
    }

    const preview = await runtime.buildTemplatePreview(site, id, async (key, context) => {
      assert.ok(context.type === "hero" || context.type === "section" || context.type === "template");
      return imageBlobUrl;
    }, { baseUrl: "https://builder.example/" });
    assert.equal(preview.viewModel.template.id, id);
    assert.equal(preview.viewModel.navigation.activePageId, "about-page");
    const assetFolder = id === "nonprofit" ? "templates/nonprofit/free" : `templates/${id}`;
    assert.ok(preview.document.includes(`https://builder.example/${assetFolder}/style.css`));
    assert.ok(preview.document.includes(`https://builder.example/${assetFolder}/script.js`));
    assert.ok(!preview.document.includes("<base "), "preview must preserve template fragment navigation");
    assert.match(preview.document, /document\.addEventListener\('click'/);
    assert.ok(preview.document.includes(expectedContent[id]), `${id} did not render its template content`);
    assert.ok(preview.document.includes(imageBlobUrl), `${id} did not render resolved image data`);
    assert.match(preview.document, /data-[a-z-]*page-content/);
    assert.ok(preview.document.includes("&lt;Cedar &amp; Finch&gt;"));
    assert.ok(!preview.document.includes("<script>alert(1)</script>"));
    assert.equal(preview.viewModel.templateData.unknownNamespace.keep, true);
    assert.equal(preview.viewModel.legacy.unknownSite.keep, true);
    assert.equal(preview.viewModel.navigation.pages[1].hero.image.key, "hero-about");
    assert.equal(preview.viewModel.navigation.pages[1].hero.image.url, imageBlobUrl);
    assert.equal(preview.viewModel.navigation.pages[1].sections[0].image.key, "section-about");
    assert.equal(preview.viewModel.navigation.pages[1].sections[0].image.url, imageBlobUrl);
    const activeImageItem = {
      business: () => preview.viewModel.activeTemplateData.products[0],
      portfolio: () => preview.viewModel.activeTemplateData.projects[0],
      nonprofit: () => preview.viewModel.activeTemplateData.programmes[0],
      restaurant: () => preview.viewModel.activeTemplateData.menuCategories[0].items[0],
      photography: () => preview.viewModel.activeTemplateData.gallery[0],
      school: () => preview.viewModel.activeTemplateData.programmes[0],
      hotel: () => preview.viewModel.activeTemplateData.rooms[0],
      church: () => preview.viewModel.activeTemplateData.ministries[0],
      "real-estate": () => preview.viewModel.activeTemplateData.properties[0]
    }[id]?.();
    if (activeImageItem) {
      assert.equal(activeImageItem.imageKey, `template-${id}`);
      assert.equal(activeImageItem.image.url, imageBlobUrl);
    }
    if (id === "restaurant") {
      assert.ok(preview.document.includes(`<img src="${imageBlobUrl}" alt="E2E dish"`));
    }
    assert.equal(preview.document.includes("javascript:alert(1)"), false);
  }

  assert.equal(JSON.stringify(site), originalSite, "preview or dashboard mutated persisted site data");
  assert.equal(namespaces.restaurant.menuCategories[0].items[0].id, "menu-item-1");
  {
    const category = namespaces.restaurant.menuCategories[0];
    const originalIds = category.items.map(item => item.id);
    const added = templateData.createRepeatableItem(
      "restaurant", "menuCategories.items", { name: "Added dish" }, category.items
    );
    assert.ok(added && added.id);
    category.items.push(added);
    added.name = "Edited dish";
    assert.equal(added.name, "Edited dish");
    assert.equal(templateData.validateTemplateData("restaurant", namespaces.restaurant).valid, true);
    category.items.splice(category.items.indexOf(added), 1);
    assert.deepEqual(category.items.map(item => item.id), originalIds);
  }

  const access = createAppContext(site);
  const freeSite = access.context.currentSite();
  freeSite.plan = "free";
  freeSite.design = "simple";
  for (const id of ids) {
    await access.context.selectDesign(id);
    assert.equal(access.context.currentSite().design, id);
    assert.equal(access.context.currentSite().plan, "free");
  }
  assert.equal(access.context.currentSite().unknownSite.keep, true);
  assert.equal(access.context.currentSite().pages[1].id, "about-page");
  assert.equal(access.context.currentSite().templateData.restaurant.menuCategories[0].items[0].id, "menu-item-1");
  assert.equal(await access.context.selectDesign("not-a-template"), false);
  assert.equal(access.context.currentSite().design, "real-estate");
  assert.ok(access.alerts.some(message => message.includes("Invalid template selection")));

  const dashboardSave = createAppContext(site);
  dashboardSave.context.information();
  const dashboardOptions = dashboardSave.getDashboardOptions();
  assert.ok(dashboardOptions);
  dashboardOptions.site.contact = "saved-from-dashboard@example.test";
  dashboardOptions.onSave(dashboardOptions.site);
  const persistedSite = JSON.parse(dashboardSave.storage.get("sitebuilder_v1_state"))
    .sites[site.email];
  assert.equal(persistedSite.contact, "saved-from-dashboard@example.test");
  assert.equal(typeof persistedSite.contact, "string");

  for (const id of ids.filter(templateId => templateId !== "simple" && templateId !== "business" && templateId !== "portfolio")) {
    const renderer = require(path.join(root, "templates", id, "renderer.js"));
    const model = await content.buildTemplateViewModel(site, id, async () => "javascript:alert(1)");
    const output = await renderer.renderTemplate(model, { css: "style.css", javascript: "script.js" });
    assert.equal(output.html.includes("javascript:alert(1)"), false, `${id} accepted a script URL`);
  }

  assert.match(appSource, /sandbox="allow-scripts allow-forms allow-same-origin"/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, "index.html"), "utf8"), /templates\/(?:simple|business|portfolio|nonprofit|restaurant|photography|school|hotel|church|real-estate)\/script\.js/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, "js/template-runtime.js"), "utf8"), /localStorage|indexedDB/);
  assert.match(appSource, /indexedDB\.open\(DB_NAME,1\)/);
  assert.match(appSource, /localStorage\.setItem\(KEY,JSON\.stringify\(state\)\)/);

  runtime.configure({
    registry: { getTemplateById: () => ({ id: "unsafe", status: "active", folderPath: "../outside/" }) }
  });
  await assert.rejects(() => runtime.loadTemplateRenderer("unsafe"), error => error.code === "UNSAFE_TEMPLATE_PATH");
  runtime.configure({});
  await assert.rejects(
    () => runtime.renderTemplateDocument({}, {
      templateId: "simple",
      basePath: "templates/simple/",
      renderer: { renderTemplate: () => ({ html: "<main>test</main>", css: "../outside.css", javascript: "script.js" }) }
    }),
    error => error.code === "UNSAFE_ASSET_PATH"
  );
  const fallback = await runtime.renderWithFallback(site, "invalid-template", () => "legacy-fallback");
  assert.equal(fallback.fallback, true);
  assert.equal(fallback.result, "legacy-fallback");

  const source = fs.readFileSync(path.join(root, "js/template-dashboard.js"), "utf8");
  assert.match(source, /data-nested-repeater/);
  console.log("Template system E2E: PASS (10 templates, dashboards, data preservation, access, images, previews, fallback, and safety checks)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
