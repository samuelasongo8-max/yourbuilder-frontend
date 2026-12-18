"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const registry = require("../templates/registry.js");
const normalizer = require("../templates/content-normalizer.js");
const dashboard = require("../js/template-dashboard.js");

const markers = {
  simple: id => `data-simple-page-content="${id}"`,
  business: id => `data-business-page-content="${id}"`,
  portfolio: id => `data-portfolio-page-content="${id}"`,
  nonprofit: id => `data-page-content="${id}"`,
  restaurant: id => `data-page-content="${id}"`,
  photography: id => `data-page-content="${id}"`,
  school: id => `data-page-content="${id}"`,
  hotel: id => `data-page-content="${id}"`,
  church: id => `data-page-content="${id}"`,
  "real-estate": id => `data-page-content="${id}"`
};

const routes = {
  simple: id => `simple-page-${id}`,
  business: id => `business-page-${id}`,
  portfolio: id => `portfolio-page-${id}`,
  nonprofit: id => `nonprofit-page-${id}`,
  restaurant: id => `restaurant-page-${id}`,
  photography: id => `photography-page-${id}`,
  school: id => `school-page-${id}`,
  hotel: id => `hotel-page-${id}`,
  church: id => `church-page-${id}`,
  "real-estate": id => `real-estate-page-${id}`
};

function dataFor(templateId, label) {
  const imageKey = `${label}-${templateId}-image`;
  const itemName = `${label}-${templateId}-content`;
  switch (templateId) {
    case "business":
      return { products: [{ id: `${label}-product`, name: itemName, description: `${itemName} details`, imageKey }] };
    case "portfolio":
      return { professionalTitle: `${label} professional`, skills: [], projects: [{ id: `${label}-project`, title: itemName, description: `${itemName} details`, imageKey }], experience: [] };
    case "nonprofit":
      return { mission: `${itemName} mission`, vision: `${itemName} vision`, programmes: [{ id: `${label}-programme`, title: itemName, description: `${itemName} details`, imageKey }], team: [] };
    case "restaurant":
      return { menuCategories: [{ id: `${label}-category`, name: itemName, items: [{ id: `${label}-dish`, name: itemName, description: `${itemName} details`, price: "$12", imageKey }] }], openingHours: [] };
    case "photography":
      return { professionalTitle: `${label} photographer`, gallery: [{ id: `${label}-photo`, title: itemName, description: `${itemName} details`, category: "Work", imageKey }], services: [] };
    case "school":
      return { programmes: [{ id: `${label}-school-programme`, title: itemName, description: `${itemName} details`, imageKey }], facilities: [], staff: [], announcements: [] };
    case "hotel":
      return { rooms: [{ id: `${label}-room`, name: itemName, description: `${itemName} details`, price: "$200", imageKey }], amenities: [], gallery: [] };
    case "church":
      return { ministries: [{ id: `${label}-ministry`, name: itemName, description: `${itemName} details`, imageKey }], leadership: [], serviceTimes: [], events: [] };
    case "real-estate":
      return { properties: [{ id: `${label}-property`, title: itemName, description: `${itemName} details`, location: "Nairobi", price: "$300,000", imageKey }], agents: [] };
    default:
      return {};
  }
}

function articleFor(html, marker) {
  const markerIndex = html.indexOf(marker);
  assert.notEqual(markerIndex, -1, `Missing page marker ${marker}`);
  const start = html.lastIndexOf("<article", markerIndex);
  let cursor = start;
  let depth = 0;
  while (cursor < html.length) {
    const opening = html.indexOf("<article", cursor);
    const closing = html.indexOf("</article>", cursor);
    if (opening !== -1 && (closing === -1 || opening < closing)) {
      depth++;
      cursor = opening + "<article".length;
    } else if (closing !== -1) {
      depth--;
      cursor = closing + "</article>".length;
      if (depth === 0) return html.slice(start, cursor);
    } else {
      break;
    }
  }
  throw new Error(`Could not find closing article for ${marker}`);
}

const templateIds = registry.getAllTemplates().map(template => template.id);

