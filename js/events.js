(function () {
  "use strict";

  var DEFAULT_CATEGORY = "All";
  var MONTH_INDEX = {
    january: 1, jan: 1,
    february: 2, feb: 2,
    march: 3, mar: 3,
    april: 4, apr: 4,
    may: 5,
    june: 6, jun: 6,
    july: 7, jul: 7,
    august: 8, aug: 8,
    september: 9, sep: 9, sept: 9,
    october: 10, oct: 10,
    november: 11, nov: 11,
    december: 12, dec: 12
  };

  function getEventSortParts(ev) {
    var year = typeof ev.year === "number" ? ev.year : parseInt(ev.year, 10);
    var month = typeof ev.month === "number" ? ev.month : parseInt(ev.month, 10);

    if (typeof ev.sortDate === "string") {
      var isoMatch = ev.sortDate.match(/^(\d{4})-(\d{1,2})/);
      if (isoMatch) {
        if (isNaN(year)) year = parseInt(isoMatch[1], 10);
        if (isNaN(month)) month = parseInt(isoMatch[2], 10);
      }
    }

    if ((isNaN(year) || isNaN(month)) && typeof ev.dateDisplay === "string") {
      var tokens = ev.dateDisplay.trim().toLowerCase().split(/\s+/);
      for (var i = 0; i < tokens.length; i += 1) {
        if (isNaN(month) && Object.prototype.hasOwnProperty.call(MONTH_INDEX, tokens[i])) {
          month = MONTH_INDEX[tokens[i]];
        }
        if (isNaN(year) && /^\d{4}$/.test(tokens[i])) {
          year = parseInt(tokens[i], 10);
        }
      }
    }

    return {
      year: isNaN(year) ? 9999 : year,
      month: !isNaN(month) && month >= 1 && month <= 12 ? month : 99
    };
  }

  function sortEventsChronologically(list) {
    return list
      .map(function (ev, idx) {
        return { ev: ev, idx: idx, key: getEventSortParts(ev) };
      })
      .sort(function (a, b) {
        if (a.key.year !== b.key.year) {
          return a.key.year - b.key.year;
        }
        if (a.key.month !== b.key.month) {
          return a.key.month - b.key.month;
        }
        return a.idx - b.idx;
      })
      .map(function (entry) {
        return entry.ev;
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var data = window.SCHOOL_DATA || {};
    var rawEvents = Array.isArray(data.events) ? data.events : [];
    var events = sortEventsChronologically(rawEvents);
    var configuredCategories = Array.isArray(data.eventCategories)
      ? data.eventCategories
      : [DEFAULT_CATEGORY, "Co-Curricular Activities", "Awareness Programs"];
    var categoryLabels = data.eventCategoryLabels || {};
    var UI = window.SCHOOL_UI;
    if (!UI) {
      return;
    }

    var filterBar = document.getElementById("events-filter-bar");
    var grid = document.getElementById("events-grid");
    var statusEl = document.getElementById("events-status");

    var modal = document.getElementById("event-lightbox");
    var modalTitle = document.getElementById("lightbox-title");
    var modalImg = document.getElementById("lightbox-image");
    var modalCaption = document.getElementById("lightbox-caption");
    var modalCounter = document.getElementById("lightbox-counter");
    var closeBtn = document.getElementById("lightbox-close");
    var prevBtn = document.getElementById("lightbox-prev");
    var nextBtn = document.getElementById("lightbox-next");

    var activeCategory = DEFAULT_CATEGORY;
    var activeEvent = null;
    var activePhotoIndex = 0;
    var lastTrigger = null;

    function getCategoryLabel(category) {
      var lang = typeof UI.getLanguage === "function" ? UI.getLanguage() : "en";
      var labelEntry = categoryLabels[category];
      if (labelEntry && labelEntry[lang]) {
        return labelEntry[lang];
      }
      if (lang === "kn") {
        for (var i = 0; i < events.length; i += 1) {
          if (events[i].category === category && events[i].categoryKn) {
            return events[i].categoryKn;
          }
        }
      }
      return category;
    }

    function buildCategoryList() {
      var categories = [];

      function addCategory(name) {
        if (typeof name !== "string") {
          return;
        }
        var trimmed = name.trim();
        if (trimmed && categories.indexOf(trimmed) === -1) {
          categories.push(trimmed);
        }
      }

      addCategory(DEFAULT_CATEGORY);
      configuredCategories.forEach(addCategory);
      events.forEach(function (ev) {
        addCategory(ev.category);
      });
      return categories;
    }

    function getFilteredEvents() {
      if (activeCategory === DEFAULT_CATEGORY) {
        return sortEventsChronologically(events);
      }
      return sortEventsChronologically(events.filter(function (ev) {
        return ev.category === activeCategory;
      }));
    }

    function syncFilterButtons() {
      if (!filterBar) {
        return;
      }
      var children = filterBar.children;
      for (var i = 0; i < children.length; i += 1) {
        var btn = children[i];
        var isActive = btn.getAttribute("data-category") === activeCategory;
        btn.setAttribute("aria-pressed", String(isActive));
      }
    }

    function updateLightboxPhoto() {
      if (!activeEvent || !Array.isArray(activeEvent.photos) || activeEvent.photos.length === 0) {
        return;
      }
      var lang = typeof UI.getLanguage === "function" ? UI.getLanguage() : "en";
      var photos = activeEvent.photos;
      var photo = photos[activePhotoIndex];
      var localizedTitle = UI.pick(activeEvent, "title", "titleKn");
      modalTitle.textContent = localizedTitle;
      modalImg.setAttribute("data-fallback-applied", "0");
      modalImg.setAttribute("src", UI.isSafeAssetPath(photo.src) ? photo.src : UI.FALLBACK_IMAGE);
      modalImg.setAttribute("alt", UI.pick(photo, "alt", "altKn") || localizedTitle);
      modalCaption.textContent = UI.pick(photo, "caption", "captionKn");
      modalCounter.textContent = lang === "kn"
        ? "ಫೋಟೋ " + (activePhotoIndex + 1) + " / " + photos.length
        : "Photo " + (activePhotoIndex + 1) + " of " + photos.length;

      var hasMultiple = photos.length > 1;
      prevBtn.disabled = !hasMultiple;
      nextBtn.disabled = !hasMultiple;
    }

    function openLightbox(ev, triggerEl) {
      activeEvent = ev;
      activePhotoIndex = 0;
      lastTrigger = triggerEl || null;
      updateLightboxPhoto();
      modal.hidden = false;
      document.body.classList.add("modal-open");
      closeBtn.focus();
    }

    function closeLightbox() {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      activeEvent = null;
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    }

    function selectCategory(category) {
      if (category === activeCategory) {
        return;
      }
      activeCategory = category;
      syncFilterButtons();
      renderGrid();
    }

    function renderFilters() {
      if (!filterBar) {
        return;
      }
      UI.clearNode(filterBar);

      buildCategoryList().forEach(function (category) {
        var btn = UI.el("button", "filter-chip", getCategoryLabel(category));
        btn.setAttribute("type", "button");
        btn.setAttribute("data-category", category);
        btn.setAttribute("aria-pressed", String(category === activeCategory));
        btn.addEventListener("click", function () {
          selectCategory(category);
        });
        filterBar.appendChild(btn);
      });
    }

    function renderEmptyState() {
      var lang = typeof UI.getLanguage === "function" ? UI.getLanguage() : "en";
      var emptyBox = UI.el("div", "events-empty");
      emptyBox.appendChild(UI.el(
        "p",
        "events-empty-title",
        lang === "kn" ? "ಈ ವಿಭಾಗದಲ್ಲಿ ಯಾವುದೇ ಕಾರ್ಯಕ್ರಮಗಳು ಕಂಡುಬಂದಿಲ್ಲ." : "No events found in this category."
      ));
      var catLabel = getCategoryLabel(activeCategory);
      var hint = lang === "kn"
        ? (activeCategory === DEFAULT_CATEGORY
          ? "ಶಾಲಾ ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಭಾವಚಿತ್ರಗಳಿಗಾಗಿ ದಯವಿಟ್ಟು ಶೀಘ್ರದಲ್ಲೇ ಮತ್ತೆ ಭೇಟಿ ನೀಡಿ."
          : "ಪ್ರಸ್ತುತ \"" + catLabel + "\" ವಿಭಾಗದಲ್ಲಿ ಯಾವುದೇ ಕಾರ್ಯಕ್ರಮಗಳಿಲ್ಲ. ದಯವಿಟ್ಟು ಬೇರೆ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.")
        : (activeCategory === DEFAULT_CATEGORY
          ? "Please check back soon for upcoming school events and photographs."
          : "There are currently no events listed under \"" + catLabel + "\". Try selecting another category.");
      emptyBox.appendChild(UI.el("p", "events-empty-text", hint));
      grid.appendChild(emptyBox);
    }

    function renderGrid() {
      if (!grid) {
        return;
      }
      UI.clearNode(grid);

      var lang = typeof UI.getLanguage === "function" ? UI.getLanguage() : "en";
      var visibleEvents = getFilteredEvents();

      if (statusEl) {
        if (lang === "kn") {
          statusEl.textContent = visibleEvents.length + " ಕಾರ್ಯಕ್ರಮಗಳು ಪ್ರದರ್ಶನಗೊಳ್ಳುತ್ತಿವೆ.";
        } else {
          var countLabel = visibleEvents.length + (visibleEvents.length === 1 ? " event" : " events");
          statusEl.textContent = activeCategory === DEFAULT_CATEGORY
            ? "Showing " + countLabel + "."
            : "Showing " + countLabel + " in " + activeCategory + ".";
        }
      }

      if (visibleEvents.length === 0) {
        renderEmptyState();
        return;
      }

      visibleEvents.forEach(function (ev, idx) {
        var card = UI.el("article", "event-card reveal-item reveal-delay-" + (idx % 3));
        var localizedTitle = UI.pick(ev, "title", "titleKn");
        var media = UI.el("div", "event-media");
        var mediaBtn = UI.el("button", "event-media-btn");
        mediaBtn.setAttribute("type", "button");
        mediaBtn.setAttribute(
          "aria-label",
          UI.t("events.openPhotos", "Open Photos") + ": " + localizedTitle
        );

        var img = UI.el("img");
        img.setAttribute("loading", "lazy");
        img.setAttribute("decoding", "async");
        img.setAttribute("width", "800");
        img.setAttribute("height", "550");
        img.setAttribute("src", UI.isSafeAssetPath(ev.coverImage) ? ev.coverImage : UI.FALLBACK_IMAGE);
        img.setAttribute("alt", UI.pick(ev, "coverAlt", "coverAltKn") || localizedTitle);
        UI.attachImageFallback(img);

        mediaBtn.appendChild(img);
        mediaBtn.addEventListener("click", function () {
          openLightbox(ev, mediaBtn);
        });
        media.appendChild(mediaBtn);

        var body = UI.el("div", "event-body");
        body.appendChild(UI.el("span", "event-date", UI.pick(ev, "dateDisplay", "dateDisplayKn") || getCategoryLabel(ev.category)));
        body.appendChild(UI.el("h2", "event-title", localizedTitle));
        body.appendChild(UI.el("p", "event-desc", UI.pick(ev, "description", "descriptionKn")));

        card.appendChild(media);
        card.appendChild(body);
        grid.appendChild(card);
      });

      if (typeof UI.observeReveals === "function") {
        UI.observeReveals(grid);
      }
    }

    function renderAll() {
      renderFilters();
      renderGrid();
      if (modal && !modal.hidden && activeEvent) {
        updateLightboxPhoto();
      }
    }

    if (modalImg) {
      UI.attachImageFallback(modalImg);
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", closeLightbox);
    }
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (!activeEvent || !activeEvent.photos.length) return;
        activePhotoIndex = (activePhotoIndex - 1 + activeEvent.photos.length) % activeEvent.photos.length;
        updateLightboxPhoto();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (!activeEvent || !activeEvent.photos.length) return;
        activePhotoIndex = (activePhotoIndex + 1) % activeEvent.photos.length;
        updateLightboxPhoto();
      });
    }
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) {
          closeLightbox();
        }
      });
    }
    document.addEventListener("keydown", function (event) {
      if (!modal || modal.hidden) return;
      if (event.key === "Escape") {
        closeLightbox();
      } else if (event.key === "ArrowLeft") {
        prevBtn.click();
      } else if (event.key === "ArrowRight") {
        nextBtn.click();
      }
    });

    if (typeof UI.onLanguageChange === "function") {
      UI.onLanguageChange(renderAll);
    }
    renderAll();
  });
})();
