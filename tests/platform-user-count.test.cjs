const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const appSource = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const helpers = appSource.slice(
  appSource.indexOf("function clearPlatformUserCountPolling()"),
  appSource.indexOf("function legacyTestContext()")
);

test("overview includes a dedicated platform account metric", () => {
  const overviewStart = appSource.indexOf("function overview(){");
  const overviewEnd = appSource.indexOf("function ", overviewStart + "function overview(){".length);
  const overviewSource = appSource.slice(overviewStart, overviewEnd);
  assert.match(overviewSource, /PLATFORM USERS/);
  assert.match(overviewSource, /data-platform-user-count/);
  assert.match(overviewSource, /Registered accounts/);
});

test("overview account metric refreshes after registrations and account deletions", async () => {
  let count = 12;
  let intervalCallback;
  let intervalDelay;
  let clearedInterval;
  const output = { textContent: "", isConnected: true };
  const root = { querySelector: selector => selector === "[data-platform-user-count]" ? output : null };
  const context = {
    platformUserCountPolling: null,
    backendReady: true,
    YourBuilderAPI: { getPlatformUserCount: async () => ({ userCount: count }) },
    setInterval(callback, delay) { intervalCallback = callback; intervalDelay = delay; return 17; },
    clearInterval(id) { clearedInterval = id; }
  };
  vm.runInNewContext(helpers, context);

  context.setupPlatformUserCount(root);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(output.textContent, "12");
  assert.equal(intervalDelay, 15000);

  count = 13;
  intervalCallback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(output.textContent, "13");

  count = 12;
  intervalCallback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(output.textContent, "12");

  context.clearPlatformUserCountPolling();
  assert.equal(clearedInterval, 17);
  assert.equal(context.platformUserCountPolling, null);
});
