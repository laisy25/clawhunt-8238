#!/usr/bin/env node
"use strict";

/**
 * Reproducible Chrome smoke test for both playable versions.
 * Requires a local Chrome/Chromium executable and Node 22+ (built-in WebSocket/fetch).
 * No npm packages are installed or required.
 */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { createStaticServer } = require("./serve.cjs");

const ROOT = path.resolve(__dirname, "..");
const VERIFY_DIR = path.join(ROOT, "verification");
const SHOT_DIR = path.join(VERIFY_DIR, "screenshots");
const V1 = require(path.join(ROOT, "v0.1", "src", "core.js"));
const L1 = require(path.join(ROOT, "v0.1", "src", "levels.js")).LEVELS;
const V2 = require(path.join(ROOT, "v0.2", "src", "core.js"));
const L2 = require(path.join(ROOT, "v0.2", "src", "levels.js")).LEVELS;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].filter(Boolean);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findChrome() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("Chrome/Chromium not found. Set CHROME_PATH to a local browser executable.");
}

function assert(condition, message) {
  if (!condition) throw new Error("ASSERT: " + message);
}

class CDP {
  constructor(webSocketUrl) {
    this.webSocketUrl = webSocketUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws = new WebSocket(webSocketUrl);
      this.ws.addEventListener("open", () => resolve());
      this.ws.addEventListener("error", () => reject(new Error("CDP WebSocket error")));
      this.ws.addEventListener("message", (event) => this._onMessage(event));
    });
  }

  _onMessage(event) {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (error) {
      return;
    }
    if (message.id) {
      const waiter = this.pending.get(message.id);
      if (!waiter) return;
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message || "CDP error"));
      else waiter.resolve(message.result);
      return;
    }
    const handlers = this.listeners.get(message.method) || [];
    handlers.forEach((handler) => handler(message.params || {}));
  }

  async open() {
    await this.ready;
  }

  send(method, params) {
    return new Promise((resolve, reject) => {
      if (this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error("CDP socket is not open"));
        return;
      }
      const id = this.nextId;
      this.nextId += 1;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("CDP timeout: " + method));
      }, 15000);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        }
      });
      this.ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(handler);
  }

  close() {
    try {
      this.ws.close();
    } catch (error) {
      // ignore
    }
  }
}

