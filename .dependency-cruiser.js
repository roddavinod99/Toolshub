module.exports = {
  forbidden: [
    {
      name: "no-circular-dependencies",
      comment:
        "Circular dependencies are prohibited. Use dependency inversion or single responsibility to break cycles.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "frontend-must-not-import-server",
      comment:
        "Frontend modules must not import server-only modules (server.js). Use /api/* proxy routes instead.",
      severity: "error",
      from: { path: "^assets/js/" },
      to: { path: "^server.js$" },
    },
    {
      name: "shared-utils-must-not-depend-on-tool-pages",
      comment:
        "Shared utilities (assets/js/lib/) must not depend on individual tool pages (assets/js/tools/). Tools remain independently maintainable.",
      severity: "error",
      from: { path: "^assets/js/lib/" },
      to: { path: "^assets/js/tools/" },
    },
    {
      name: "tools-must-not-import-other-tools",
      comment:
        "Individual tools must remain independently maintainable; a tool must not import another tool.",
      severity: "warn",
      from: { path: "^assets/js/tools/" },
      to: { path: "^assets/js/tools/" },
    },
  ],
  options: {
    doNotFollow: {
      path: "node_modules",
      dependencyTypes: [
        "npm",
        "npm-dev",
        "npm-optional",
        "npm-peer",
        "npm-bundled",
        "npm-no-pkg",
      ],
    },
    moduleSystems: ["amd", "cjs", "es6"],
  },
};
