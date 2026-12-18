"use strict";

const assert = require("assert");
const templateData = require("../templates/template-data.js");

const source = {
  products: [
    { id: "product-1", name: "One", unknownField: "preserve" },
    { id: "product-2", name: "Two" }
  ]
};
const sourceBefore = JSON.stringify(source);
const first = templateData.normalizeTemplateData("business", source);
const second = templateData.normalizeTemplateData("business", first);

assert.deepStrictEqual(first.products.map(item => item.id), ["product-1", "product-2"]);
assert.deepStrictEqual(second.products.map(item => item.id), ["product-1", "product-2"]);
assert.strictEqual(first.products[0].unknownField, "preserve");
assert.strictEqual(JSON.stringify(source), sourceBefore);

const missingId = { products: [{ name: "Needs an ID" }] };
const missingFirst = templateData.normalizeTemplateData("business", missingId);
const missingSecond = templateData.normalizeTemplateData("business", missingFirst);
assert.strictEqual(missingFirst.products[0].id, undefined);
assert.strictEqual(missingSecond.products[0].id, undefined);

const createdOne = templateData.createRepeatableItem(
  "business", "products", { name: "New one" }, ["product-1"]
);
const createdTwo = templateData.createRepeatableItem(
  "business", "products", { name: "New two" }, ["product-1", createdOne.id]
);
assert.ok(createdOne.id);
assert.ok(createdTwo.id);
assert.notStrictEqual(createdOne.id, createdTwo.id);

const invalid = {
  products: [
    { id: "duplicate", name: "First" },
    { id: "duplicate", name: "Second" },
    { name: "Missing" }
  ]
};
const invalidBefore = JSON.stringify(invalid);
const report = templateData.validateTemplateData("business", invalid);
assert.strictEqual(report.valid, false);
assert.ok(report.errors.some(error => error.includes("duplicate id")));
assert.ok(report.errors.some(error => error.includes("stable non-empty")));
assert.strictEqual(JSON.stringify(invalid), invalidBefore);

console.log("Template data stable-ID audit: PASS");
