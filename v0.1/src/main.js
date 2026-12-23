(function () {
  "use strict";

  const Core = window.EchoCore;
  const LEVELS = window.EchoLevels ? window.EchoLevels.LEVELS : [];
  if (!Core || !LEVELS.length) {
    const fallback = document.createElement("p");
    fallback.textContent = "游戏脚本未能加载：请确认 src/core.js、src/levels.js 与 src/main.js 位于同一目录结构。";
    fallback.style.cssText = "position:fixed;inset:16px;z-index:99;padding:16px;border-radius:12px;background:#2b1608;color:#ffe3ad;";
    document.body.appendChild(fallback);
    return;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  const DIR_LABEL = { E: "右", S: "下", W: "左", N: "上" };

  const els = {
    board: document.getElementById("board"),
    levelIndex: document.getElementById("levelIndex"),
    levelTitle: document.getElementById("levelTitle"),
    levelSubtitle: document.getElementById("levelSubtitle"),
    moves: document.getElementById("moves"),
    par: document.getElementById("par"),
    targets: document.getElementById("targets"),
    solvedBanner: document.getElementById("solvedBanner"),
    solvedTitle: document.getElementById("solvedTitle"),
    solvedText: document.getElementById("solvedText"),
    solvedNext: document.getElementById("solvedNext"),
    resetButton: document.getElementById("resetButton"),
    prevButton: document.getElementById("prevButton"),
    nextButton: document.getElementById("nextButton"),
    statusMessage: document.getElementById("statusMessage"),
    levelList: document.getElementById("levelList"),
    levelCount: document.getElementById("levelCount")
  };

  const state = {
    levelIndex: 0,
    level: LEVELS[0],
    initialShapes: {},
    shapes: {},
    moves: 0,
    evaluation: null,
    tileMap: null,
    solved: false,
    completed: new Set()
  };

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  function renderBeams() {
    const oldLayer = els.board.querySelector(".beam-layer");
    if (oldLayer) oldLayer.remove();

    const layer = document.createElementNS(SVG_NS, "svg");
    layer.setAttribute("class", "beam-layer");
    layer.setAttribute("viewBox", "0 0 " + state.level.width * 100 + " " + state.level.height * 100);
    layer.setAttribute("preserveAspectRatio", "none");
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("focusable", "false");

    state.evaluation.beams.forEach((beam) => {
      const d = beam.path.map((point, index) => {
        return (index === 0 ? "M" : "L") + " " + (point.x * 100 + 50) + " " + (point.y * 100 + 50);
      }).join(" ");
      if (!d) return;
      const glow = document.createElementNS(SVG_NS, "path");
      glow.setAttribute("d", d);
      glow.setAttribute("class", "beam-glow beam-glow--amber");
      const core = document.createElementNS(SVG_NS, "path");
      core.setAttribute("d", d);
      core.setAttribute("class", "beam-core beam-core--amber");
      layer.appendChild(glow);
      layer.appendChild(core);
    });

    els.board.appendChild(layer);
  }

  function syncTiles() {
    els.board.querySelectorAll("button[data-mirror]").forEach((button) => {
      const key = button.dataset.mirror;
      const shape = state.shapes[key];
      const rail = button.querySelector(".mirror-rail");
      if (rail) rail.className = "mirror-rail " + (shape === "/" ? "is-slash" : "is-backslash");
      button.setAttribute(
        "aria-label",
        "反光镜，第 " + (Number(button.dataset.y) + 1) + " 行第 " + (Number(button.dataset.x) + 1) +
          " 列，当前为 " + shape + "；点击旋转 90 度。"
      );
    });

    els.board.querySelectorAll("[data-target]").forEach((tile) => {
      const lit = state.evaluation.litTargets.indexOf(tile.dataset.target) !== -1;
      tile.classList.toggle("is-lit", lit);
      tile.setAttribute("aria-label", "信标，" + (lit ? "已点亮" : "未点亮"));
    });
  }

  function renderBoard() {
    els.board.style.setProperty("--cols", String(state.level.width));
    els.board.style.setProperty("--rows", String(state.level.height));
    els.board.setAttribute("aria-label", "第 " + (state.levelIndex + 1) + " 关 " + state.level.name + " 棋盘");

    state.tileMap = Core.createTileMap(state.level);
    const fragment = document.createDocumentFragment();

    for (let y = 0; y < state.level.height; y += 1) {
      for (let x = 0; x < state.level.width; x += 1) {
        const key = Core.coordKey(x, y);
        const tile = state.tileMap.get(key);
        let cell;

        if (tile && tile.type === "mirror" && tile.rotatable !== false) {
          cell = document.createElement("button");
          cell.type = "button";
          cell.className = "tile tile--mirror";
          cell.dataset.mirror = key;
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          const rail = document.createElement("span");
          rail.className = "mirror-rail";
          rail.setAttribute("aria-hidden", "true");
          cell.appendChild(rail);
        } else if (tile && tile.type === "mirror") {
          cell = document.createElement("div");
          cell.className = "tile tile--mirror tile--locked";
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          const rail = document.createElement("span");
          rail.className = "mirror-rail " + (tile.shape === "/" ? "is-slash" : "is-backslash");
          rail.setAttribute("aria-hidden", "true");
          cell.appendChild(rail);
        } else if (tile && tile.type === "source") {
          cell = document.createElement("div");
          cell.className = "tile tile--source is-amber";
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          cell.setAttribute("role", "img");
          cell.setAttribute("aria-label", "光源，朝" + (DIR_LABEL[tile.dir] || tile.dir));
          const orbit = document.createElement("span");
          orbit.className = "source-orbit";
          orbit.setAttribute("aria-hidden", "true");
          const core = document.createElement("span");
          core.className = "source-core";
          core.setAttribute("aria-hidden", "true");
          cell.appendChild(orbit);
          cell.appendChild(core);
        } else if (tile && tile.type === "target") {
          cell = document.createElement("div");
          cell.className = "tile tile--target is-amber";
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          cell.dataset.target = key;
          cell.setAttribute("role", "img");
          cell.setAttribute("aria-label", "信标，未点亮");
          const gem = document.createElement("span");
          gem.className = "target-gem";
          gem.setAttribute("aria-hidden", "true");
          cell.appendChild(gem);
        } else if (tile && tile.type === "wall") {
          cell = document.createElement("div");
          cell.className = "tile tile--wall";
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          cell.setAttribute("aria-hidden", "true");
        } else {
          cell = document.createElement("div");
          cell.className = "tile tile--empty";
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          cell.setAttribute("aria-hidden", "true");
        }
        fragment.appendChild(cell);
      }
    }

    els.board.replaceChildren(fragment);
    renderBeams();
    syncTiles();
  }

  function renderLevelList() {
    els.levelCount.textContent = pad(LEVELS.length);
    const fragment = document.createDocumentFragment();
    LEVELS.forEach((level, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const active = index === state.levelIndex;
      const complete = state.completed.has(level.id);
      button.type = "button";
      button.className = "level-button" + (active ? " is-active" : "") + (complete ? " is-complete" : "");
      button.dataset.levelIndex = String(index);
      if (active) button.setAttribute("aria-current", "true");
      button.setAttribute("aria-label", "第 " + (index + 1) + " 关 " + level.name + "，单色原型，" +
        (complete ? "已完成" : "未完成"));

      const number = document.createElement("span");
      number.className = "level-number";
      number.textContent = pad(index + 1);
      const meta = document.createElement("span");
      meta.className = "level-meta";
      const name = document.createElement("span");
      name.className = "level-name";
      name.textContent = level.name;
      const tag = document.createElement("span");
      tag.className = "level-tag";
      tag.textContent = "单色原型";
      meta.appendChild(name);
      meta.appendChild(tag);
      const best = document.createElement("span");
      best.className = "level-best";
      best.textContent = complete ? "完成" : "—";

      button.appendChild(number);
      button.appendChild(meta);
      button.appendChild(best);
      item.appendChild(button);
      fragment.appendChild(item);
    });
    els.levelList.replaceChildren(fragment);
  }

  function updateHud() {
    const total = LEVELS.length;
    const index = state.levelIndex;
    els.levelIndex.textContent = "关卡 " + pad(index + 1) + " / " + pad(total) + " · 单色原型";
    els.levelTitle.textContent = state.level.name;
    els.levelSubtitle.textContent = state.level.subtitle;
    els.moves.textContent = String(state.moves);
    els.par.textContent = "最短 " + state.level.par;
    els.targets.textContent = state.evaluation.litCount + "/" + state.evaluation.targetCount;

    els.prevButton.disabled = index === 0;
    els.nextButton.disabled = index === total - 1;
    els.solvedNext.textContent = index === total - 1 ? "回到第一关" : "进入下一关";
    els.solvedBanner.hidden = !state.solved;
    els.solvedTitle.textContent = "第 " + (index + 1) + " 关完成";
    els.solvedText.textContent = "用 " + state.moves + " 步接通 " + state.evaluation.targetCount +
      " 座信标；最短 " + state.level.par + " 步。";

    els.statusMessage.classList.toggle("is-solved", state.solved);
    if (state.solved) {
      els.statusMessage.textContent = "光路已接通。可以重置复盘，或前往下一关。";
    } else if (state.moves === 0) {
      els.statusMessage.textContent = "点击反光镜旋转 90 度，让光束抵达信标。";
    } else {
      els.statusMessage.textContent = "已旋转 " + state.moves + " 次；还有 " +
        (state.evaluation.targetCount - state.evaluation.litCount) + " 座信标待点亮。";
    }
  }

  function evaluateAndRender() {
    const wasSolved = state.solved;
    state.evaluation = Core.evaluate(state.level, state.shapes);
    state.solved = state.evaluation.solved;
    if (state.solved && !wasSolved) {
      state.completed.add(state.level.id);
      renderLevelList();
    }
    syncTiles();
    renderBeams();
    updateHud();
  }

  function loadLevel(index, focusBoard) {
    const total = LEVELS.length;
    const safeIndex = ((index % total) + total) % total;
    state.levelIndex = safeIndex;
    state.level = LEVELS[safeIndex];
    state.initialShapes = Core.initialShapes(state.level);
    state.shapes = Core.cloneShapes(state.initialShapes);
    state.moves = 0;
    state.evaluation = Core.evaluate(state.level, state.shapes);
    state.solved = state.evaluation.solved;
    renderBoard();
    renderLevelList();
    updateHud();
  }

  function rotateAt(x, y) {
    const key = Core.coordKey(x, y);
    const tile = state.tileMap ? state.tileMap.get(key) : null;
    if (!tile || tile.type !== "mirror" || tile.rotatable === false) return false;
    state.shapes[key] = Core.rotateShape(state.shapes[key]);
    state.moves += 1;
    evaluateAndRender();
    return true;
  }

  // ------------------------------ events ------------------------------

  els.board.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("button[data-mirror]") : null;
    if (!button) return;
    rotateAt(Number(button.dataset.x), Number(button.dataset.y));
  });

  els.resetButton.addEventListener("click", () => loadLevel(state.levelIndex));
  els.prevButton.addEventListener("click", () => loadLevel(state.levelIndex - 1));
  els.nextButton.addEventListener("click", () => loadLevel(state.levelIndex + 1));
  els.solvedNext.addEventListener("click", () => loadLevel(state.levelIndex + 1));

  els.levelList.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("button[data-level-index]") : null;
    if (!button) return;
    loadLevel(Number(button.dataset.levelIndex));
  });

  // ------------------------------ boot ------------------------------

  loadLevel(0, false);

  window.__ECHO_DEBUG__ = {
    version: "0.1.0",
    ready: true,
    getState: function () {
      return {
        version: "0.1.0",
        levelIndex: state.levelIndex,
        levelId: state.level.id,
        levelName: state.level.name,
        moves: state.moves,
        par: state.level.par,
        solved: state.solved,
        shapes: Core.cloneShapes(state.shapes),
        litTargets: state.evaluation.litTargets.slice(),
        targetCount: state.evaluation.targetCount,
        completed: Array.from(state.completed),
        beamCount: state.evaluation.beams.length
      };
    },
    getLevels: function () {
      return LEVELS.map(function (level) {
        return { id: level.id, name: level.name, par: level.par };
      });
    },
    loadLevel: function (index) {
      loadLevel(index, false);
      return true;
    }
  };
})();
