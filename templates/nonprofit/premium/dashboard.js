(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.YourBuilderNonprofitPremiumDashboard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const field = (id, label, type, extra) => ({
    id: id === "site.about" ? "page.about" : id.startsWith("templateData.") ? `page.${id}` : id,
    label, type, required: false, ...(extra || {})
  });
  const section = (id, label, fields) => ({ id, label, fields });
  const config = Object.freeze({
    templateId: "nonprofit", variant: "premium", configVersion: 1,
    sections: [
      section("identity", "Premium · Brand identity", [
        field("site.name", "Organization name", "text", { required: true }),
        field("site.tagline", "Brand statement", "text"),
        field("site.logo", "Organization logo", "image", { uploadLabel: "Upload logo", replaceLabel: "Replace logo" }),
        field("site.about", "Organization story", "textarea", { maxWords: 200 })
      ]),
      section("impact", "Premium · Impact highlights", [
        field("templateData.nonprofitPremium.impactHighlights", "Impact highlights", "repeater", { itemFields: [
          field("title", "Highlight", "text", { required: true }),
          field("description", "Details", "textarea"),
          field("imageKey", "Image", "image")
        ] })
      ]),
      section("intro-highlights", "Intro & Highlights", [
        field("templateData.nonprofitPremium.introHighlights.show", "Show section", "checkbox"),
        field("templateData.nonprofitPremium.introHighlights.intro", "Intro paragraph · Shown as the first section after the hero", "textarea", { maxWords: 120 }),
        ...[1, 2, 3].flatMap(index => [
          field(`templateData.nonprofitPremium.introHighlights.card${index}.imageKey`, `Card ${index} photo`, "image", { uploadLabel: "Upload card photo", replaceLabel: "Replace card photo" }),
          field(`templateData.nonprofitPremium.introHighlights.card${index}.title`, `Card ${index} title`, "text", { required: true }),
          field(`templateData.nonprofitPremium.introHighlights.card${index}.paragraph`, `Card ${index} paragraph`, "textarea"),
          field(`templateData.nonprofitPremium.introHighlights.card${index}.highlight`, `Card ${index} highlight line`, "text"),
          field(`templateData.nonprofitPremium.introHighlights.card${index}.source`, `Card ${index} source line (optional)`, "text")
        ])
      ]),
      section("shared-content", "Shared Nonprofit content", [
        field("templateData.nonprofit.mission", "Mission", "textarea"),
        field("templateData.nonprofit.vision", "Vision", "textarea"),
        field("templateData.nonprofit.programmes", "Programmes", "repeater", { itemFields: [
          field("title", "Programme name", "text", { required: true }),
          field("description", "Description", "textarea"),
          field("imageKey", "Programme image", "image")
        ] })
      ]),
      section("contact", "Premium · Contact and giving", [
        field("site.contact", "Contact email", "email"),
        field("site.location", "Location", "text"),
        field("templateData.nonprofit.donationUrl", "Donation destination", "url")
      ])
    ]
  });
  function renderHomepageVideoHero(data) {
    const value = data && typeof data === "object" ? data : {};
    return `<section class="card premium-video-hero-settings" aria-labelledby="premium-video-hero-title">
      <div class="sectionhead"><div><h2 id="premium-video-hero-title">Homepage Video Hero Settings</h2><p class="muted small">Set a background video and the message visitors see first on your homepage.</p></div></div>
      <div class="field"><label for="premium-video-hero-file">Background video upload</label>
        <input id="premium-video-hero-file" type="file" accept="video/mp4,video/webm,.mp4,.webm" aria-describedby="premium-video-hero-help premium-video-hero-error">
        <p id="premium-video-hero-help" class="small muted">MP4 or WebM, up to 50 MB. Select a video to preview it before saving.</p>
        <div class="premium-video-preview" id="premium-video-preview" aria-live="polite">${value.videoKey ? "Loading saved video preview…" : "No video selected. The homepage will use its fallback hero background."}</div>
        <button id="premium-video-remove" type="button" class="outline"${value.videoKey ? "" : " hidden"}>Remove video</button>
        <p id="premium-video-hero-error" class="small image-status" role="status" aria-live="polite"></p>
      </div>
      <div class="field"><label for="premium-video-heading">Hero Heading (H1)</label><input id="premium-video-heading" type="text" maxlength="180" value=""></div>
      <div class="field"><label for="premium-video-paragraph">Hero Paragraph</label><textarea id="premium-video-paragraph" maxlength="1200"></textarea></div>
      <button id="premium-video-save" type="button" class="primary">Save Changes</button>
      <p id="premium-video-save-status" class="small image-status" role="status" aria-live="polite"></p>
    </section>`;
  }

  const HIGHLIGHT_DEFAULT = Object.freeze({
    customized: false,
    showHeroButton: true,
    heroButtonLabel: "Our Guarantee",
    heading: "Our Community Guarantee",
    intro: "We believe every neighbor deserves transparent support, lasting opportunity, and a clear path forward without financial barriers standing in the way.",
    leadIn: "To be considered, you must:",
    bullets: [
      "Reside within our partner communities or participate in a local outreach program.",
      "Submit a brief community support or scholarship inquiry before the seasonal deadline.",
      "Commit to working alongside a mentor or program coordinator throughout the term."
    ],
    closingText: "Have questions about eligibility or timelines? Reach out to our team for one-on-one guidance.",
    closingLinkText: "Read full program guidelines",
    closingLinkUrl: "#nonprofit-contact",
    photoBand: { imageKey: "", alt: "Community members supported by our programs" },
    ctaHeading: "Take the Next Step",
    ctaSubtext: "Connect with our team, support the fund, or start your application today.",
    ctaButtons: [
      { label: "Apply Now", url: "#nonprofit-contact" },
      { label: "Support the Fund", url: "#nonprofit-contact" },
      { label: "Ask a Question", url: "#nonprofit-contact" }
    ]
  });

  function isValidHighlightUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return false;
    if (/^#[A-Za-z][A-Za-z0-9_-]*$/.test(raw)) return true;
    try {
      const url = new URL(raw);
      return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
    } catch (_) {
      return false;
    }
  }

  function normalizeHighlightPage(input) {
    const source = input && typeof input === "object" ? input : null;
    const isCustomized = Boolean(source && source.customized === true);
    if (!isCustomized) {
      return {
        customized: false,
        showHeroButton: source && typeof source.showHeroButton === "boolean" ? source.showHeroButton : HIGHLIGHT_DEFAULT.showHeroButton,
        heroButtonLabel: source && typeof source.heroButtonLabel === "string" ? source.heroButtonLabel : HIGHLIGHT_DEFAULT.heroButtonLabel,
        heading: source && typeof source.heading === "string" ? source.heading : HIGHLIGHT_DEFAULT.heading,
        intro: source && typeof source.intro === "string" ? source.intro : HIGHLIGHT_DEFAULT.intro,
        leadIn: source && typeof source.leadIn === "string" ? source.leadIn : HIGHLIGHT_DEFAULT.leadIn,
        bullets: source && Array.isArray(source.bullets) ? source.bullets.map(item => String(item ?? "")) : HIGHLIGHT_DEFAULT.bullets.slice(),
        closingText: source && typeof source.closingText === "string" ? source.closingText : HIGHLIGHT_DEFAULT.closingText,
        closingLinkText: source && typeof source.closingLinkText === "string" ? source.closingLinkText : HIGHLIGHT_DEFAULT.closingLinkText,
        closingLinkUrl: source && typeof source.closingLinkUrl === "string" ? source.closingLinkUrl : HIGHLIGHT_DEFAULT.closingLinkUrl,
        photoBand: {
          imageKey: source && source.photoBand && typeof source.photoBand.imageKey === "string" ? source.photoBand.imageKey : "",
          alt: source && source.photoBand && typeof source.photoBand.alt === "string" ? source.photoBand.alt : HIGHLIGHT_DEFAULT.photoBand.alt
        },
        ctaHeading: source && typeof source.ctaHeading === "string" ? source.ctaHeading : HIGHLIGHT_DEFAULT.ctaHeading,
        ctaSubtext: source && typeof source.ctaSubtext === "string" ? source.ctaSubtext : HIGHLIGHT_DEFAULT.ctaSubtext,
        ctaButtons: [0, 1, 2].map(index => {
          const btn = source && Array.isArray(source.ctaButtons) && source.ctaButtons[index];
          const def = HIGHLIGHT_DEFAULT.ctaButtons[index];
          return {
            label: btn && typeof btn.label === "string" ? btn.label : def.label,
            url: btn && typeof btn.url === "string" ? btn.url : def.url
          };
        })
      };
    }
    const rawButtons = Array.isArray(source.ctaButtons) ? source.ctaButtons : [];
    return {
      customized: true,
      showHeroButton: source.showHeroButton !== false,
      heroButtonLabel: String(source.heroButtonLabel ?? ""),
      heading: String(source.heading ?? ""),
      intro: String(source.intro ?? ""),
      leadIn: String(source.leadIn ?? ""),
      bullets: Array.isArray(source.bullets) ? source.bullets.map(item => String(item ?? "")) : [],
      closingText: String(source.closingText ?? ""),
      closingLinkText: String(source.closingLinkText ?? ""),
      closingLinkUrl: String(source.closingLinkUrl ?? ""),
      photoBand: {
        imageKey: source.photoBand && typeof source.photoBand.imageKey === "string" ? source.photoBand.imageKey : "",
        alt: source.photoBand && typeof source.photoBand.alt === "string" ? source.photoBand.alt : ""
      },
      ctaHeading: String(source.ctaHeading ?? ""),
      ctaSubtext: String(source.ctaSubtext ?? ""),
      ctaButtons: [0, 1, 2].map(index => {
        const btn = rawButtons[index] && typeof rawButtons[index] === "object" ? rawButtons[index] : {};
        return { label: String(btn.label ?? ""), url: String(btn.url ?? "") };
      })
    };
  }

  function renderHighlightBullets(bullets) {
    const items = Array.isArray(bullets) ? bullets : [];
    if (!items.length) {
      return '<p class="muted small">No bullet items added. Add an item below, or leave empty to hide the list.</p>';
    }
    return items.map((item, index) => `<div class="premium-highlight-bullet-row" data-highlight-bullet-row="${index}">
      <input type="text" maxlength="400" data-highlight-bullet-input="${index}" aria-label="Bullet item ${index + 1}" value="${escapeHtml(item)}">
      <div class="premium-highlight-bullet-controls">
        <button type="button" class="outline" data-highlight-bullet-action="up" data-index="${index}" aria-label="Move bullet ${index + 1} up"${index === 0 ? " disabled" : ""}>&#8593;</button>
        <button type="button" class="outline" data-highlight-bullet-action="down" data-index="${index}" aria-label="Move bullet ${index + 1} down"${index === items.length - 1 ? " disabled" : ""}>&#8595;</button>
        <button type="button" class="danger" data-highlight-bullet-action="remove" data-index="${index}" aria-label="Remove bullet ${index + 1}">Remove</button>
      </div>
    </div>`).join("");
  }

  function renderHighlightPage(data) {
    const state = normalizeHighlightPage(data);
    const buttonsMarkup = state.ctaButtons.map((button, index) => `<div class="premium-highlight-cta-row">
      <div class="field"><label for="premium-highlight-cta-label-${index}">CTA Button ${index + 1} Label</label><input id="premium-highlight-cta-label-${index}" type="text" maxlength="80" placeholder="Optional" value="${escapeHtml(button.label)}"></div>
      <div class="field"><label for="premium-highlight-cta-url-${index}">CTA Button ${index + 1} URL</label><input id="premium-highlight-cta-url-${index}" type="text" maxlength="1000" placeholder="https://example.org or #nonprofit-contact" value="${escapeHtml(button.url)}"></div>
    </div>`).join("");
    return `<section class="card premium-highlight-page-settings" aria-labelledby="premium-highlight-page-title">
      <div class="sectionhead"><div><h2 id="premium-highlight-page-title">Highlight Page</h2><p class="muted small">Customize the hero button and the dedicated highlight page. Leave any field empty to hide that element after saving.</p></div></div>
      <div class="field"><label class="premium-highlight-toggle"><input id="premium-highlight-show-button" type="checkbox"${state.showHeroButton ? " checked" : ""}> Show highlight button in homepage hero</label></div>
      <div class="field"><label for="premium-highlight-hero-label">Hero button label</label><input id="premium-highlight-hero-label" type="text" maxlength="80" placeholder="e.g. Scholarship, Our Guarantee, Programs" value="${escapeHtml(state.heroButtonLabel)}"></div>
      <div class="field"><label for="premium-highlight-heading">Page heading</label><input id="premium-highlight-heading" type="text" maxlength="180" value="${escapeHtml(state.heading)}"></div>
      <div class="field"><label for="premium-highlight-intro">Intro paragraph</label><textarea id="premium-highlight-intro" rows="4" maxlength="2000">${escapeHtml(state.intro)}</textarea></div>
      <div class="field"><label for="premium-highlight-leadin">Lead-in line</label><input id="premium-highlight-leadin" type="text" maxlength="200" placeholder="To be considered, you must:" value="${escapeHtml(state.leadIn)}"></div>
      <div class="field">
        <div class="sectionhead"><label>Bullet list</label><button type="button" class="outline" id="premium-highlight-bullet-add">Add bullet</button></div>
        <div class="premium-highlight-bullets-editor" id="premium-highlight-bullets-list">${renderHighlightBullets(state.bullets)}</div>
      </div>
      <div class="field"><label for="premium-highlight-closing">Closing paragraph</label><textarea id="premium-highlight-closing" rows="3" maxlength="1500">${escapeHtml(state.closingText)}</textarea></div>
      <div class="premium-highlight-two-col">
        <div class="field"><label for="premium-highlight-link-text">Inline link text</label><input id="premium-highlight-link-text" type="text" maxlength="120" value="${escapeHtml(state.closingLinkText)}"></div>
        <div class="field"><label for="premium-highlight-link-url">Inline link URL</label><input id="premium-highlight-link-url" type="text" maxlength="1000" placeholder="https://example.org or #nonprofit-contact" value="${escapeHtml(state.closingLinkUrl)}"></div>
      </div>
      <div class="field">
        <label for="premium-highlight-photo-file">Photo band image upload</label>
        <input id="premium-highlight-photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-describedby="premium-highlight-photo-help premium-highlight-photo-error">
        <p id="premium-highlight-photo-help" class="small muted">PNG, JPEG, WebP, or GIF up to 10 MB. Displayed as a full-width cover photo band.</p>
        <div class="premium-highlight-photo-preview" id="premium-highlight-photo-preview" aria-live="polite">${state.photoBand.imageKey ? "Loading saved photo preview…" : "No photo selected. The photo band stays hidden until an image is saved."}</div>
        <button id="premium-highlight-photo-remove" type="button" class="outline"${state.photoBand.imageKey ? "" : " hidden"}>Remove photo</button>
        <p id="premium-highlight-photo-error" class="small image-status error" role="status" aria-live="polite"></p>
      </div>
      <div class="field"><label for="premium-highlight-cta-heading">CTA heading</label><input id="premium-highlight-cta-heading" type="text" maxlength="160" value="${escapeHtml(state.ctaHeading)}"></div>
      <div class="field"><label for="premium-highlight-cta-subtext">CTA subtext</label><input id="premium-highlight-cta-subtext" type="text" maxlength="240" value="${escapeHtml(state.ctaSubtext)}"></div>
      <div class="premium-highlight-cta-list">${buttonsMarkup}</div>
      <div class="premium-highlight-actions">
        <button id="premium-highlight-save" type="button" class="primary">Save Highlight Page</button>
        <p id="premium-highlight-save-status" class="small image-status" role="status" aria-live="polite"></p>
      </div>
    </section>`;
  }

  function mountHighlightPage(root, options) {
    const opts = options || {};
    if (root.ownerDocument && !root.ownerDocument.getElementById("nonprofit-premium-dashboard-css")) {
      const stylesheet = root.ownerDocument.createElement("link");
      stylesheet.id = "nonprofit-premium-dashboard-css";
      stylesheet.rel = "stylesheet";
      stylesheet.href = "templates/nonprofit/premium/dashboard.css";
      root.ownerDocument.head.appendChild(stylesheet);
    }
    const saved = normalizeHighlightPage(opts.value);
    const draft = {
      ...saved,
      bullets: saved.bullets.slice(),
      photoBand: { ...saved.photoBand },
      ctaButtons: saved.ctaButtons.map(button => ({ ...button }))
    };
    let committedImageKey = saved.photoBand.imageKey || "";
    root.innerHTML = renderHighlightPage(draft);

    const showToggle = root.querySelector("#premium-highlight-show-button");
    const heroLabelInput = root.querySelector("#premium-highlight-hero-label");
    const headingInput = root.querySelector("#premium-highlight-heading");
    const introInput = root.querySelector("#premium-highlight-intro");
    const leadInInput = root.querySelector("#premium-highlight-leadin");
    const bulletsContainer = root.querySelector("#premium-highlight-bullets-list");
    const addBulletButton = root.querySelector("#premium-highlight-bullet-add");
    const closingInput = root.querySelector("#premium-highlight-closing");
    const linkTextInput = root.querySelector("#premium-highlight-link-text");
    const linkUrlInput = root.querySelector("#premium-highlight-link-url");
    const photoInput = root.querySelector("#premium-highlight-photo-file");
    const photoPreview = root.querySelector("#premium-highlight-photo-preview");
    const photoRemove = root.querySelector("#premium-highlight-photo-remove");
    const photoError = root.querySelector("#premium-highlight-photo-error");
    const ctaHeadingInput = root.querySelector("#premium-highlight-cta-heading");
    const ctaSubtextInput = root.querySelector("#premium-highlight-cta-subtext");
    const saveButton = root.querySelector("#premium-highlight-save");
    const saveStatus = root.querySelector("#premium-highlight-save-status");

    function setSaveStatus(message, isError) {
      if (!saveStatus) return;
      saveStatus.textContent = message;
      saveStatus.className = "small image-status" + (isError ? " error" : "");
    }

    function showPhotoPreview(url) {
      if (!photoPreview) return;
      photoPreview.replaceChildren();
      if (!url) {
        photoPreview.textContent = "No photo selected. The photo band stays hidden until an image is saved.";
        if (photoRemove) photoRemove.hidden = true;
        return;
      }
      const image = root.ownerDocument.createElement("img");
      image.src = url;
      image.alt = "Highlight page photo band preview";
      image.loading = "lazy";
      image.onerror = () => { photoPreview.textContent = "Saved photo preview could not be loaded."; };
      photoPreview.appendChild(image);
      if (photoRemove) photoRemove.hidden = false;
    }

    if (draft.photoBand.imageKey && typeof opts.onResolve === "function") {
      Promise.resolve(opts.onResolve(draft.photoBand.imageKey)).then(showPhotoPreview).catch(cause => {
        if (photoPreview) photoPreview.textContent = cause.message || "Saved photo preview could not be loaded.";
      });
    }

    function syncBulletInputs() {
      if (!bulletsContainer) return;
      draft.bullets = Array.from(bulletsContainer.querySelectorAll("[data-highlight-bullet-input]")).map(input => input.value);
    }

    function repaintBullets() {
      if (!bulletsContainer) return;
      bulletsContainer.innerHTML = renderHighlightBullets(draft.bullets);
    }

    root.addEventListener("input", event => {
      if (event.target.matches("[data-highlight-bullet-input]")) {
        syncBulletInputs();
      }
      setSaveStatus("", false);
      if (photoError) photoError.textContent = "";
    });

    if (addBulletButton) {
      addBulletButton.addEventListener("click", () => {
        syncBulletInputs();
        draft.bullets.push("");
        repaintBullets();
        const inputs = bulletsContainer.querySelectorAll("[data-highlight-bullet-input]");
        const last = inputs[inputs.length - 1];
        if (last) last.focus();
        setSaveStatus("", false);
      });
    }

    if (bulletsContainer) {
      bulletsContainer.addEventListener("click", event => {
        const button = event.target.closest("[data-highlight-bullet-action]");
        if (!button) return;
        syncBulletInputs();
        const action = button.dataset.highlightBulletAction;
        const index = Number(button.dataset.index);
        if (!Number.isInteger(index) || index < 0 || index >= draft.bullets.length) return;
        if (action === "remove") {
          draft.bullets.splice(index, 1);
          repaintBullets();
        } else if (action === "up" && index > 0) {
          const [item] = draft.bullets.splice(index, 1);
          draft.bullets.splice(index - 1, 0, item);
          repaintBullets();
        } else if (action === "down" && index < draft.bullets.length - 1) {
          const [item] = draft.bullets.splice(index, 1);
          draft.bullets.splice(index + 1, 0, item);
          repaintBullets();
        }
        setSaveStatus("", false);
      });
    }

    if (photoInput) {
      photoInput.addEventListener("change", async () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) return;
        if (photoError) photoError.textContent = "";
        setSaveStatus("", false);
        const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowed.includes(file.type)) {
          if (photoError) photoError.textContent = "Choose a PNG, JPEG, WebP, or GIF image.";
          photoInput.value = "";
          return;
        }
        if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
          if (photoError) photoError.textContent = "Choose an image smaller than 10 MB.";
          photoInput.value = "";
          return;
        }
        if (typeof opts.onUpload !== "function") {
          if (photoError) photoError.textContent = "Image upload is unavailable.";
          photoInput.value = "";
          return;
        }
        photoInput.disabled = true;
        setSaveStatus("Uploading photo…", false);
        try {
          const uploaded = await opts.onUpload(file);
          if (!uploaded || !uploaded.key) throw new Error("Image upload failed.");
          draft.photoBand.imageKey = uploaded.key;
          showPhotoPreview(uploaded.url);
          setSaveStatus("Photo uploaded. Click Save Highlight Page to publish changes.", false);
        } catch (cause) {
          if (photoError) photoError.textContent = cause.message || "Photo upload failed.";
          setSaveStatus("", false);
        } finally {
          photoInput.disabled = false;
          photoInput.value = "";
        }
      });
    }

    if (photoRemove) {
      photoRemove.addEventListener("click", () => {
        draft.photoBand.imageKey = "";
        showPhotoPreview("");
        if (photoError) photoError.textContent = "";
        setSaveStatus("Photo removed from draft. Click Save Highlight Page to update your site.", false);
      });
    }

    if (saveButton) {
      saveButton.addEventListener("click", async () => {
        syncBulletInputs();
        setSaveStatus("", false);
        if (photoError) photoError.textContent = "";

        const linkText = (linkTextInput?.value || "").trim();
        const linkUrl = (linkUrlInput?.value || "").trim();
        if (linkText && !linkUrl) {
          setSaveStatus("Enter an inline link URL or clear the inline link text.", true);
          linkUrlInput?.focus();
          return;
        }
        if (linkUrl && !isValidHighlightUrl(linkUrl)) {
          setSaveStatus("Inline link URL must start with https://, http://, mailto:, tel:, or #.", true);
          linkUrlInput?.focus();
          return;
        }

        const ctaButtons = [];
        for (let index = 0; index < 3; index++) {
          const labelEl = root.querySelector(`#premium-highlight-cta-label-${index}`);
          const urlEl = root.querySelector(`#premium-highlight-cta-url-${index}`);
          const label = (labelEl?.value || "").trim();
          const url = (urlEl?.value || "").trim();
          if (label && !url) {
            setSaveStatus(`Enter a URL for CTA Button ${index + 1} or clear its label.`, true);
            urlEl?.focus();
            return;
          }
          if (url && !label) {
            setSaveStatus(`Enter a label for CTA Button ${index + 1} or clear its URL.`, true);
            labelEl?.focus();
            return;
          }
          if (url && !isValidHighlightUrl(url)) {
            setSaveStatus(`CTA Button ${index + 1} URL must start with https://, http://, mailto:, tel:, or #.`, true);
            urlEl?.focus();
            return;
          }
          if (label && url) ctaButtons.push({ label, url });
        }

        const payload = {
          customized: true,
          showHeroButton: Boolean(showToggle?.checked),
          heroButtonLabel: (heroLabelInput?.value || "").trim(),
          heading: (headingInput?.value || "").trim(),
          intro: (introInput?.value || "").trim(),
          leadIn: (leadInInput?.value || "").trim(),
          bullets: draft.bullets.map(item => item.trim()).filter(Boolean),
          closingText: (closingInput?.value || "").trim(),
          closingLinkText: linkText,
          closingLinkUrl: linkUrl,
          photoBand: {
            imageKey: draft.photoBand.imageKey || "",
            alt: (headingInput?.value || "").trim() || "Featured program photo"
          },
          ctaHeading: (ctaHeadingInput?.value || "").trim(),
          ctaSubtext: (ctaSubtextInput?.value || "").trim(),
          ctaButtons
        };

        saveButton.disabled = true;
        setSaveStatus("Saving Highlight Page…", false);
        try {
          if (typeof opts.onSave === "function") await opts.onSave(payload);
          const previousKey = committedImageKey;
          committedImageKey = payload.photoBand.imageKey;
          if (previousKey && previousKey !== committedImageKey && typeof opts.onDeleteImage === "function") {
            try { await opts.onDeleteImage(previousKey); } catch (_) {}
          }
          setSaveStatus("Highlight Page saved.", false);
        } catch (cause) {
          setSaveStatus(cause.message || "Highlight Page could not be saved.", true);
        } finally {
          saveButton.disabled = false;
        }
      });
    }

    return { getDraft: () => ({ ...draft, bullets: draft.bullets.slice(), photoBand: { ...draft.photoBand } }) };
  }

  function mountAppHighlightPage(highlightRoot) {
    if (!highlightRoot) return;
    if (typeof globalThis.currentSite !== "function" || typeof globalThis.primaryPage !== "function" || typeof globalThis.updateSite !== "function") return;
    const site = globalThis.currentSite();
    const home = globalThis.primaryPage(site);
    if (!site || !home) return;
    home.templateData = home.templateData && typeof home.templateData === "object" ? home.templateData : {};
    const premiumData = home.templateData.nonprofitPremium && typeof home.templateData.nonprofitPremium === "object"
      ? home.templateData.nonprofitPremium : {};
    mountHighlightPage(highlightRoot, {
      value: premiumData.highlightPage || null,
      onResolve: key => typeof globalThis.blobURL === "function" ? globalThis.blobURL(key) : "",
      onUpload: async file => {
        if (typeof globalThis.handleTemplateDashboardImage !== "function") {
          throw new Error("Image uploads are unavailable.");
        }
        const activeSite = globalThis.currentSite();
        const activeHome = globalThis.primaryPage(activeSite);
        const previousActivePage = activeSite.activePage;
        if (activeHome && activeHome.id) activeSite.activePage = activeHome.id;
        try {
          return await globalThis.handleTemplateDashboardImage(
            "page.templateData.nonprofitPremium.highlightPage.photoBand.imageKey",
            file,
            activeSite
          );
        } finally {
          if (activeSite.activePage !== previousActivePage) {
            activeSite.activePage = previousActivePage;
            globalThis.updateSite(activeSite, false);
          }
        }
      },
      onDeleteImage: async key => {
        if (typeof globalThis.removeTemplateDashboardImage === "function") {
          await globalThis.removeTemplateDashboardImage(key, globalThis.currentSite());
        }
      },
      onSave: async payload => {
        const activeSite = globalThis.currentSite();
        const activeHome = globalThis.primaryPage(activeSite);
        activeHome.templateData = activeHome.templateData && typeof activeHome.templateData === "object"
          ? activeHome.templateData : {};
        const nextPremium = activeHome.templateData.nonprofitPremium && typeof activeHome.templateData.nonprofitPremium === "object"
          ? activeHome.templateData.nonprofitPremium : {};
        nextPremium.highlightPage = payload;
        activeHome.templateData.nonprofitPremium = nextPremium;
        activeSite.updated = new Date().toISOString();
        globalThis.updateSite(activeSite, false);
        if (typeof globalThis.flushBackendSave === "function") {
          await globalThis.flushBackendSave();
        }
      }
    });
  }

  function mountAppHighlightPageSibling(videoRoot) {
    if (!videoRoot || videoRoot.id !== "premium-video-hero-dashboard-root") return;
    const doc = videoRoot.ownerDocument;
    if (!doc || !videoRoot.parentElement) return;
    let highlightRoot = doc.getElementById("premium-highlight-page-dashboard-root");
    if (!highlightRoot) {
      highlightRoot = doc.createElement("div");
      highlightRoot.className = "span12";
      highlightRoot.id = "premium-highlight-page-dashboard-root";
      videoRoot.insertAdjacentElement("afterend", highlightRoot);
    }
    mountAppHighlightPage(highlightRoot);
  }

  function mountHomepageVideoHero(root, options) {
    const opts = options || {};
    if (!root.ownerDocument.getElementById("nonprofit-premium-dashboard-css")) {
      const stylesheet = root.ownerDocument.createElement("link");
      stylesheet.id = "nonprofit-premium-dashboard-css";
      stylesheet.rel = "stylesheet";
      stylesheet.href = "templates/nonprofit/premium/dashboard.css";
      root.ownerDocument.head.appendChild(stylesheet);
    }
    const saved = opts.value && typeof opts.value === "object" ? opts.value : {};
    let draft = { videoKey: saved.videoKey || "", videoType: saved.videoType || "" };
    root.innerHTML = renderHomepageVideoHero(saved);
    const fileInput = root.querySelector("#premium-video-hero-file");
    const preview = root.querySelector("#premium-video-preview");
    const removeButton = root.querySelector("#premium-video-remove");
    const saveButton = root.querySelector("#premium-video-save");
    const error = root.querySelector("#premium-video-hero-error");
    const status = root.querySelector("#premium-video-save-status");
    const heading = root.querySelector("#premium-video-heading");
    const paragraph = root.querySelector("#premium-video-paragraph");
    heading.value = saved.heading || "";
    paragraph.value = saved.paragraph || "";

    function showPreview(url) {
      preview.replaceChildren();
      if (!url) {
        preview.textContent = "No video selected. The homepage will use its fallback hero background.";
        removeButton.hidden = true;
        return;
      }
      const video = root.ownerDocument.createElement("video");
      video.src = url;
      video.controls = true;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", "Homepage background video preview");
      preview.appendChild(video);
      removeButton.hidden = false;
    }

    if (draft.videoKey && opts.onResolve) {
      Promise.resolve(opts.onResolve(draft.videoKey)).then(showPreview).catch(cause => {
        preview.textContent = cause.message || "Saved video preview could not be loaded.";
      });
    }

    root.querySelectorAll("input,textarea").forEach(input => input.addEventListener("input", () => {
      error.textContent = "";
      status.textContent = "";
    }));

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      error.textContent = "";
      status.textContent = "";
      if (!["video/mp4", "video/webm"].includes(file.type)) {
        error.textContent = "Choose an MP4 or WebM video.";
        fileInput.value = "";
        return;
      }
      if (file.size <= 0 || file.size > 50 * 1024 * 1024) {
        error.textContent = "Choose a video smaller than or equal to 50 MB.";
        fileInput.value = "";
        return;
      }
      fileInput.disabled = true;
      status.textContent = "Uploading video for preview…";
      try {
        const uploaded = await opts.onUpload(file);
        draft = { videoKey: uploaded.key, videoType: file.type };
        showPreview(uploaded.url);
        status.textContent = "Video ready to preview. Save Changes to publish it to your homepage.";
      } catch (cause) {
        error.textContent = cause.message || "Video upload failed.";
      } finally {
        fileInput.disabled = false;
        fileInput.value = "";
      }
    });

    removeButton.addEventListener("click", () => {
      draft = { videoKey: "", videoType: "" };
      showPreview("");
      status.textContent = "Video removed from this draft. Save Changes to use the fallback hero.";
      error.textContent = "";
    });

    saveButton.addEventListener("click", async () => {
      error.textContent = "";
      status.textContent = "";
      if (!heading.value.trim()) {
        error.textContent = "Enter a heading for the homepage video hero.";
        heading.focus();
        return;
      }
      if (!paragraph.value.trim()) {
        error.textContent = "Enter an introductory paragraph for the homepage video hero.";
        paragraph.focus();
        return;
      }
      saveButton.disabled = true;
      status.textContent = "Saving homepage video hero…";
      try {
        await opts.onSave({ videoKey: draft.videoKey, videoType: draft.videoType, heading: heading.value.trim(), paragraph: paragraph.value.trim() });
        status.textContent = "Homepage video hero saved.";
      } catch (cause) {
        error.textContent = cause.message || "Homepage video hero could not be saved.";
        status.textContent = "";
      } finally {
        saveButton.disabled = false;
      }
    });
    if (opts.mountHighlightPage !== false) {
      mountAppHighlightPageSibling(root);
    }
    return { getDraft: () => ({ ...draft }) };
  }

  const SUBPAGE_IDS = ["subpage-1", "subpage-2", "subpage-3"];
  const escapeHtml = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  function safePreviewLink(value) {
    const input = String(value || "").trim();
    if (/^#[A-Za-z][A-Za-z0-9_-]*$/.test(input)) return input;
    try { const url = new URL(input); return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? input : ""; }
    catch (_) { return ""; }
  }
  function defaultSubpages() {
    return SUBPAGE_IDS.map((id, index) => ({ id, name: `Subpage ${index + 1}`, status: "draft", hero: { heading: "", paragraph: "", mediaKey: "", mediaType: "", buttonText: "", buttonUrl: "" }, sections: [] }));
  }
  function normalizeSubpages(items) {
    const source = Array.isArray(items) && items.length === 3 ? items : defaultSubpages();
    return source.map((item, index) => ({
      id: SUBPAGE_IDS[index], name: String(item.name || `Subpage ${index + 1}`),
      status: item.status === "published" ? "published" : "draft",
      hero: { heading: "", paragraph: "", mediaKey: "", mediaType: "", buttonText: "", buttonUrl: "", ...(item.hero || {}) },
      sections: Array.isArray(item.sections) ? item.sections.map((section, sectionIndex) => ({
        id: section.id || `section-${sectionIndex + 1}`, heading: "", paragraph: "", imageKey: "", linkText: "", linkUrl: "", ...section
      })) : []
    }));
  }
  function renderSubpageCards(items, parentPage = true) {
    const parentAvailable = Boolean(parentPage);
    const parentName = parentPage && typeof parentPage === "object"
      ? parentPage.name : typeof parentPage === "string" ? parentPage : "your main page";
    return items.map((item, index) => `<article class="premium-subpage-card" data-subpage-card="${index}">
      <div class="premium-subpage-card-top"><span class="premium-subpage-number">0${index + 1}</span><span class="premium-subpage-status is-${item.status}">${item.status === "published" ? "Published" : "Draft"}</span></div>
      <h3>${escapeHtml(item.name || `Subpage ${index + 1}`)}</h3><p class="premium-subpage-parent-label">Child of ${escapeHtml(parentName)}</p>
      <div class="premium-subpage-actions"><button type="button" class="primary" data-subpage-action="edit" data-index="${index}"${parentAvailable ? "" : " disabled"}>Edit Subpage</button><button type="button" class="outline" data-subpage-action="preview" data-index="${index}">Preview</button><button type="button" class="soft" data-subpage-action="toggle" data-index="${index}"${parentAvailable ? "" : " disabled"}>${item.status === "published" ? "Unpublish" : "Publish"}</button><button type="button" class="danger" data-subpage-action="delete" data-index="${index}"${parentAvailable ? "" : " disabled"}>Delete Subpage</button></div>
    </article>`).join("");
  }
  function renderSubpageEditor(item, index) {
    const hero = item.hero;
    const mediaPreview = hero.mediaKey
      ? hero.mediaType.startsWith("video/")
        ? `<video controls muted playsinline crossorigin="use-credentials" src="${escapeHtml(hero.resolvedMedia || hero.mediaKey)}"></video>`
        : `<img crossorigin="use-credentials" src="${escapeHtml(hero.resolvedMedia || hero.mediaKey)}" alt="${escapeHtml(item.name)} hero">`
      : `<span>No hero media selected</span>`;
    const sections = item.sections.map((section, sectionIndex) => `<fieldset class="premium-subpage-section" data-subpage-section="${sectionIndex}">
      <legend>Content section ${sectionIndex + 1}</legend>
      <label>Heading<input type="text" maxlength="180" data-subpage-field="section.heading" value="${escapeHtml(section.heading)}"></label>
      <label>Paragraph<textarea rows="4" maxlength="5000" data-subpage-field="section.paragraph">${escapeHtml(section.paragraph)}</textarea></label>
      <label>Section image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-subpage-upload="section" data-index="${sectionIndex}"></label>
      ${section.imageKey ? `<img class="premium-subpage-section-image" crossorigin="use-credentials" src="${escapeHtml(section.resolvedImage || section.imageKey)}" alt="${escapeHtml(section.heading)}">` : ""}
      <label>Link text<input type="text" maxlength="100" data-subpage-field="section.linkText" value="${escapeHtml(section.linkText)}"></label>
      <label>Link URL<input type="url" maxlength="1000" data-subpage-field="section.linkUrl" value="${escapeHtml(section.linkUrl)}"></label>
      <button type="button" class="danger" data-subpage-action="remove-section" data-index="${sectionIndex}">Remove section</button>
    </fieldset>`).join("");
    return `<section class="premium-subpage-editor" aria-labelledby="premium-subpage-editor-title">
      <div class="sectionhead"><div><p class="premium-subpage-eyebrow">Managing Subpage 0${index + 1}</p><h2 id="premium-subpage-editor-title">Edit ${escapeHtml(item.name)}</h2></div><button type="button" class="outline" data-subpage-action="close-editor">Back to Manage Subpages</button></div>
      <label>Subpage name<input type="text" maxlength="80" required data-subpage-field="name" value="${escapeHtml(item.name)}"></label>
      <div class="premium-subpage-hero-fields"><label>Hero heading<input type="text" maxlength="180" data-subpage-field="hero.heading" value="${escapeHtml(hero.heading)}"></label><label>Hero paragraph<textarea rows="4" maxlength="3000" data-subpage-field="hero.paragraph">${escapeHtml(hero.paragraph)}</textarea></label></div>
      <label>Hero image or video<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" data-subpage-upload="hero"></label>
      <div class="premium-subpage-media-preview">${mediaPreview}</div>
      <div class="premium-subpage-hero-fields"><label>Hero button text<input type="text" maxlength="80" data-subpage-field="hero.buttonText" value="${escapeHtml(hero.buttonText)}"></label><label>Hero button URL<input type="url" maxlength="1000" data-subpage-field="hero.buttonUrl" value="${escapeHtml(hero.buttonUrl)}"></label></div>
      <div class="sectionhead"><div><h3>Content sections</h3><p class="muted small">These sections belong only to ${escapeHtml(item.name)}.</p></div><button type="button" class="outline" data-subpage-action="add-section" ${item.sections.length >= 20 ? "disabled" : ""}>Add section</button></div>
      <div class="premium-subpage-sections">${sections || `<p class="muted">No content sections yet. Add one to build this subpage.</p>`}</div>
      <div class="premium-subpage-editor-actions"><button type="button" class="primary" data-subpage-action="save" data-index="${index}">Save Changes</button><button type="button" class="outline" data-subpage-action="preview-draft" data-index="${index}">Preview</button><span class="image-status" data-subpage-editor-status role="status" aria-live="polite"></span></div>
    </section>`;
  }
  function renderSubpagePreview(root, item, parentName) {
    const dialog = root.querySelector("[data-subpage-preview]");
    const media = item.hero.mediaKey
      ? item.hero.mediaType.startsWith("video/")
      ? `<video controls muted playsinline crossorigin="use-credentials" src="${escapeHtml(item.hero.resolvedMedia || item.hero.mediaKey)}"></video>`
        : `<img crossorigin="use-credentials" src="${escapeHtml(item.hero.resolvedMedia || item.hero.mediaKey)}" alt="">`
      : "";
    const sections = item.sections.map(section => `<section><div>${section.imageKey ? `<img crossorigin="use-credentials" src="${escapeHtml(section.resolvedImage || section.imageKey)}" alt="">` : ""}</div><div>${section.heading ? `<h2>${escapeHtml(section.heading)}</h2>` : ""}${section.paragraph ? `<p>${escapeHtml(section.paragraph)}</p>` : ""}${section.linkText && safePreviewLink(section.linkUrl) ? `<a href="${escapeHtml(safePreviewLink(section.linkUrl))}">${escapeHtml(section.linkText)}</a>` : ""}</div></section>`).join("");
    const heroButtonUrl = safePreviewLink(item.hero.buttonUrl);
    dialog.querySelector("[data-subpage-preview-content]").innerHTML = `<article class="premium-subpage-preview-page"><header>${media}<div><p class="premium-subpage-preview-parent">${escapeHtml(parentName || "Premium Nonprofit")}</p><h1>${escapeHtml(item.hero.heading || item.name)}</h1>${item.hero.paragraph ? `<p>${escapeHtml(item.hero.paragraph)}</p>` : ""}${item.hero.buttonText && heroButtonUrl ? `<a href="${escapeHtml(heroButtonUrl)}">${escapeHtml(item.hero.buttonText)}</a>` : ""}</div></header>${sections}</article>`;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  function mountSubpages(root, options) {
    const opts = options || {};
    if (!root.ownerDocument.getElementById("nonprofit-premium-dashboard-css")) {
      const stylesheet = root.ownerDocument.createElement("link");
      stylesheet.id = "nonprofit-premium-dashboard-css";
      stylesheet.rel = "stylesheet";
      stylesheet.href = "templates/nonprofit/premium/dashboard.css";
      root.ownerDocument.head.appendChild(stylesheet);
    }
    const state = { parentPage: opts.value?.parentPage || null, items: normalizeSubpages(opts.value?.items) };
    let activeIndex = -1;
    let saving = false;
    const rootId = `premium-subpages-${Math.random().toString(36).slice(2)}`;
    root.innerHTML = `<section class="premium-subpages-dashboard" id="${rootId}">
      <header class="premium-subpages-heading"><span class="premium-subpages-badge">PREMIUM FEATURE</span><h2>Manage Subpages</h2><p>Create and manage additional pages under your main website pages. Published subpages automatically appear in your website navigation, helping visitors explore your programmes and activities.</p>
      <div class="premium-subpages-parent"><span>PARENT PAGE</span><strong data-subpage-parent>${escapeHtml(state.parentPage?.name || "Create a second main page first")}</strong><small>These three Premium subpages belong under this main page.</small></div><p class="premium-subpages-publish-note">Saving keeps each subpage’s current status. Drafts stay hidden from public navigation; choose Publish on each card to make it visible.</p></header>
      <div class="premium-subpage-card-grid" data-subpage-cards>${renderSubpageCards(state.items, state.parentPage)}</div>
      <div data-subpage-editor-root></div><p class="image-status" data-subpage-status role="status" aria-live="polite"></p>
      <dialog class="premium-subpage-preview-dialog" data-subpage-preview><button type="button" class="outline" data-subpage-action="close-preview">Close preview</button><div data-subpage-preview-content></div></dialog>
    </section>`;
    const cards = root.querySelector("[data-subpage-cards]");
    const editorRoot = root.querySelector("[data-subpage-editor-root]");
    const status = root.querySelector("[data-subpage-status]");
    const persist = async (nextItems, successMessage) => {
      if (saving) return false;
      const previous = state.items;
      state.items = normalizeSubpages(nextItems);
      saving = true;
      status.classList.remove("error");
      status.textContent = "Saving subpages to your account…";
      try {
        const result = await opts.onSave({ parentPageId: state.parentPage?.id || "", items: state.items });
        if (result?.parentPage) state.parentPage = result.parentPage;
        state.items = normalizeSubpages(result?.items || state.items);
        status.textContent = successMessage || "Subpages saved.";
        cards.innerHTML = renderSubpageCards(state.items, state.parentPage);
        if (activeIndex >= 0) editorRoot.innerHTML = renderSubpageEditor(state.items[activeIndex], activeIndex);
        return true;
      } catch (cause) {
        state.items = previous;
        status.textContent = cause.message || "Subpages could not be saved.";
        status.classList.add("error");
        cards.innerHTML = renderSubpageCards(state.items, state.parentPage);
        return false;
      } finally { saving = false; }
    };
    function setDraftField(target) {
      const item = state.items[activeIndex];
      if (!item) return;
      const fieldPath = target.dataset.subpageField.split(".");
      let value = item;
      if (fieldPath[0] === "section") {
        const sectionIndex = Number(target.closest("[data-subpage-section]").dataset.subpageSection);
        value = item.sections[sectionIndex];
        fieldPath.shift();
      }
      fieldPath.slice(0, -1).forEach(part => { value = value[part]; });
      value[fieldPath[fieldPath.length - 1]] = target.value;
    }
    async function uploadMedia(input) {
      const file = input.files && input.files[0];
      if (!file) return;
      const kind = input.dataset.subpageUpload;
      const valid = kind === "hero"
        ? ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"]
        : ["image/jpeg", "image/png", "image/webp", "image/gif"];
      const limit = file.type.startsWith("video/") ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
      if (!valid.includes(file.type) || file.size <= 0 || file.size > limit) {
        status.textContent = kind === "hero" ? "Choose an image up to 10 MB or MP4/WebM video up to 50 MB." : "Choose a supported image up to 10 MB.";
        status.classList.add("error");
        input.value = "";
        return;
      }
      try {
        status.classList.remove("error");
        status.textContent = "Uploading media…";
        const uploaded = await opts.onUpload(file);
        const item = state.items[activeIndex];
        if (kind === "hero") {
          item.hero.mediaKey = uploaded.key;
          item.hero.mediaType = file.type;
          item.hero.resolvedMedia = uploaded.url;
        } else {
          const section = item.sections[Number(input.dataset.index)];
          section.imageKey = uploaded.key;
          section.resolvedImage = uploaded.url;
        }
        editorRoot.innerHTML = renderSubpageEditor(item, activeIndex);
        status.textContent = "Media uploaded. Save this subpage to keep the change.";
      } catch (cause) {
        status.textContent = cause.message || "Media upload failed.";
        status.classList.add("error");
      } finally { input.value = ""; }
    }
    root.addEventListener("input", event => {
      if (event.target.matches("[data-subpage-field]")) setDraftField(event.target);
    });
    root.addEventListener("change", event => {
      if (event.target.matches("[data-subpage-upload]")) void uploadMedia(event.target);
    });
    root.addEventListener("click", async event => {
      const button = event.target.closest("[data-subpage-action]");
      if (!button) return;
      const action = button.dataset.subpageAction;
      const index = Number(button.dataset.index);
      if (action === "edit") {
        activeIndex = index;
        editorRoot.innerHTML = renderSubpageEditor(state.items[index], index);
        editorRoot.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (action === "preview" || action === "preview-draft") {
        if (action === "preview-draft") {
          root.querySelectorAll("[data-subpage-field]").forEach(input => setDraftField(input));
        }
        renderSubpagePreview(root, state.items[index], state.parentPage?.name);
      } else if (action === "toggle") {
        const updated = state.items.map(item => ({ ...item }));
        updated[index].status = updated[index].status === "published" ? "draft" : "published";
        await persist(updated, updated[index].status === "published" ? "Subpage published." : "Subpage moved to drafts.");
      } else if (action === "delete") {
        if (!globalThis.confirm(`Delete ${state.items[index].name}? Its content will be cleared and the slot saved as a draft.`)) return;
        const updated = state.items.map(item => ({ ...item }));
        updated[index] = defaultSubpages()[index];
        if (await persist(updated, `Subpage ${index + 1} deleted and saved as a draft.`) && activeIndex === index) {
          activeIndex = -1;
          editorRoot.replaceChildren();
        }
      } else if (action === "close-editor") {
        activeIndex = -1;
        editorRoot.replaceChildren();
      } else if (action === "close-preview") {
        const dialog = root.querySelector("[data-subpage-preview]");
        if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open");
      } else if (action === "add-section") {
        const item = state.items[activeIndex];
        if (!item || item.sections.length >= 20) return;
        item.sections.push({ id: `section-${Date.now()}-${item.sections.length + 1}`, heading: "", paragraph: "", imageKey: "", linkText: "", linkUrl: "" });
        editorRoot.innerHTML = renderSubpageEditor(item, activeIndex);
      } else if (action === "remove-section") {
        const item = state.items[activeIndex];
        if (!item) return;
        item.sections.splice(index, 1);
        editorRoot.innerHTML = renderSubpageEditor(item, activeIndex);
      } else if (action === "save") {
        root.querySelectorAll("[data-subpage-field]").forEach(input => setDraftField(input));
        const item = state.items[index];
        if (!item.name.trim()) {
          status.textContent = "Enter a name for this subpage.";
          status.classList.add("error");
          return;
        }
        status.classList.remove("error");
        await persist(state.items, `${item.name} saved.`);
      }
    });
    return { getState: () => ({ parentPage: state.parentPage, items: normalizeSubpages(state.items) }) };
  }

  return Object.freeze({ getDashboardConfig: () => JSON.parse(JSON.stringify(config)), renderHomepageVideoHero, mountHomepageVideoHero, renderHighlightPage, mountHighlightPage, mountAppHighlightPage, normalizeHighlightPage, defaultSubpages, renderSubpageCards, mountSubpages });
});
