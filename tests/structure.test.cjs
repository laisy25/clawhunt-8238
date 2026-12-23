"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const {
  collectFiles,
  parseManifest,
  verifyManifest,
  MANIFEST_NAME
} = require(path.join(ROOT, "tools", "make-manifest.cjs"));

const TEXT_EXTENSIONS = new Set([
  ".html", ".css", ".js", ".cjs", ".json", ".md", ".txt", ".svg", ".sha256", ".gitignore", ""
]);

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative), "utf8");
}

function exists(relative) {
  return fs.existsSync(path.join(ROOT, relative));
}

function textFiles(includeEvidence) {
  return collectFiles(ROOT, { includeEvidence: includeEvidence === true }).filter((relative) => {
    const extension = path.extname(relative).toLowerCase();
    return extension === "" || TEXT_EXTENSIONS.has(extension);
  });
}

function relativeLinks(htmlFile) {
  const html = read(htmlFile);
  const baseDir = path.dirname(path.join(ROOT, htmlFile));
  const links = [];
  const attributePattern = /(?:src|href)="([^"]+)"/g;
  let match;
  while ((match = attributePattern.exec(html)) !== null) {
    links.push(match[1]);
  }
  return { html: html, baseDir: baseDir, links: links };
}

test("required deliverable files are present with expected roles", () => {
  const required = [
    "README.md", "CHANGELOG.md", "LICENSE", "package.json", "inventory.json",
    "index.html", MANIFEST_NAME, ".gitignore",
    "docs/DESIGN.md", "docs/VERSION_PAIR.md", "docs/DELIVERY_SPEC.md",
    "docs/PROVENANCE.md", "docs/ACCEPTANCE.md",
    "tests/core.test.cjs", "tests/structure.test.cjs",
    "tools/serve.cjs", "tools/browser-smoke.cjs", "tools/make-manifest.cjs", "tools/package.cjs",
    "verification/README.md", "verification/browser-smoke.json", "verification/node-test.txt",
    "verification/screenshots/v0.1-level3-solved.png",
    "verification/screenshots/v0.2-level4-solved.png",
    "verification/screenshots/v0.2-level6-solved.png",
    "verification/screenshots/v0.2-mobile.png",
    "verification/screenshots/v0.2-file-protocol.png",
    "verification/screenshots/v0.2-initial.png"
  ];
  for (const version of ["v0.1", "v0.2"]) {
    required.push(
      version + "/index.html", version + "/styles.css",
      version + "/src/core.js", version + "/src/levels.js", version + "/src/main.js",
      version + "/assets/logo.svg", version + "/assets/favicon.svg"
    );
  }
  for (const relative of required) {
    assert.ok(exists(relative), "required file exists: " + relative);
    assert.ok(fs.statSync(path.join(ROOT, relative)).size > 0, "required file is non-empty: " + relative);
  }
});

