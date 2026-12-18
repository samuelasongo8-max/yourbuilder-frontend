"use strict";

const assert = require("node:assert/strict");
const normalizer = require("../templates/content-normalizer.js");
const renderer = require("../templates/nonprofit/renderer.js");
const configs = require("../templates/dashboard-configs.js");
const dashboard = require("../js/template-dashboard.js");
const templateData = require("../templates/template-data.js");
const manifest = require("../templates/nonprofit/template.json");

const imageUrls = new Map([
  ["organization-logo", "blob:https://builder.example/logo"],
  ["hero-image", "blob:https://builder.example/hero"],
  ["partner-logo-1", "blob:https://builder.example/partner-1"],
  ["partner-logo-2", "blob:https://builder.example/partner-2"],
  ["partner-logo-3", "blob:https://builder.example/partner-3"]
]);

const source = {
  name: "A <Nonprofit>",
  logo: "organization-logo",
  tagline: "Clean water for every community",
  about: "About & intro",
  contact: "mail@example.com",
  location: "Here",
  activePage: "about",
  pages: [
    { id: "home", name: "Home", hero: { title: "Home", text: "H", button: "Give now", imageKey: "hero-image" }, sections: [] },
    { id: "about", name: "About", hero: { title: "Saved heading", text: "Saved support copy", button: "Support us", imageKey: "hero-image" }, sections: [{ id: "s", title: "Section", text: "Text", imageKey: "" }] }
  ],
  footer: { text: "Footer", email: "mail@example.com", location: "Here" },
  templateData: { nonprofit: {
    mission: "Mission text",
    vision: "Vision text",
    donationUrl: "https://donate.example.org/give",
    programmes: [{ id: "programme-1", title: "Water wells", description: "Clean water access" }],
    statsSection: {
      enabled: true,
      heading: "Our impact",
      stats: [{ id: "stat-1", value: 1962, label: "Projects funded" }]
    },
    impactStories: [{ id: "story-1", title: "A new well", text: "Community impact" }],
    partners: [
      { id: "partner-1", name: "First Partner", imageKey: "partner-logo-1", link: "https://partner-one.example", visible: true, order: 0 },
      { id: "partner-2", name: "Hidden Partner", imageKey: "partner-logo-2", link: "", visible: false, order: 1 },
      { id: "partner-3", name: "Third Partner", imageKey: "partner-logo-3", link: "javascript:alert(1)", visible: true, order: 2 }
    ],
    partnersEnabled: true,
    partnersHomeCount: 1,
    team: [{ id: "team-1", name: "Ada", role: "Coordinator" }]
  } }
};

