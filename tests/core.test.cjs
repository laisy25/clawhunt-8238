"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const V1 = require(path.join(ROOT, "v0.1", "src", "core.js"));
const L1 = require(path.join(ROOT, "v0.1", "src", "levels.js")).LEVELS;
const V2 = require(path.join(ROOT, "v0.2", "src", "core.js"));
const L2 = require(path.join(ROOT, "v0.2", "src", "levels.js")).LEVELS;

function simpleLevel(overrides) {
  return Object.assign({
    id: "test-level",
    name: "test",
    width: 5,
    height: 5,
    par: 0,
    sources: [{ x: 0, y: 0, dir: "E", color: "amber" }],
    targets: [{ x: 4, y: 0, color: "amber" }],
    mirrors: [],
    walls: []
  }, overrides || {});
}

for (const [label, Core] of [["v0.1", V1], ["v0.2", V2]]) {
  test(label + ": rotation and reflection laws", () => {
    for (const shape of ["/", "\\"]) {
      assert.equal(Core.rotateShape(Core.rotateShape(shape)), shape);
      for (const dir of Object.keys(Core.DIRECTIONS)) {
        const out = Core.REFLECT[shape][dir];
        assert.ok(Core.DIRECTIONS[out], "reflection direction exists");
        assert.notEqual(out, dir, "a 45-degree mirror must change direction");
        assert.equal(Core.REFLECT[shape][out], dir, "reflection is an involution");
        // A mirror never sends the beam back to where it came from.
        const back = { E: "W", W: "E", N: "S", S: "N" }[dir];
        assert.notEqual(out, back);
      }
    }
  });

  test(label + ": straight beam reaches a matching target", () => {
    const level = simpleLevel();
    assert.deepEqual(Core.validateLevel(level), { valid: true, errors: [] });
    const result = Core.evaluate(level, Core.initialShapes(level));
    assert.equal(result.solved, true);
    assert.equal(result.litCount, 1);
    assert.equal(result.beams.length, 1);
    assert.equal(result.beams[0].path[0].kind, "source");
    assert.equal(result.beams[0].path[result.beams[0].path.length - 1].kind, "target");
  });

  test(label + ": wall stops a beam before the target", () => {
    const level = simpleLevel({ walls: [{ x: 2, y: 0 }] });
    assert.equal(Core.validateLevel(level).valid, true);
    const result = Core.evaluate(level, Core.initialShapes(level));
    assert.equal(result.solved, false);
    assert.equal(result.litCount, 0);
    assert.equal(result.beams[0].path[result.beams[0].path.length - 1].kind, "wall");
  });

  test(label + ": slash mirror turns east into north", () => {
    const level = simpleLevel({
      sources: [{ x: 0, y: 2, dir: "E", color: "amber" }],
      targets: [{ x: 3, y: 0, color: "amber" }],
      mirrors: [{ x: 3, y: 2, shape: "\\" }],
      par: 1
    });
    assert.equal(Core.validateLevel(level).valid, true);
    const initial = Core.evaluate(level, Core.initialShapes(level));
    assert.equal(initial.solved, false);
    const rotated = Core.cloneShapes(Core.initialShapes(level));
    rotated[Core.coordKey(3, 2)] = "/";
    assert.equal(Core.evaluate(level, rotated).solved, true, "slash turns east into north");
    const solution = Core.minimumMoves(level);
    assert.equal(solution.solved, true);
    assert.equal(solution.moves, 1);
    assert.equal(solution.shapes[Core.coordKey(3, 2)], "/");
  });

  test(label + ": a source blocks another beam and is not a target", () => {
    const level = simpleLevel({
      sources: [
        { x: 0, y: 2, dir: "E", color: "amber" },
        { x: 2, y: 2, dir: "S", color: "amber" }
      ],
      targets: [{ x: 4, y: 2, color: "amber" }]
    });
    const result = Core.evaluate(level, Core.initialShapes(level));
    assert.equal(result.solved, false, "the second source absorbs the first beam and then misses the target");
    assert.equal(result.litCount, 0);
    assert.equal(result.beams[0].path[result.beams[0].path.length - 1].kind, "source");
    assert.equal(result.beams.length, 2);
  });

  test(label + ": duplicate or out-of-bounds tiles are rejected", () => {
    const duplicate = simpleLevel({ walls: [{ x: 1, y: 1 }, { x: 1, y: 1 }] });
    const duplicateResult = Core.validateLevel(duplicate);
    assert.equal(duplicateResult.valid, false);
    assert.ok(duplicateResult.errors.some((line) => line.includes("overlaps")));

    const outOfBounds = simpleLevel({ walls: [{ x: 5, y: 0 }] });
    const boundsResult = Core.validateLevel(outOfBounds);
    assert.equal(boundsResult.valid, false);
    assert.ok(boundsResult.errors.some((line) => line.includes("out of bounds")));
  });

  test(label + ": every shipped level validates, is solvable, and par equals the shortest path", () => {
    const levels = label === "v0.1" ? L1 : L2;
    assert.ok(levels.length > 0);
    for (const level of levels) {
      const validation = Core.validateLevel(level);
      assert.deepEqual(validation.errors, [], label + " " + level.id + " must validate");
      const initial = Core.evaluate(level, Core.initialShapes(level));
      assert.equal(initial.solved, false, label + " " + level.id + " must not start already solved");
      const solution = Core.minimumMoves(level);
      assert.equal(solution.solved, true, label + " " + level.id + " must be solvable");
      assert.equal(solution.moves, level.par, label + " " + level.id + " par must equal shortest");
      assert.equal(Core.evaluate(level, solution.shapes).solved, true);
    }
  });
}