(async () => {
  for (const templateId of templateIds) {
    const legacyData = dataFor(templateId, "HOME");
    const aboutData = dataFor(templateId, "ABOUT");
    const source = {
      design: templateId,
      name: "Shared organization",
      tagline: "Shared identity",
      about: "GLOBAL_LEGACY_ONLY",
      contact: "shared@example.test",
      location: "Shared location",
      activePage: "about-page",
      pages: [
        {
          id: "home-page",
          name: "Home",
          about: "HOME_PAGE_ABOUT",
          hero: { title: "HOME_PAGE_HERO", text: "Home-only supporting copy", imageKey: "home-hero" },
          sections: [{ id: "home-section-id", title: "HOME_PAGE_SECTION", text: "Home section copy", imageKey: "home-section" }]
        },
        {
          id: "about-page",
          name: "About",
          about: "ABOUT_PAGE_ABOUT",
          hero: { title: "ABOUT_PAGE_HERO", text: "About-only supporting copy", imageKey: "about-hero" },
          sections: [{ id: "about-section-id", title: "ABOUT_PAGE_SECTION", text: "About section copy", imageKey: "about-section" }],
          templateData: { [templateId]: aboutData }
        },
        { id: "empty-page", name: "Empty", about: "", hero: {}, sections: [] }
      ],
      templateData: { [templateId]: legacyData },
      footer: { text: "Shared footer", email: "footer@example.test", location: "Shared location" }
    };
    const original = JSON.stringify(source);
    const resolved = [];
    const model = await normalizer.buildTemplateViewModel(source, templateId, async (key, context) => {
      resolved.push({ key, context });
      return `https://images.example/${context.pageId || "shared"}/${key}.jpg`;
    });
    const assets = await require(`../templates/${templateId}/renderer.js`).renderTemplate(model);
    const home = articleFor(assets.html, markers[templateId]("home-page"));
    const about = articleFor(assets.html, markers[templateId]("about-page"));

    assert.ok(home.includes("HOME_PAGE_HERO"), `${templateId} lost Home hero content`);
    assert.ok(home.includes("HOME_PAGE_ABOUT"), `${templateId} lost Home-specific About content`);
    assert.ok(home.includes("HOME_PAGE_SECTION"), `${templateId} lost Home section content`);
    if (templateId !== "simple") {
      assert.ok(home.includes(`HOME-${templateId}-content`), `${templateId} legacy template data was not scoped to Home`);
    }
    assert.ok(!home.includes("ABOUT_PAGE_HERO"), `${templateId} leaked About hero into Home`);
    assert.ok(!home.includes("ABOUT_PAGE_ABOUT"), `${templateId} leaked About copy into Home`);
    assert.ok(!home.includes(`ABOUT-${templateId}-content`), `${templateId} leaked About template data into Home`);

    assert.ok(about.includes("ABOUT_PAGE_HERO"), `${templateId} lost About hero content`);
    assert.ok(about.includes("ABOUT_PAGE_ABOUT"), `${templateId} lost About-specific copy`);
    assert.ok(about.includes("ABOUT_PAGE_SECTION"), `${templateId} lost About section content`);
    if (templateId !== "simple") {
      assert.ok(about.includes(`ABOUT-${templateId}-content`), `${templateId} lost page-specific template data`);
    }
    assert.ok(!about.includes("HOME_PAGE_HERO"), `${templateId} leaked Home hero into About`);
    assert.ok(!about.includes("HOME_PAGE_ABOUT"), `${templateId} leaked Home copy into About`);
    assert.ok(!about.includes(`HOME-${templateId}-content`), `${templateId} leaked Home template data into About`);
    assert.ok(!home.includes("GLOBAL_LEGACY_ONLY") && !about.includes("GLOBAL_LEGACY_ONLY"));

    const aboutHref = `href="#${routes[templateId]("about-page")}"`;
    assert.ok(assets.html.includes(aboutHref), `${templateId} header navigation misses About`);
    assert.ok(assets.html.includes('aria-label="Footer navigation"'), `${templateId} footer navigation is missing`);
    assert.ok(assets.html.includes(aboutHref), `${templateId} footer navigation misses About`);
    assert.ok(!assets.html.includes(routes[templateId]("empty-page")), `${templateId} links to an empty page`);
    assert.ok(!assets.html.includes(markers[templateId]("empty-page")), `${templateId} rendered an empty page`);
    assert.ok(resolved.some(item => item.context.type === "hero" && item.context.pageId === "home-page"));
    assert.ok(resolved.some(item => item.context.type === "hero" && item.context.pageId === "about-page"));
    if (templateId !== "simple") {
      assert.ok(resolved.some(item => item.context.type === "template" && item.context.pageId === "home-page"));
      assert.ok(resolved.some(item => item.context.type === "template" && item.context.pageId === "about-page"));
    }
    assert.equal(JSON.stringify(source), original, `${templateId} mutated stored page data`);
  }

  const dashboardSite = {
    activePage: "about-page",
    pages: [
      { id: "home-page", name: "Home", hero: { title: "Home title", imageKey: "home-image" }, sections: [{ id: "home-section", title: "Home section" }] },
      { id: "about-page", name: "About", hero: { title: "About title", imageKey: "about-image" }, sections: [{ id: "about-section", title: "About section" }] }
    ]
  };
  assert.equal(dashboard.read(dashboardSite, "page.hero.title"), "About title");
  dashboard.write(dashboardSite, "page.hero.title", "Edited About title");
  assert.equal(dashboardSite.pages[0].hero.title, "Home title");
  assert.equal(dashboardSite.pages[1].hero.title, "Edited About title");
  assert.equal(dashboardSite.pages[0].hero.imageKey, "home-image");
  assert.equal(dashboardSite.pages[1].sections[0].id, "about-section");

  const savedSite = {
    email: "pages@example.test",
    plan: "premium",
    design: "simple",
    name: "Page test",
    activePage: "home",
    pages: [
      { id: "home", name: "Home", hero: { title: "Home saved", text: "", button: "", imageKey: "home-image" }, sections: [{ id: "home-section", title: "Home content", text: "" }] },
      { id: "about-id", name: "About", hero: { title: "About saved", text: "", button: "", imageKey: "about-image" }, sections: [{ id: "about-section", title: "About content", text: "" }] }
    ]
  };
  const storage = new Map([["sitebuilder_v1_state", JSON.stringify({
    users: [{ email: savedSite.email, password: "test-password" }],
    current: savedSite.email,
    sites: { [savedSite.email]: savedSite }
  })]]);
  const appElement = { innerHTML: "" };
  const context = {
    console,
    document: { getElementById: id => id === "app" ? appElement : null },
    window: { addEventListener() {} },
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, String(value))
    },
    structuredClone, Date, Math, JSON, String, Number, Boolean, Array, Object,
    Map, Set, WeakMap, RegExp, Error, Promise
  };
  context.globalThis = context;
  const appSource = fs.readFileSync(path.resolve(__dirname, "../js/app.js"), "utf8");
  vm.runInNewContext(appSource, context, { filename: "js/app.js" });
  context.selectPage("about-id");
  assert.equal(context.selectedPage().hero.title, "About saved");
  context.movePage("about-id", -1);
  assert.deepEqual(context.currentSite().pages.map(page => page.id), ["about-id", "home"]);
  assert.equal(context.currentSite().activePage, "about-id");
  assert.equal(context.currentSite().pages[1].hero.imageKey, "home-image");
  assert.deepEqual(
    JSON.parse(storage.get("sitebuilder_v1_state")).sites[savedSite.email].pages.map(page => page.id),
    ["about-id", "home"]
  );

  const legacy = await normalizer.buildTemplateViewModel({
    about: "Legacy About content",
    pages: [
      { id: "home", name: "Home", hero: {}, sections: [] },
      { id: "about", name: "About", about: "", hero: {}, sections: [] }
    ]
  }, "simple");
  assert.equal(legacy.navigation.pages[0].about, "Legacy About content");
  assert.equal(legacy.navigation.pages[1].about, "");

  console.log("Page isolation: PASS (10 templates, per-page content/data/images, navigation, footer, and legacy preservation)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
