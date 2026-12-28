(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  document.addEventListener("DOMContentLoaded", function () {
    var historyData = window.SCHOOL_DATA && window.SCHOOL_DATA.history;
    var UI = window.SCHOOL_UI;
    if (!historyData || !UI) {
      return;
    }

    var introEl = document.getElementById("history-intro");
    var recordNoteEl = document.getElementById("history-record-note");
    var timeline = document.getElementById("history-timeline");
    var foundersGrid = document.getElementById("history-founders-grid");
    var factsGrid = document.getElementById("history-facts-grid");
    var infraGrid = document.getElementById("history-infra-grid");
    var donutCard = document.getElementById("history-donut-card");
    var enrollmentGrid = document.getElementById("history-enrollment-grid");
    var ratioNoteEl = document.getElementById("history-ratio-note");

    var modal = document.getElementById("history-lightbox");
    var modalTitle = document.getElementById("history-lightbox-title");
    var modalImg = document.getElementById("history-lightbox-image");
    var modalCaption = document.getElementById("history-lightbox-caption");
    var modalCounter = document.getElementById("history-lightbox-counter");
    var closeBtn = document.getElementById("history-lightbox-close");
    var prevBtn = document.getElementById("history-lightbox-prev");
    var nextBtn = document.getElementById("history-lightbox-next");

    var activePhotoIdx = 0;
    var lastTrigger = null;
    var milestonesList = Array.isArray(historyData.milestones) ? historyData.milestones : [];

    function updateHistoryLightbox() {
      var item = milestonesList[activePhotoIdx];
      if (!item || !modal) {
        return;
      }
      var lang = typeof UI.getLanguage === "function" ? UI.getLanguage() : "en";
      var localizedTitle = UI.pick(item, "year", "yearKn") + " — " + UI.pick(item, "title", "titleKn");
      if (modalTitle) {
        modalTitle.textContent = localizedTitle;
      }
      if (modalImg) {
        modalImg.setAttribute("data-fallback-applied", "0");
        modalImg.setAttribute("src", UI.isSafeAssetPath(item.photo) ? item.photo : UI.FALLBACK_IMAGE);
        modalImg.setAttribute("alt", UI.pick(item, "photoAlt", "photoAltKn") || localizedTitle);
      }
      if (modalCaption) {
        modalCaption.textContent = UI.pick(item, "caption", "captionKn") || UI.pick(item, "description", "descriptionKn");
      }
      if (modalCounter) {
        modalCounter.textContent = lang === "kn"
          ? "ಫೋಟೋ " + (activePhotoIdx + 1) + " / " + milestonesList.length
          : "Photo " + (activePhotoIdx + 1) + " of " + milestonesList.length;
      }
      if (prevBtn) {
        prevBtn.disabled = milestonesList.length <= 1;
      }
      if (nextBtn) {
        nextBtn.disabled = milestonesList.length <= 1;
      }
    }

    function openHistoryLightbox(idx, triggerEl) {
      if (!modal || milestonesList.length === 0) {
        return;
      }
      activePhotoIdx = idx;
      lastTrigger = triggerEl || null;
      updateHistoryLightbox();
      modal.hidden = false;
      document.body.classList.add("modal-open");
      if (closeBtn) {
        closeBtn.focus();
      }
    }

    function closeHistoryLightbox() {
      if (!modal) {
        return;
      }
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    }

    function renderTimeline() {
      if (introEl) {
        introEl.textContent = UI.pick(historyData, "intro", "introKn");
      }
      if (recordNoteEl) {
        recordNoteEl.textContent = UI.pick(historyData, "recordNote", "recordNoteKn");
      }
      if (!timeline) {
        return;
      }

      UI.clearNode(timeline);
      (historyData.milestones || []).forEach(function (item, idx) {
        var article = UI.el("article", "timeline-item reveal-item reveal-delay-" + (idx % 2));

        var textCol = UI.el("div");
        textCol.appendChild(UI.el("span", "timeline-year", UI.pick(item, "year", "yearKn")));
        textCol.appendChild(UI.el("h3", "timeline-title", UI.pick(item, "title", "titleKn")));
        textCol.appendChild(UI.el("p", null, UI.pick(item, "description", "descriptionKn")));

        var mediaCol = UI.el("div");
        var figure = UI.el("figure", "timeline-figure");
        var imgClass = item.photoAlign === "left" ? "timeline-photo timeline-photo--left" : "timeline-photo";
        var img = UI.el("img", imgClass);
        img.setAttribute("loading", "lazy");
        img.setAttribute("decoding", "async");
        img.setAttribute("width", "1200");
        img.setAttribute("height", "553");
        img.setAttribute("src", UI.isSafeAssetPath(item.photo) ? item.photo : UI.FALLBACK_IMAGE);
        img.setAttribute("alt", UI.pick(item, "photoAlt", "photoAltKn") || UI.pick(item, "title", "titleKn"));
        UI.attachImageFallback(img);

        var photoBtn = UI.el("button", "timeline-photo-btn");
        photoBtn.setAttribute("type", "button");
        photoBtn.setAttribute(
          "aria-label",
          UI.t("history.viewPhotoLabel", "Open larger view of milestone photograph") + ": " + UI.pick(item, "title", "titleKn")
        );
        photoBtn.appendChild(img);
        photoBtn.addEventListener("click", function () {
          openHistoryLightbox(idx, photoBtn);
        });
        figure.appendChild(photoBtn);

        var captionText = UI.pick(item, "caption", "captionKn");
        if (captionText) {
          figure.appendChild(UI.el("figcaption", "timeline-photo-caption", captionText));
        }

        mediaCol.appendChild(figure);
        article.appendChild(textCol);
        article.appendChild(mediaCol);
        timeline.appendChild(article);
      });
    }

    function renderFounders() {
      if (!foundersGrid) {
        return;
      }
      UI.clearNode(foundersGrid);
      (historyData.founders || []).forEach(function (person, idx) {
        var card = UI.el("article", "card founder-card reveal-item reveal-delay-" + (idx % 4));
        var visual = UI.el("div", "founder-visual");

        if (person.photo && UI.isSafeAssetPath(person.photo)) {
          var img = UI.el("img", "founder-avatar");
          img.setAttribute("loading", "lazy");
          img.setAttribute("decoding", "async");
          img.setAttribute("width", "176");
          img.setAttribute("height", "176");
          img.setAttribute("src", person.photo);
          img.setAttribute("alt", UI.pick(person, "photoAlt", "photoAltKn") || UI.pick(person, "name", "nameKn"));
          UI.attachImageFallback(img);
          visual.appendChild(img);
        } else {
          var mono = UI.el("span", "founder-monogram", person.monogram || "SP");
          mono.setAttribute("aria-hidden", "true");
          visual.appendChild(mono);
        }

        card.appendChild(visual);
        card.appendChild(UI.el("span", "founder-era", UI.pick(person, "era", "eraKn")));
        card.appendChild(UI.el("h3", "founder-name", UI.pick(person, "name", "nameKn")));
        card.appendChild(UI.el("p", "founder-role", UI.pick(person, "role", "roleKn")));
        card.appendChild(UI.el("p", "founder-note", UI.pick(person, "note", "noteKn")));
        foundersGrid.appendChild(card);
      });
    }

    function renderFastFacts() {
      if (!factsGrid) {
        return;
      }
      UI.clearNode(factsGrid);
      (historyData.fastFacts || []).forEach(function (fact, idx) {
        var cls = "card history-fact-card reveal-item reveal-delay-" + (idx % 3);
        if (fact.wide) {
          cls += " history-fact-card--wide";
        }
        var card = UI.el("article", cls);

        var head = UI.el("div", "history-card-head");
        var iconBox = UI.el("span", "history-icon-badge");
        iconBox.appendChild(UI.createIcon(fact.icon || "school"));
        head.appendChild(iconBox);
        head.appendChild(UI.el("span", "highlight-label history-fact-label", UI.pick(fact, "label", "labelKn")));
        card.appendChild(head);

        card.appendChild(UI.el("h3", "highlight-value", UI.pick(fact, "value", "valueKn")));
        card.appendChild(UI.el("p", "highlight-note", UI.pick(fact, "note", "noteKn")));
        factsGrid.appendChild(card);
      });
    }

    function renderInfrastructure() {
      if (!infraGrid) {
        return;
      }
      UI.clearNode(infraGrid);
      (historyData.infrastructure || []).forEach(function (item, idx) {
        var cls = "card history-infra-card reveal-item reveal-delay-" + (idx % 3);
        if (item.wide) {
          cls += " history-infra-card--wide";
        }
        var card = UI.el("article", cls);

        var head = UI.el("div", "history-infra-head");
        var iconBox = UI.el("span", "history-icon-badge");
        iconBox.appendChild(UI.createIcon(item.icon || "school"));
        head.appendChild(iconBox);

        var titleWrap = UI.el("div");
        titleWrap.appendChild(UI.el("h3", "timeline-title history-infra-title", UI.pick(item, "title", "titleKn")));
        titleWrap.appendChild(UI.el("span", "history-infra-metric", UI.pick(item, "metric", "metricKn")));
        head.appendChild(titleWrap);
        card.appendChild(head);

        var pct = typeof item.barPercent === "number" ? Math.max(0, Math.min(100, item.barPercent)) : 100;
        var bar = UI.el("progress", "results-bar-progress history-infra-progress");
        bar.setAttribute("max", "100");
        bar.value = pct;
        bar.setAttribute("aria-label", UI.pick(item, "title", "titleKn") + ": " + UI.pick(item, "metric", "metricKn"));
        card.appendChild(bar);

        card.appendChild(UI.el("p", "highlight-note", UI.pick(item, "detail", "detailKn")));
        infraGrid.appendChild(card);
      });
    }

    function buildDonutSvg(enr) {
      var svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "history-donut-svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("role", "img");
      svg.setAttribute(
        "aria-label",
        UI.pick(enr, "boysSummary", "boysSummaryKn") + ", " + UI.pick(enr, "girlsSummary", "girlsSummaryKn")
      );

      var track = document.createElementNS(SVG_NS, "circle");
      track.setAttribute("class", "donut-track");
      track.setAttribute("cx", "50");
      track.setAttribute("cy", "50");
      track.setAttribute("r", "42");
      svg.appendChild(track);

      var boysSeg = document.createElementNS(SVG_NS, "circle");
      boysSeg.setAttribute("class", "donut-seg-boys");
      boysSeg.setAttribute("cx", "50");
      boysSeg.setAttribute("cy", "50");
      boysSeg.setAttribute("r", "42");
      boysSeg.setAttribute("transform", "rotate(-90 50 50)");
      svg.appendChild(boysSeg);

      var girlsSeg = document.createElementNS(SVG_NS, "circle");
      girlsSeg.setAttribute("class", "donut-seg-girls");
      girlsSeg.setAttribute("cx", "50");
      girlsSeg.setAttribute("cy", "50");
      girlsSeg.setAttribute("r", "42");
      girlsSeg.setAttribute("transform", "rotate(-90 50 50)");
      svg.appendChild(girlsSeg);

      return svg;
    }

    function renderEnrollment() {
      var enr = historyData.enrollment;
      if (!enr) {
        return;
      }

      if (donutCard) {
        UI.clearNode(donutCard);
        var wrap = UI.el("div", "history-donut-wrap");
        wrap.appendChild(buildDonutSvg(enr));

        var center = UI.el("div", "history-donut-center");
        center.appendChild(UI.el("strong", "history-donut-total", String(enr.totalStudents)));
        center.appendChild(UI.el("span", "history-donut-sub", UI.t("history.donutCenterLabel", "Students")));
        wrap.appendChild(center);
        donutCard.appendChild(wrap);

        var legend = UI.el("ul", "history-donut-legend");
        var boysLi = UI.el("li", "history-legend-item");
        boysLi.appendChild(UI.el("span", "history-legend-dot history-legend-dot--boys"));
        boysLi.appendChild(UI.el("span", null, UI.pick(enr, "boysSummary", "boysSummaryKn")));
        var girlsLi = UI.el("li", "history-legend-item");
        girlsLi.appendChild(UI.el("span", "history-legend-dot history-legend-dot--girls"));
        girlsLi.appendChild(UI.el("span", null, UI.pick(enr, "girlsSummary", "girlsSummaryKn")));
        legend.appendChild(boysLi);
        legend.appendChild(girlsLi);
        donutCard.appendChild(legend);
      }

      if (enrollmentGrid) {
        UI.clearNode(enrollmentGrid);
        var cards = [
          {
            label: UI.t("history.totalStudentsLabel", "Total Students"),
            value: String(enr.totalStudents),
            note: UI.pick(enr, "boysSummary", "boysSummaryKn") + " • " + UI.pick(enr, "girlsSummary", "girlsSummaryKn")
          },
          {
            label: UI.t("history.teachingStaffLabel", "Teaching Staff"),
            value: UI.pick(enr, "staffBreakdown", "staffBreakdownKn"),
            note: UI.t("history.factsHeading", "School Fast Facts & Academic Profile")
          },
          {
            label: UI.t("history.ratioLabel", "Student–Teacher Ratio"),
            value: UI.pick(enr, "ratioDisplay", "ratioDisplayKn"),
            note: UI.pick(enr, "ratioFootnote", "ratioFootnoteKn")
          },
          {
            label: UI.t("history.boysGirlsLabel", "Boys / Girls Split"),
            value: enr.boys + " / " + enr.girls,
            note: enr.boysPercent + "% / " + enr.girlsPercent + "%"
          }
        ];

        cards.forEach(function (c, idx) {
          var card = UI.el("article", "highlight-card reveal-item reveal-delay-" + (idx % 2));
          card.appendChild(UI.el("span", "highlight-label", c.label));
          card.appendChild(UI.el("h3", "highlight-value", c.value));
          card.appendChild(UI.el("p", "highlight-note", c.note));
          enrollmentGrid.appendChild(card);
        });
      }

      if (ratioNoteEl) {
        ratioNoteEl.textContent = UI.pick(enr, "ratioFootnote", "ratioFootnoteKn");
      }
    }

    function renderAll() {
      renderTimeline();
      renderFounders();
      renderFastFacts();
      renderInfrastructure();
      renderEnrollment();
      if (modal && !modal.hidden) {
        updateHistoryLightbox();
      }

      if (typeof UI.observeReveals === "function") {
        UI.observeReveals(document);
      }
    }

    if (modalImg) {
      UI.attachImageFallback(modalImg);
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", closeHistoryLightbox);
    }
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (milestonesList.length <= 1) return;
        activePhotoIdx = (activePhotoIdx - 1 + milestonesList.length) % milestonesList.length;
        updateHistoryLightbox();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (milestonesList.length <= 1) return;
        activePhotoIdx = (activePhotoIdx + 1) % milestonesList.length;
        updateHistoryLightbox();
      });
    }
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) {
          closeHistoryLightbox();
        }
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && modal && !modal.hidden) {
        closeHistoryLightbox();
      }
    });

    if (typeof UI.onLanguageChange === "function") {
      UI.onLanguageChange(renderAll);
    }
    renderAll();
  });
})();
