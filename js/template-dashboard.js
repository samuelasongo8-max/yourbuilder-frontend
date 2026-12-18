(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderTemplateDashboard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const mountListeners = new WeakMap();

  function clone(value) {
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(clone);
    const result = {};
    Object.keys(value).forEach(key => { result[key] = clone(value[key]); });
    return result;
  }

  function parts(path) {
    return String(path || "").split(".").filter(Boolean);
  }

  function activePage(site) {
    const pages = Array.isArray(site.pages) ? site.pages : [];
    const page = pages.find(item => item.id === site.activePage) || pages[0] || site;
    const primary = pages.find(item => item.id === "home")
      || pages.find(item => String(item.name || "").trim().toLowerCase() === "home")
      || pages[0];
    if (page === primary && page !== site && site.templateData && typeof site.templateData === "object") {
      page.templateData = page.templateData && typeof page.templateData === "object"
        ? page.templateData : {};
      Object.keys(site.templateData).forEach(id => {
        if (!Object.prototype.hasOwnProperty.call(page.templateData, id)) {
          page.templateData[id] = clone(site.templateData[id]);
        }
      });
    }
    return page;
  }

  function pathRoot(site, path) {
    if (path[0] === "page") return { root: activePage(site), path: path.slice(1) };
    if (path[0] === "site") return { root: site, path: path.slice(1) };
    return { root: site, path };
  }

  function getPathValue(site, path) {
    const segments = Array.isArray(path) ? path.slice() : parts(path);
    const target = pathRoot(site, segments);
    let value = target.root;
    for (const key of target.path) {
      if (value == null) return "";
      value = value[key];
    }
    return value == null ? "" : value;
  }

  function writePathValue(site, path, value) {
    const segments = Array.isArray(path) ? path.slice() : parts(path);
    const target = pathRoot(site, segments);
    const keys = target.path;
    let object = target.root;
    keys.forEach((key, index) => {
      if (index === keys.length - 1) {
        object[key] = value;
      } else {
        if (!object[key] || typeof object[key] !== "object") {
          object[key] = /^\d+$/.test(String(keys[index + 1])) ? [] : {};
        }
        object = object[key];
      }
    });
  }

  function read(site, path) {
    return getPathValue(site, parts(path));
  }

  function write(site, path, value) {
    writePathValue(site, parts(path), value);
  }

  function fieldPath(site, id) {
    return id.startsWith("templateData.") ? id : id;
  }

  function fieldValue(site, field) {
    if (field.id.startsWith("templateData.")) {
      const value = getPathValue(site, parts(field.id));
      return value === "" ? "" : value;
    }
    return read(site, fieldPath(site, field.id));
  }

  function wordCount(value) {
    const words = String(value == null ? "" : value).match(/[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu);
    return words ? words.length : 0;
  }

  function validate(field, value) {
    const text = String(value == null ? "" : value);
    if (field.required && !text.trim()) return field.label + " is required.";
    if (field.maxWords && wordCount(text) > field.maxWords) return field.label + " must be " + field.maxWords + " words or fewer.";
    if (field.type === "email" && text && !/^\S+@\S+\.\S+$/.test(text)) return field.label + " must be a valid email address.";
    if (field.type === "url" && text) {
      try { new URL(text); } catch { return field.label + " must be a valid URL."; }
    }
    return "";
  }

  function repeaterItems(site, field) {
    const path = parts(field.id);
    let items = getPathValue(site, path);
    if (!Array.isArray(items)) {
      items = [];
      writePathValue(site, path, items);
    }
    return items;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[character]));
  }

  function pathAttribute(path) {
    return escapeHtml(JSON.stringify(path));
  }

  function labelFor(field) {
    return escapeHtml(field.label) + (field.required ? " *" : "");
  }

  function control(field, value, attrs) {
    const attributes = attrs || "";
    if (field.type === "textarea") return `<textarea ${attributes}>${escapeHtml(value)}</textarea>`;
    if (field.type === "image") return `<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" ${attributes}>`;
    const type = ["email", "number", "url"].includes(field.type) ? field.type : "text";
    return `<input type="${type}" ${attributes} value="${escapeHtml(value)}">`;
  }

  function renderField(site, field, item, itemPath) {
    if (field.type === "repeater" && item) {
      const path = itemPath.concat(parts(field.id));
      return renderRepeater(site, field, path, item[field.id]);
    }
    const value = item ? item[field.id] : fieldValue(site, field);
    const itemPathAttr = itemPath ? ` data-item-path="${pathAttribute(itemPath)}"` : "";
    const key = field.type === "image"
      ? `data-image-field="${escapeHtml(field.id)}"${itemPathAttr}`
      : item
        ? `data-item-field="${escapeHtml(field.id)}" data-item-path="${pathAttribute(itemPath)}"`
        : `data-field="${escapeHtml(field.id)}"`;
    const imagePath = itemPath ? itemPath.concat(parts(field.id)) : parts(field.id);
    const imageUploadLabel = field.uploadLabel || "Choose an image";
    const imageReplaceLabel = field.replaceLabel || "Saved image";
    const imageAction = field.uploadLabel || field.replaceLabel
      ? `data-image-action data-upload-label="${escapeHtml(imageUploadLabel)}" data-replace-label="${escapeHtml(imageReplaceLabel)}"`
      : "";
    const image = field.type === "image"
      ? `<div class="template-image-control"><div class="template-image-preview" data-image-preview data-image-path="${pathAttribute(imagePath)}" data-image-key="${escapeHtml(value)}" data-image-empty-label="${field.id === "site.logo" ? "No logo uploaded." : "No image selected."}" aria-live="polite">${value ? "Loading saved image..." : field.id === "site.logo" ? "No logo uploaded." : "No image selected."}</div><div class="upload-controls"><span class="small muted" ${imageAction}>${escapeHtml(value ? imageReplaceLabel : imageUploadLabel)}</span><button type="button" class="danger" data-image-remove data-image-remove-path="${pathAttribute(imagePath)}"${value ? "" : " hidden"}>${escapeHtml(field.removeLabel || "Remove image")}</button></div><p class="small muted">PNG, JPEG, WebP or GIF.</p></div>`
      : "";
    return `<div class="field"><label>${labelFor(field)}</label>${control(field, value, key)}${image}<p class="template-field-error" data-error></p></div>`;
  }

  function renderRepeater(site, field, path, suppliedItems) {
    const items = Array.isArray(suppliedItems)
      ? suppliedItems
      : path.length === parts(field.id).length
        ? repeaterItems(site, field)
        : Array.isArray(getPathValue(site, path))
          ? getPathValue(site, path)
          : [];
    const nested = path.length !== parts(field.id).length;
    const wrapper = nested
      ? `data-nested-repeater="${escapeHtml(field.id)}"`
      : `data-repeater="${escapeHtml(field.id)}"`;
    const rows = items.length ? items.map((item, index) => {
      const itemPath = path.concat(index);
      return `<div class="template-repeat-item" data-index="${index}" data-item-path="${pathAttribute(itemPath)}"><div class="sectionhead"><strong>${escapeHtml(item.name || item.title || ("Item " + (index + 1)))}</strong><button type="button" class="danger" data-delete="${escapeHtml(field.id)}" data-repeat-path="${pathAttribute(path)}" data-index="${index}">Delete</button></div>${(field.itemFields || []).map(child => renderField(site, child, item, itemPath)).join("")}<button type="button" class="outline" data-save-item="${escapeHtml(field.id)}" data-save-item-path="${pathAttribute(itemPath)}">Save item</button><p class="template-item-error" data-item-error></p></div>`;
    }).join("") : '<p class="muted small">No items yet.</p>';
    return `<div class="template-repeater" ${wrapper} data-repeat-path="${pathAttribute(path)}"><div class="sectionhead"><h3>${escapeHtml(field.label)}</h3><button type="button" class="soft" data-add="${escapeHtml(field.id)}" data-repeat-path="${pathAttribute(path)}">Add item</button></div>${rows}</div>`;
  }

  function findRepeater(config, id) {
    for (const section of config.sections || []) {
      for (const field of section.fields || []) {
        if (field.type === "repeater" && field.id === id) return field;
      }
    }
    return null;
  }

  function fieldAtPath(config, path) {
    const fields = (config.sections || []).flatMap(section => section.fields || []);
    let field = null;
    let consumed = 0;
    for (const candidate of fields) {
      const candidateParts = parts(candidate.id);
      if (candidate.type === "repeater" && candidateParts.length <= path.length
        && candidateParts.every((part, index) => path[index] === part)) {
        if (!field || candidateParts.length > consumed) {
          field = candidate;
          consumed = candidateParts.length;
        }
      }
    }
    while (field && consumed < path.length) {
      if (!/^\d+$/.test(String(path[consumed]))) return null;
      consumed++;
      const childName = path[consumed++];
      field = (field.itemFields || []).find(child =>
        child.type === "repeater" && child.id === childName
      ) || null;
    }
    return field;
  }

  function itemCollectionName(path) {
    const prefix = path[0] === "page" && path[1] === "templateData"
      ? 3 : path[0] === "templateData" ? 2 : 1;
    const namespace = path[0] === "page" && path[1] === "templateData"
      && path[2] === "nonprofitPremium" ? "premium." : "";
    return namespace + path.slice(prefix).filter(part => !/^\d+$/.test(String(part))).join(".");
  }

  function render(options) {
    const site = options.site;
    const config = options.configs.getDashboardConfig(site.design, options.variant);
    if (!config) return '<div class="card"><strong>No dashboard configuration exists for this template.</strong></div>';
    return `<div class="card template-dashboard-editor"><div class="sectionhead"><div><h2>Template content</h2><p class="muted small">Template-specific fields. Existing unknown fields are preserved.</p></div><button type="button" class="primary" data-save>Save template content</button></div>${(config.sections || []).map(section => `<fieldset class="template-editor-section"><legend>${escapeHtml(section.label)}</legend>${(section.fields || []).map(field => field.type === "repeater" ? renderRepeater(site, field, parts(field.id)) : renderField(site, field)).join("")}</fieldset>`).join("")}<p class="template-save-status" data-status></p></div>`;
  }

  function mount(root, options) {
    const previousListeners = mountListeners.get(root);
    if (previousListeners && typeof root.removeEventListener === "function") {
      root.removeEventListener("input", previousListeners.input);
      root.removeEventListener("change", previousListeners.change);
      root.removeEventListener("click", previousListeners.click);
    }
    const opts = options || {};
    const site = opts.site;
    root.innerHTML = render(opts);
    const config = opts.configs.getDashboardConfig(site.design, opts.variant);
    const status = () => root.querySelector("[data-status]");
    function showImage(preview, url) {
      if (!preview) return;
      preview.replaceChildren();
      if (!url) {
        preview.textContent = "Saved image is unavailable.";
        return;
      }
      const image = root.ownerDocument.createElement("img");
      image.src = url;
      image.alt = "Saved template image";
      image.loading = "lazy";
      image.onerror = () => { preview.textContent = "Image preview could not be loaded."; };
      preview.appendChild(image);
    }
    function setImageAction(field, hasImage) {
      const action = field?.querySelector("[data-image-action]");
      if (action) action.textContent = hasImage ? action.dataset.replaceLabel : action.dataset.uploadLabel;
    }
    if (opts.onImageResolve) {
      root.querySelectorAll("[data-image-preview][data-image-key]").forEach(preview => {
        const key = preview.dataset.imageKey;
        if (!key) return;
        Promise.resolve()
          .then(() => opts.onImageResolve(key))
          .then(url => showImage(preview, url))
          .catch(cause => {
            preview.textContent = "Image preview failed: " + (cause.message || "unknown error");
          });
      });
    }
    function error(message, node) {
      if (node) node.textContent = message;
      else if (status()) status().textContent = message;
    }
    function scalarSave() {
      for (const element of root.querySelectorAll("[data-field]")) {
        const field = (config.sections || []).flatMap(section => section.fields || [])
          .find(item => item.id === element.dataset.field);
        const message = validate(field, element.value);
        if (message) {
          error(message, element.parentElement.querySelector("[data-error]"));
          return false;
        }
        write(site, element.dataset.field, element.value);
      }
      if (opts.onSave) opts.onSave(site);
      if (status()) status().textContent = "Template content saved.";
      return true;
    }

    const inputListener = event => {
      const element = event.target;
      if (!element.matches("[data-field]")) return;
      const field = (config.sections || []).flatMap(section => section.fields || [])
        .find(item => item.id === element.dataset.field);
      const box = element.parentElement.querySelector("[data-error]");
      if (box) box.textContent = validate(field, element.value);
    };
    root.addEventListener("input", inputListener);

    const changeListener = event => {
      const element = event.target;
      if (!element.matches("[data-image-field]") || !opts.onImageChange) return;
      const file = element.files[0];
      if (!file) return;
      const repeater = element.closest("[data-repeat-path]");
      const field = element.closest(".field");
      Promise.resolve(opts.onImageChange(
        element.dataset.imageField,
        file,
        site,
        element.closest("[data-index]")?.dataset.index,
        repeater?.dataset.repeater || repeater?.dataset.nestedRepeater,
        element.dataset.itemPath || ""
      )).then(result => {
        const preview = field?.querySelector("[data-image-preview]");
        if (preview && result?.key) preview.dataset.imageKey = result.key;
        if (preview) showImage(preview, result?.url);
        const remove = field?.querySelector("[data-image-remove]");
        if (remove) remove.hidden = !result?.key;
        setImageAction(field, Boolean(result?.key));
        if (status()) status().textContent = "Image saved.";
      }).catch(cause => {
        error(cause.message || "Image could not be saved.", field?.querySelector("[data-error]"));
      });
    };
    root.addEventListener("change", changeListener);

    const clickListener = event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-image-remove")) {
        if (!opts.onImageRemove) {
          error("Image removal is unavailable.");
          return;
        }
        const path = JSON.parse(button.dataset.imageRemovePath);
        const key = getPathValue(site, path);
        if (!key) return;
        const field = button.closest(".field");
        button.disabled = true;
        Promise.resolve(opts.onImageRemove(key, site, path)).then(() => {
          writePathValue(site, path, "");
          if (opts.onSave) opts.onSave(site);
          const preview = field?.querySelector("[data-image-preview]");
          if (preview) {
            preview.dataset.imageKey = "";
            preview.textContent = preview.dataset.imageEmptyLabel || "No image selected.";
          }
          setImageAction(field, false);
          button.hidden = true;
          button.disabled = false;
          if (status()) status().textContent = "Image removed.";
        }).catch(cause => {
          button.disabled = false;
          error(cause.message || "Image could not be removed.");
        });
        return;
      }
      if (button.hasAttribute("data-save")) {
        scalarSave();
        return;
      }

      const add = button.getAttribute("data-add");
      if (add) {
        const path = JSON.parse(button.dataset.repeatPath || JSON.stringify(parts(add)));
        const field = fieldAtPath(config, path);
        if (!field) return;
        const items = repeaterItems(site, { id: path.join(".") });
        const item = path[0] === "page" && path[1] === "sections"
          ? { id: "section-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8), title: "", text: "", imageKey: "" }
          : opts.templateData.createRepeatableItem(site.design, itemCollectionName(path), {}, items);
        if (!item) {
          error("This repeatable collection is not supported.");
          return;
        }
        items.push(item);
        if (opts.onSave) opts.onSave(site);
        mount(root, opts);
        return;
      }

      const del = button.getAttribute("data-delete");
      if (del) {
        const path = JSON.parse(button.dataset.repeatPath || JSON.stringify(parts(del)));
        repeaterItems(site, { id: path.join(".") }).splice(Number(button.dataset.index), 1);
        if (opts.onSave) opts.onSave(site);
        mount(root, opts);
        return;
      }

      const saveItem = button.getAttribute("data-save-item");
      if (!saveItem) return;
      const itemPath = JSON.parse(button.dataset.saveItemPath);
      const item = getPathValue(site, itemPath);
      const collectionPath = itemPath.slice(0, -1);
      const field = fieldAtPath(config, collectionPath);
      const box = button.closest("[data-index]");
      if (!item || !field || !box) return;
      const elements = [...box.querySelectorAll("[data-item-field]")]
        .filter(element => element.dataset.itemPath === JSON.stringify(itemPath));
      const errors = [];
      for (const child of field.itemFields || []) {
        if (child.type === "repeater") continue;
        const element = elements.find(candidate => candidate.dataset.itemField === child.id);
        if (!element) continue;
        const message = validate(child, element.value);
        if (message) errors.push({ message, element });
        else item[child.id] = element.value;
      }
      if (errors.length) {
        const box = errors[0].element.parentElement.querySelector("[data-error]");
        error(errors[0].message, box);
        return;
      }
      if (opts.onSave) opts.onSave(site);
      const itemError = button.parentElement.parentElement.querySelector("[data-item-error]");
      if (itemError) itemError.textContent = "";
      if (status()) status().textContent = "Item saved.";
    };
    root.addEventListener("click", clickListener);
    mountListeners.set(root, { input: inputListener, change: changeListener, click: clickListener });

    return { refresh: () => mount(root, opts), save: scalarSave };
  }

  return Object.freeze({
    read,
    write,
    getPathValue,
    writePathValue,
    validate,
    wordCount,
    repeaterItems,
    render,
    mount
  });
});
