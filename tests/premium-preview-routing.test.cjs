const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const appSource = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");

test("Premium Nonprofit dashboard and public previews use the existing Premium renderer directly", async () => {
  const start = appSource.indexOf("async function siteHTML()");
  const end = appSource.indexOf("async function preview()", start);
  const source = appSource.slice(start, end);
  const calls = [];
  const renderedDocument = "<!doctype html><html><body><main class=\"nonprofit-site-premium\"></main></body></html>";
  const runtime = {
    async buildTemplatePreview(site, templateId, resolver, options) {
      calls.push({ method: "buildTemplatePreview", site, templateId, resolver, options });
      return { rendererAssets: { variant: "premium" }, document: renderedDocument };
    },
    async renderWithFallback() {
      calls.push({ method: "renderWithFallback" });
      return { fallback: true, result: "wrong legacy design" };
    }
  };
  const context = {
    currentSite: () => ({ design: "nonprofit", templateVariants: { nonprofit: "premium" }, pages: [] }),
    nonprofitVersion: site => site.templateVariants.nonprofit,
    backendReady: false,
    getTemplateRuntime: async () => runtime,
    templateImageResolver: async () => null,
    window: { location: { href: "http://localhost:5173/" } },
    URL,
    JSON
  };
  vm.runInNewContext(`${source}; result=siteHTML();`, context);
  const html = await context.result;
  assert.equal(html, renderedDocument);
  assert.deepEqual(calls.map(call => call.method), ["buildTemplatePreview"]);
  assert.equal(calls[0].templateId, "nonprofit");
  assert.equal(calls[0].site.templateVariants.nonprofit, "premium");
});

test("full preview writes the generated document without creating a blob URL", async () => {
  const start = appSource.indexOf("async function openPublic()");
  const end = appSource.indexOf("function render()", start);
  const source = appSource.slice(start, end);
  const written = [];
  const tab = {
    closed: false,
    close() { this.closed = true; },
    document: {
      open() { written.push("open"); },
      write(html) { written.push(html); },
      close() { written.push("close"); }
    }
  };
  const context = {
    window: { open: () => tab },
    siteHTML: async () => "<html><body>Premium Nonprofit</body></html>",
    alert(message) { throw new Error(message); },
    console
  };
  vm.runInNewContext(`${source}; result=openPublic();`, context);
  await context.result;
  assert.deepEqual(written, ["open", "<html><body>Premium Nonprofit</body></html>", "close"]);
  assert.doesNotMatch(source, /createObjectURL|blob:/);
});
