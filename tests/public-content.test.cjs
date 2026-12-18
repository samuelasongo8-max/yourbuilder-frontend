"use strict";

const assert = require("node:assert/strict");
const content = require("../templates/public-content.js");
const ids = ["simple", "business", "portfolio", "nonprofit", "restaurant", "photography", "school", "hotel", "church", "real-estate"];
const templateData = {
  business: { products: [{ id: "empty-product", name: "", description: "" }] },
  portfolio: { skills: [{ id: "empty-skill", name: "", level: "" }], projects: [], experience: [] },
  nonprofit: { statsSection: { enabled: true, heading: "", stats: [] }, programmes: [{ id: "empty-programme", title: "", description: "" }], partners: [], team: [] },
  restaurant: { menuCategories: [{ id: "empty-category", name: "", items: [{ id: "empty-dish", name: "", description: "", price: "" }] }], openingHours: [] },
  photography: { gallery: [{ id: "empty-photo", title: "", image: { url: null } }], services: [{ id: "empty-service", name: "", description: "", price: "" }] },
  school: { programmes: [{ id: "empty-programme", title: "", description: "" }], facilities: [], staff: [], announcements: [] },
  hotel: { rooms: [{ id: "empty-room", name: "", description: "", price: "" }], amenities: [{ id: "empty-amenity", name: "", description: "" }], gallery: [{ id: "empty-photo", title: "", image: { url: null } }] },
  church: { ministries: [{ id: "empty-ministry", name: "", description: "" }], leadership: [], serviceTimes: [{ id: "empty-time", day: "", time: "", location: "" }], events: [] },
  "real-estate": { properties: [{ id: "empty-property", title: "", description: "", location: "", price: "" }], agents: [{ id: "empty-agent", name: "", role: "", phone: "" }] }
};

function model(pages) {
  return {
    site: { name: "", tagline: "", about: "", contact: { email: "" }, location: "", logo: "", logoImage: { url: null } },
    navigation: {
      activePageId: "home",
      items: pages.map(page => ({ id: page.id, name: page.name, active: page.id === "home" })),
      pages
    },
    footer: { text: "", email: "", location: "" },
    templateData: {},
    activeTemplateData: {}
  };
}

function blankPage(id, name) {
  return { id, name, hero: { title: "", text: "", button: "", image: { url: null } }, sections: [{ id: `${id}-empty`, title: "", text: "", image: { url: null } }] };
}

