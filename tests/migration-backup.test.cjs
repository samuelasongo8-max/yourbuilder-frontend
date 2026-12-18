"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.resolve(__dirname, "../js/app.js"), "utf8");
const accountEmail = "owner@example.test";
const password = "legacy-password-must-not-export";
const imageKey = `${accountEmail}:${accountEmail}:home:hero`;
const site = {
  email: accountEmail,
  name: "Migration test",
  design: "business",
  contact: "public-contact@example.test",
  pages: [{
    id: "home",
    name: "Home",
    hero: { title: "Keep this", imageKey },
    sections: [],
    templateData: { business: { products: [{ id: "stable-product", name: "Keep me" }] } }
  }],
  activePage: "home"
};
const savedState = {
  users: [{ email: accountEmail, password }],
  current: accountEmail,
  sites: { [accountEmail]: site }
};
const storageValue = JSON.stringify(savedState);
const storedImages = new Map([
  [imageKey, new Blob(["image data"], { type: "image/png" })],
  [`${accountEmail}:${accountEmail}:unused`, new Blob(["unused"], { type: "image/png" })]
]);
const elements = new Map([
  ["app", { innerHTML: "" }],
  ["backup-download", { disabled: false }],
  ["backup-status", { textContent: "" }]
]);
const downloads = [];
let transactionMode;
let storedState = storageValue;
let downloadBlob;

const database = {
  transaction(_store, mode) {
    transactionMode = mode;
    return {
      objectStore() {
        return {
          get(key) {
            const request = {};
            queueMicrotask(() => {
              request.result = storedImages.get(key);
              request.onsuccess?.();
            });
            return request;
          }
        };
      }
    };
  }
};
const indexedDB = {
  open() {
    const request = {};
    queueMicrotask(() => {
      request.result = database;
      request.onsuccess?.();
    });
    return request;
  }
};
class TestFileReader {
  readAsDataURL(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString("base64")}`;
      this.onload();
    }, () => this.onerror());
  }
}
const url = {
  createObjectURL(blob) {
    downloadBlob = blob;
    return "blob:test-backup";
  },
  revokeObjectURL() {}
};
const document = {
  body: { appendChild() {} },
  getElementById: id => elements.get(id) || null,
  createElement() {
    return {
      href: "",
      download: "",
      click() { downloads.push(this.download); },
      remove() {}
    };
  }
};
const context = {
  console,
  document,
  window: { indexedDB, addEventListener() {} },
  localStorage: {
    getItem: () => storedState,
    setItem: (_key, value) => { storedState = String(value); }
  },
  indexedDB,
  FileReader: TestFileReader,
  Blob,
  URL: url,
  setTimeout: callback => callback(),
  structuredClone,
  Date,
  Math,
  JSON,
  String,
  Number,
  Boolean,
  Array,
  Object,
  Map,
  Set,
  WeakMap,
  RegExp,
  Error,
  Promise
};
context.globalThis = context;
vm.runInNewContext(source, context, { filename: "js/app.js" });

context.exportLegacyBackup().then(async () => {
  assert.equal(transactionMode, undefined, "backup must not open IndexedDB for writing");
  assert.equal(storedState, storageValue, "backup must not change LocalStorage");
  assert.equal(downloads.length, 1);
  assert.match(downloads[0], /^yourbuilder-Migration-test-backup\.json$/);

  const backup = JSON.parse(await downloadBlob.text());
  assert.equal(backup.format, "yourbuilder-legacy-backup");
  assert.equal(backup.website.pages[0].id, "home");
  assert.equal(backup.website.pages[0].templateData.business.products[0].id, "stable-product");
  assert.equal(backup.website.contact, "public-contact@example.test");
  assert.equal("email" in backup.website, false);
  assert.equal(backup.images.length, 1);
  assert.equal(backup.images[0].key, "legacy-image-1");
  assert.equal(backup.website.pages[0].hero.imageKey, "legacy-image-1");
  assert.match(backup.backupId, /^legacy-[a-f0-9]{16}$/);
  assert.match(backup.images[0].dataUrl, /^data:image\/png;base64,/);
  assert.equal(JSON.stringify(backup).includes(accountEmail), false);
  assert.equal(JSON.stringify(backup).includes(password), false);
  assert.equal(elements.get("backup-status").textContent, "Backup downloaded. It contains 1 page(s) and 1 image(s).");
  await context.exportLegacyBackup();
  const repeatedBackup = JSON.parse(await downloadBlob.text());
  assert.equal(repeatedBackup.backupId, backup.backupId, "identical exports must have a stable migration ID");
  console.log("Legacy backup: PASS (content and referenced image exported; credentials and browser data untouched)");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
