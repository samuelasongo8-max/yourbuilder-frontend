(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.YourBuilderTemplateRuntime = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const DEFAULT_FILES = Object.freeze({ renderer: "renderer.js", css: "style.css", javascript: "script.js" });
  const cache = new Map();
  let adapters = {};

  function runtimeError(message, code, cause) {
    const e = new Error(message);
    e.name = "YourBuilderTemplateRuntimeError";
    e.code = code;
    if (cause) e.cause = cause;
    return e;
  }

  function getRegistry() {
    if (adapters.registry) return adapters.registry;
    if (root && root.YourBuilderTemplates) return root.YourBuilderTemplates;
    if (typeof require === "function") return require("../templates/registry.js");
    throw runtimeError("YourBuilder template registry is not available.", "REGISTRY_UNAVAILABLE");
  }

  function getContent() {
    if (adapters.content) return adapters.content;
    if (root && root.YourBuilderContent) return root.YourBuilderContent;
    if (typeof require === "function") return require("../templates/content-normalizer.js");
    throw runtimeError("YourBuilder content normalizer is not available.", "NORMALIZER_UNAVAILABLE");
  }

  function getMetadata(id) {
    const value = String(id == null ? "" : id);
    const item = getRegistry().getTemplateById(value);
    if (!item) throw runtimeError("Unknown template ID: " + value, "UNKNOWN_TEMPLATE");
    if (item.status !== "active") throw runtimeError("Template is not active: " + value, "INACTIVE_TEMPLATE");
    return item;
  }

  function templateBase(item, variant) {
    if (item.id === "nonprofit" && (variant === "free" || variant === "premium")) {
      return "templates/nonprofit/" + variant + "/";
    }
    const folder = String(item.folderPath || "");
    if (!/^templates\/[A-Za-z0-9_-]+\/$/.test(folder)) {
      throw runtimeError("Unsafe template folder metadata for: " + item.id, "UNSAFE_TEMPLATE_PATH");
    }
    return folder;
  }

  function browserGlobal(id, variant) {
    const suffix = id === "nonprofit" && (variant === "free" || variant === "premium")
      ? variant.charAt(0).toUpperCase() + variant.slice(1) : "";
    return "YourBuilder" + id.split(/[-_]/).map(x => x.charAt(0).toUpperCase() + x.slice(1)).join("") + suffix + "Template";
  }

  function nodeLoad(item, variant) {
    const path = require("path");
    const fs = require("fs");
    const basePath = templateBase(item, variant);
    const folder = path.resolve(__dirname, "..", basePath);
    const rendererPath = path.join(folder, DEFAULT_FILES.renderer);
    if (!fs.existsSync(rendererPath)) throw runtimeError("Renderer asset is missing: " + rendererPath, "RENDERER_ASSET_MISSING");
    let renderer;
    try { renderer = require(rendererPath); } catch (cause) { throw runtimeError("Failed to load renderer for " + item.id, "RENDERER_LOAD_FAILED", cause); }
    if (!renderer || typeof renderer.renderTemplate !== "function") throw runtimeError("Renderer has no renderTemplate API: " + item.id, "INVALID_RENDERER");
    [DEFAULT_FILES.css, DEFAULT_FILES.javascript].forEach(file => {
      if (!fs.existsSync(path.join(folder, file))) throw runtimeError("Required asset is missing: " + path.join(folder, file), "ASSET_MISSING");
    });
    return { templateId: item.id, variant: variant || null, metadata: item, renderer, basePath, paths: {
      renderer: rendererPath, css: path.join(folder, DEFAULT_FILES.css), javascript: path.join(folder, DEFAULT_FILES.javascript)
    }};
  }

  function browserLoad(item, variant) {
    if (!root || !root.document || typeof root.document.createElement !== "function") {
      throw runtimeError("A browser document is required to load template renderers.", "BROWSER_LOADER_UNAVAILABLE");
    }
    function loadRenderer() {
      const src = templateBase(item, variant) + DEFAULT_FILES.renderer;
      return new Promise((resolve, reject) => {
        const existing = root[browserGlobal(item.id, variant)];
        if (existing) return resolve(existing);
        const script = root.document.createElement("script");
        script.src = src;
        script.async = false;
        script.onload = function () {
          const renderer = root[browserGlobal(item.id, variant)];
          if (!renderer || typeof renderer.renderTemplate !== "function") reject(runtimeError("Loaded renderer has no renderTemplate API: " + item.id, "INVALID_RENDERER"));
          else resolve(renderer);
        };
        script.onerror = () => reject(runtimeError("Failed to load renderer asset: " + src, "RENDERER_LOAD_FAILED"));
        (root.document.head || root.document.documentElement).appendChild(script);
      });
    }
    if (root.YourBuilderPublicContent) return loadRenderer();
    return new Promise((resolve, reject) => {
      const script = root.document.createElement("script");
      script.src = "templates/public-content.js";
      script.async = false;
      script.onload = () => root.YourBuilderPublicContent
        ? loadRenderer().then(resolve, reject)
        : reject(runtimeError("Public content helpers did not initialize.", "PUBLIC_CONTENT_UNAVAILABLE"));
      script.onerror = () => reject(runtimeError("Failed to load public content helpers.", "PUBLIC_CONTENT_LOAD_FAILED"));
      (root.document.head || root.document.documentElement).appendChild(script);
    });
  }

  function loadTemplateRenderer(templateId, variant) {
    let item;
    try { item = getMetadata(templateId); } catch (cause) { return Promise.reject(cause); }
    const selectedVariant = item.id === "nonprofit" && (variant === "free" || variant === "premium") ? variant : null;
    const cacheKey = item.id + (selectedVariant ? ":" + selectedVariant : "");
    if (cache.has(cacheKey)) return cache.get(cacheKey);
    const loader = adapters.loadRenderer || (typeof require === "function" ? () => nodeLoad(item, selectedVariant) : () => browserLoad(item, selectedVariant));
    const result = Promise.resolve().then(() => loader()).then(value => {
      const basePath = templateBase(item, selectedVariant);
      const loaded = value && value.renderer ? value : { templateId: item.id, metadata: item, renderer: value, basePath, paths: {
        renderer: basePath + DEFAULT_FILES.renderer, css: basePath + DEFAULT_FILES.css, javascript: basePath + DEFAULT_FILES.javascript
      }};
      if (loaded.variant === undefined) loaded.variant = selectedVariant;
      if (!loaded.renderer || typeof loaded.renderer.renderTemplate !== "function") throw runtimeError("Invalid renderer for: " + item.id, "INVALID_RENDERER");
      return loaded;
    }).catch(e => { cache.delete(cacheKey); throw e; });
    cache.set(cacheKey, result);
    return result;
  }

  function isFileReference(value, kind) {
    if (typeof value !== "string" || !value.trim()) return false;
    const file = kind === "css" ? DEFAULT_FILES.css : DEFAULT_FILES.javascript;
    return value.trim() === file || /^[A-Za-z0-9._/-]+\.(css|js)$/.test(value.trim());
  }

  function assetUrl(value, base, kind) {
    if (!isFileReference(value, kind)) return null;
    const name = value.trim();
    if (!/^[A-Za-z0-9._/-]+\.(css|js)$/.test(name) || name.includes("..")) throw runtimeError("Unsafe " + kind + " asset reference: " + name, "UNSAFE_ASSET_PATH");
    return base + name;
  }

  function escapeAttr(value) { return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  async function renderTemplateDocument(viewModel, rendererAssets, options) {
    const assets = rendererAssets || {};
    const renderer = assets.renderer;
    if (!renderer || typeof renderer.renderTemplate !== "function") throw runtimeError("A valid renderer is required.", "INVALID_RENDERER");
    let result;
    const renderOptions = Object.assign({ css: DEFAULT_FILES.css, javascript: DEFAULT_FILES.javascript }, options || {});
    try { result = await renderer.renderTemplate(viewModel, renderOptions); } catch (cause) { throw runtimeError("Template renderer failed: " + (assets.templateId || "unknown"), "RENDER_FAILED", cause); }
    if (!result || typeof result.html !== "string") throw runtimeError("Renderer returned no HTML: " + (assets.templateId || "unknown"), "INVALID_RENDER_RESULT");
    const base = assets.basePath || "";
    const cssRef = assetUrl(result.css, base, "css");
    const jsRef = assetUrl(result.javascript, base, "javascript");
    let assetBase = "";
    if (renderOptions.baseUrl) {
      try { assetBase = new URL(String(renderOptions.baseUrl), root && root.location && root.location.href).href; }
      catch (cause) { throw runtimeError("Invalid preview base URL.", "INVALID_BASE_URL", cause); }
    }
    const resolveAsset = reference => {
      if (!assetBase) return reference;
      try { return new URL(reference, assetBase).href; }
      catch (cause) { throw runtimeError("Invalid preview base URL.", "INVALID_BASE_URL", cause); }
    };
    const stylesheet = cssRef ? '<link rel="stylesheet" href="' + escapeAttr(resolveAsset(cssRef)) + '">' : (result.css ? "<style>\n" + String(result.css) + "\n</style>" : "");
    const script = jsRef ? '<script src="' + escapeAttr(resolveAsset(jsRef)) + '"></script>' : (result.javascript ? "<script>\n" + String(result.javascript) + "\n</script>" : "");
    const fragmentNavigation = "<script>" +
      "document.addEventListener('click', function (event) {" +
      "var link = event.target.closest('a[href^=\"#\"]');" +
      "if (!link) return;" +
      "event.preventDefault();" +
      "if (link.matches('[data-simple-page],[data-business-page],[data-portfolio-page],[data-page]')) return;" +
      "var target = document.getElementById(link.getAttribute('href').slice(1));" +
      "if (target) target.scrollIntoView();" +
      "}, true);" +
      "</script>";
    return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" + stylesheet + "</head><body>" + result.html + fragmentNavigation + script + "</body></html>";
  }

  async function buildTemplatePreview(site, templateId, imageResolver, options) {
    const savedVariant = site && site.templateVariants && site.templateVariants.nonprofit;
    const savedData = site && site.templateData && site.templateData.nonprofit;
    const selectedVariant = templateId === "nonprofit"
      ? (savedVariant === "premium" || savedData && savedData.version === "premium" ? "premium" : "free")
      : undefined;
    const assets = await loadTemplateRenderer(templateId, selectedVariant);
    let viewModel;
    try { viewModel = await getContent().buildTemplateViewModel(site, assets.templateId, imageResolver, selectedVariant); }
    catch (cause) { throw runtimeError("Could not build view model for " + assets.templateId, "VIEW_MODEL_FAILED", cause); }
    if (assets.templateId === "nonprofit" && selectedVariant === "premium") {
      root.YourBuilderSubpageDiagnostics?.log(
        "template view model",
        viewModel.premiumSubpagesParentPageId,
        viewModel.premiumSubpages
      );
    }
    const document = await renderTemplateDocument(viewModel, assets, options);
    return { templateId: assets.templateId, viewModel, rendererAssets: assets, document };
  }

  async function renderWithFallback(site, templateId, legacyRenderer, imageResolver, options) {
    try { return await buildTemplatePreview(site, templateId, imageResolver, options); }
    catch (cause) {
      if (typeof legacyRenderer !== "function") throw cause;
      try { return { fallback: true, templateId: String(templateId), error: cause, result: await legacyRenderer(site) }; }
      catch (fallbackError) { throw runtimeError("Template runtime and legacy fallback both failed.", "FALLBACK_FAILED", fallbackError); }
    }
  }

  function configure(next) { adapters = Object.assign({}, next || {}); cache.clear(); }
  function clearCache() { cache.clear(); }
  return Object.freeze({ loadTemplateRenderer, buildTemplatePreview, renderTemplateDocument, renderWithFallback, configure, clearCache });
});