(async () => {
  const empty = model([blankPage("home", "Home")]);
  for (const id of ids) {
    empty.activeTemplateData = templateData[id] || {};
    const renderer = require(`../templates/${id}/renderer.js`);
    const result = await renderer.renderTemplate(empty);
    assert.doesNotMatch(result.html, /<section\b/, `${id} rendered an empty content section`);
    assert.doesNotMatch(result.html, /No (?:page|portfolio) content is available|No information available/i);
    assert.doesNotMatch(result.html, /href="#(?:simple|business|portfolio|nonprofit|restaurant|photography|school|hotel|church|real-estate)-page-home"/, `${id} linked to an empty page`);
    assert.doesNotMatch(result.html, /empty-(?:product|skill|programme|dish|photo|service|room|amenity|ministry|time|property|agent)/);
  }

  const starter = model([{
    id: "home",
    name: "Home",
    hero: { title: "Welcome to my website", text: "Tell visitors why they should choose you.", button: "Contact us", image: { url: null } },
    sections: [
      { id: "mission", title: "Our mission", text: "Our mission is to remove barriers to education and opportunity for vulnerable girls, teenage mothers and young women by providing educational support, literacy, mentorship, health support, practical skills and pathways toward economic empowerment and self-reliance.", image: { url: null } },
      ...Array.from({ length: 4 }, (_, index) => ({ id: `draft-${index}`, title: `Section ${index + 2}`, text: "Add useful information for your visitors.", image: { url: null } }))
    ]
  }]);
  starter.site = {
    name: "My New Website",
    tagline: "Welcome to my website",
    about: "Tell visitors about yourself, your organization or your business.",
    services: "Our services and activities will appear here.",
    contact: { email: "hello@example.com" },
    location: "Kenya",
    logo: "",
    logoImage: { url: null }
  };
  starter.footer = { text: `Â© ${new Date().getFullYear()} My New Website. All rights reserved.`, email: "hello@example.com", location: "Kenya" };
  for (const id of ids) {
    starter.activeTemplateData = templateData[id] || {};
    const renderer = require(`../templates/${id}/renderer.js`);
    const html = (await renderer.renderTemplate(starter)).html;
    assert.doesNotMatch(html, /<section\b|<footer\b|Welcome to my website|My New Website|hello@example\.com|Kenya/gi, `${id} showed starter placeholder data`);
  }

  const simple = require("../templates/simple/renderer.js");
  const aboutPage = blankPage("about", "About");
  aboutPage.hero.title = "An actual heading";
  aboutPage.sections = [];
  const withAbout = model([blankPage("home", "Home"), aboutPage]);
  withAbout.navigation.activePageId = "about";
  withAbout.navigation.items = withAbout.navigation.items.map(item => ({ ...item, active: item.id === "about" }));
  const added = simple.renderTemplate(withAbout).html;
  assert.match(added, /An actual heading/);
  assert.match(added, /data-simple-page="about"/);
  assert.doesNotMatch(added, /data-simple-page="home"/);

  const removed = simple.renderTemplate(model([blankPage("home", "Home")])).html;
  assert.doesNotMatch(removed, /<section\b|data-simple-page="home"|id="contact"/);
  assert.doesNotMatch(removed, /No page content is available/);

  const withStats = { ...empty, activeTemplateData: { statsSection: { enabled: true, heading: "Our results", stats: [{ id: "stat-1", value: 12, label: "Families helped" }, { id: "blank", value: 0, label: "" }] } } };
  const nonprofit = require("../templates/nonprofit/renderer.js");
  const statsHtml = (await nonprofit.renderTemplate(withStats)).html;
  assert.match(statsHtml, /Our results/);
  assert.match(statsHtml, /Families helped/);
  assert.equal((statsHtml.match(/class="nonprofit-stat"/g) || []).length, 1);

  const imagePage = blankPage("home", "Home");
  imagePage.hero.image = { url: "blob:https://example.test/hero" };
  imagePage.sections = [{ id: "image-only", title: "", text: "", image: { url: "blob:https://example.test/section" } }];
  const heroCopyClasses = {
    simple: "simple-hero-copy",
    business: "business-hero-copy",
    portfolio: "portfolio-hero-copy",
    nonprofit: "nonprofit-hero-copy",
    restaurant: "restaurant-hero-copy",
    photography: "photography-hero-copy",
    school: "school-hero-copy",
    hotel: "hotel-hero-copy",
    church: "church-hero-copy",
    "real-estate": "real-estate-hero-copy"
  };
  for (const id of ids) {
    const renderer = require(`../templates/${id}/renderer.js`);
    const html = (await renderer.renderTemplate(model([imagePage]))).html;
    assert.match(html, /blob:https:\/\/example\.test\/hero/, `${id} omitted its hero image`);
    assert.match(html, /blob:https:\/\/example\.test\/section/, `${id} omitted its section image`);
    assert.match(html, /image-only/, `${id} did not mark its image-only layouts`);
    assert.doesNotMatch(html, new RegExp(`<div class="${heroCopyClasses[id]}">`), `${id} rendered an empty image-only hero copy wrapper`);
    assert.doesNotMatch(html, /<div(?:\s[^>]*)?>\s*<\/div>/, `${id} rendered an empty image-only section copy wrapper`);
  }
  const alternatingPage = blankPage("home", "Home");
  alternatingPage.sections = [
    { id: "first-split", title: "First split", text: "First paragraph", image: { url: "blob:https://example.test/first" } },
    { id: "text-only", title: "Text-only section", text: "Keeps alternating paired sections in sequence", image: { url: null } },
    { id: "second-split", title: "Second split", text: "Second paragraph", image: { url: "blob:https://example.test/second" } }
  ];
  for (const id of ids) {
    const renderer = require(`../templates/${id}/renderer.js`);
    const html = (await renderer.renderTemplate(model([alternatingPage]))).html;
    const firstImage = html.indexOf('src="blob:https://example.test/first"');
    const firstText = html.indexOf("<h2>First split</h2>");
    const secondImage = html.indexOf('src="blob:https://example.test/second"');
    const secondText = html.indexOf("<h2>Second split</h2>");
    assert.ok(firstImage >= 0 && firstImage < firstText, `${id} should place the first image before its text`);
    assert.ok(secondText >= 0 && secondText < secondImage, `${id} should reverse the second image/text section`);
    assert.equal((html.match(/class="[^"]*image-text[^"]*"/g) || []).length, 2, `${id} should identify both image/text sections`);
    assert.equal((html.match(/class="[^"]*is-reversed[^"]*"/g) || []).length, 1, `${id} should reverse exactly the second image/text section`);
  }
  const withoutImage = simple.renderTemplate(model([blankPage("home", "Home")])).html;
  assert.doesNotMatch(withoutImage, /simple-hero|simple-section-image/);

  assert.equal(content.itemHasContent({ id: "draft", name: " ", description: "" }, ["name", "description"]), false);
  assert.equal(content.text("No information available"), "");
  console.log("Public content filtering: PASS (empty states, About visibility, stats, images, navigation, and ten templates)");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
