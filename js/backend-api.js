(function (global) {
  "use strict";

  const API_BASE = "/api";
  const API_ORIGIN = window.location.origin;

  async function request(path, options) {
    const settings = options || {};
    const headers = new Headers(settings.headers || {});
    if (settings.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method: settings.method || "GET",
        credentials: "include",
        headers,
        body: settings.body === undefined
          ? undefined
          : headers.get("Content-Type") === "application/json"
            ? JSON.stringify(settings.body)
            : settings.body
      });
    } catch (error) {
      throw new Error("The YourBuilder API is unavailable. Start the backend and try again.", { cause: error });
    }
    if (response.status === 204) return null;
    let result;
    try { result = await response.json(); } catch { result = null; }
    if (!response.ok) {
      const error = new Error(result?.error || `API request failed (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function json(method, body) { return { method, body }; }

  async function syncWebsite(websiteId, site) {
    const websiteSettings = { ...site };
    for (const key of ["email", "name", "design", "pages"]) delete websiteSettings[key];
    await request(`/websites/${encodeURIComponent(websiteId)}`, json("PATCH", {
      name: site.name,
      templateId: site.design,
      organization: {
        name: site.organization?.name || site.name,
        contact: site.contact || "",
        location: site.location || ""
      },
      settings: websiteSettings
    }));

    const current = await request(`/websites/${encodeURIComponent(websiteId)}/pages`);
    const remotePages = new Map((current.pages || []).map(page => [page.stableId, page]));
    const localPages = Array.isArray(site.pages) ? site.pages : [];
    for (const [order, page] of localPages.entries()) {
      const payload = {
        id: page.id,
        name: page.name,
        order,
        content: page.content ?? "",
        hero: page.hero || {},
        sections: page.sections || [],
        templateData: page.templateData || {}
      };
      if (remotePages.has(page.id)) {
        await request(`/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(page.id)}`, json("PATCH", payload));
        remotePages.delete(page.id);
      } else {
        await request(`/websites/${encodeURIComponent(websiteId)}/pages`, json("POST", payload));
      }
    }
    for (const page of remotePages.values()) {
      await request(`/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(page.stableId)}`, { method: "DELETE" });
    }
  }

  async function createSite(site) {
    const websiteSettings = { ...site };
    for (const key of ["email", "name", "design", "pages"]) delete websiteSettings[key];
    const response = await request("/websites", json("POST", {
      name: site.name,
      templateId: site.design,
      organization: {
        name: site.organization?.name || site.name,
        contact: site.contact || "",
        location: site.location || ""
      },
      settings: websiteSettings,
      pages: (site.pages || []).map((page, order) => ({
        id: page.id,
        name: page.name,
        order,
        content: page.content ?? "",
        hero: page.hero || {},
        sections: page.sections || [],
        templateData: page.templateData || {}
      }))
    }));
    return response.website;
  }

  async function uploadMedia(websiteId, file) {
    const result = await request(`/websites/${encodeURIComponent(websiteId)}/media`, {
      method: "POST",
      headers: { "Content-Type": file.type, "X-File-Name": file.name || "image" },
      body: file
    });
    return { ...result.media, key: result.media.url };
  }

  async function getPremiumSubpages(websiteId) {
    const result = await request(`/websites/${encodeURIComponent(websiteId)}/premium/subpages`);
    global.YourBuilderSubpageDiagnostics?.log(
      "frontend API response",
      result.parentPage?.id,
      result.items
    );
    return result;
  }

  function savePremiumSubpages(websiteId, data) {
    global.YourBuilderSubpageDiagnostics?.log(
      "frontend save request",
      data?.parentPageId,
      data?.items
    );
    return request(`/websites/${encodeURIComponent(websiteId)}/premium/subpages`, json("PUT", data));
  }

  const uploadImage = uploadMedia;
  const uploadVideo = uploadMedia;

  function mediaUrl(key) {
    if (typeof key !== "string" || !key) return "";
    const origin = API_ORIGIN;
    if (!key.startsWith("/api/") && !/^https?:\/\//i.test(key)) return "";
    try {
      const url = new URL(key.startsWith("/") ? `${origin}${key}` : key);
      return url.origin === origin && /^\/api\/websites\/[^/]+\/media\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(url.pathname)
        ? url.toString()
        : "";
    } catch { return ""; }
  }

  async function deleteImage(websiteId, key) {
    const match = typeof key === "string" && key.match(/\/media\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})(?:$|[?#])/i);
    if (match) await request(`/websites/${encodeURIComponent(websiteId)}/media/${match[1]}`, { method: "DELETE" });
  }

  global.YourBuilderAPI = Object.freeze({
    request,
    register: (email, password) => request("/auth/register", json("POST", { email, password })),
    login: (email, password) => request("/auth/login", json("POST", { email, password })),
    currentUser: () => request("/auth/me"),
    getPlatformUserCount: () => request("/auth/account-count"),
    logout: () => request("/auth/logout", { method: "POST" }),
    listWebsites: () => request("/websites"),
    getWebsite: id => request(`/websites/${encodeURIComponent(id)}`),
    importLegacy: backup => request("/websites/import-legacy", json("POST", backup)),
    createSite,
    syncWebsite,
    uploadImage,
    uploadVideo,
    getPremiumSubpages,
    savePremiumSubpages,
    mediaUrl,
    deleteImage
  });
})(window);