async function waitFor(label, fn, timeoutMs) {
  const started = Date.now();
  let lastError = null;
  while (Date.now() - started < (timeoutMs || 15000)) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(80);
  }
  throw new Error("Timed out waiting for " + label + (lastError ? ": " + lastError.message : ""));
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const chromePath = findChrome();
  const profileDir = path.join(VERIFY_DIR, ".chrome-smoke-" + process.pid);
  fs.mkdirSync(profileDir, { recursive: true });

  const server = createStaticServer(ROOT);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  const base = "http://127.0.0.1:" + port;

  const chrome = spawn(chromePath, [
    "--headless=new",
    "--disable-gpu",
    "--disable-extensions",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profileDir,
    "--window-size=1440,1200",
    "about:blank"
  ], { stdio: "ignore", windowsHide: true });

  let cdp = null;
  const report = {
    suite: "echo-lighthouse-browser-smoke",
    generatedAt: new Date().toISOString(),
    browser: null,
    server: "local static server on 127.0.0.1 (ephemeral port)",
    checks: {
      "v0.1": { levels: [] },
      "v0.2": { levels: [], keyboard: {}, responsive: {} },
      noConsoleErrors: null,
      noExternalRequests: null,
      noHttpErrors: null
    },
    screenshots: []
  };
  const consoleErrors = [];
  const pageExceptions = [];
  const requests = [];
  const httpErrors = [];

  try {
    const portFile = path.join(profileDir, "DevToolsActivePort");
    await waitFor("DevToolsActivePort", () => fs.existsSync(portFile), 15000);
    const lines = fs.readFileSync(portFile, "utf8").trim().split(/\r?\n/);
    const debugPort = Number(lines[0]);
    assert(Number.isInteger(debugPort) && debugPort > 0, "Chrome debug port is available");

    const versionInfo = await fetch("http://127.0.0.1:" + debugPort + "/json/version").then((response) => response.json());
    report.browser = versionInfo.Browser || "Chrome";
    const targets = await fetch("http://127.0.0.1:" + debugPort + "/json/list").then((response) => response.json());
    const page = targets.find((target) => target.type === "page");
    assert(page && page.webSocketDebuggerUrl, "a page target is available");

    cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Log.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });

    cdp.on("Runtime.exceptionThrown", (params) => {
      pageExceptions.push(params.exceptionDetails && params.exceptionDetails.text || "unknown exception");
    });
    cdp.on("Runtime.consoleAPICalled", (params) => {
      if (params.type === "error") {
        consoleErrors.push((params.args || []).map((arg) => arg.value || arg.description || "").join(" "));
      }
    });
    cdp.on("Log.entryAdded", (params) => {
      if (params.entry && params.entry.level === "error") {
        consoleErrors.push(params.entry.text || "log error");
      }
    });
    cdp.on("Network.requestWillBeSent", (params) => {
      requests.push(params.request.url);
    });
    cdp.on("Network.responseReceived", (params) => {
      if (params.response.status >= 400) {
        httpErrors.push(params.response.status + " " + params.response.url);
      }
    });

    const evaluate = async (expression) => {
      const result = await cdp.send("Runtime.evaluate", {
        expression: expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (result.exceptionDetails) {
        const text = result.exceptionDetails.text || "page evaluation failed";
        throw new Error(text);
      }
      return result.result ? result.result.value : undefined;
    };

    const navigate = async (url, marker) => {
      await cdp.send("Page.navigate", { url: url });
      await waitFor("navigation " + marker, async () => {
        const ready = await evaluate(
          "location.href.indexOf(" + JSON.stringify(marker) + ") !== -1 && document.readyState === 'complete' && !!window.__ECHO_DEBUG__"
        );
        return ready === true;
      }, 15000);
    };

    const getState = async () => evaluate("window.__ECHO_DEBUG__.getState()");
    const getLevels = async () => evaluate("window.__ECHO_DEBUG__.getLevels()");

    const clickMirror = async (x, y) => {
      const point = await evaluate(
        "(function () { var el = document.querySelector('[data-mirror=\"" + x + "," + y + "\"]');" +
        " if (!el) return null; var r = el.getBoundingClientRect();" +
        " return { x: r.left + r.width / 2, y: r.top + r.height / 2 };" +
        " })()"
      );
      assert(point, "mirror " + x + "," + y + " exists");
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y });
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mousePressed", x: point.x, y: point.y, button: "left", buttons: 1, clickCount: 1
      });
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased", x: point.x, y: point.y, button: "left", buttons: 0, clickCount: 1
      });
      await sleep(45);
    };

    const pressKey = async (key, code, virtualKey) => {
      await cdp.send("Input.dispatchKeyEvent", {
        type: "keyDown", key: key, code: code, windowsVirtualKeyCode: virtualKey, nativeVirtualKeyCode: virtualKey
      });
      await cdp.send("Input.dispatchKeyEvent", {
        type: "keyUp", key: key, code: code, windowsVirtualKeyCode: virtualKey, nativeVirtualKeyCode: virtualKey
      });
      await sleep(60);
    };

    const capture = async (name, options) => {
      const params = Object.assign({ format: "png" }, options || {});
      const result = await cdp.send("Page.captureScreenshot", params);
      const file = path.join(SHOT_DIR, name);
      fs.writeFileSync(file, Buffer.from(result.data, "base64"));
      report.screenshots.push("screenshots/" + name);
    };

    const assertDocumentRow = async (version, level) => {
      const state = await getState();
      assert(state.solved === true, version + " " + level.id + " is solved in the page state");
      assert(state.moves === level.par, version + " " + level.id + " solved at par");
      assert(state.moves === state.par, version + " " + level.id + " HUD par matches");
      const dom = await evaluate(
        "(function () { return {" +
        " moves: document.getElementById('moves').textContent.trim()," +
        " targets: document.getElementById('targets').textContent.trim()," +
        " lit: document.querySelectorAll('.tile--target.is-lit').length," +
        " glow: document.querySelectorAll('.beam-glow').length," +
        " core: document.querySelectorAll('.beam-core').length," +
        " banner: !document.getElementById('solvedBanner').hidden," +
        " nextLabel: document.getElementById('solvedNext').textContent.trim()" +
        " }; })()"
      );
      assert(dom.moves === String(state.moves), version + " " + level.id + " move display");
      assert(dom.targets === state.litTargets.length + "/" + state.targetCount, version + " " + level.id + " target display");
      assert(dom.lit === state.targetCount, version + " " + level.id + " lit target DOM count");
      assert(dom.glow === state.beamCount && dom.core === state.beamCount, version + " " + level.id + " beam DOM count");
      assert(dom.banner === true, version + " " + level.id + " solved banner visible");
      return dom;
    };

    // ---------- v0.2 ----------
    await navigate(base + "/v0.2/?smoke=entry", "smoke=entry");
    await evaluate("localStorage.clear()");
    await navigate(base + "/v0.2/?smoke=v02", "smoke=v02");

    const levelsV2 = await getLevels();
    assert(levelsV2.length === L2.length && levelsV2.length === 6, "v0.2 exposes 6 levels");
    for (let index = 0; index < L2.length; index += 1) {
      const level = L2[index];
      const solution = V2.minimumMoves(level);
      assert(solution.solved, "v0.2 level " + level.id + " has a solution");
      const initial = V2.initialShapes(level);
      const flips = Object.keys(solution.shapes)
        .filter((key) => solution.shapes[key] !== initial[key])
        .map((key) => key.split(",").map(Number));

      await evaluate("window.__ECHO_DEBUG__.loadLevel(" + index + ")");
      const start = await getState();
      assert(start.moves === 0 && start.solved === false, "v0.2 " + level.id + " starts unsolved");
      for (const point of flips) {
        await clickMirror(point[0], point[1]);
      }
      const dom = await assertDocumentRow("v0.2", level);
      report.checks["v0.2"].levels.push({
        id: level.id,
        name: level.name,
        par: level.par,
        moves: flips.length,
        targetCount: start.targetCount,
        beams: start.beamCount,
        solved: true,
        banner: dom.banner
      });
      if (index === 3) await capture("v0.2-level4-solved.png");
      if (index === 5) await capture("v0.2-level6-solved.png");
    }

    // Keyboard path: arrows move the selection, Enter rotates, N advances, R resets, M toggles sound.
    await evaluate("window.__ECHO_DEBUG__.loadLevel(0)");
    await evaluate("document.getElementById('board').focus()");
    const selectedStart = (await getState()).selected;
    await pressKey("ArrowLeft", "ArrowLeft", 37);
    const selectedLeft = (await getState()).selected;
    await pressKey("ArrowRight", "ArrowRight", 39);
    const selectedBack = (await getState()).selected;
    await pressKey("Enter", "Enter", 13);
    const afterEnter = await getState();
    await pressKey("n", "KeyN", 78);
    const afterN = await getState();
    await pressKey("r", "KeyR", 82);
    const afterR = await getState();
    await pressKey("m", "KeyM", 77);
    const afterM = await getState();

    assert(selectedLeft.x === selectedStart.x - 1 && selectedLeft.y === selectedStart.y, "ArrowLeft moves selection");
    assert(selectedBack.x === selectedStart.x && selectedBack.y === selectedStart.y, "ArrowRight moves selection back");
    assert(afterEnter.solved === true && afterEnter.moves === 1, "Enter rotates selected mirror and solves level 1");
    assert(afterN.levelIndex === 1 && afterN.moves === 0, "N advances to the next level");
    assert(afterR.levelIndex === 1 && afterR.moves === 0 && afterR.solved === false, "R resets current level");
    assert(afterM.soundOn === false, "M toggles sound off");
    await pressKey("m", "KeyM", 77);
    assert((await getState()).soundOn === true, "M toggles sound back on");

    // Mouse path around the solved banner button.
    await evaluate("window.__ECHO_DEBUG__.loadLevel(0)");
    const mirror0 = V2.minimumMoves(L2[0]).shapes;
    const flips0 = Object.keys(mirror0).filter((key) => mirror0[key] !== V2.initialShapes(L2[0])[key]);
    for (const key of flips0) {
      const parts = key.split(",").map(Number);
      await clickMirror(parts[0], parts[1]);
    }
    await evaluate("document.getElementById('solvedNext').click()");
    await sleep(60);
    const afterBannerNext = await getState();
    assert(afterBannerNext.levelIndex === 1, "solved banner button advances the level");

    report.checks["v0.2"].keyboard = {
      arrowSelection: true,
      enterRotate: true,
      nNext: true,
      rReset: true,
      mSoundToggle: true,
      solvedBannerNext: true
    };

    // ---------- v0.1 ----------
    await navigate(base + "/v0.1/?smoke=v01", "smoke=v01");
    const levelsV1 = await getLevels();
    assert(levelsV1.length === L1.length && levelsV1.length === 3, "v0.1 exposes 3 levels");
    for (let index = 0; index < L1.length; index += 1) {
      const level = L1[index];
      const solution = V1.minimumMoves(level);
      assert(solution.solved, "v0.1 level " + level.id + " has a solution");
      const initial = V1.initialShapes(level);
      const flips = Object.keys(solution.shapes)
        .filter((key) => solution.shapes[key] !== initial[key])
        .map((key) => key.split(",").map(Number));
      await evaluate("window.__ECHO_DEBUG__.loadLevel(" + index + ")");
      const start = await getState();
      assert(start.moves === 0 && start.solved === false, "v0.1 " + level.id + " starts unsolved");
      for (const point of flips) {
        await clickMirror(point[0], point[1]);
      }
      const dom = await assertDocumentRow("v0.1", level);
      report.checks["v0.1"].levels.push({
        id: level.id,
        name: level.name,
        par: level.par,
        moves: flips.length,
        targetCount: start.targetCount,
        beams: start.beamCount,
        solved: true,
        banner: dom.banner
      });
      if (index === 2) await capture("v0.1-level3-solved.png");
    }

    // ---------- responsive / no external dependencies ----------
    const desktopOverflow = await evaluate("document.documentElement.scrollWidth > window.innerWidth");
    assert(desktopOverflow === false, "desktop page has no horizontal overflow");
    const resourcesBeforeMobile = await evaluate(
      "performance.getEntriesByType('resource').map(function (entry) { return entry.name; })"
    );
    const externalResources = resourcesBeforeMobile.filter((url) => {
      return !url.startsWith(base + "/") && !url.startsWith("data:") && !url.startsWith("blob:");
    });
    report.checks.noExternalRequests = externalResources.length === 0;
    report.checks.noHttpErrors = httpErrors.length === 0;
    report.checks.noConsoleErrors = consoleErrors.length === 0 && pageExceptions.length === 0;
    assert(report.checks.noExternalRequests, "only local or inline resources are requested: " + externalResources.join(", "));
    assert(report.checks.noHttpErrors, "no HTTP 4xx/5xx responses: " + httpErrors.join(", "));
    assert(report.checks.noConsoleErrors, "no console errors or page exceptions: " + consoleErrors.concat(pageExceptions).join(" | "));

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true
    });
    await cdp.send("Page.navigate", { url: base + "/v0.2/?smoke=mobile" });
    await waitFor("mobile navigation", async () => {
      const ready = await evaluate(
        "location.search.indexOf('smoke=mobile') !== -1 && document.readyState === 'complete' && !!window.__ECHO_DEBUG__"
      );
      return ready === true;
    }, 15000);
    await evaluate("window.__ECHO_DEBUG__.loadLevel(3)");
    await evaluate("window.scrollTo(0, 0)");
    await sleep(120);
    const mobile = await evaluate(
      "(function () { var board = document.getElementById('board').getBoundingClientRect();" +
      " return { overflow: document.documentElement.scrollWidth > window.innerWidth," +
      " boardWidth: board.width, innerWidth: window.innerWidth," +
      " boardLeft: board.left, boardRight: board.right };" +
      " })()"
    );
    assert(mobile.overflow === false, "mobile page has no horizontal overflow");
    assert(mobile.boardLeft >= 0 && mobile.boardRight <= mobile.innerWidth, "mobile board fits inside the viewport");
    report.checks["v0.2"].responsive = {
      viewport: "390x844",
      noHorizontalOverflow: mobile.overflow === false,
      boardVisible: mobile.boardLeft >= 0 && mobile.boardRight <= mobile.innerWidth,
      boardWidth: Math.round(mobile.boardWidth),
      innerWidth: mobile.innerWidth
    };
    await capture("v0.2-mobile.png");
    await cdp.send("Emulation.clearDeviceMetricsOverride");

    report.requests = requests.length;
    report.requestHosts = Array.from(new Set(requests.map((url) => {
      try { return new URL(url).host || "(inline)"; } catch (error) { return "(inline)"; }
    }))).sort();

    const reportPath = path.join(VERIFY_DIR, "browser-smoke.json");
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
    console.log("Browser smoke passed.");
    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (cdp) {
      try { await cdp.send("Browser.close"); } catch (error) { /* best effort */ }
      cdp.close();
    }
    await sleep(350);
    try { chrome.kill(); } catch (error) { /* best effort */ }
    await new Promise((resolve) => server.close(resolve));
    await sleep(350);
    try { fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (error) { /* best effort */ }
  }
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
