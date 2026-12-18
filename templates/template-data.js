(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderTemplateData = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ids = ["simple", "business", "portfolio", "nonprofit", "restaurant", "photography", "school", "hotel", "church", "real-estate"];
  const shapes = {
    business: { products: { name: "", description: "", imageKey: "" } },
    portfolio: {
      skills: { name: "", level: "" },
      projects: { title: "", description: "", url: "", imageKey: "" },
      experience: { role: "", organization: "", description: "" }
    },
    nonprofit: {
      programmes: { title: "", description: "", imageKey: "" },
      impactStories: { title: "", text: "", imageKey: "" },
      partners: { name: "", imageKey: "", link: "", visible: true, order: 0 },
      team: { name: "", role: "", imageKey: "" }
    },
    restaurant: {
      menuCategories: { name: "", items: [] },
      openingHours: { day: "", hours: "" }
    },
    photography: {
      gallery: { title: "", description: "", category: "", imageKey: "" },
      services: { name: "", description: "", price: "" }
    },
    school: {
      programmes: { title: "", description: "", imageKey: "" },
      facilities: { name: "", description: "", imageKey: "" },
      staff: { name: "", role: "", imageKey: "" },
      announcements: { title: "", text: "", imageKey: "" }
    },
    hotel: {
      rooms: { name: "", description: "", price: "", imageKey: "" },
      amenities: { name: "", description: "" },
      gallery: { title: "", imageKey: "" }
    },
    church: {
      ministries: { name: "", description: "", imageKey: "" },
      leadership: { name: "", role: "", imageKey: "" },
      serviceTimes: { day: "", time: "", location: "" },
      events: { title: "", text: "", imageKey: "" }
    },
    "real-estate": {
      properties: { title: "", description: "", location: "", price: "", imageKey: "" },
      agents: { name: "", role: "", phone: "", imageKey: "" }
    }
  };
  const nonprofitPremiumShapes = {
    impactHighlights: { title: "", description: "", imageKey: "" },
    programmes: { title: "", description: "", imageKey: "" }
  };
  const nestedShapes = {
    restaurant: {
      "menuCategories.items": { name: "", description: "", price: "", imageKey: "" }
    },
    nonprofit: {
      "statsSection.stats": { value: 0, label: "" }
    }
  };
  const nestedCollections = {
    restaurant: [["menuCategories", "items"]],
    nonprofit: [["statsSection", "stats"]]
  };
  const optionalCollections = {
    nonprofit: ["partners"]
  };

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value, seen) {
    if (value === null || typeof value !== "object") return value;
    const refs = seen || new WeakMap();
    if (refs.has(value)) return refs.get(value);
    const result = Array.isArray(value) ? [] : {};
    refs.set(value, result);
    Object.keys(value).forEach(key => { result[key] = clone(value[key], refs); });
    return result;
  }

  function createId(prefix, used) {
    let id;
    do {
      id = prefix + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    } while (used.has(id));
    return id;
  }

  function createDefaultTemplateData(id) {
    const result = {};
    Object.keys(shapes[id] || {}).forEach(collection => { result[collection] = []; });
    if (id === "portfolio") return { professionalTitle: "", skills: [], projects: [], experience: [] };
    if (id === "nonprofit") return {
      mission: "", vision: "", programmes: [], impactStories: [], partners: [],
      partnersEnabled: true, partnersHomeCount: 4, team: [],
      statsSection: {
        enabled: true,
        heading: "",
        stats: []
      }
    };
    return clone(result);
  }

  function normalizeTemplateData(id, data) {
    const defaults = createDefaultTemplateData(id);
    const source = isObject(data) ? clone(data) : {};
    const normalized = { ...defaults, ...source };
    if (id === "nonprofit") {
      const saved = isObject(source.statsSection) ? source.statsSection : {};
      normalized.statsSection = {
        ...defaults.statsSection,
        ...saved,
        stats: Array.isArray(saved.stats) ? saved.stats : clone(defaults.statsSection.stats)
      };
    }
    return normalized;
  }

  function getTemplateData(site, id) {
    const pages = site && Array.isArray(site.pages) ? site.pages : [];
    const primaryPage = pages.find(page => page.id === "home")
      || pages.find(page => String(page.name || "").trim().toLowerCase() === "home")
      || pages[0];
    const activePage = pages.find(page => site && page.id === site.activePage)
      || pages.find(page => page.id === "home")
      || pages.find(page => String(page.name || "").trim().toLowerCase() === "home")
      || pages[0];
    const pageData = activePage && isObject(activePage.templateData) ? activePage.templateData[id] : null;
    const source = pageData || (activePage === primaryPage && site && isObject(site.templateData)
      ? site.templateData[id] : {});
    return normalizeTemplateData(id, source);
  }

  function createRepeatableItem(id, collection, values, existing) {
    const premiumCollection = id === "nonprofit" && String(collection).startsWith("premium.")
      ? String(collection).slice("premium.".length) : null;
    const shape = premiumCollection && nonprofitPremiumShapes[premiumCollection]
      || shapes[id] && shapes[id][collection]
      || nestedShapes[id] && nestedShapes[id][collection];
    if (!shape) return null;
    const used = new Set((Array.isArray(existing) ? existing : [])
      .map(item => item && item.id).filter(Boolean));
    const item = { ...clone(shape), ...(isObject(values) ? clone(values) : {}) };
    if (typeof item.id !== "string" || !item.id.trim()) item.id = createId(collection, used);
    return item;
  }

  function validateIds(list, label, errors) {
    if (!Array.isArray(list)) {
      errors.push(label + " must be an array.");
      return;
    }
    const seen = new Set();
    list.forEach((item, index) => {
      if (!isObject(item)) {
        errors.push(label + "[" + index + "] must be an object.");
        return;
      }
      if (typeof item.id !== "string" || !item.id.trim()) {
        errors.push(label + "[" + index + "] must have a stable non-empty string id.");
      } else if (seen.has(item.id)) {
        errors.push(label + "[" + index + "] has a duplicate id: " + item.id + ".");
      } else {
        seen.add(item.id);
      }
    });
  }

  function validateTemplateData(id, data) {
    const errors = [];
    if (!ids.includes(id)) errors.push("Unknown template ID.");
    if (!isObject(data)) return { valid: false, errors: errors.concat("Template data must be an object.") };
    Object.keys(shapes[id] || {}).forEach(collection => {
      if ((optionalCollections[id] || []).includes(collection) && !Object.prototype.hasOwnProperty.call(data, collection)) return;
      validateIds(data[collection], collection, errors);
    });
    (nestedCollections[id] || []).forEach(path => {
      const label = path.join(".");
      const parents = data[path[0]];
      if (Array.isArray(parents)) {
        parents.forEach((parent, index) => {
          if (isObject(parent)) validateIds(parent[path[1]], label + " at " + path[0] + "[" + index + "]", errors);
        });
      } else if (isObject(parents)) {
        validateIds(parents[path[1]], label, errors);
      }
    });
    if (id === "nonprofit" && isObject(data.statsSection)) {
      const section = data.statsSection;
      if (typeof section.enabled !== "boolean") errors.push("statsSection.enabled must be a boolean.");
      const hasStats = Array.isArray(section.stats) && section.stats.length > 0;
      if (typeof section.heading !== "string" || (hasStats && !section.heading.trim())) errors.push("statsSection.heading is required when statistics are present.");
      if (!Array.isArray(section.stats)) {
        errors.push("statsSection.stats must be an array.");
      } else {
        if (section.stats.length > 4) errors.push("statsSection.stats cannot contain more than four items.");
        section.stats.forEach((stat, index) => {
          if (!isObject(stat)) {
            errors.push("statsSection.stats[" + index + "] must be an object.");
            return;
          }
          if (!Number.isSafeInteger(stat.value) || stat.value < 0) {
            errors.push("statsSection.stats[" + index + "].value must be a non-negative integer.");
          }
          if (typeof stat.label !== "string" || !stat.label.trim()) {
            errors.push("statsSection.stats[" + index + "].label is required.");
          }
        });
      }
    } else if (id === "nonprofit" && Object.prototype.hasOwnProperty.call(data, "statsSection")) {
      errors.push("statsSection must be an object.");
    }
    return { valid: !errors.length, errors };
  }

  return Object.freeze({
    getAllTemplateIds: () => ids.slice(),
    createDefaultTemplateData,
    createRepeatableItem,
    normalizeTemplateData,
    getTemplateData,
    validateTemplateData
  });
});
