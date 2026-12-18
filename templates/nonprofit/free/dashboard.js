(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.YourBuilderNonprofitFreeDashboard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const field = (id, label, type, extra) => ({
    id: id === "site.contact.email" ? "site.contact" : id === "site.about" ? "page.about" : id.startsWith("templateData.") ? `page.${id}` : id,
    label, type, required: false, ...(extra || {})
  });
  const section = (id, label, fields) => ({ id, label, fields });
  const config = Object.freeze({
    templateId: "nonprofit", variant: "free", configVersion: 2,
    sections: [
      section("logo", "Organization Logo", [field("site.logo", "Organization logo", "image", {
        uploadLabel: "Upload an organization logo", replaceLabel: "Replace organization logo", removeLabel: "Remove logo"
      })]),
      section("navigation", "Navigation", [field("templateData.nonprofit.donationUrl", "Donation destination", "url")]),
      section("hero", "Hero Section", [
        field("page.hero.title", "Hero heading", "textarea", { required: true }),
        field("page.hero.text", "Supporting paragraph", "textarea", { maxWords: 75 }),
        field("page.hero.imageKey", "Hero background image", "image", {
          uploadLabel: "Upload a hero background image", replaceLabel: "Replace hero background image", removeLabel: "Remove hero image"
        }),
        field("page.hero.button", "Give Now button text", "text")
      ]),
      section("organization", "Organization Information", [
        field("site.name", "Organization name", "text", { required: true }),
        field("site.tagline", "Tagline", "text"),
        field("site.about", "About the organization", "textarea", { maxWords: 150 })
      ]),
      section("mission", "Mission and Vision", [
        field("templateData.nonprofit.mission", "Mission", "textarea", { maxWords: 150 }),
        field("templateData.nonprofit.vision", "Vision", "textarea", { maxWords: 150 })
      ]),
      section("programmes", "Programmes", [field("templateData.nonprofit.programmes", "Programmes", "repeater", { itemFields: [
        field("title", "Programme name", "text", { required: true }),
        field("description", "Description", "textarea"),
        field("imageKey", "Programme image", "image")
      ] })]),
      section("team", "Team", [field("templateData.nonprofit.team", "Team members", "repeater", { itemFields: [
        field("name", "Name", "text", { required: true }),
        field("role", "Role", "text"),
        field("imageKey", "Photo", "image")
      ] })]),
      section("contact", "Contact Information", [
        field("site.contact", "Contact email", "email"),
        field("site.location", "Location", "text")
      ]),
      section("sections", "Additional page sections", [field("page.sections", "Website sections", "repeater", { itemFields: [
        field("title", "Section title", "text", { required: true }),
        field("text", "Section text", "textarea", { maxWords: 50 }),
        field("imageKey", "Section image", "image")
      ] })])
    ]
  });
  return Object.freeze({ getDashboardConfig: () => JSON.parse(JSON.stringify(config)) });
});
