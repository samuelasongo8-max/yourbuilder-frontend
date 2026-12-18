"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const runtime = require("../js/template-runtime.js");

const root = path.resolve(__dirname, "..");

(async () => {
  const site = {
    design: "nonprofit",
    templateVariants: { nonprofit: "premium" },
    name: "Stories Test Foundation",
    contact: "hello@example.test",
    communityStories: [
      { id: "story-1", title: "Published One", date: "2026-02-01", image: "story-image-1", excerpt: "First excerpt", body: "Full story one", published: true },
      { id: "story-2", title: "Published Two", date: "2026-01-02", image: "https://media.example.test/story-2.jpg", excerpt: "Second excerpt", body: "Full story two" },
      { id: "story-3", title: "Published Three", date: "2025-12-03", image: "assets/community/three.svg", excerpt: "Third excerpt", body: "Full story three", published: true },
      { id: "story-4", title: "Published Four", date: "2025-11-04", image: "assets/community/four.svg", excerpt: "Fourth excerpt", body: "Full story four", published: true },
      { id: "draft-1", title: "Private Draft", date: "2026-03-01", image: "assets/community/draft.svg", excerpt: "Not public", body: "Draft body", published: false }
    ],
    pages: [{
      id: "home", name: "Home", about: "The existing shared About content.",
      hero: { title: "Premium welcome", text: "Video hero copy", button: "Donate", imageKey: "" },
      sections: [],
      templateData: {
        nonprofit: {
          mission: "Shared mission remains.", vision: "Shared vision remains.",
          programmes: [{ id: "programme-1", title: "Our Programs", description: "Shared program details." }],
          partners: [{ id: "partner-1", name: "Existing partner", visible: true }]
        },
        nonprofitPremium: { impactHighlights: [{ id: "impact-1", title: "Impact highlight", description: "Remaining section" }], homepageVideoHero: {
          videoKey: "hero-video", videoType: "video/mp4", heading: "Premium video heading", paragraph: "Premium video introduction."
        } }
      }
    }],
    activePage: "home"
  };
  const preview = await runtime.buildTemplatePreview(site, "nonprofit", async key => ({
    "hero-video": "https://media.example.test/hero.mp4",
    "story-image-1": "https://media.example.test/story-1.webp"
  }[key] || null));
  const html = preview.document;
  assert.equal(preview.rendererAssets.variant, "premium");
  assert.match(html, /nonprofit-video-hero-media/);
  const positions = [
    html.indexOf("Premium video heading"),
    html.indexOf("<h2>About</h2>"),
    html.indexOf("<h2>Our Programs</h2>"),
    html.indexOf("Community Updates &amp; Stories"),
    html.indexOf("Impact highlights")
  ];
  assert.ok(positions.every(position => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), "the story section follows the video, About, and programs");
  assert.match(html, /https:\/\/media\.example\.test\/story-1\.webp/);
  assert.match(html, /The existing shared About content\./);
  assert.match(html, /Shared mission remains\./);
  assert.match(html, /Shared program details\./);
  assert.match(html, /Existing partner/);
  assert.match(html, /data-page-content="community-updates"/);
  assert.match(html, /data-page="community-updates">View all stories/);
  assert.match(html, /data-story-target="community-story-story-1"/);
  assert.equal((html.match(/class="nonprofit-community-card"/g) || []).length, 3, "the homepage features up to three stories");
  assert.match(html, /Published Four/);
  assert.doesNotMatch(html, /Private Draft|Not public|Draft body/);

  const freeSite = structuredClone(site);
  freeSite.templateVariants.nonprofit = "free";
  const freePreview = await runtime.buildTemplatePreview(freeSite, "nonprofit", async key =>
    key === "story-image-1" ? "https://media.example.test/story-1.webp" : null);
  assert.equal(freePreview.rendererAssets.variant, "free");
  assert.doesNotMatch(freePreview.document, /Community Updates &amp; Stories|Published One|Published Four|Private Draft/);

  global.window = {};
  require("../js/community-updates.js");
  const communityUpdates = global.window.CommunityUpdates;
  const manager = communityUpdates.renderManager(site.communityStories);
  assert.match(manager, /type="file"/);
  assert.match(manager, /Choose a story image from this device/);
  assert.match(manager, /computer or phone/);
  assert.doesNotMatch(manager, /Image URL|Google Drive/);
  assert.match(manager, /Publish this story on the Premium website/);
  assert.match(manager, /data-story-preview/);
  delete global.window;

  const app = fs.readFileSync(path.join(root, "js/app.js"), "latin1");
  assert.match(app, /site\.design==='nonprofit'&&nonprofitVersion\(site\)==='premium'\)items\.push\(\['stories','Community Updates'\]\)/);
  assert.match(app, /page==='stories'&&currentSite\(\)\.design==='nonprofit'&&nonprofitVersion\(\)==='premium'/);
  console.log("Premium Nonprofit community stories: PASS (Premium-only, saved story rendering, publish filtering, fourth section, archive, shared data)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
