(function (global) {
  "use strict";

  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const slug = value => String(value || "story").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "story";
  const safeImage = value => /^(https?:\/\/|blob:|\/|assets\/[a-z0-9_./-]+|data:image\/)/i.test(String(value || "")) ? String(value) : "";
  const sorted = stories => [...(Array.isArray(stories) ? stories : [])].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  const dateLabel = value => {
    const date = new Date(`${value || ""}T12:00:00`);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
  };
  const meta = story => [dateLabel(story.date), story.category, story.author].filter(Boolean).map(esc).join(" <span aria-hidden=\"true\">·</span> ");

  function renderCarousel(stories) {
    const items = sorted(stories);
    if (!items.length) return '<section class="auvd-section" id="community-updates"><div class="auvd-heading-row"><h2 class="auvd-title"><span>Community</span><em>Updates &amp; Stories:</em></h2><a class="auvd-view-all" href="#all-stories">View All <span aria-hidden="true"></span></a></div><p class="auvd-empty">There are no community stories yet.</p></section>';
    const cards = items.map(story => `<article class="auvd-card"><a class="auvd-image-link" href="#community-story-${slug(story.id)}" aria-label="Read ${esc(story.title)}"><img class="auvd-image" src="${esc(safeImage(story.image) || "assets/community/community-default.svg")}" alt="${esc(story.imageAlt || story.title)}" loading="lazy"></a><h3 class="auvd-card-title">${esc(story.title)}</h3><p class="auvd-meta">${meta(story)}</p><p class="auvd-excerpt">${esc(story.excerpt || "")}</p><a class="auvd-read-more" href="#community-story-${slug(story.id)}">Read more <span aria-hidden="true"></span></a></article>`).join("");
    return `<section class="auvd-section" id="community-updates"><div class="auvd-heading-row"><h2 class="auvd-title"><span>Community</span><em>Updates &amp; Stories:</em></h2><a class="auvd-view-all" href="#all-stories">View All <span aria-hidden="true"></span></a></div><div class="auvd-controls"><div class="auvd-progress" role="progressbar" aria-label="Carousel position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="auvd-progress-fill"></span></div><div class="auvd-arrows"><button class="auvd-arrow auvd-prev" type="button" aria-label="Previous stories"></button><button class="auvd-arrow auvd-next" type="button" aria-label="Next stories"></button></div></div><div class="auvd-viewport"><div class="auvd-track">${cards}</div></div></section>`;
  }

  function renderArchive(stories) {
    const items = sorted(stories);
    if (!items.length) return '<section class="auvd-archive" id="all-stories"><h2 class="auvd-archive-title">All community stories</h2><p class="auvd-empty">There are no community stories yet.</p></section>';
    return `<section class="auvd-archive" id="all-stories"><h2 class="auvd-archive-title">All community stories</h2><div class="auvd-archive-list">${items.map(story => `<article class="auvd-archive-story" id="community-story-${slug(story.id)}"><img class="auvd-archive-image" src="${esc(safeImage(story.image) || "assets/community/community-default.svg")}" alt="${esc(story.imageAlt || story.title)}" loading="lazy"><div><p class="auvd-meta">${meta(story)}</p><h3>${esc(story.title)}</h3><p>${esc(story.body || story.excerpt || "")}</p></div></article>`).join("")}</div></section>`;
  }

  function renderManager(stories) {
    const items = sorted(stories);
    const rows = items.length ? items.map(story => `<article class="auvd-manager-story"><div><strong>${esc(story.title)}</strong><p>${meta(story)} <span class="auvd-status ${story.published === false ? "is-draft" : "is-published"}">${story.published === false ? "Draft" : "Published"}</span></p></div><div class="auvd-manager-actions"><button class="auvd-button auvd-edit" type="button" data-story-id="${esc(story.id)}">Edit</button><button class="auvd-button auvd-delete" type="button" data-story-id="${esc(story.id)}">Delete</button></div></article>`).join("") : '<p class="auvd-empty">There are no stories yet. Add the first community update below.</p>';
    return `<div class="auvd-manager" id="community-stories-manager"><div class="auvd-manager-list"><h2>Community stories</h2>${rows}</div><form class="auvd-form"><h2 class="auvd-form-title">Add a story</h2><input type="hidden" name="id"><input type="hidden" name="image"><label>Title<input name="title" required maxlength="140"></label><div class="auvd-form-row"><label>Date<input name="date" type="date" required></label><label>Category<input name="category" required maxlength="50"></label></div><div class="auvd-form-row"><label>Author<input name="author" required maxlength="80"></label><label class="auvd-image-upload">Choose a story image from this device<input name="imageFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"><small>Choose a photo from your computer or phone. JPG, PNG, WebP, or GIF, up to 10 MB.</small></label></div><div class="auvd-live-preview" data-story-preview aria-live="polite"><span>Story preview appears here as you edit.</span></div><label>Short excerpt<textarea name="excerpt" rows="3" maxlength="240" required></textarea></label><label>Full story<textarea name="body" rows="6" required></textarea></label><label class="auvd-publish-toggle"><input name="published" type="checkbox" checked> Publish this story on the Premium website</label><div class="auvd-form-actions"><button class="auvd-save" type="submit">Save story</button><button class="auvd-button auvd-cancel" type="reset">Clear form</button></div><p class="auvd-manager-status" role="status" aria-live="polite"></p></form></div>`;
  }

  function mountCarousel(root) {
    root.querySelectorAll(".auvd-section").forEach(section => {
      const viewport = section.querySelector(".auvd-viewport"), track = section.querySelector(".auvd-track");
      if (!viewport || !track) return;
      const progress = section.querySelector(".auvd-progress"), fill = section.querySelector(".auvd-progress-fill");
      const update = () => {
        const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth), value = max ? Math.round(viewport.scrollLeft / max * 100) : 100;
        if (fill) fill.style.width = `${value}%`;
        if (progress) progress.setAttribute("aria-valuenow", String(value));
      };
      section.querySelector(".auvd-prev")?.addEventListener("click", () => viewport.scrollBy({ left: -viewport.clientWidth * .8, behavior: "smooth" }));
      section.querySelector(".auvd-next")?.addEventListener("click", () => viewport.scrollBy({ left: viewport.clientWidth * .8, behavior: "smooth" }));
      viewport.addEventListener("scroll", update, { passive: true });
      global.addEventListener("resize", update);
      update();
    });
  }

  function mountManager(root, initialStories, onChange, options) {
    const opts = options || {};
    let stories = sorted(initialStories);
    const form = root.querySelector(".auvd-form");
    const setField = (name, value) => { const field = form.elements.namedItem(name); if (field) field.value = value || ""; };
    const preview = root.querySelector("[data-story-preview]");
    let imageDraftUrl = "";
    let activeStory = null;
    const renderDraftPreview = () => {
      if (!preview) return;
      const imageUrl = imageDraftUrl || safeImage(form.elements.image.value) || activeStory && activeStory.imagePreview || "";
      const title = form.elements.title.value.trim() || "Your story title";
      const excerpt = form.elements.excerpt.value.trim() || "A short story description will appear here.";
      preview.innerHTML = `${imageUrl ? `<img src="${esc(imageUrl)}" alt="Story image preview">` : ""}<div><strong>${esc(title)}</strong><p>${esc(excerpt)}</p><small>${form.elements.published.checked ? "Published on save" : "Saved as a draft"}</small></div>`;
    };
    const clearForm = () => { if (imageDraftUrl) URL.revokeObjectURL(imageDraftUrl); form.reset(); form.elements.id.value = ""; imageDraftUrl = ""; activeStory = null; form.querySelector(".auvd-form-title").textContent = "Add a story"; form.querySelector('[type="submit"]').textContent = "Save story"; renderDraftPreview(); };
    form.elements.imageFile.addEventListener("change", () => {
      const file = form.elements.imageFile.files && form.elements.imageFile.files[0];
      if (!file) return;
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
        form.elements.imageFile.value = "";
        form.querySelector(".auvd-manager-status").textContent = "Choose a JPEG, PNG, WebP, or GIF image up to 10 MB.";
        return;
      }
      if (imageDraftUrl) URL.revokeObjectURL(imageDraftUrl);
      imageDraftUrl = URL.createObjectURL(file);
      form.elements.image.value = "";
      renderDraftPreview();
    });
    form.addEventListener("input", renderDraftPreview);
    form.addEventListener("change", renderDraftPreview);
    root.addEventListener("submit", async event => {
      if (event.target !== form) return;
      event.preventDefault();
      const status = form.querySelector(".auvd-manager-status"), submit = form.querySelector('[type="submit"]');
      const data = new FormData(form), id = String(data.get("id") || slug(data.get("title")) + "-" + Date.now());
      const imageFile = form.elements.imageFile.files && form.elements.imageFile.files[0];
      const previous = stories.find(item => item.id === id);
      let uploadedImage = "";
      let persisted = false;
      submit.disabled = true;
      try {
        let image = safeImage(data.get("image")) || (previous && previous.image) || "";
        if (imageFile) {
          if (typeof opts.onUpload !== "function") throw new Error("Story image uploads are unavailable.");
          const uploaded = await opts.onUpload(imageFile);
          image = safeImage(uploaded && (uploaded.key || uploaded.url));
          uploadedImage = image;
        }
        const story = { id, title: String(data.get("title")).trim(), date: String(data.get("date")), category: String(data.get("category")).trim(), author: String(data.get("author")).trim(), image, excerpt: String(data.get("excerpt")).trim(), body: String(data.get("body")).trim(), published: form.elements.published.checked };
        if (!story.title || !story.date || !story.category || !story.author || !story.image || !story.excerpt || !story.body) throw new Error("Complete the story details and add an image URL or upload an image.");
        const found = stories.some(item => item.id === id);
        const next = sorted(found ? stories.map(item => item.id === id ? story : item) : [story, ...stories]);
        submit.disabled = true;
        status.textContent = "Saving story";
        await onChange(next);
        stories = next;
        persisted = true;
        status.textContent = "Story saved.";
        clearForm();
        if (previous && previous.image && previous.image !== image && opts.onDeleteImage) Promise.resolve(opts.onDeleteImage(previous.image)).catch(() => {});
      } catch (cause) {
        if (!persisted && uploadedImage && opts.onDeleteImage) await Promise.resolve(opts.onDeleteImage(uploadedImage)).catch(() => {});
        status.textContent = cause.message || "The story could not be saved.";
      } finally { submit.disabled = false; }
    });
    root.addEventListener("click", event => {
      const edit = event.target.closest(".auvd-edit"), remove = event.target.closest(".auvd-delete");
      if (edit) {
        const story = stories.find(item => item.id === edit.dataset.storyId); if (!story) return;
        activeStory = story;
        ["id", "title", "date", "category", "author", "image", "excerpt", "body"].forEach(key => setField(key, story[key]));
        form.elements.published.checked = story.published !== false;
        form.elements.imageFile.value = "";
        if (imageDraftUrl) URL.revokeObjectURL(imageDraftUrl);
        imageDraftUrl = "";
        renderDraftPreview();
        form.querySelector(".auvd-form-title").textContent = "Edit story"; form.querySelector('[type="submit"]').textContent = "Update story"; form.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (remove && global.confirm("Delete this story?")) {
        const removed = stories.find(item => item.id === remove.dataset.storyId);
        const next = stories.filter(item => item.id !== remove.dataset.storyId);
        Promise.resolve(onChange(next)).then(() => {
          stories = next;
          if (removed && removed.image && opts.onDeleteImage) return opts.onDeleteImage(removed.image);
        }).catch(cause => { root.querySelector(".auvd-manager-status").textContent = cause.message || "The story could not be deleted."; });
      }
    });
    form.addEventListener("reset", () => { form.elements.id.value = ""; if (imageDraftUrl) URL.revokeObjectURL(imageDraftUrl); imageDraftUrl = ""; activeStory = null; form.querySelector(".auvd-form-title").textContent = "Add a story"; form.querySelector('[type="submit"]').textContent = "Save story"; setTimeout(renderDraftPreview, 0); });
    renderDraftPreview();
  }

  global.CommunityUpdates = { renderCarousel, renderArchive, renderManager, mountCarousel, mountManager, sortStories: sorted };
})(window);
