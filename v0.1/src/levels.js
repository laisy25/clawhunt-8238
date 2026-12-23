(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EchoLevels = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // v0.1 prototype data: single light channel, no color field.
  // Coordinates are zero-based, x to the right and y downward.
  const LEVELS = [
    {
      id: "v01-01",
      name: "初光",
      subtitle: "旋转一面反光镜，让光束抵达第一座信标。",
      width: 7,
      height: 7,
      par: 1,
      sources: [{ x: 1, y: 3, dir: "E" }],
      targets: [{ x: 5, y: 1 }],
      mirrors: [{ x: 5, y: 3, shape: "\\" }],
      walls: [
        { x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 6 }, { x: 6, y: 6 },
        { x: 3, y: 1 }, { x: 3, y: 5 }
      ]
    },
    {
      id: "v01-02",
      name: "两次转身",
      subtitle: "先把向下的光束送向右侧，再让它落进右下角的信标。",
      width: 7,
      height: 7,
      par: 2,
      sources: [{ x: 1, y: 0, dir: "S" }],
      targets: [{ x: 5, y: 6 }],
      mirrors: [
        { x: 1, y: 3, shape: "/" },
        { x: 5, y: 3, shape: "/" }
      ],
      walls: [
        { x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 6 }, { x: 6, y: 6 },
        { x: 3, y: 0 }, { x: 3, y: 6 }
      ]
    },
    {
      id: "v01-03",
      name: "三折潮线",
      subtitle: "三段折线只差三次旋转，先观察光束从灯塔离开的方向。",
      width: 7,
      height: 7,
      par: 3,
      sources: [{ x: 6, y: 1, dir: "W" }],
      targets: [{ x: 1, y: 6 }],
      mirrors: [
        { x: 3, y: 1, shape: "\\" },
        { x: 3, y: 4, shape: "\\" },
        { x: 1, y: 4, shape: "\\" }
      ],
      walls: [
        { x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 6 }, { x: 6, y: 6 },
        { x: 2, y: 6 }, { x: 4, y: 0 }, { x: 4, y: 6 }
      ]
    }
  ];

  return { VERSION: "0.1.0", LEVELS: LEVELS };
});
