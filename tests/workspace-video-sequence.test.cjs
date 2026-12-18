const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const frontendRoot = path.resolve(__dirname, "..");
const platformRoot = path.resolve(frontendRoot, "..");
const appSource = fs.readFileSync(path.join(frontendRoot, "js/app.js"), "utf8");
const reactSource = fs.readFileSync(path.join(frontendRoot, "src/App.jsx"), "utf8");
const videoSequenceSource = appSource.slice(
  appSource.indexOf("function clearWorkspaceVideoSequence()"),
  appSource.indexOf("function workspaceBackground(content)")
);
const backgroundSource = appSource.slice(
  appSource.indexOf("function workspaceBackground(content)"),
  appSource.indexOf("function layout(active,content)")
);

function createHarness() {
  let nextTimerId = 0;
  const timers = new Map();
  const listeners = new Map();
  let sourceUrl = "/assets/community/first.mp4";
  const source = {
    type: "video/mp4",
    getAttribute: () => sourceUrl,
    set src(value) { sourceUrl = value; },
    get src() { return sourceUrl; }
  };
  const classes = new Set();
  const video = {
    dataset: { secondSrc: "/assets/second%20video.mp4" },
    isConnected: true,
    paused: true,
    ended: false,
    currentTime: 0,
    loadCount: 0,
    playCount: 0,
    querySelector: selector => selector === "source" ? source : null,
    addEventListener(name, listener) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(listener);
    },
    removeEventListener(name, listener) { listeners.get(name)?.delete(listener); },
    dispatch(name) { for (const listener of [...(listeners.get(name) || [])]) listener(); },
    load() { this.loadCount += 1; },
    play() { this.playCount += 1; this.paused = false; return Promise.resolve(); },
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); }
    }
  };
  const root = { querySelector: selector => selector === ".overview-workspace-video" ? video : null };
  const context = {
    workspaceVideoCleanup: null,
    setTimeout(callback, delay) {
      const id = ++nextTimerId;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };
  vm.runInNewContext(videoSequenceSource, context);
  return {
    context,
    timers,
    video,
    source,
    root,
    get sourceUrl() { return sourceUrl; },
    get listenerCount() { return [...listeners.values()].reduce((sum, entries) => sum + entries.size, 0); }
  };
}

test("overview uses one player and imports the real second video asset", () => {
  const secondVideoAsset = path.join(platformRoot, "assets", "second video.mp4");
  assert.equal(fs.existsSync(secondVideoAsset), true);
  assert.match(reactSource, /import secondWorkspaceVideoUrl from "\.\.\/\.\.\/assets\/second video\.mp4"/);

  const start = appSource.indexOf("function workspaceBackground(content)");
  const end = appSource.indexOf("function layout(active,content)", start);
  const context = {
    window: {
      YB_WORKSPACE_VIDEO_URL: "/assets/community/current.mp4",
      YB_SECOND_WORKSPACE_VIDEO_URL: "/assets/second%20video.mp4"
    },
    esc: value => String(value)
  };
  vm.runInNewContext(`${appSource.slice(start, end)};result=workspaceBackground('<section class="overview-hero">');`, context);
  assert.equal((context.result.match(/<video\b/g) || []).length, 1);
  assert.match(context.result, /<source src="\/assets\/community\/current\.mp4"/);
  assert.match(context.result, /data-second-src="\/assets\/second%20video\.mp4"/);
});

test("switches the same player once after five seconds and restores the first video on second-video errors", () => {
  const harness = createHarness();
  harness.context.setupWorkspaceVideoSequence(harness.root);
  assert.equal(harness.video.playCount, 0);
  harness.video.currentTime = 5;
  harness.video.dispatch("playing");
  assert.equal(harness.timers.size, 1);
  const [timerId, timer] = [...harness.timers.entries()][0];
  assert.equal(timer.delay, 5000);

  harness.video.currentTime = 5.02;
  harness.timers.delete(timerId);
  timer.callback();
  assert.equal(harness.sourceUrl, "/assets/second%20video.mp4");
  assert.equal(harness.timers.size, 0);
  assert.equal(harness.video.loadCount, 1);
  assert.equal(harness.video.playCount, 1);
  assert.equal(harness.video.classList.contains("is-switching-video"), true);
  harness.video.dispatch("playing");
  assert.equal(harness.timers.size, 0);

  harness.video.dispatch("error");
  assert.equal(harness.sourceUrl, "/assets/community/first.mp4");
  assert.equal(harness.video.loadCount, 2);
  harness.video.dispatch("canplay");
  assert.equal(harness.video.currentTime, 5.02);
  assert.equal(harness.video.playCount, 2);
  assert.equal(harness.video.classList.contains("is-switching-video"), false);
});

test("cleans up a pending switch timer and listeners when the dashboard page changes", () => {
  const harness = createHarness();
  harness.context.setupWorkspaceVideoSequence(harness.root);
  harness.video.dispatch("playing");
  assert.equal(harness.timers.size, 1);
  assert.equal(harness.listenerCount, 2);

  harness.context.clearWorkspaceVideoSequence();
  assert.equal(harness.timers.size, 0);
  assert.equal(harness.listenerCount, 0);
});
