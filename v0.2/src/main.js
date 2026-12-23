(function () {
  "use strict";

  const Core = window.EchoCore;
  const LEVELS = window.EchoLevels ? window.EchoLevels.LEVELS : [];
  if (!Core || !LEVELS.length) {
    // A visible failure is preferable to a silently inert board.
    const fallback = document.createElement("p");
    fallback.textContent = "游戏脚本未能加载：请确认 src/core.js、src/levels.js 与 src/main.js 位于同一目录结构。";
    fallback.style.cssText = "position:fixed;inset:16px;z-index:99;padding:16px;border-radius:12px;background:#2b1608;color:#ffe3ad;";
    document.body.appendChild(fallback);
    return;
  }

  const STORAGE_KEY = "echo-lighthouse:v0.2:progress";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const DIR_LABEL = { E: "右", S: "下", W: "左", N: "上" };
  const COLOR_LABEL = { amber: "暖色", cyan: "冷色" };

  const els = {
    board: document.getElementById("board"),
    levelIndex: document.getElementById("levelIndex"),
    levelTitle: document.getElementById("levelTitle"),
    levelSubtitle: document.getElementById("levelSubtitle"),
    moves: document.getElementById("moves"),
    par: document.getElementById("par"),
    targets: document.getElementById("targets"),
    stars: document.getElementById("stars"),
    bestLabel: document.getElementById("bestLabel"),
    solvedBanner: document.getElementById("solvedBanner"),
    solvedTitle: document.getElementById("solvedTitle"),
    solvedText: document.getElementById("solvedText"),
    solvedNext: document.getElementById("solvedNext"),
    resetButton: document.getElementById("resetButton"),
    prevButton: document.getElementById("prevButton"),
    nextButton: document.getElementById("nextButton"),
    statusMessage: document.getElementById("statusMessage"),
    levelList: document.getElementById("levelList"),
    levelCount: document.getElementById("levelCount"),
    helpCard: document.getElementById("helpCard"),
    helpToggle: document.getElementById("helpToggle"),
    soundToggle: document.getElementById("soundToggle")
  };

  const stored = readProgress();
  const state = {
    levelIndex: 0,
    level: LEVELS[0],
    initialShapes: {},
    shapes: {},
    moves: 0,
    evaluation: null,
    tileMap: null,
    solved: false,
    selected: { x: 0, y: 0 },
    best: stored.best,
    soundOn: stored.soundOn
  };
  let audioContext = null;

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  function readProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const best = {};
      if (parsed && parsed.best && typeof parsed.best === "object") {
        Object.keys(parsed.best).forEach((key) => {
          const value = parsed.best[key];
          if (Number.isInteger(value) && value >= 0) best[key] = value;
        });
      }
      return { best: best, soundOn: parsed.soundOn !== false };
    } catch (error) {
      return { best: {}, soundOn: true };
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ best: state.best, soundOn: state.soundOn }));
    } catch (error) {
      // Storage can be blocked in private or embedded contexts; the game still runs.
    }
  }

  function channelLabel(level) {
    const colors = new Set();
    (level.sources || []).forEach((item) => colors.add(item.color || "amber"));
    (level.targets || []).forEach((item) => colors.add(item.color || "amber"));
    return colors.size > 1 ? "冷暖双色" : "单色教学";
  }

  function starsFor(moves, par) {
    if (moves <= par) return 3;
    if (moves <= par + 2) return 2;
    return 1;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function renderStars(earned) {
    els.stars.replaceChildren();
    for (let index = 0; index < 3; index += 1) {
      const star = document.createElement("span");
      star.className = "star" + (index < earned ? " is-earned" : "");
      star.textContent = "★";
      star.setAttribute("aria-hidden", "true");
      els.stars.appendChild(star);
    }
    els.stars.setAttribute("role", "img");
    els.stars.setAttribute("aria-label", earned ? `评价 ${earned} 星` : "尚未评级");
  }

  function firstRotatableMirror(level) {
    const mirrors = Core.rotatableMirrors(level);
    return mirrors.length ? { x: mirrors[0].x, y: mirrors[0].y } : { x: 0, y: 0 };
  }

  function updateSoundButton() {
    if (!els.soundToggle) return;
    els.soundToggle.textContent = state.soundOn ? "音效 开" : "音效 关";
    els.soundToggle.setAttribute("aria-pressed", String(state.soundOn));
  }

  function ensureAudio() {
    if (!state.soundOn) return null;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!audioContext) audioContext = new AudioCtor();
      if (audioContext.state === "suspended") {
        const resumed = audioContext.resume();
        if (resumed && typeof resumed.catch === "function") resumed.catch(function () {});
      }
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function tone(frequency, duration, type, volume, delay) {
    const context = ensureAudio();
    if (!context) return;
    try {
      const start = context.currentTime + (delay || 0);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type || "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.03, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    } catch (error) {
      // Audio is an enhancement; never let it interrupt puzzle input.
    }
  }

  function playRotate() {
    tone(520 + Math.random() * 50, 0.07, "triangle", 0.022, 0);
  }

  function playSolved() {
    [392, 523.25, 659.25, 783.99].forEach((frequency, index) => {
      tone(frequency, 0.17, "sine", 0.03, index * 0.075);
    });
  }

  function setSelection(x, y) {
    state.selected = {
      x: clamp(x, 0, state.level.width - 1),
      y: clamp(y, 0, state.level.height - 1)
    };
    syncSelection();
  }

  function moveSelection(dx, dy) {
    setSelection(state.selected.x + dx, state.selected.y + dy);
  }

  function syncSelection() {
    if (!els.board) return;
    els.board.querySelectorAll(".tile.is-selected").forEach((tile) => tile.classList.remove("is-selected"));
    const selected = els.board.querySelector(
      '.tile[data-x="' + state.selected.x + '"][data-y="' + state.selected.y + '"]'
    );
    if (selected) selected.classList.add("is-selected");
  }

  function syncTiles() {
    if (!els.board || !state.evaluation) return;
    els.board.querySelectorAll("button[data-mirror]").forEach((button) => {
      const key = button.dataset.mirror;
      const shape = state.shapes[key];
      const rail = button.querySelector(".mirror-rail");
      if (rail) {
        rail.className = "mirror-rail " + (shape === "/" ? "is-slash" : "is-backslash");
      }
      const x = Number(button.dataset.x);
      const y = Number(button.dataset.y);
      button.setAttribute(
        "aria-label",
        "反光镜，第 " + (y + 1) + " 行第 " + (x + 1) + " 列，当前为 " + shape + "；点击或按回车旋转 90 度。"
      );
    });

    els.board.querySelectorAll("[data-target]").forEach((tile) => {
      const key = tile.dataset.target;
      const lit = state.evaluation.litTargets.indexOf(key) !== -1;
      tile.classList.toggle("is-lit", lit);
      const color = COLOR_LABEL[tile.dataset.color] || "暖色";
      tile.setAttribute("aria-label", color + "信标，" + (lit ? "已点亮" : "未点亮"));
    });

    syncSelection();
  }

  function renderBeams() {
    if (!els.board || !state.evaluation) return;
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
      glow.setAttribute("class", "beam-glow beam-glow--" + beam.color);
      const core = document.createElementNS(SVG_NS, "path");
      core.setAttribute("d", d);
      core.setAttribute("class", "beam-core beam-core--" + beam.color);
      layer.appendChild(glow);
      layer.appendChild(core);
    });

    els.board.appendChild(layer);
  }

  function renderBoard() {
    if (!els.board) return;
    els.board.style.setProperty("--cols", String(state.level.width));
    els.board.style.setProperty("--rows", String(state.level.height));
    els.board.setAttribute("aria-label", "第 " + (state.levelIndex + 1) + " 关 " + state.level.name +
      " 棋盘。方向键移动选择，回车或空格旋转反光镜，R 重置本关。");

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
          cell.tabIndex = -1;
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
          const color = tile.color || "amber";
          cell = document.createElement("div");
          cell.className = "tile tile--source is-" + color;
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          cell.setAttribute("role", "img");
          cell.setAttribute("aria-label", (COLOR_LABEL[color] || "暖色") + "光源，朝" + (DIR_LABEL[tile.dir] || tile.dir));
          const orbit = document.createElement("span");
          orbit.className = "source-orbit";
          orbit.setAttribute("aria-hidden", "true");
          const core = document.createElement("span");
          core.className = "source-core";
          core.setAttribute("aria-hidden", "true");
          cell.appendChild(orbit);
          cell.appendChild(core);
        } else if (tile && tile.type === "target") {
          const color = tile.color || "amber";
          cell = document.createElement("div");
          cell.className = "tile tile--target is-" + color;
          cell.dataset.x = String(x);
          cell.dataset.y = String(y);
          cell.dataset.target = key;
          cell.dataset.color = color;
          cell.setAttribute("role", "img");
          cell.setAttribute("aria-label", (COLOR_LABEL[color] || "暖色") + "信标，未点亮");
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
    if (!els.levelList) return;
    els.levelCount.textContent = pad(LEVELS.length);
    const fragment = document.createDocumentFragment();
    LEVELS.forEach((level, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const active = index === state.levelIndex;
      const best = state.best[level.id];
      button.type = "button";
      button.className = "level-button" + (active ? " is-active" : "") + (best != null ? " is-complete" : "");
      button.dataset.levelIndex = String(index);
      if (active) button.setAttribute("aria-current", "true");
      button.setAttribute(
        "aria-label",
        "第 " + (index + 1) + " 关 " + level.name + "，" + channelLabel(level) + "，" +
          (best != null ? "最佳 " + best + " 步" : "尚未完成")
      );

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
      tag.textContent = channelLabel(level);
      meta.appendChild(name);
      meta.appendChild(tag);

      const bestEl = document.createElement("span");
      bestEl.className = "level-best";
      bestEl.textContent = best != null ? "最佳 " + best : "—";

      button.appendChild(number);
      button.appendChild(meta);
      button.appendChild(bestEl);
      item.appendChild(button);
      fragment.appendChild(item);
    });
    els.levelList.replaceChildren(fragment);
  }

  function updateHud() {
    const total = LEVELS.length;
    const index = state.levelIndex;
    const best = state.best[state.level.id];
    const shownMoves = state.solved ? state.moves : (best != null ? best : null);
    const earned = shownMoves != null ? starsFor(shownMoves, state.level.par) : 0;

    els.levelIndex.textContent = "关卡 " + pad(index + 1) + " / " + pad(total) + " · " + channelLabel(state.level);
    els.levelTitle.textContent = state.level.name;
    els.levelSubtitle.textContent = state.level.subtitle;
    els.moves.textContent = String(state.moves);
    els.par.textContent = "最短 " + state.level.par;
    els.targets.textContent = state.evaluation.litCount + "/" + state.evaluation.targetCount;
    renderStars(earned);
    els.bestLabel.textContent = best != null ? "最佳 " + best + " 步" : "最佳 —";

    els.prevButton.disabled = index === 0;
    els.nextButton.disabled = index === total - 1;
    els.resetButton.disabled = false;

    const last = index === total - 1;
    els.solvedNext.textContent = last ? "回到第一关" : "进入下一关";
    els.solvedBanner.hidden = !state.solved;
    els.solvedTitle.textContent = "第 " + (index + 1) + " 关完成";
    els.solvedText.textContent = "用 " + state.moves + " 步接通 " + state.evaluation.targetCount +
      " 座信标；最短 " + state.level.par + " 步。";

    els.statusMessage.classList.toggle("is-solved", state.solved);
    if (state.solved) {
      els.statusMessage.textContent = "光路已接通。可以重置复盘，或前往下一关。";
    } else if (state.moves === 0) {
      els.statusMessage.textContent = "点击反光镜旋转，或选中后用方向键与 Enter 操作。";
    } else {
      els.statusMessage.textContent = "已旋转 " + state.moves + " 次；还有 " +
        (state.evaluation.targetCount - state.evaluation.litCount) + " 座信标待点亮。";
    }
  }

  function recordBest() {
    const id = state.level.id;
    const previous = state.best[id];
    if (previous == null || state.moves < previous) {
      state.best[id] = state.moves;
      saveProgress();
      renderLevelList();
    }
  }

  function evaluateAndRender() {
    const wasSolved = state.solved;
    state.evaluation = Core.evaluate(state.level, state.shapes);
    state.solved = state.evaluation.solved;
    if (state.solved && !wasSolved) {
      recordBest();
      playSolved();
    }
    syncTiles();
    renderBeams();
    updateHud();
  }

  function loadLevel(index, options) {
    const total = LEVELS.length;
    const safeIndex = ((index % total) + total) % total;
    state.levelIndex = safeIndex;
    state.level = LEVELS[safeIndex];
    state.initialShapes = Core.initialShapes(state.level);
    state.shapes = Core.cloneShapes(state.initialShapes);
    state.moves = 0;
    state.evaluation = Core.evaluate(state.level, state.shapes);
    state.solved = state.evaluation.solved;
    state.selected = firstRotatableMirror(state.level);
    renderBoard();
    renderLevelList();
    updateHud();
    if (options && options.focus && els.board) {
      els.board.focus({ preventScroll: true });
    }
  }

  function resetLevel() {
    loadLevel(state.levelIndex, { focus: true });
  }

  function nextLevel() {
    loadLevel(state.levelIndex + 1, { focus: true });
  }

  function previousLevel() {
    loadLevel(state.levelIndex - 1, { focus: true });
  }

  function rotateAt(x, y) {
    const key = Core.coordKey(x, y);
    const tile = state.tileMap ? state.tileMap.get(key) : null;
    if (!tile || tile.type !== "mirror" || tile.rotatable === false) return false;
    state.shapes[key] = Core.rotateShape(state.shapes[key]);
    state.moves += 1;
    state.selected = { x: x, y: y };
    playRotate();
    evaluateAndRender();
    return true;
  }

  function handleBoardClick(event) {
    const target = event.target.closest ? event.target.closest("[data-x][data-y]") : null;
    if (!target || !els.board.contains(target)) return;
    const x = Number(target.dataset.x);
    const y = Number(target.dataset.y);
    setSelection(x, y);
    if (target.matches("button[data-mirror]")) {
      rotateAt(x, y);
    }
    els.board.focus({ preventScroll: true });
  }

  function handleBoardKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let handled = true;
    switch (event.key) {
      case "ArrowLeft":
        moveSelection(-1, 0);
        break;
      case "ArrowRight":
        moveSelection(1, 0);
        break;
      case "ArrowUp":
        moveSelection(0, -1);
        break;
      case "ArrowDown":
        moveSelection(0, 1);
        break;
      case "Enter":
      case " ":
        if (rotateAt(state.selected.x, state.selected.y)) {
          setSelection(state.selected.x, state.selected.y);
        }
        break;
      default:
        handled = false;
    }
    if (handled) event.preventDefault();
  }

  function handleGlobalKey(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
    const key = String(event.key).toLowerCase();
    if (key === "r") {
      event.preventDefault();
      resetLevel();
    } else if (key === "n" && state.solved) {
      event.preventDefault();
      nextLevel();
    } else if (key === "m") {
      event.preventDefault();
      toggleSound();
    }
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    updateSoundButton();
    saveProgress();
    if (state.soundOn) playRotate();
  }

  function syncHelpButton() {
    if (els.helpToggle && els.helpCard) {
      els.helpToggle.setAttribute("aria-expanded", String(Boolean(els.helpCard.open)));
    }
  }

  // ------------------------------ events ------------------------------

  els.board.addEventListener("click", handleBoardClick);
  els.board.addEventListener("keydown", handleBoardKey);
  window.addEventListener("keydown", handleGlobalKey);

  els.resetButton.addEventListener("click", resetLevel);
  els.prevButton.addEventListener("click", previousLevel);
  els.nextButton.addEventListener("click", nextLevel);
  els.solvedNext.addEventListener("click", nextLevel);

  els.levelList.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("button[data-level-index]") : null;
    if (!button) return;
    loadLevel(Number(button.dataset.levelIndex), { focus: true });
  });

  els.soundToggle.addEventListener("click", toggleSound);

  if (els.helpToggle && els.helpCard) {
    els.helpCard.addEventListener("toggle", syncHelpButton);
    els.helpToggle.addEventListener("click", () => {
      els.helpCard.open = !els.helpCard.open;
      syncHelpButton();
    });
    syncHelpButton();
  }

  // ------------------------------ boot ------------------------------

  updateSoundButton();
  loadLevel(0, { focus: false });

  window.__ECHO_DEBUG__ = {
    version: "0.2.0",
    ready: true,
    getState: function () {
      return {
        version: "0.2.0",
        levelIndex: state.levelIndex,
        levelId: state.level.id,
        levelName: state.level.name,
        moves: state.moves,
        par: state.level.par,
        solved: state.solved,
        shapes: Core.cloneShapes(state.shapes),
        litTargets: state.evaluation.litTargets.slice(),
        targetCount: state.evaluation.targetCount,
        selected: { x: state.selected.x, y: state.selected.y },
        best: Object.assign({}, state.best),
        soundOn: state.soundOn,
        beamCount: state.evaluation.beams.length
      };
    },
    getLevels: function () {
      return LEVELS.map(function (level) {
        return { id: level.id, name: level.name, par: level.par };
      });
    },
    loadLevel: function (index) {
      loadLevel(index, { focus: false });
      return true;
    }
  };
})();
