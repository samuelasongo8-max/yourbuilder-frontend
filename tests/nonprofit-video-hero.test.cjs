"use strict";

const assert = require("node:assert/strict");
const runtime = require("../js/template-runtime.js");
const premiumDashboard = require("../templates/nonprofit/premium/dashboard.js");
const freeRenderer = require("../templates/nonprofit/free/renderer.js");
const videoController = require("../../backends/controllers/mediaController.js");

(async () => {
  const site = {
    design: "nonprofit",
    templateVariants: { nonprofit: "premium" },
    name: "Video hero test",
    about: "Homepage story copy.",
    pages: [{
      id: "home", name: "Home", hero: { title: "Fallback title", text: "Fallback copy", imageKey: "fallback-image" }, sections: [],
      templateData: { nonprofit: {
        mission: "Shared Free mission remains on Premium.",
        programmes: [{ id: "shared-programme", title: "Shared programme", description: "Shared programme details" }]
      }, nonprofitPremium: { homepageVideoHero: {
        videoKey: "video-key-1", videoType: "video/webm", heading: "Save more lives", paragraph: "A separate Premium homepage introduction."
      } } }
    }, {
      id: "about", name: "About", about: "The existing About page stays intact.", hero: { title: "About heading", text: "About introduction" }, sections: []
    }],
    activePage: "home"
  };
  const videoPreview = await runtime.buildTemplatePreview(site, "nonprofit", async key => {
    if (key === "video-key-1") return "https://media.example.test/video/1";
    if (key === "fallback-image") return "https://media.example.test/fallback.jpg";
    return null;
  });
  assert.equal(videoPreview.rendererAssets.basePath, "templates/nonprofit/premium/");
  assert.match(videoPreview.document, /<video[^>]*autoplay[^>]*muted[^>]*loop[^>]*playsinline/);
  assert.match(videoPreview.document, /<source src="https:\/\/media\.example\.test\/video\/1" type="video\/webm">/);
  assert.match(videoPreview.document, /<h1>Save more lives<\/h1>/);
  assert.match(videoPreview.document, /<p>A separate Premium homepage introduction\.<\/p>/);
  assert.match(videoPreview.document, /Shared Free mission remains on Premium\./);
  assert.match(videoPreview.document, /Shared programme details/);
  assert.ok(videoPreview.document.indexOf('<section class="nonprofit-video-hero') < videoPreview.document.indexOf('<section class="nonprofit-story'));
  assert.match(videoPreview.document, /data-page-content="about"/);
  assert.match(videoPreview.document, /The existing About page stays intact\./);

  const fallbackSite = structuredClone(site);
  fallbackSite.pages[0].templateData.nonprofitPremium.homepageVideoHero.videoKey = "";
  fallbackSite.pages[0].templateData.nonprofitPremium.homepageVideoHero.videoType = "";
  const fallbackPreview = await runtime.buildTemplatePreview(fallbackSite, "nonprofit", async key =>
    key === "fallback-image" ? "https://media.example.test/fallback.jpg" : null
  );
  assert.match(fallbackPreview.document, /nonprofit-video-hero[^>]*is-fallback/);
  assert.ok(fallbackPreview.document.includes("--nonprofit-hero-image:url('https://media.example.test/fallback.jpg')"));
  assert.ok(!fallbackPreview.document.includes("<video class=\"nonprofit-video-hero-media\""));
  assert.match(fallbackPreview.document, /<h1>Save more lives<\/h1>/);

  const dashboardHtml = premiumDashboard.renderHomepageVideoHero({ heading: "Editable", paragraph: "Editable copy" });
  assert.match(dashboardHtml, /Homepage Video Hero Settings/);
  assert.match(dashboardHtml, /accept="video\/mp4,video\/webm,\.mp4,\.webm"/);
  assert.match(dashboardHtml, /Hero Heading \(H1\)/);
  assert.match(dashboardHtml, /Hero Paragraph/);
  assert.match(dashboardHtml, /Save Changes/);
  assert.match(dashboardHtml, /Remove video/);

  const freeView = await require("../templates/content-normalizer.js").buildTemplateViewModel(site, "nonprofit", null, "free");
  const freeHtml = (await freeRenderer.renderTemplate(freeView)).html;
  assert.ok(!freeHtml.includes("nonprofit-video-hero"), "video hero must not enter Free renderer output");
  assert.ok(!freeHtml.includes("Save more lives"), "Premium hero content must remain separate from Free");
  assert.match(freeHtml, /data-page-content="about"/);
  assert.match(freeHtml, /The existing About page stays intact\./);

  assert.deepEqual([...videoController.ALLOWED_VIDEO_TYPES], ["video/mp4", "video/webm"]);
  assert.equal(videoController.MAX_VIDEO_BYTES, 50 * 1024 * 1024);
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
  await videoController.uploadImage({ get: name => name === "content-type" ? "video/quicktime" : "", body: Buffer.from("x") }, response, error => { throw error; });
  assert.equal(response.statusCode, 415, "unsupported web video formats are rejected");
  console.log("Premium Nonprofit video hero: PASS (rendering, fallback, dashboard fields, format checks, Free isolation)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
