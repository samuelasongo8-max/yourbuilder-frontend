"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const dashboard = require("../js/template-dashboard.js");
const configs = require("../templates/dashboard-configs.js");
const templateData = require("../templates/template-data.js");

const appSource = fs.readFileSync(path.resolve(__dirname, "../js/app.js"), "utf8");

function createContext(savedState, values) {
  const storage = new Map([["sitebuilder_v1_state", JSON.stringify(savedState)]]);
  const elements = new Map(Object.entries(values || {}));
  const app = { innerHTML: "" };
  elements.set("app", app);
  const window = { addEventListener() {} };
  const document = { getElementById: id => elements.get(id) || null };
  const context = {
    console, document, window, structuredClone, Date, Math, JSON, String, Number,
    Boolean, Array, Object, Map, Set, WeakMap, RegExp, Error, Promise,
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, String(value))
    },
    confirm: () => true,
    alert: message => { context.alerts.push(message); },
    alerts: []
  };
  context.globalThis = context;
  vm.runInNewContext(appSource, context, { filename: "js/app.js" });
  return { context, storage, elements, app };
}

const accountA = {
  email: "a@example.test", password: "password-a", name: "Account A website",
  plan: "free", design: "simple", pages: [{ id: "home", name: "Home", hero: { title: "A", text: "", button: "", imageKey: "" }, sections: [] }],
  activePage: "home", templateData: { business: { products: [{ id: "a-product", name: "Only A" }] } }
};
const accountB = {
  email: "b@example.test", password: "password-b", name: "Account B website",
  plan: "free", design: "business", pages: [{ id: "home", name: "Home", hero: { title: "B", text: "", button: "", imageKey: "" }, sections: [] }],
  activePage: "home", templateData: { business: { products: [{ id: "b-product", name: "Only B" }] } }
};
const savedState = {
  users: [
    { email: accountA.email, password: accountA.password },
    { email: accountB.email, password: accountB.password }
  ],
  current: accountA.email,
  sites: { [accountA.email]: accountA, [accountB.email]: accountB }
};

{
  const { context, elements, storage } = createContext(savedState, {
    email: { value: "" }, password: { value: "" }, authmsg: { textContent: "" }
  });
  elements.get("email").value = "not-an-email";
  elements.get("password").value = "password";
  context.signup();
  assert.equal(elements.get("authmsg").textContent, "Enter a valid email address.");
  assert.equal(JSON.parse(storage.get("sitebuilder_v1_state")).users.length, 2);

  elements.get("email").value = accountB.email.toUpperCase();
  elements.get("password").value = accountB.password;
  context.login();
  assert.equal(context.currentSite().name, "Account B website");
  context.updateSite({ name: "Updated B" }, false);
  context.logout();
  elements.get("email").value = accountA.email;
  elements.get("password").value = accountA.password;
  context.login();
  assert.equal(context.currentSite().name, "Account A website");
  assert.equal(context.currentSite().templateData.business.products[0].id, "a-product");
  context.logout();
  const persisted = JSON.parse(storage.get("sitebuilder_v1_state"));
  assert.equal(persisted.sites[accountB.email].name, "Updated B");
  assert.equal(persisted.sites[accountA.email].name, "Account A website");
}

{
  const page = { id: "home", name: "Home", hero: { title: "Saved", text: "", button: "", imageKey: "hero-key" }, sections: [] };
  const { context, elements } = createContext({
    users: [{ email: accountA.email, password: accountA.password }],
    current: accountA.email,
    sites: { [accountA.email]: { ...accountA, pages: [page], activePage: "home" } }
  }, {
    "page-name": { value: "   ", focus() { this.focused = true; } },
    "image-status": { textContent: "", className: "" }
  });
  context.savePageContent();
  assert.equal(context.currentSite().pages[0].name, "Home");
  assert.equal(elements.get("image-status").textContent, "Page name is required.");
  assert.equal(elements.get("page-name").focused, true);
}

{
  const { context, elements } = createContext({
    users: [{ email: accountA.email, password: accountA.password }],
    current: accountA.email,
    sites: { [accountA.email]: { ...accountA, contact: "valid@example.test" } }
  }, {
    contactemail: { value: "invalid-address", focus() { this.focused = true; } },
    "information-status": { textContent: "", className: "" },
    sitename: { value: "Changed name" }, tagline: { value: "" }, about: { value: "" },
    services: { value: "" }, location: { value: "" }
  });
  context.saveInformation();
  assert.equal(context.currentSite().name, "Account A website");
  assert.equal(elements.get("information-status").textContent, "Enter a valid contact email address.");
}

{
  const site = {
    design: "business", activePage: "home", pages: [{ id: "home", name: "Home", hero: {}, sections: [] }],
    templateData: { business: { products: [{ id: "product-1", name: "Photo item", imageKey: "image-key" }] } }
  };
  const html = dashboard.render({ site, configs, templateData });
  assert.match(html, /data-image-preview/);
  assert.match(html, /data-image-remove/);
  assert.match(html, /Loading saved image/);

  const { context, elements } = createContext({
    users: [{ email: accountA.email, password: accountA.password }], current: accountA.email,
    sites: { [accountA.email]: { ...accountA, pages: [{ ...accountA.pages[0], hero: { ...accountA.pages[0].hero, imageKey: "hero-key" } }] } }
  }, { "image-status": { textContent: "", className: "" } });
  context.removeImage("hero", null).then(() => {
    assert.equal(context.currentSite().pages[0].hero.imageKey, "hero-key");
    assert.match(elements.get("image-status").textContent, /IndexedDB is unavailable/);
    console.log("Frontend reliability: PASS (account isolation, validation, page names, image controls, and safe removal failure)");
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
