(function () {
  "use strict";

  const PAGE_SIZE = 48;

  const state = {
    books: [],
    filtered: [],
    meta: {},
    renderedCount: 0,
    query: "",
    tag: "",
    lang: "",
    series: "",
    publisher: "",
    sort: "added-desc",
    view: "grid",
    currentModalIndex: -1,
  };

  // Utilidad para normalizar texto (sin tildes ni mayúsculas)
  function normalize(str) {
    return (str || "")
      .toString()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function stripHtml(html) {
    if (!html) return "";
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }

  function escapeHtml(str) {
    return (str || "")
      .toString()
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatStars(rating) {
    if (!rating || rating <= 0) return "";
    const full = Math.round(rating);
    const clamped = Math.max(1, Math.min(5, full));
    return "★".repeat(clamped) + "☆".repeat(5 - clamped);
  }

  function formatSeriesLabel(book) {
    if (!book.series) return "";
    return book.seriesIndex != null ? `${book.series} #${book.seriesIndex}` : book.series;
  }

  // Referencias del DOM
  const els = {
    title: document.getElementById("site-title"),
    subtitle: document.getElementById("site-subtitle"),
    statsBar: document.getElementById("stats-bar"),
    footerUpdated: document.getElementById("footer-updated"),
    themeToggle: document.getElementById("theme-toggle"),
    searchInput: document.getElementById("search-input"),
    clearSearch: document.getElementById("clear-search"),
    filterTag: document.getElementById("filter-tag"),
    filterLang: document.getElementById("filter-lang"),
    filterSeries: document.getElementById("filter-series"),
    filterPublisher: document.getElementById("filter-publisher"),
    sortBy: document.getElementById("sort-by"),
    viewGrid: document.getElementById("view-grid"),
    viewList: document.getElementById("view-list"),
    resultsCount: document.getElementById("results-count"),
    activeChips: document.getElementById("active-chips"),
    container: document.getElementById("catalog-container"),
    emptyState: document.getElementById("empty-state"),
    emptyReset: document.getElementById("empty-reset"),
    loadMoreWrap: document.getElementById("load-more-wrap"),
    loadMoreBtn: document.getElementById("load-more-btn"),
    modal: document.getElementById("book-modal"),
    modalBody: document.getElementById("modal-body"),
    modalClose: document.getElementById("modal-close"),
    modalPrev: document.getElementById("modal-prev"),
    modalNext: document.getElementById("modal-next"),
  };

  async function loadCatalog() {
    if (window.CALIBRE_CATALOG) {
      return window.CALIBRE_CATALOG;
    }
    const res = await fetch("data/books.json");
    if (!res.ok) {
      throw new Error(`Error cargando el catálogo (${res.status})`);
    }
    return res.json();
  }

  function populateSelectCounts(selectEl, defaultLabel, itemsMap) {
    const sorted = Array.from(itemsMap.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "es", { sensitivity: "base" })
    );
    selectEl.innerHTML = `<option value="">${escapeHtml(defaultLabel)}</option>`;
    const frag = document.createDocumentFragment();
    for (const [label, count] of sorted) {
      const opt = document.createElement("option");
      opt.value = label;
      opt.textContent = `${label} (${count})`;
      frag.appendChild(opt);
    }
    selectEl.appendChild(frag);
  }

  function initMetadataAndFilters() {
    const meta = state.meta;
    document.title = `${meta.title || "Mi Biblioteca"} — Catálogo`;
    els.title.textContent = meta.title || "Mi Biblioteca";
    els.subtitle.textContent = meta.subtitle || "Catálogo personal de lectura";
    els.footerUpdated.textContent = meta.generatedAt
      ? `Actualizado: ${meta.generatedAt}`
      : "";

    const stats = [
      `<strong>${meta.totalBooks ?? state.books.length}</strong> libros`,
      `<strong>${meta.totalAuthors ?? 0}</strong> autores`,
      `<strong>${meta.totalTags ?? 0}</strong> etiquetas`,
      `<strong>${meta.totalSeries ?? 0}</strong> series`,
    ];
    if (meta.generatedAt) {
      stats.push(`Última exportación: <strong>${escapeHtml(meta.generatedAt)}</strong>`);
    }
    els.statsBar.innerHTML = stats.map((s) => `<span class="stat-item">${s}</span>`).join("");

    const tagCounts = new Map();
    const langCounts = new Map();
    const seriesCounts = new Map();
    const pubCounts = new Map();

    for (const b of state.books) {
      b._search = normalize(
        [
          b.title,
          b.authors.join(" "),
          b.series,
          b.tags.join(" "),
          b.publisher,
          b.isbn,
          stripHtml(b.comment),
        ].join(" ")
      );
      b._titleSort = normalize(b.sort || b.title);
      b._authorSort = normalize(b.authorSort || b.authors[0] || "");

      for (const t of b.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      for (const l of b.languages) langCounts.set(l, (langCounts.get(l) || 0) + 1);
      if (b.series) seriesCounts.set(b.series, (seriesCounts.get(b.series) || 0) + 1);
      if (b.publisher) pubCounts.set(b.publisher, (pubCounts.get(b.publisher) || 0) + 1);
    }

    populateSelectCounts(els.filterTag, "Todas las etiquetas", tagCounts);
    populateSelectCounts(els.filterLang, "Todos los idiomas", langCounts);
    populateSelectCounts(els.filterSeries, "Todas las series", seriesCounts);
    populateSelectCounts(els.filterPublisher, "Todas las editoriales", pubCounts);
  }

  function applyFilters() {
    const tokens = normalize(state.query).split(/\s+/).filter(Boolean);

    const list = state.books.filter((b) => {
      if (state.tag && !b.tags.includes(state.tag)) return false;
      if (state.lang && !b.languages.includes(state.lang)) return false;
      if (state.series && b.series !== state.series) return false;
      if (state.publisher && b.publisher !== state.publisher) return false;
      if (tokens.length > 0 && !tokens.every((tok) => b._search.includes(tok))) return false;
      return true;
    });

    list.sort((a, b) => {
      switch (state.sort) {
        case "title-asc":
          return a._titleSort.localeCompare(b._titleSort, "es");
        case "author-asc":
          return (
            a._authorSort.localeCompare(b._authorSort, "es") ||
            a._titleSort.localeCompare(b._titleSort, "es")
          );
        case "year-desc":
          return (b.year ?? -1) - (a.year ?? -1) || a._titleSort.localeCompare(b._titleSort, "es");
        case "year-asc":
          return (a.year ?? 9999) - (b.year ?? 9999) || a._titleSort.localeCompare(b._titleSort, "es");
        case "rating-desc":
          return (b.rating ?? -1) - (a.rating ?? -1) || a._titleSort.localeCompare(b._titleSort, "es");
        case "series-asc": {
          const sa = a.series ? normalize(a.series) : "\uffff";
          const sb = b.series ? normalize(b.series) : "\uffff";
          return (
            sa.localeCompare(sb, "es") ||
            (a.seriesIndex ?? 9999) - (b.seriesIndex ?? 9999) ||
            a._titleSort.localeCompare(b._titleSort, "es")
          );
        }
        case "added-desc":
        default:
          return (b.added || "").localeCompare(a.added || "") || b.id - a.id;
      }
    });

    state.filtered = list;
    state.renderedCount = 0;
    els.container.innerHTML = "";

    updateResultsMeta();
    renderNextBatch();
  }

  function updateResultsMeta() {
    const n = state.filtered.length;
    const total = state.books.length;
    els.resultsCount.textContent =
      n === total ? `${total} libros` : `${n} de ${total} libros`;

    const chips = [];
    if (state.query.trim()) {
      chips.push({ label: `Búsqueda: "${state.query.trim()}"`, clear: () => { state.query = ""; els.searchInput.value = ""; els.clearSearch.hidden = true; } });
    }
    if (state.tag) {
      chips.push({ label: `Etiqueta: ${state.tag}`, clear: () => { state.tag = ""; els.filterTag.value = ""; } });
    }
    if (state.lang) {
      chips.push({ label: `Idioma: ${state.lang}`, clear: () => { state.lang = ""; els.filterLang.value = ""; } });
    }
    if (state.series) {
      chips.push({ label: `Serie: ${state.series}`, clear: () => { state.series = ""; els.filterSeries.value = ""; } });
    }
    if (state.publisher) {
      chips.push({ label: `Editorial: ${state.publisher}`, clear: () => { state.publisher = ""; els.filterPublisher.value = ""; } });
    }

    els.activeChips.innerHTML = "";
    for (const c of chips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = `${c.label} ×`;
      btn.addEventListener("click", () => {
        c.clear();
        applyFilters();
      });
      els.activeChips.appendChild(btn);
    }

    if (chips.length > 1) {
      const resetAll = document.createElement("button");
      resetAll.type = "button";
      resetAll.className = "chip chip-reset";
      resetAll.textContent = "Limpiar filtros";
      resetAll.addEventListener("click", resetFilters);
      els.activeChips.appendChild(resetAll);
    }
  }

  function resetFilters() {
    state.query = "";
    state.tag = "";
    state.lang = "";
    state.series = "";
    state.publisher = "";
    els.searchInput.value = "";
    els.clearSearch.hidden = true;
    els.filterTag.value = "";
    els.filterLang.value = "";
    els.filterSeries.value = "";
    els.filterPublisher.value = "";
    applyFilters();
  }

  function buildFallbackHtml(book) {
    return `
      <div class="cover-fallback" aria-hidden="true">
        <div class="cover-fallback-title">${escapeHtml(book.title)}</div>
        <div class="cover-fallback-author">${escapeHtml(book.authors.join(", "))}</div>
      </div>
    `;
  }

  function createGridCard(book, idx) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "book-card";
    const seriesLabel = formatSeriesLabel(book);
    const stars = formatStars(book.rating);
    const authorText = book.authors.join(", ");

    btn.innerHTML = `
      <div class="cover-frame">
        ${book.cover
          ? `<img src="${escapeHtml(book.cover)}" alt="Portada de ${escapeHtml(book.title)}" loading="lazy" decoding="async" />`
          : buildFallbackHtml(book)}
        ${seriesLabel ? `<span class="series-badge">${escapeHtml(seriesLabel)}</span>` : ""}
      </div>
      <div class="card-body">
        <h2 class="card-title">${escapeHtml(book.title)}</h2>
        <p class="card-author">${escapeHtml(authorText)}</p>
        <div class="card-foot">
          <span>${book.year || ""}</span>
          ${stars ? `<span class="stars" title="${book.rating}/5">${stars}</span>` : ""}
        </div>
      </div>
    `;

    btn.addEventListener("click", () => openModal(idx));
    return btn;
  }

  function createListRow(book, idx) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "list-row";
    const seriesLabel = formatSeriesLabel(book);
    const authorText = book.authors.join(", ");

    btn.innerHTML = `
      <div class="list-thumb">
        ${book.cover
          ? `<img src="${escapeHtml(book.cover)}" alt="" loading="lazy" decoding="async" />`
          : ""}
      </div>
      <div>
        <div class="list-title">${escapeHtml(book.title)}</div>
        <div class="list-sub">${escapeHtml(seriesLabel || book.publisher || book.tags.slice(0, 3).join(" · "))}</div>
      </div>
      <div class="list-author">${escapeHtml(authorText)}</div>
      <div class="list-lang">${escapeHtml(book.languages[0] || "")}</div>
      <div class="list-year">${book.year || (book.rating ? formatStars(book.rating) : "")}</div>
    `;

    btn.addEventListener("click", () => openModal(idx));
    return btn;
  }

  function renderNextBatch() {
    els.container.className = state.view === "grid" ? "catalog-grid" : "catalog-list";

    if (state.filtered.length === 0) {
      els.emptyState.hidden = false;
      els.loadMoreWrap.hidden = true;
      return;
    }

    els.emptyState.hidden = true;
    const end = Math.min(state.renderedCount + PAGE_SIZE, state.filtered.length);
    const frag = document.createDocumentFragment();
    for (let i = state.renderedCount; i < end; i++) {
      const book = state.filtered[i];
      frag.appendChild(state.view === "grid" ? createGridCard(book, i) : createListRow(book, i));
    }
    els.container.appendChild(frag);
    state.renderedCount = end;

    const remaining = state.filtered.length - state.renderedCount;
    els.loadMoreWrap.hidden = remaining <= 0;
    if (remaining > 0) {
      els.loadMoreBtn.textContent = `Mostrar más libros (${remaining} restantes)`;
    }
  }

  function setView(view) {
    if (state.view === view) return;
    state.view = view;
    els.viewGrid.classList.toggle("is-active", view === "grid");
    els.viewGrid.setAttribute("aria-pressed", String(view === "grid"));
    els.viewList.classList.toggle("is-active", view === "list");
    els.viewList.setAttribute("aria-pressed", String(view === "list"));
    try {
      localStorage.setItem("catalog-view", view);
    } catch (e) {}
    state.renderedCount = 0;
    els.container.innerHTML = "";
    renderNextBatch();
  }

  function openModal(index) {
    if (index < 0 || index >= state.filtered.length) return;
    state.currentModalIndex = index;
    const book = state.filtered[index];

    const authorsHtml = book.authors
      .map(
        (a) =>
          `<button type="button" class="inline-link-btn" data-filter-query="${escapeHtml(a)}">${escapeHtml(a)}</button>`
      )
      .join(", ");

    const seriesLabel = formatSeriesLabel(book);
    const metaItems = [];
    if (seriesLabel) {
      metaItems.push(
        `<div><span class="meta-label">Serie</span><button type="button" class="inline-link-btn" data-filter-series="${escapeHtml(book.series)}">${escapeHtml(seriesLabel)}</button></div>`
      );
    }
    if (book.publisher) {
      metaItems.push(
        `<div><span class="meta-label">Editorial</span><button type="button" class="inline-link-btn" data-filter-publisher="${escapeHtml(book.publisher)}">${escapeHtml(book.publisher)}</button></div>`
      );
    }
    if (book.year) {
      metaItems.push(`<div><span class="meta-label">Año</span>${book.year}</div>`);
    }
    if (book.languages.length > 0) {
      metaItems.push(`<div><span class="meta-label">Idioma</span>${escapeHtml(book.languages.join(", "))}</div>`);
    }
    if (book.isbn) {
      metaItems.push(
        `<div><span class="meta-label">ISBN</span><span class="isbn-row"><span>${escapeHtml(book.isbn)}</span><button type="button" class="copy-btn" data-copy="${escapeHtml(book.isbn)}">Copiar</button></span></div>`
      );
    }
    if (book.formats && book.formats.length > 0) {
      metaItems.push(
        `<div><span class="meta-label">En biblioteca</span>${book.formats
          .map((f) => `<span class="fmt-pill">${escapeHtml(f)}</span>`)
          .join("")}</div>`
      );
    }

    const tagsHtml = book.tags.length
      ? `<div class="tag-list">${book.tags
          .map(
            (t) =>
              `<button type="button" class="tag-pill" data-filter-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`
          )
          .join("")}</div>`
      : "";

    const searchQuery = encodeURIComponent(`${book.title} ${book.authors[0] || ""}`.trim());
    const openLibUrl = book.isbn
      ? `https://openlibrary.org/isbn/${encodeURIComponent(book.isbn)}`
      : `https://openlibrary.org/search?q=${searchQuery}`;
    const goodreadsUrl = `https://www.goodreads.com/search?q=${encodeURIComponent(book.isbn || `${book.title} ${book.authors[0] || ""}`)}`;

    els.modalBody.innerHTML = `
      <div class="modal-cover">
        ${book.cover
          ? `<img src="${escapeHtml(book.cover)}" alt="Portada de ${escapeHtml(book.title)}" />`
          : buildFallbackHtml(book)}
      </div>
      <div class="modal-info">
        <h2 id="modal-title" class="modal-title">${escapeHtml(book.title)}</h2>
        <p class="modal-authors">${authorsHtml}</p>
        ${book.rating ? `<div class="modal-rating"><span class="stars">${formatStars(book.rating)}</span><span>${book.rating} / 5</span></div>` : ""}
        ${metaItems.length ? `<div class="meta-grid">${metaItems.join("")}</div>` : ""}
        ${tagsHtml}
        ${book.comment ? `<div class="modal-synopsis">${book.comment}</div>` : `<p class="subtitle">Sin sinopsis registrada.</p>`}
        <div class="modal-ext-links">
          <a class="ext-link" href="${openLibUrl}" target="_blank" rel="noopener noreferrer">Open Library ↗</a>
          <a class="ext-link" href="${goodreadsUrl}" target="_blank" rel="noopener noreferrer">Goodreads ↗</a>
        </div>
      </div>
    `;

    // Acciones interactivas dentro del modal
    els.modalBody.querySelectorAll("[data-filter-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tag = btn.dataset.filterTag;
        els.filterTag.value = state.tag;
        closeModal();
        applyFilters();
      });
    });
    els.modalBody.querySelectorAll("[data-filter-series]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.series = btn.dataset.filterSeries;
        els.filterSeries.value = state.series;
        closeModal();
        applyFilters();
      });
    });
    els.modalBody.querySelectorAll("[data-filter-publisher]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.publisher = btn.dataset.filterPublisher;
        els.filterPublisher.value = state.publisher;
        closeModal();
        applyFilters();
      });
    });
    els.modalBody.querySelectorAll("[data-filter-query]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.query = btn.dataset.filterQuery;
        els.searchInput.value = state.query;
        els.clearSearch.hidden = false;
        closeModal();
        applyFilters();
      });
    });
    els.modalBody.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          btn.textContent = "Copiado";
          setTimeout(() => { btn.textContent = "Copiar"; }, 1400);
        } catch (e) {
          btn.textContent = "Error";
        }
      });
    });

    els.modalPrev.disabled = index <= 0;
    els.modalNext.disabled = index >= state.filtered.length - 1;
    els.modal.hidden = false;
    document.body.style.overflow = "hidden";
    els.modal.querySelector(".modal-panel").scrollTop = 0;
  }

  function closeModal() {
    els.modal.hidden = true;
    document.body.style.overflow = "";
    state.currentModalIndex = -1;
  }

  function bindEvents() {
    let searchTimer = null;
    els.searchInput.addEventListener("input", () => {
      state.query = els.searchInput.value;
      els.clearSearch.hidden = !state.query;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applyFilters, 120);
    });

    els.clearSearch.addEventListener("click", () => {
      state.query = "";
      els.searchInput.value = "";
      els.clearSearch.hidden = true;
      els.searchInput.focus();
      applyFilters();
    });

    els.filterTag.addEventListener("change", () => { state.tag = els.filterTag.value; applyFilters(); });
    els.filterLang.addEventListener("change", () => { state.lang = els.filterLang.value; applyFilters(); });
    els.filterSeries.addEventListener("change", () => { state.series = els.filterSeries.value; applyFilters(); });
    els.filterPublisher.addEventListener("change", () => { state.publisher = els.filterPublisher.value; applyFilters(); });
    els.sortBy.addEventListener("change", () => { state.sort = els.sortBy.value; applyFilters(); });

    els.viewGrid.addEventListener("click", () => setView("grid"));
    els.viewList.addEventListener("click", () => setView("list"));
    els.emptyReset.addEventListener("click", resetFilters);
    els.loadMoreBtn.addEventListener("click", renderNextBatch);

    els.themeToggle.addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const next = isDark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("catalog-theme", next);
      } catch (e) {}
    });

    els.modalClose.addEventListener("click", closeModal);
    els.modal.addEventListener("click", (e) => {
      if (e.target === els.modal) closeModal();
    });
    els.modalPrev.addEventListener("click", () => openModal(state.currentModalIndex - 1));
    els.modalNext.addEventListener("click", () => openModal(state.currentModalIndex + 1));

    document.addEventListener("keydown", (e) => {
      if (els.modal.hidden) return;
      if (e.key === "Escape") closeModal();
      else if (e.key === "ArrowLeft" && state.currentModalIndex > 0) openModal(state.currentModalIndex - 1);
      else if (e.key === "ArrowRight" && state.currentModalIndex < state.filtered.length - 1) openModal(state.currentModalIndex + 1);
    });
  }

  async function init() {
    try {
      const savedView = localStorage.getItem("catalog-view");
      if (savedView === "list" || savedView === "grid") {
        state.view = savedView;
        els.viewGrid.classList.toggle("is-active", savedView === "grid");
        els.viewGrid.setAttribute("aria-pressed", String(savedView === "grid"));
        els.viewList.classList.toggle("is-active", savedView === "list");
        els.viewList.setAttribute("aria-pressed", String(savedView === "list"));
      }
    } catch (e) {}

    bindEvents();

    try {
      const data = await loadCatalog();
      state.meta = data.meta || {};
      state.books = Array.isArray(data.books) ? data.books : [];
      initMetadataAndFilters();
      applyFilters();
    } catch (err) {
      els.resultsCount.textContent = "Error al cargar el catálogo";
      els.container.innerHTML = `<p style="color: var(--accent)">${escapeHtml(err.message)}</p>`;
    }
  }

  init();
})();