test("v0.2: color must match, and v0.1 ignores color by design", () => {
  const level = simpleLevel({
    targets: [{ x: 4, y: 0, color: "cyan" }]
  });
  assert.equal(V2.validateLevel(level).valid, true);
  assert.equal(V1.validateLevel(level).valid, true, "v0.1 schema does not know colors");
  assert.equal(V2.evaluate(level, V2.initialShapes(level)).solved, false, "amber beam cannot light cyan target");
  assert.equal(V2.evaluate(level, V2.initialShapes(level)).litCount, 0);
  assert.equal(V1.evaluate(level, V1.initialShapes(level)).solved, true, "v0.1 is single-channel");
});

test("v0.2: two beams cross geometrically without interfering", () => {
  const level = simpleLevel({
    width: 7,
    height: 7,
    sources: [
      { x: 0, y: 3, dir: "E", color: "amber" },
      { x: 3, y: 0, dir: "S", color: "cyan" }
    ],
    targets: [
      { x: 6, y: 3, color: "amber" },
      { x: 3, y: 6, color: "cyan" }
    ]
  });
  assert.equal(V2.validateLevel(level).valid, true);
  const result = V2.evaluate(level, V2.initialShapes(level));
  assert.equal(result.solved, true);
  assert.equal(result.beams.length, 2);
  assert.deepEqual(result.litTargets, ["3,6", "6,3"]);
  const amberPath = result.beams[0].path.map((p) => p.x + "," + p.y);
  const cyanPath = result.beams[1].path.map((p) => p.x + "," + p.y);
  assert.ok(amberPath.includes("3,3") && cyanPath.includes("3,3"), "both paths share the crossing cell");
});

test("version pair: first three level geometries match, with colors added in v0.2", () => {
  assert.equal(L1.length, 3);
  assert.equal(L2.length, 6);
  for (let index = 0; index < 3; index += 1) {
    const oldLevel = JSON.parse(JSON.stringify(L1[index]));
    const newLevel = JSON.parse(JSON.stringify(L2[index]));
    for (const group of ["sources", "targets"]) {
      for (const tile of newLevel[group]) {
        assert.equal(tile.color !== undefined, true, "v0.2 " + newLevel.id + " declares a color");
        delete tile.color;
      }
    }
    delete newLevel.subtitle;
    delete oldLevel.subtitle;
    assert.deepEqual(newLevel, oldLevel, "geometry, ids, par and mirrors must match for pairing");
  }
});

test("v0.2 new levels use both channels and have distinct ids", () => {
  const ids = new Set(L2.map((level) => level.id));
  assert.equal(ids.size, L2.length);
  const newLevels = L2.slice(3);
  assert.equal(newLevels.length, 3);
  for (const level of newLevels) {
    const colors = new Set(
      level.sources.concat(level.targets).map((tile) => tile.color || "amber")
    );
    assert.deepEqual(Array.from(colors).sort(), ["amber", "cyan"], level.id + " uses two channels");
  }
});
