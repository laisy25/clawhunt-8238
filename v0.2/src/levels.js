(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.EchoLevels = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Original level data for Echo Lighthouse v0.2.
  // Coordinates are zero-based, x to the right and y downward.
  // The first three levels are identical to v0.1 and stay single-channel.
  const LEVELS = [
    {
      id: "v01-01",
      name: "初光",
      subtitle: "旋转一面反光镜，让暖色光束抵达第一座信标。",
      width: 7,
      height: 7,
      par: 1,
      sources: [{ x: 1, y: 3, dir: "E", color: "amber" }],
      targets: [{ x: 5, y: 1, color: "amber" }],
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
      sources: [{ x: 1, y: 0, dir: "S", color: "amber" }],
      targets: [{ x: 5, y: 6, color: "amber" }],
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
      sources: [{ x: 6, y: 1, dir: "W", color: "amber" }],
      targets: [{ x: 1, y: 6, color: "amber" }],
      mirrors: [
        { x: 3, y: 1, shape: "\\" },
        { x: 3, y: 4, shape: "\\" },
        { x: 1, y: 4, shape: "\\" }
      ],
      walls: [
        { x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 6 }, { x: 6, y: 6 },
        { x: 2, y: 6 }, { x: 4, y: 0 }, { x: 4, y: 6 }
      ]
    },
    {
      id: "v02-01",
      name: "双色入港",
      subtitle: "暖色与冷色各有一座信标，光色必须与信标一致。",
      width: 8,
      height: 7,
      par: 1,
      sources: [
        { x: 0, y: 0, dir: "E", color: "amber" },
        { x: 0, y: 6, dir: "E", color: "cyan" }
      ],
      targets: [
        { x: 7, y: 4, color: "amber" },
        { x: 7, y: 2, color: "cyan" }
      ],
      mirrors: [
        { x: 3, y: 0, shape: "/" },
        { x: 3, y: 4, shape: "\\" },
        { x: 5, y: 6, shape: "/" },
        { x: 5, y: 2, shape: "/" }
      ],
      walls: [
        { x: 6, y: 0 }, { x: 7, y: 0 }, { x: 0, y: 2 }, { x: 1, y: 2 },
        { x: 0, y: 4 }, { x: 1, y: 4 }, { x: 6, y: 6 }, { x: 7, y: 6 }
      ]
    },
    {
      id: "v02-02",
      name: "交错暗流",
      subtitle: "两束光在航道上交叉但不互相干扰，分别接通各自的目标。",
      width: 8,
      height: 8,
      par: 2,
      sources: [
        { x: 0, y: 1, dir: "E", color: "amber" },
        { x: 3, y: 0, dir: "S", color: "cyan" }
      ],
      targets: [
        { x: 7, y: 6, color: "amber" },
        { x: 1, y: 7, color: "cyan" }
      ],
      mirrors: [
        { x: 2, y: 1, shape: "\\" },
        { x: 2, y: 6, shape: "\\" },
        { x: 3, y: 3, shape: "\\" },
        { x: 1, y: 3, shape: "\\" }
      ],
      walls: [
        { x: 0, y: 0 }, { x: 5, y: 0 }, { x: 6, y: 0 }, { x: 7, y: 0 },
        { x: 0, y: 7 }, { x: 7, y: 7 }, { x: 6, y: 3 }, { x: 7, y: 3 }
      ]
    },
    {
      id: "v02-03",
      name: "三塔合鸣",
      subtitle: "三座光源、三座信标、六个可转镜面；先分清哪束光属于哪座塔。",
      width: 9,
      height: 8,
      par: 4,
      sources: [
        { x: 0, y: 0, dir: "E", color: "amber" },
        { x: 0, y: 7, dir: "E", color: "amber" },
        { x: 8, y: 7, dir: "W", color: "cyan" }
      ],
      targets: [
        { x: 8, y: 3, color: "amber" },
        { x: 8, y: 5, color: "amber" },
        { x: 1, y: 1, color: "cyan" }
      ],
      mirrors: [
        { x: 2, y: 0, shape: "/" },
        { x: 2, y: 3, shape: "/" },
        { x: 4, y: 7, shape: "/" },
        { x: 4, y: 5, shape: "/" },
        { x: 6, y: 7, shape: "/" },
        { x: 6, y: 1, shape: "/" }
      ],
      walls: [
        { x: 4, y: 0 }, { x: 5, y: 0 }, { x: 7, y: 0 }, { x: 8, y: 0 },
        { x: 0, y: 2 }, { x: 8, y: 4 }, { x: 3, y: 5 }, { x: 0, y: 4 }
      ]
    }
  ];

  return { VERSION: "0.2.0", LEVELS: LEVELS };
});
