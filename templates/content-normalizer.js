(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YourBuilderContent = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /*
   * Optional imageResolver interface:
   *   imageResolver(imageKey, { type, pageId, sectionIndex })
   *   type may be "logo", "hero", "section", or "template".
   * It may return a URL, null, or a Promise for either. This module never
   * accesses localStorage, IndexedDB, the DOM, or application state.
   */
  const templateVersions = Object.freeze({
    simple: "1.0.0",
    business: "1.0.0",
    portfolio: "1.0.0",
    nonprofit: "1.0.0",
    restaurant: "1.0.0",
    photography: "1.0.0",
    school: "1.0.0",
    hotel: "1.0.0",
    church: "1.0.0",
    "real-estate": "1.0.0"
  });

  function clone(value, seen) {
    if (value === null || typeof value !== "object") return value;
    const refs = seen || new WeakMap();
    if (refs.has(value)) return refs.get(value);
    const result = Array.isArray(value) ? [] : {};
    refs.set(value, result);
    Object.keys(value).forEach(key => { result[key] = clone(value[key], refs); });
    return result;
  }

  function stringValue(value, fallback) {
    return value === null || value === undefined ? (fallback || "") : String(value);
  }

  function mergeNonprofitData(shared, premium) {
    const result = clone(premium && typeof premium === "object" ? premium : {});
    const common = shared && typeof shared === "object" ? shared : {};
    Object.keys(common).forEach(key => {
      result[key] = clone(common[key]);
    });
    return result;
  }

  function image(key) {
    return { key: stringValue(key), url: null };
  }

  async function resolveImage(reference, resolver, context) {
    if (!reference.key || typeof resolver !== "function") return reference;
    const value = await resolver(reference.key, context);
    return { key: reference.key, url: value == null ? null : String(value) };
  }

  function normalizeSection(section, pageId, index) {
    const source = section && typeof section === "object" ? section : {};
    return {
      id: stringValue(source.id, `${pageId}-section-${index + 1}`),
      title: stringValue(source.title),
      text: stringValue(source.text),
      image: image(source.imageKey),
      imageKey: stringValue(source.imageKey),
      legacy: clone(source)
    };
  }

  function normalizePage(page, index) {
    const source = page && typeof page === "object" ? page : {};
    const hero = source.hero && typeof source.hero === "object" ? source.hero : {};
    const id = stringValue(source.id, `page-${index + 1}`);
    const sections = Array.isArray(source.sections) ? source.sections : [];
    return {
      id,
      name: stringValue(source.name, `Page ${index + 1}`),
      content: stringValue(source.content),
      about: stringValue(source.about),
      services: stringValue(source.services),
      templateData: source.templateData && typeof source.templateData === "object"
        ? clone(source.templateData) : {},
      hero: {
        title: stringValue(hero.title),
        text: stringValue(hero.text),
        button: stringValue(hero.button),
        image: image(hero.imageKey),
        imageKey: stringValue(hero.imageKey)
      },
      sections: sections.map((item, sectionIndex) =>
        normalizeSection(item, id, sectionIndex)
      ),
      legacy: clone(source)
    };
  }

  async function resolvePage(page, resolver) {
    const result = clone(page);
    result.hero.image = await resolveImage(result.hero.image, resolver, {
      type: "hero", pageId: result.id, sectionIndex: null
    });
    result.sections = await Promise.all(result.sections.map(async (section, index) => ({
      ...section,
      image: await resolveImage(section.image, resolver, {
        type: "section", pageId: result.id, sectionIndex: index
      })
    })));
    return result;
  }

  async function resolveTemplateImages(value, resolver, templateId, path, pageId) {
    if (Array.isArray(value)) {
      return Promise.all(value.map((item, index) =>
        resolveTemplateImages(item, resolver, templateId, path.concat(index), pageId)
      ));
    }
    if (!value || typeof value !== "object") return value;
    const result = clone(value);
    if (typeof result.imageKey === "string" && result.imageKey) {
      result.image = await resolveImage(image(result.imageKey), resolver, {
        type: "template",
        templateId,
        pageId: pageId || null,
        collectionPath: path.join("."),
        itemId: typeof result.id === "string" ? result.id : null
      });
    }
    if (typeof result.videoKey === "string" && result.videoKey) {
      result.video = await resolveImage(image(result.videoKey), resolver, {
        type: "template-video",
        templateId,
        pageId: pageId || null,
        collectionPath: path.join("."),
        itemId: typeof result.id === "string" ? result.id : null
      });
    }
    await Promise.all(Object.keys(result).map(async key => {
      if (key !== "image") {
        result[key] = await resolveTemplateImages(result[key], resolver, templateId, path.concat(key), pageId);
      }
    }));
    return result;
  }

  async function buildTemplateViewModel(site, templateId, imageResolver, variant) {
    const source = site && typeof site === "object" ? site : {};
    const sourcePages = Array.isArray(source.pages) ? source.pages : [];
    const pages = sourcePages.map(normalizePage);
    const homePage = pages.find(page => page.id === "home")
      || pages.find(page => page.name.trim().toLowerCase() === "home")
      || pages[0];
    if (homePage) {
      if (!Object.prototype.hasOwnProperty.call(homePage.legacy, "about")) {
        homePage.about = stringValue(source.about);
      }
      if (!Object.prototype.hasOwnProperty.call(homePage.legacy, "services")) {
        homePage.services = stringValue(source.services);
      }
    }
    const legacyTemplateData = source.templateData && typeof source.templateData === "object"
      ? source.templateData : {};
    const dataNamespace = templateId === "nonprofit" && variant === "premium"
      ? "nonprofitPremium" : templateId;
    const legacyNamespaces = templateId === "nonprofit" && variant === "premium"
      ? ["nonprofit", "nonprofitPremium"] : [dataNamespace];
    pages.forEach(page => {
      legacyNamespaces.forEach(namespace => {
        if (!page.templateData[namespace] && page === homePage && legacyTemplateData[namespace]) {
          page.templateData[namespace] = clone(legacyTemplateData[namespace]);
        }
      });
    });
    const activePageId = pages.some(page => page.id === source.activePage)
      ? source.activePage : (pages[0] ? pages[0].id : null);
    const resolvedPages = await Promise.all(pages.map(async page => {
      const resolved = await resolvePage(page, imageResolver);
      const namespaces = templateId === "nonprofit" && variant === "premium"
        ? ["nonprofit", "nonprofitPremium"] : [dataNamespace];
      for (const namespace of namespaces) {
        if (resolved.templateData[namespace]) {
          resolved.templateData[namespace] = await resolveTemplateImages(
            resolved.templateData[namespace], imageResolver, templateId, [namespace, page.id], page.id
          );
        }
      }
      if (templateId === "nonprofit" && variant === "premium") {
        resolved.templateData.nonprofit = mergeNonprofitData(
          resolved.templateData.nonprofit, resolved.templateData.nonprofitPremium
        );
      } else if (dataNamespace !== templateId) {
        resolved.templateData[templateId] = resolved.templateData[dataNamespace] || {};
      }
      return resolved;
    }));
    const activePage = resolvedPages.find(page => page.id === activePageId) || null;
    const footer = source.footer && typeof source.footer === "object" ? source.footer : {};
    const logoImage = await resolveImage(image(source.logo), imageResolver, { type: "logo" });
    const communityStories = templateId === "nonprofit" && variant === "premium"
      ? await Promise.all((Array.isArray(source.communityStories) ? source.communityStories : []).map(async (story, index) => {
        const item = story && typeof story === "object" ? clone(story) : {};
        const key = stringValue(item.imageKey || item.image);
        const resolved = await resolveImage(image(key), imageResolver, {
          type: "community-story", templateId, pageId: homePage && homePage.id || null,
          collectionPath: "communityStories", itemId: stringValue(item.id, String(index))
        });
        item.resolvedImage = resolved.url || key;
        return item;
      })) : [];
    const premiumSubpages = templateId === "nonprofit" && variant === "premium"
      ? await Promise.all((Array.isArray(source.premiumSubpages) ? source.premiumSubpages : []).map(async (subpage, index) => {
        const item = subpage && typeof subpage === "object" ? clone(subpage) : {};
        const hero = item.hero && typeof item.hero === "object" ? item.hero : {};
        const resolvedHeroMedia = await resolveImage(image(stringValue(hero.mediaKey)), imageResolver, {
          type: "subpage-hero", templateId, pageId: source.premiumSubpagesParentPageId || null,
          itemId: stringValue(item.id, String(index))
        });
        item.hero = { ...hero, resolvedMedia: resolvedHeroMedia.url };
        item.sections = await Promise.all((Array.isArray(item.sections) ? item.sections : []).map(async (section, sectionIndex) => {
          const entry = section && typeof section === "object" ? clone(section) : {};
          const resolvedImage = await resolveImage(image(stringValue(entry.imageKey)), imageResolver, {
            type: "subpage-section", templateId, pageId: source.premiumSubpagesParentPageId || null,
            itemId: stringValue(item.id, String(index)), sectionIndex
          });
          return { ...entry, resolvedImage: resolvedImage.url };
        }));
        return item;
      })) : [];
    const validTemplate = Object.prototype.hasOwnProperty.call(templateVersions, templateId);

    const templateData = clone(legacyTemplateData);
    const activeTemplateData = activePage && activePage.templateData[dataNamespace]
      ? activePage.templateData[dataNamespace]
      : activePage && homePage && activePage.id === homePage.id
        ? legacyTemplateData[dataNamespace] || {} : {};
    if (typeof globalThis !== "undefined") {
      globalThis.YourBuilderSubpageDiagnostics?.log(
        "normalized content",
        source.premiumSubpagesParentPageId,
        premiumSubpages
      );
    }

    return {
      contractVersion: 1,
      template: {
        id: templateId ? String(templateId) : null,
        version: validTemplate ? templateVersions[templateId] : null,
        variant: templateId === "nonprofit" ? (variant === "premium" ? "premium" : "free") : null,
        valid: validTemplate
      },
      site: {
        name: stringValue(source.name),
        tagline: stringValue(source.tagline),
        about: stringValue(source.about),
        contact: { email: stringValue(source.contact), location: stringValue(source.location) },
        location: stringValue(source.location),
        logo: stringValue(source.logo),
        logoImage
      },
      navigation: {
        activePageId,
        items: resolvedPages.map(page => ({
          id: page.id, name: page.name, active: page.id === activePageId
        })),
        pages: resolvedPages
      },
      page: activePage,
      footer: {
        text: stringValue(footer.text),
        email: stringValue(footer.email, source.contact),
        location: stringValue(footer.location, source.location)
      },
      // Keep the complete namespace for forward compatibility, and expose only
      // the selected template's namespace through the convenience property.
      templateData,
      activeTemplateData,
      communityStories,
      premiumSubpages,
      premiumSubpagesParentPageId: stringValue(source.premiumSubpagesParentPageId),
      features: {
        multiplePages: resolvedPages.length > 1,
        heroImages: resolvedPages.some(page => Boolean(page.hero.image.key)),
        sectionImages: resolvedPages.some(page =>
          page.sections.some(section => Boolean(section.image.key))
        ),
        footer: true,
        communityStories: true
      },
      // Preserve every original field for forward compatibility.
      legacy: clone(source)
    };
  }

  return Object.freeze({
    buildTemplateViewModel,
    templateVersions
  });
});
