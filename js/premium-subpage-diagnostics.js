(function (root) {
  "use strict";

  function log(stage, parentPageId, items, navigationHtml) {
    if (root.YB_DEV_DIAGNOSTICS !== true || !root.console || typeof root.console.info !== "function") return;
    const subpages = Array.isArray(items) ? items : [];
    const details = subpages.map((item, index) => ({
      id: String(item && item.id || ""),
      title: String(item && (item.name || item.title) || ""),
      slug: item && item.id ? `nonprofit-page-${item.id}` : "",
      parentPageId: parentPageId || null,
      status: String(item && item.status || "unknown"),
      position: index + 1
    }));
    const entry = { stage, count: details.length, subpages: details };
    if (typeof navigationHtml === "string") entry.navigationHtml = navigationHtml;
    root.console.info("[YourBuilder Premium Subpages]", entry);
  }

  root.YourBuilderSubpageDiagnostics = Object.freeze({ log });
})(typeof globalThis !== "undefined" ? globalThis : this);
