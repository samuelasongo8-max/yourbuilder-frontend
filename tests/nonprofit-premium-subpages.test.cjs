"use strict";

const assert = require("node:assert/strict");
const normalizer = require("../templates/content-normalizer.js");
const premium = require("../templates/nonprofit/premium/renderer.js");
const free = require("../templates/nonprofit/free/renderer.js");
const dashboard = require("../templates/nonprofit/premium/dashboard.js");

(async () => {
  const site = {
    name: "Community Foundation",
    activePage: "home",
    pages: [
      { id: "home", name: "Home", hero: { title: "Welcome", text: "Our work" }, sections: [] },
      { id: "about", name: "About Us", hero: { title: "About the foundation", text: "A page two" }, sections: [] },
      { id: "contact", name: "Contact", hero: { title: "Contact", text: "Reach us" }, sections: [] }
    ],
    premiumSubpagesParentPageId: "about",
    premiumSubpages: [
      { id: "subpage-1", name: "Our Approach", status: "published", hero: { heading: "A distinct first page", paragraph: "First paragraph", mediaKey: "http://127.0.0.1:3001/api/websites/507f1f77bcf86cd799439011/media/507f1f77bcf86cd799439013", mediaType: "video/mp4" }, sections: [{ id: "a", heading: "First section", paragraph: "First only", imageKey: "http://127.0.0.1:3001/api/websites/507f1f77bcf86cd799439011/media/507f1f77bcf86cd799439014" }] },
      { id: "subpage-2", name: "Our Impact", status: "published", hero: { heading: "A distinct second page", paragraph: "Second paragraph" }, sections: [{ id: "b", heading: "Second section", paragraph: "Second only" }] },
      { id: "subpage-3", name: "Our Future", status: "published", hero: { heading: "A distinct third page", paragraph: "Third paragraph" }, sections: [{ id: "c", heading: "Third section", paragraph: "Third only" }] }
    ]
  };
  const resolveMedia = async key => key ? key : null;
  const model = await normalizer.buildTemplateViewModel(site, "nonprofit", resolveMedia, "premium");
  const rendered = await premium.renderTemplate(model, { css: "", javascript: "" });
  assert.match(rendered.html, /<details class="nonprofit-nav-dropdown" data-parent-page="about"><summary>About Us<\/summary>/);
  assert.match(rendered.html, /href="#nonprofit-page-about" data-page="about">About Us overview/);
  const topNav = rendered.html.match(/<nav class="nonprofit-nav"[\s\S]*?<\/nav>/)?.[0] || "";
  for (const index of [1, 2, 3]) {
    const destination = `nonprofit-page-subpage-${index}`;
    assert.equal((topNav.match(new RegExp(`href="#${destination}" data-page="subpage-${index}"`, "g")) || []).length, 1);
    assert.equal((rendered.html.match(new RegExp(`id="${destination}" data-page-content="subpage-${index}"`, "g")) || []).length, 1);
  }
  assert.match(rendered.html, /First section/);
  assert.match(rendered.html, /Second section/);
  assert.match(rendered.html, /Third section/);
  assert.match(rendered.html, /data-subpage-video muted loop playsinline/);
  assert.equal((topNav.match(/<details class="nonprofit-nav-dropdown"/g) || []).length, 1);
  assert.equal((topNav.match(/data-page="subpage-[123]"/g) || []).length, 3);
  const dashboardCards = dashboard.renderSubpageCards(site.premiumSubpages, { name: "Our programmes" });
  assert.equal((dashboardCards.match(/Child of Our programmes/g) || []).length, 3);
  site.premiumSubpages[1].status = "draft";
  const mixedStatusCards = dashboard.renderSubpageCards(site.premiumSubpages, { name: "Our programmes" });
  assert.equal((mixedStatusCards.match(/class="premium-subpage-card"/g) || []).length, 3);
  assert.equal((mixedStatusCards.match(/>Published<\/span>/g) || []).length, 2);
  assert.equal((mixedStatusCards.match(/>Draft<\/span>/g) || []).length, 1);
  const mixedStatusModel = await normalizer.buildTemplateViewModel(site, "nonprofit", resolveMedia, "premium");
  const mixedStatusRendered = await premium.renderTemplate(mixedStatusModel, { css: "", javascript: "" });
  const mixedStatusNav = mixedStatusRendered.html.match(/<nav class="nonprofit-nav"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.equal((mixedStatusNav.match(/data-page="subpage-[123]"/g) || []).length, 3);
  assert.match(mixedStatusNav, /data-page="subpage-2"/);
  assert.match(mixedStatusRendered.html, /id="nonprofit-page-subpage-2" data-page-content="subpage-2"/);
  assert.equal(site.premiumSubpages[1].status, "draft", "rendering must not change the saved status");
  site.premiumSubpages[1].status = "published";

  const renamedSite = {
    ...site,
    pages: site.pages.map(page => page.id === "about" ? { ...page, name: "Renamed programmes" } : page)
  };
  const renamedModel = await normalizer.buildTemplateViewModel(renamedSite, "nonprofit", resolveMedia, "premium");
  const renamedRendered = await premium.renderTemplate(renamedModel, { css: "", javascript: "" });
  assert.equal(renamedModel.premiumSubpagesParentPageId, "about");
  assert.match(renamedRendered.html, /<details class="nonprofit-nav-dropdown" data-parent-page="about"><summary>Renamed programmes<\/summary>/);
  for (const index of [1, 2, 3]) {
    assert.match(renamedRendered.html, new RegExp(`href="#nonprofit-page-subpage-${index}" data-page="subpage-${index}"`));
    assert.match(renamedRendered.html, new RegExp(`data-page-content="subpage-${index}"`));
  }

  site.premiumSubpages[2].status = "draft";
  const draftModel = await normalizer.buildTemplateViewModel(site, "nonprofit", resolveMedia, "premium");
  const draftRendered = await premium.renderTemplate(draftModel, { css: "", javascript: "" });
  assert.match(draftRendered.html, /A distinct third page|Third section/);
  assert.match(draftRendered.html.match(/<nav class="nonprofit-nav"[\s\S]*?<\/nav>/)?.[0] || "", /data-page="subpage-3"/);
  site.premiumSubpages[2].status = "published";
  const republishedModel = await normalizer.buildTemplateViewModel(site, "nonprofit", resolveMedia, "premium");
  const republishedRendered = await premium.renderTemplate(republishedModel, { css: "", javascript: "" });
  assert.match(republishedRendered.html.match(/<nav class="nonprofit-nav"[\s\S]*?<\/nav>/)?.[0] || "", /data-page="subpage-3"/);
  assert.match(republishedRendered.html, /id="nonprofit-page-subpage-3" data-page-content="subpage-3"/);

  site.premiumSubpages.forEach(item => { item.status = "draft"; });
  const allDraftModel = await normalizer.buildTemplateViewModel(site, "nonprofit", resolveMedia, "premium");
  const allDraftRendered = await premium.renderTemplate(allDraftModel, { css: "", javascript: "" });
  const allDraftNav = allDraftRendered.html.match(/<nav class="nonprofit-nav"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.match(allDraftNav, /nonprofit-nav-dropdown/, "saved drafts keep the parent dropdown available");
  assert.equal((allDraftNav.match(/data-page="subpage-[123]"/g) || []).length, 3);
  assert.match(allDraftRendered.html, /data-page-content="subpage-1"/);
  assert.match(allDraftRendered.html, /data-page-content="subpage-2"/);
  assert.match(allDraftRendered.html, /data-page-content="subpage-3"/);
  assert.ok(site.premiumSubpages.every(item => item.status === "draft"));

  const freeModel = await normalizer.buildTemplateViewModel(site, "nonprofit", resolveMedia, "free");
  const freeRendered = await free.renderTemplate(freeModel, { css: "", javascript: "" });
  assert.doesNotMatch(freeRendered.html, /Manage Subpages|Our Approach|A distinct first page/);

  const defaults = dashboard.defaultSubpages();
  assert.equal(defaults.length, 3);
  assert.deepEqual(defaults.map(item => item.id), ["subpage-1", "subpage-2", "subpage-3"]);
  const cards = dashboard.renderSubpageCards(defaults);
  assert.equal((cards.match(/class="premium-subpage-card"/g) || []).length, 3);
  assert.equal((cards.match(/Edit Subpage/g) || []).length, 3);
  assert.equal((cards.match(/Preview/g) || []).length, 3);
  assert.equal((cards.match(/Delete Subpage/g) || []).length, 3);
  console.log("Premium Nonprofit subpages: PASS (3 independent child pages, second-page dropdown, media, drafts, Free isolation)");
})().catch(error => { console.error(error); process.exitCode = 1; });