test("all local HTML resources and links resolve; no remote page assets", () => {
  for (const htmlFile of ["index.html", "v0.1/index.html", "v0.2/index.html"]) {
    const { html, baseDir, links } = relativeLinks(htmlFile);
    assert.equal(/https?:\/\//i.test(html), false, htmlFile + " must not embed remote URLs");
    for (const link of links) {
      if (link.startsWith("#") || /^(mailto:|tel:|data:|javascript:)/i.test(link)) continue;
      assert.equal(/^[a-z]+:/i.test(link), false, htmlFile + " link must be relative: " + link);
      const clean = link.split("#")[0].split("?")[0];
      assert.ok(fs.existsSync(path.resolve(baseDir, clean)), htmlFile + " link target must exist: " + link);
      const target = fs.statSync(path.resolve(baseDir, clean));
      if (htmlFile === "v0.1/index.html") {
        assert.equal(/^(\.\.\/|release\/|v0\.2\/)/.test(clean), false, "v0.1 must be independently runnable: " + link);
      }
    }
  }
});

test("CSS and player scripts have no remote imports, network calls, or frameworks", () => {
  for (const version of ["v0.1", "v0.2"]) {
    const css = read(version + "/styles.css");
    assert.equal(/@import\b/i.test(css), false, version + " CSS must not import remote styles");
    assert.equal(/url\(\s*["']?https?:/i.test(css), false, version + " CSS must not fetch remote assets");
    assert.equal(/url\(/i.test(css), false, version + " CSS is fully self-contained");
    for (const script of ["src/core.js", "src/levels.js", "src/main.js"]) {
      const source = read(version + "/" + script).replaceAll("http://www.w3.org/2000/svg", "");
      assert.equal(/https?:\/\//i.test(source), false, version + "/" + script + " must not contain remote URLs");
      assert.equal(/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/.test(source), false,
        version + "/" + script + " must not perform network I/O");
      assert.equal(/\beval\s*\(|new Function\s*\(/.test(source), false, version + "/" + script + " must not eval code");
    }
    const html = read(version + "/index.html");
    assert.equal(/<script[^>]+src=["']https?:/i.test(html), false, version + " must not load remote scripts");
    assert.equal(/<link[^>]+href=["']https?:/i.test(html), false, version + " must not load remote styles");
  }

  const pkg = JSON.parse(read("package.json"));
  for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    assert.equal(pkg[field], undefined, "package.json must not declare " + field);
  }
  assert.match(pkg.license, /^CC0-1\.0$/);
  assert.ok(pkg.engines && pkg.engines.node, "package.json documents the Node engine for tests");
  assert.ok(fs.existsSync(path.join(ROOT, "node_modules")) === false, "no npm dependency tree is shipped");
});

test("license, provenance, and version documents contain the required statements", () => {
  const license = read("LICENSE");
  assert.match(license, /CC0 1\.0 Universal/);
  assert.match(license, /SPDX-License-Identifier: CC0-1\.0/);
  assert.match(license, /commercial purposes/);
  assert.match(license, /Copyright and Related Rights/);

  const provenance = read("docs/PROVENANCE.md");
  assert.match(provenance, /AI 模型训练与评测/);
  assert.match(provenance, /改写/);
  assert.match(provenance, /CC0 1\.0/);
  assert.match(provenance, /未使用清单/);
  assert.match(provenance, /不含任何真实个人数据/);

  const changelog = read("CHANGELOG.md");
  assert.match(changelog, /v0\.1\.0/);
  assert.match(changelog, /v0\.2\.0/);
  assert.match(changelog, /配对契约/);
  const pair = read("docs/VERSION_PAIR.md");
  assert.match(pair, /颜色门控/);
  assert.match(pair, /v0\.1 读取 v0\.2 颜色关卡/);
});

test("inventory states the exact available quantity and matches the delivery docs", () => {
  const inventory = JSON.parse(read("inventory.json"));
  assert.equal(inventory.schema, "clawhunt.asset-inventory/1");
  assert.equal(inventory.thisOrder.sets, 1);
  assert.equal(inventory.thisOrder.versions.length, 2);
  assert.deepEqual(inventory.thisOrder.versions.map((item) => item.id), ["v0.1.0", "v0.2.0"]);
  assert.equal(inventory.thisOrder.pairedLevels.length, 3);
  assert.equal(inventory.thisOrder.playableLevelInstances, 9);
  assert.equal(inventory.thisOrder.uniqueLevelSpecs, 6);
  assert.equal(inventory.thisOrder.externalRuntimeDependencies, 0);
  assert.equal(inventory.thisOrder.license, "CC0-1.0");
  assert.equal(inventory.availability.stockAfterThisOrder, 0);
  assert.equal(inventory.availability.additionalWithin72h, 2);
  assert.equal(inventory.availability.sustainedPerWeek, 2);
  assert.match(inventory.availability.noStockClaim, /不声称已有现货/);

  const readme = read("README.md");
  assert.match(readme, /本单：1 套/);
  assert.match(readme, /同规格追加：2 套/);
  assert.match(readme, /每周 2 套/);
  const delivery = read("docs/DELIVERY_SPEC.md");
  assert.match(delivery, /stockAfterThisOrder.*\*\*0\*\*/);
  assert.match(delivery, /additionalWithin72h.*\*\*2\*\*/);
  assert.match(delivery, /sustainedPerWeek.*\*\*2\*\*/);
});

test("manifest covers every core file, hashes match, and runtime evidence is excluded by design", () => {
  const result = verifyManifest(ROOT);
  assert.deepEqual(result.problems, [], "manifest must be current (run npm run manifest after edits)");
  assert.ok(result.entries > 20, "manifest includes the core source, docs, tests, tools and assets");
  const entries = parseManifest(read(MANIFEST_NAME));
  const paths = new Set(entries.map((entry) => entry.path));
  assert.ok(paths.has("v0.2/src/core.js"));
  assert.ok(paths.has("tests/core.test.cjs"));
  assert.ok(paths.has("docs/ACCEPTANCE.md"));
  assert.ok(paths.has("verification/README.md"));
  assert.equal(Array.from(paths).some((item) => item.startsWith(".git/")), false, "git objects are not hashed");
  assert.equal(paths.has("release/echo-lighthouse-b3-01.zip"), false, "release output is not hashed");
  assert.equal(paths.has("verification/browser-smoke.json"), false, "runtime evidence is intentionally not hashed");
  assert.equal(Array.from(paths).some((item) => item.startsWith("verification/screenshots/")), false,
    "regenerated screenshots are intentionally not hashed");
});

test("Git history includes both version tags and at least two commits", () => {
  assert.ok(exists(".git"), "the deliverable includes a local Git repository");
  const tags = execFileSync("git", ["-C", ROOT, "tag", "--list"], { encoding: "utf8" })
    .split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  assert.ok(tags.includes("v0.1.0"), "tag v0.1.0 exists");
  assert.ok(tags.includes("v0.2.0"), "tag v0.2.0 exists");
  const commits = execFileSync("git", ["-C", ROOT, "rev-list", "--count", "HEAD"], { encoding: "utf8" }).trim();
  assert.ok(Number(commits) >= 2, "history contains v0.1 and v0.2 commits");
  const status = execFileSync("git", ["-C", ROOT, "status", "--porcelain"], { encoding: "utf8" }).trim();
  const meaningfulStatus = status.split(/\r?\n/).filter(Boolean).map((line) => line.slice(3)).filter((file) => {
    if (file.startsWith("release/")) return false;
    if (file.startsWith("verification/") && !file.startsWith("verification/README.md")) return false;
    return true;
  });
  assert.deepEqual(meaningfulStatus, [],
    "tracked source/docs/tests/tools are committed (runtime evidence and release output may change)");
});

test("text files are UTF-8/LF and contain no personal data, local user paths, or placeholders", () => {
  for (const relative of textFiles(true)) {
    if (relative.startsWith(".git/")) continue;
    const content = read(relative);
    assert.equal(content.includes("\r"), false, relative + " uses LF line endings");
    assert.equal(/C:\\Users\\|C:\/Users\//i.test(content), false, relative + " must not leak a local user path");
    const emails = content.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    for (const email of emails) {
      assert.ok(email.endsWith(".invalid"), relative + " contains a non-placeholder email: " + email);
    }
    if (relative !== "tests/structure.test.cjs") {
      assert.equal(/lorem ipsum/i.test(content), false, relative + " must not contain filler text");
    }
  }
  for (const doc of ["README.md", "docs/DESIGN.md", "docs/DELIVERY_SPEC.md", "docs/ACCEPTANCE.md", "docs/PROVENANCE.md", "docs/VERSION_PAIR.md"]) {
    const content = read(doc);
    assert.equal(/\b(TODO|TBD)\b/.test(content), false, doc + " must not contain unfinished markers");
    assert.equal(/待补充/.test(content), false, doc + " must not contain pending-copy markers");
    assert.equal(/占位/.test(content), false, doc + " must not contain placeholder markers");
  }
});

test("version pair inventory and level counts agree with the source data", () => {
  const v1 = require(path.join(ROOT, "v0.1", "src", "levels.js"));
  const v2 = require(path.join(ROOT, "v0.2", "src", "levels.js"));
  assert.equal(v1.LEVELS.length, 3);
  assert.equal(v2.LEVELS.length, 6);
  assert.deepEqual(v2.LEVELS.slice(0, 3).map((level) => level.id), v1.LEVELS.map((level) => level.id));
  for (let index = 0; index < 3; index += 1) {
    assert.equal(v2.LEVELS[index].par, v1.LEVELS[index].par);
    assert.equal(v2.LEVELS[index].width, v1.LEVELS[index].width);
    assert.equal(v2.LEVELS[index].height, v1.LEVELS[index].height);
  }
});
