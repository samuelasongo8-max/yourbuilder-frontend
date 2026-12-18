"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const registry = require("../templates/registry.js");

const appSource = fs.readFileSync(path.resolve(__dirname, "../js/app.js"), "utf8");
const site = { email: "premium-selection@example.test", plan: "free", design: "simple", pages: [{ id: "home", name: "Home", hero: {}, sections: [] }], activePage: "home" };
const storage = new Map([["sitebuilder_v1_state", JSON.stringify({ users: [], current: site.email, sites: { [site.email]: site } })]]);
const appElement = { innerHTML: "" };
const window = { YourBuilderTemplates: registry, addEventListener() {} };
const document = { getElementById: id => id === "app" ? appElement : null, createElement() { throw new Error("Unexpected script creation"); }, head: { appendChild() {} } };
const context = {
  console, document, window,
  localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, String(value)) },
  structuredClone, Date, Math, JSON, String, Number, Boolean, Array, Object, Map, Set, WeakMap, RegExp, Error, Promise,
  confirm: () => true, alert: message => { throw new Error(message); }
};
context.globalThis = context;
vm.runInNewContext(appSource, context, { filename: "js/app.js" });
const initial = vm.runInNewContext("currentSite()", context);
assert.doesNotMatch(vm.runInNewContext("nav()", context), /Manage Subpages/, "the subpage link is hidden outside Premium Nonprofit");
const originalPages = JSON.stringify(initial.pages);
const originalTemplateData = JSON.stringify(initial.templateData || {});

const preview = registry.getTemplateById("nonprofit");
const card = vm.runInNewContext("premiumNonprofitCard", context)(preview, site);
assert.match(card, /Premium Nonprofit/);
assert.match(card, /templates\/nonprofit\/premium\/preview\.svg/);
assert.ok(fs.existsSync(path.resolve(__dirname, "../templates/nonprofit/premium/preview.svg")));
assert.match(card, /Use Premium Nonprofit/);
assert.match(card, /selectPremiumNonprofit\(\)/);
assert.doesNotMatch(card, /gallery-card locked|Upgrade to select/);

let openedPremiumDashboard = false;
context.information = () => { openedPremiumDashboard = true; };
assert.equal(vm.runInNewContext("selectPremiumNonprofit()", context), true);
const selected = vm.runInNewContext("currentSite()", context);
assert.equal(selected.design, "nonprofit");
assert.equal(selected.templateVariants.nonprofit, "premium");
assert.match(vm.runInNewContext("nav()", context), /Manage Subpages/, "selecting Premium Nonprofit shows its dedicated subpage route");
assert.equal(JSON.stringify(selected.pages), originalPages, "selecting Premium keeps every existing page intact");
assert.equal(JSON.stringify(selected.templateData || {}), originalTemplateData, "selecting Premium does not overwrite Free template data");
assert.equal(openedPremiumDashboard, true, "selection opens the Premium dashboard directly");
vm.runInNewContext("currentSite().templateVariants.nonprofit = 'free'", context);
assert.doesNotMatch(vm.runInNewContext("nav()", context), /Manage Subpages/, "the subpage route is absent from Free Nonprofit");

const appCss = fs.readFileSync(path.resolve(__dirname, "../css/style.css"), "utf8");
assert.doesNotMatch(appCss, /premium-nonprofit-card/, "Premium selection reuses the existing gallery styling");
console.log("Premium Nonprofit selection: PASS (dedicated card, no payment lock, direct Premium dashboard routing)");