(async () => {
  assert.equal(manifest.access, "free");
  const model = await normalizer.buildTemplateViewModel(source, "nonprofit", async key => imageUrls.get(key) || null);
  assert.equal(model.site.logo, "organization-logo");
  assert.equal(model.site.logoImage.url, "blob:https://builder.example/logo");
  assert.deepEqual(model.templateData.nonprofit.impactStories, source.templateData.nonprofit.impactStories);
  assert.equal(model.activeTemplateData.partners, undefined);
  assert.equal(model.navigation.pages[0].templateData.nonprofit.partners[0].image.url, "blob:https://builder.example/partner-1");

  const result = await renderer.renderTemplate(model);
  assert.match(result.html, /class="nonprofit-brand"[^>]*><img src="blob:https:\/\/builder\.example\/logo" alt="" aria-hidden="true"><span class="nonprofit-brand-name">A &lt;Nonprofit&gt;<\/span><\/a>/);
  assert.match(result.html, />Home<\/a>/);
  assert.match(result.html, />About<\/a>/);
  assert.equal((result.html.match(/data-page="home"/g) || []).length, 2);
  assert.equal((result.html.match(/data-page="about"/g) || []).length, 2);
  assert.match(result.html, /aria-label="Footer navigation"/);
  assert.match(result.html, /class="nonprofit-footer-logo"[^>]*><img src="blob:https:\/\/builder\.example\/logo"/);
  assert.match(result.html, /class="nonprofit-footer-copyright">Footer<\/p>/);
  assert.match(result.html, /class="nonprofit-footer-contact"[^]*mail@example\.com/);
  assert.doesNotMatch(result.html, /WHO WE ARE|WHY WATER\?|WHAT WE DO|GET INVOLVED|FUNDRAISE/);
  assert.match(result.html, /class="nonprofit-donate" href="https:\/\/donate\.example\.org\/give">DONATE/);
  assert.match(result.html, /class="nonprofit-hero" style="--nonprofit-hero-image:url\('blob:https:\/\/builder\.example\/hero'\)"/);
  assert.match(result.html, /<h1>Saved heading<\/h1>/);
  assert.match(result.html, /Saved support copy/);
  assert.match(result.html, /class="nonprofit-cta" href="#nonprofit-contact">Support us/);
  assert.match(result.html, /data-page="about"/);
  assert.match(result.html, /id="what-we-do"/);
  assert.match(result.html, /class="nonprofit-programmes"/);
  assert.match(result.html, /id="team"/);
  assert.doesNotMatch(result.html, /Community voices|Impact stories|A new well|Community impact|impact-story|impact-stories/i);
  assert.doesNotMatch(result.html, /javascript:/i);
  assert.match(result.html, /data-page-content="partners-directory"/);
  assert.match(result.html, /First Partner logo/);
  assert.doesNotMatch(result.html, /Hidden Partner/);
  assert.match(result.html, /Third Partner logo/);
  assert.doesNotMatch(result.html, /href="javascript:alert/);
  assert.match(result.html, /href="https:\/\/partner-one\.example" target="_blank" rel="noopener noreferrer"/);
  assert.equal((result.html.match(/class="nonprofit-partner"/g) || []).length, 3);
  assert.match(result.html, /class="nonprofit-stats"/);
  assert.match(result.html, /Our impact/);
  assert.match(result.html, /data-stat-target="1962"/);
  assert.doesNotMatch(result.html, /data-stat-target="673775"|data-stat-target="194"/);
  const homeSource = structuredClone(source);
  homeSource.activePage = "home";
  const homeModel = await normalizer.buildTemplateViewModel(homeSource, "nonprofit", async key => imageUrls.get(key) || null);
  const homeResult = await renderer.renderTemplate(homeModel);
  assert.match(homeResult.html, /class="nonprofit-brand"[^>]*><img src="blob:https:\/\/builder\.example\/logo" alt="" aria-hidden="true"><span class="nonprofit-brand-name">A &lt;Nonprofit&gt;<\/span><\/a>/);
  assert.ok(homeResult.html.indexOf('class="nonprofit-stats"') < homeResult.html.indexOf('class="nonprofit-partners"'));
  assert.ok(homeResult.html.indexOf('class="nonprofit-purpose"') < homeResult.html.indexOf('class="nonprofit-stats"'));
  assert.ok(homeResult.html.indexOf('class="nonprofit-stats"') < homeResult.html.indexOf('class="nonprofit-programmes"'));
  assert.match(homeResult.html, /Projects funded/);
  assert.equal((homeResult.html.match(/class="nonprofit-partners(?:\s|")/g) || []).length, 2);
  assert.match(homeResult.html, /View more partners/);
  assert.equal((homeResult.html.match(/class="nonprofit-partner-grid"/g) || []).length, 2);
  assert.match(homeResult.html, /nonprofit-partners-heading/);
  const hiddenPartnersModel = await normalizer.buildTemplateViewModel({
    ...homeSource,
    templateData: { nonprofit: { ...homeSource.templateData.nonprofit, partnersEnabled: false } }
  }, "nonprofit");
  const hiddenPartnersResult = await renderer.renderTemplate(hiddenPartnersModel);
  assert.doesNotMatch(hiddenPartnersResult.html, /nonprofit-partners|partners-directory/);
  const hiddenStatsModel = await normalizer.buildTemplateViewModel({
    ...homeSource,
    templateData: { nonprofit: { ...homeSource.templateData.nonprofit, statsSection: { enabled: false } } }
  }, "nonprofit");
  const hiddenStatsResult = await renderer.renderTemplate(hiddenStatsModel);
  assert.doesNotMatch(hiddenStatsResult.html, /nonprofit-stats/);
  assert.equal(result.javascript, "script.js");
  assert.equal(result.css, "style.css");
  assert.equal(JSON.stringify(source.pages[1].sections[0].imageKey), JSON.stringify(""));

  const expandedSource = structuredClone(source);
  expandedSource.pages.push({
    id: "our-work-id",
    name: "Our Work",
    hero: { title: "Our work", text: "Work page", button: "", imageKey: "" },
    sections: []
  });
  let expandedModel = await normalizer.buildTemplateViewModel(expandedSource, "nonprofit");
  let expandedResult = await renderer.renderTemplate(expandedModel);
  assert.equal((expandedResult.html.match(/data-page="our-work-id"/g) || []).length, 2);
  assert.equal((expandedResult.html.match(/href="#nonprofit-page-our-work-id"/g) || []).length, 2);
  expandedSource.pages[2].name = "Programmes";
  expandedModel = await normalizer.buildTemplateViewModel(expandedSource, "nonprofit");
  expandedResult = await renderer.renderTemplate(expandedModel);
  assert.equal((expandedResult.html.match(/>Programmes<\/a>/g) || []).length, 2);
  assert.doesNotMatch(expandedResult.html, />Our Work<\/a>/);
  expandedSource.pages.splice(2, 1);
  expandedModel = await normalizer.buildTemplateViewModel(expandedSource, "nonprofit");
  expandedResult = await renderer.renderTemplate(expandedModel);
  assert.doesNotMatch(expandedResult.html, /our-work-id|Programmes<\/a>/);

  const unsafeSource = structuredClone(source);
  unsafeSource.templateData.nonprofit.donationUrl = "javascript:alert(1)";
  const unsafeModel = await normalizer.buildTemplateViewModel(unsafeSource, "nonprofit");
  const unsafeResult = await renderer.renderTemplate(unsafeModel);
  assert.doesNotMatch(unsafeResult.html, /href="javascript:/i);

  const site = {
    ...source,
    design: "nonprofit",
    templateData: { nonprofit: templateData.normalizeTemplateData("nonprofit", source.templateData.nonprofit) }
  };
  const defaultStats = templateData.normalizeTemplateData("nonprofit", {}).statsSection;
  assert.deepEqual(defaultStats.stats, []);
  assert.equal(defaultStats.heading, "");
  assert.equal(templateData.validateTemplateData("nonprofit", site.templateData.nonprofit).valid, true);
  const invalidStats = structuredClone(site.templateData.nonprofit);
  invalidStats.statsSection.stats[0].value = -1;
  assert.equal(templateData.validateTemplateData("nonprofit", invalidStats).valid, false);
  const addedStat = templateData.createRepeatableItem("nonprofit", "statsSection.stats", { value: 25, label: "New result" }, defaultStats.stats);
  assert.equal(addedStat.id.startsWith("statsSection.stats-"), true);
  const config = configs.getDashboardConfig("nonprofit");
  assert.deepEqual(config.sections.map(section => section.label), [
    "Organization Logo", "Navigation", "Hero Section", "Organization Information",
    "Mission and Vision", "Programmes", "Team", "Contact Information",
    "Additional page sections"
  ]);
  const fields = config.sections.flatMap(section => section.fields);
  assert.equal(fields.some(field => field.id === "page.templateData.nonprofit.impactStories"), false);
  assert.deepEqual(templateData.normalizeTemplateData("nonprofit", source.templateData.nonprofit).impactStories, source.templateData.nonprofit.impactStories);
  assert.equal(fields.find(field => field.id === "site.logo").type, "image");
  assert.equal(fields.find(field => field.id === "site.name").label, "Organization name");
  assert.equal(fields.find(field => field.id === "page.hero.imageKey").type, "image");
  assert.equal(fields.find(field => field.id === "page.templateData.nonprofit.donationUrl").type, "url");
  const editor = dashboard.render({ site, configs, templateData });
  assert.deepEqual(site.templateData.nonprofit.impactStories, source.templateData.nonprofit.impactStories);
  assert.match(editor, /Organization Logo/);
  assert.match(editor, /Organization name/);
  assert.match(editor, /Hero background image/);
  assert.match(editor, /data-image-field="site\.logo"/);
  assert.match(editor, /data-image-field="page\.hero\.imageKey"/);
  assert.match(editor, /Remove logo/);
  assert.match(editor, /Replace organization logo/);
  assert.match(editor, /Replace hero background image/);
  const emptyLogoEditor = dashboard.render({ site: { ...site, logo: "" }, configs, templateData });
  assert.match(emptyLogoEditor, /Upload an organization logo/);
  assert.match(emptyLogoEditor, /Upload a hero background image/);
  const noLogoModel = await normalizer.buildTemplateViewModel({ ...source, logo: "" }, "nonprofit");
  const noLogoResult = await renderer.renderTemplate(noLogoModel);
  assert.match(noLogoResult.html, /class="nonprofit-brand"[^>]*><span class="nonprofit-brand-name">A &lt;Nonprofit&gt;<\/span><\/a>/);
  const businessEditor = dashboard.render({ site: { ...site, design: "business" }, configs, templateData });
  assert.match(businessEditor, /Saved image/);
  assert.doesNotMatch(businessEditor, /Replace organization logo|Replace hero background image/);
  assert.match(editor, /Give Now button text/);
  assert.match(editor, /Donation destination/);
  assert.doesNotMatch(editor, /Community Voices|Impact Stories|Impact stories|impactStories/);

  console.log("Nonprofit template and dashboard: PASS (free access, logo/hero assets, saved copy, navigation, and dashboard controls)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
