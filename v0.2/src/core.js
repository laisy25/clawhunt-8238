(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EchoCore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /**
   * Echo Lighthouse v0.2 pure rules engine.
   * No DOM, timers, audio, network or storage access lives in this file.
   */
  const VERSION = "0.2.0";

  const DIRECTIONS = {
    E: { dx: 1, dy: 0 },
    S: { dx: 0, dy: 1 },
    W: { dx: -1, dy: 0 },
    N: { dx: 0, dy: -1 }
  };

  const REFLECT = {
    "/": { E: "N", N: "E", W: "S", S: "W" },
    "\\": { E: "S", S: "E", W: "N", N: "W" }
  };

  const COLORS = ["amber", "cyan"];
  const MAX_STEPS = 600;

  function coordKey(x, y) {
    return x + "," + y;
  }

  function rotateShape(shape) {
    return shape === "/" ? "\\" : "/";
  }

  function cloneShapes(shapes) {
    return Object.assign({}, shapes || {});
  }

  function createTileMap(level) {
    const map = new Map();
    const place = (item, type) => {
      map.set(coordKey(item.x, item.y), Object.assign({ type: type }, item));
    };
    (level.walls || []).forEach((item) => place(item, "wall"));
    (level.sources || []).forEach((item) => place(item, "source"));
    (level.targets || []).forEach((item) => place(item, "target"));
    (level.mirrors || []).forEach((item) => place(item, "mirror"));
    return map;
  }

  function initialShapes(level) {
    const shapes = {};
    (level.mirrors || []).forEach((mirror) => {
      shapes[coordKey(mirror.x, mirror.y)] = mirror.shape;
    });
    return shapes;
  }

  function rotatableMirrors(level) {
    return (level.mirrors || [])
      .filter((mirror) => mirror.rotatable !== false)
      .slice()
      .sort((a, b) => (a.y - b.y) || (a.x - b.x));
  }

  function validateLevel(level) {
    const errors = [];
    const fail = (message) => errors.push(message);

    if (!level || typeof level !== "object") {
      return { valid: false, errors: ["level must be an object"] };
    }
    if (typeof level.id !== "string" || !level.id) fail("id must be a non-empty string");
    if (typeof level.name !== "string" || !level.name) fail("name must be a non-empty string");
    if (!Number.isInteger(level.width) || level.width < 3 || level.width > 12) {
      fail("width must be an integer from 3 to 12");
    }
    if (!Number.isInteger(level.height) || level.height < 3 || level.height > 12) {
      fail("height must be an integer from 3 to 12");
    }
    if (!Number.isInteger(level.par) || level.par < 0) fail("par must be a non-negative integer");

    const occupied = new Map();
    const add = (item, label) => {
      if (!item || !Number.isInteger(item.x) || !Number.isInteger(item.y)) {
        fail(label + " has a non-integer coordinate");
        return false;
      }
      if (item.x < 0 || item.y < 0 || item.x >= level.width || item.y >= level.height) {
        fail(label + " at " + item.x + "," + item.y + " is out of bounds");
        return false;
      }
      const key = coordKey(item.x, item.y);
      if (occupied.has(key)) {
        fail(label + " overlaps " + occupied.get(key) + " at " + key);
        return false;
      }
      occupied.set(key, label);
      return true;
    };

    (level.walls || []).forEach((item) => add(item, "wall"));
    (level.sources || []).forEach((item, index) => {
      add(item, "source " + index);
      if (!DIRECTIONS[item.dir]) fail("source " + index + " has an invalid direction");
      if (COLORS.indexOf(item.color || "amber") === -1) fail("source " + index + " has an invalid color");
    });
    (level.targets || []).forEach((item, index) => {
      add(item, "target " + index);
      if (COLORS.indexOf(item.color || "amber") === -1) fail("target " + index + " has an invalid color");
    });
    (level.mirrors || []).forEach((item, index) => {
      add(item, "mirror " + index);
      if (item.shape !== "/" && item.shape !== "\\") fail("mirror " + index + " has an invalid shape");
      if (item.rotatable !== undefined && typeof item.rotatable !== "boolean") {
        fail("mirror " + index + " rotatable must be boolean");
      }
    });

    if (!(level.sources || []).length) fail("level needs at least one source");
    if (!(level.targets || []).length) fail("level needs at least one target");
    if ((level.mirrors || []).length > 16) fail("level has more than 16 mirrors");

    return { valid: errors.length === 0, errors: errors };
  }

  /**
   * Trace every source independently. Beams cross without interacting. A beam
   * stops at a wall, source, target or board edge. A mirror reflects it.
   * Lit targets require the beam color to equal the target color.
   */
  function traceBeams(level, shapes) {
    const tileMap = createTileMap(level);
    const handledShapes = shapes || initialShapes(level);
    const beams = [];
    const targetHits = [];
    const sources = (level.sources || []).slice();

    sources.forEach((source, sourceIndex) => {
      const color = source.color || "amber";
      const path = [{ x: source.x, y: source.y, kind: "source" }];
      const seen = new Set();
      let x = source.x;
      let y = source.y;
      let dir = source.dir;
      let hit = null;
      let steps = 0;

      while (steps < MAX_STEPS) {
        steps += 1;
        const stateKey = x + "," + y + "," + dir;
        if (seen.has(stateKey)) break;
        seen.add(stateKey);

        const delta = DIRECTIONS[dir];
        if (!delta) break;
        const nx = x + delta.dx;
        const ny = y + delta.dy;
        if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) {
          path.push({ x: nx, y: ny, kind: "exit" });
          break;
        }

        const tile = tileMap.get(coordKey(nx, ny));
        x = nx;
        y = ny;
        if (!tile) {
          path.push({ x: x, y: y, kind: "empty" });
          continue;
        }
        if (tile.type === "wall") {
          path.push({ x: x, y: y, kind: "wall" });
          break;
        }
        if (tile.type === "source") {
          path.push({ x: x, y: y, kind: "source" });
          break;
        }
        if (tile.type === "target") {
          path.push({ x: x, y: y, kind: "target" });
          hit = { x: tile.x, y: tile.y, color: color, sourceIndex: sourceIndex };
          break;
        }
        if (tile.type === "mirror") {
          const shape = handledShapes[coordKey(x, y)] || tile.shape;
          path.push({ x: x, y: y, kind: "mirror", shape: shape });
          dir = REFLECT[shape][dir];
          continue;
        }
        path.push({ x: x, y: y, kind: "empty" });
      }

      if (hit) targetHits.push(hit);
      beams.push({
        sourceIndex: sourceIndex,
        color: color,
        initialDir: source.dir,
        path: path,
        hit: hit
      });
    });

    const litTargets = [];
    let targetCount = 0;
    tileMap.forEach((tile) => {
      if (tile.type !== "target") return;
      targetCount += 1;
      const wanted = tile.color || "amber";
      const isLit = targetHits.some((hit) => {
        return hit.x === tile.x && hit.y === tile.y && hit.color === wanted;
      });
      if (isLit) litTargets.push(coordKey(tile.x, tile.y));
    });
    litTargets.sort();

    return {
      beams: beams,
      targetHits: targetHits,
      litTargets: litTargets,
      targetCount: targetCount,
      solved: targetCount > 0 && litTargets.length === targetCount,
      tileMap: tileMap
    };
  }

  function evaluate(level, shapes) {
    const result = traceBeams(level, shapes);
    return {
      beams: result.beams,
      targetHits: result.targetHits,
      litTargets: result.litTargets,
      targetCount: result.targetCount,
      litCount: result.litTargets.length,
      solved: result.solved
    };
  }

  function shapesFromMask(level, mirrors, mask) {
    const shapes = initialShapes(level);
    mirrors.forEach((mirror, index) => {
      if (mask & (1 << index)) {
        const key = coordKey(mirror.x, mirror.y);
        shapes[key] = rotateShape(shapes[key]);
      }
    });
    return shapes;
  }

  /**
   * Breadth-first search over mirror orientations. It returns a shortest
   * sequence for testing par values; it is not called by the browser game.
   */
  function minimumMoves(level) {
    const validation = validateLevel(level);
    if (!validation.valid) {
      return { solved: false, moves: null, reason: validation.errors.join("; "), explored: 0 };
    }
    const mirrors = rotatableMirrors(level);
    if (mirrors.length > 16) {
      return { solved: false, moves: null, reason: "too many rotatable mirrors", explored: 0 };
    }
    const queue = [{ mask: 0, moves: 0 }];
    const visited = new Set([0]);
    let head = 0;
    while (head < queue.length) {
      const current = queue[head];
      head += 1;
      const shapes = shapesFromMask(level, mirrors, current.mask);
      if (evaluate(level, shapes).solved) {
        return {
          solved: true,
          moves: current.moves,
          mask: current.mask,
          shapes: shapes,
          explored: visited.size
        };
      }
      for (let index = 0; index < mirrors.length; index += 1) {
        const nextMask = current.mask ^ (1 << index);
        if (visited.has(nextMask)) continue;
        visited.add(nextMask);
        queue.push({ mask: nextMask, moves: current.moves + 1 });
      }
    }
    return { solved: false, moves: null, reason: "no orientation lights every target", explored: visited.size };
  }

  return {
    VERSION: VERSION,
    DIRECTIONS: DIRECTIONS,
    REFLECT: REFLECT,
    COLORS: COLORS,
    coordKey: coordKey,
    rotateShape: rotateShape,
    cloneShapes: cloneShapes,
    createTileMap: createTileMap,
    initialShapes: initialShapes,
    rotatableMirrors: rotatableMirrors,
    validateLevel: validateLevel,
    traceBeams: traceBeams,
    evaluate: evaluate,
    minimumMoves: minimumMoves
  };
});
