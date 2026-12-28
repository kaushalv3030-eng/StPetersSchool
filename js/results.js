(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var resultsData = window.SCHOOL_DATA && window.SCHOOL_DATA.results;
    var UI = window.SCHOOL_UI;
    if (!resultsData || !UI) {
      return;
    }

    var noticeEl = document.getElementById("results-privacy-notice");
    var printBtn = document.getElementById("results-print-btn");
    var kpiGrid = document.getElementById("results-kpi-grid");
    var barsList = document.getElementById("results-bars-list");
    var yearlyGrid = document.getElementById("results-yearly-grid");
    var meritBar = document.getElementById("results-merit-bar");
    var meritGrid = document.getElementById("results-merit-grid");
    var yearTabs = document.getElementById("results-year-tabs");
    var accordionsWrap = document.getElementById("results-accordions");
    var holisticGrid = document.getElementById("results-holistic-grid");

    var years = Array.isArray(resultsData.years) ? resultsData.years : [];
    var activeYearId = years[0] ? years[0].year : "";
    var expandedByYear = {};

    if (years[0]) {
      expandedByYear[years[0].year] = { 7: true };
    }

    function getActiveYearEntry() {
      for (var i = 0; i < years.length; i += 1) {
        if (years[i].year === activeYearId) {
          return years[i];
        }
      }
      return years[0] || null;
    }

    function getYearExpandedMap(yearKey) {
      if (!expandedByYear[yearKey]) {
        expandedByYear[yearKey] = { 7: true };
      }
      return expandedByYear[yearKey];
    }

    function renderBand1() {
      var kpis = resultsData.overallKpis || {};
      if (kpiGrid) {
        UI.clearNode(kpiGrid);

        var items = [
          {
            id: "kpi-cumulative-passed",
            label: UI.t("results.kpiCumulativeLabel", "Cumulative Passed"),
            value: UI.pick(kpis, "cumulativePassed", "cumulativePassedKn")
          },
          {
            id: "kpi-average-rate",
            label: UI.t("results.kpiAverageLabel", "Average Pass Rate"),
            value: UI.pick(kpis, "averagePassRate", "averagePassRateKn")
          },
          {
            id: "kpi-best-year",
            label: UI.t("results.kpiPeakLabel", "Highest-Performing Year"),
            value: UI.pick(kpis, "highestYearLabel", "highestYearLabelKn")
          }
        ];

        items.forEach(function (item) {
          var box = UI.el("article", "results-kpi-box");
          box.setAttribute("id", item.id);
          box.appendChild(UI.el("span", "results-kpi-label", item.label));
          box.appendChild(UI.el("strong", "results-kpi-val", item.value));
          kpiGrid.appendChild(box);
        });
      }

      if (barsList) {
        UI.clearNode(barsList);
        years.forEach(function (y) {
          var row = UI.el("div", "results-trend-row");
          var yearText = UI.pick(y, "label", "labelKn") || y.year;
          row.appendChild(UI.el("span", "results-trend-year", yearText));

          var bar = UI.el("progress", "results-bar-progress");
          bar.setAttribute("max", "100");
          bar.value = typeof y.passRateNum === "number" ? Math.max(0, Math.min(100, y.passRateNum)) : 0;
          bar.setAttribute("aria-label", yearText + ": " + y.passRateDisplay);
          row.appendChild(bar);

          row.appendChild(UI.el("span", "results-trend-pct", y.passRateDisplay));
          barsList.appendChild(row);
        });
      }
    }

    function renderBand2() {
      if (!yearlyGrid) {
        return;
      }
      UI.clearNode(yearlyGrid);
      var appearedPrefix = UI.t("results.appearedPrefix", "Appeared:");
      var passedPrefix = UI.t("results.passedPrefix", "Passed:");

      years.forEach(function (y, idx) {
        var card = UI.el("article", "card results-year-card reveal-item reveal-delay-" + (idx % 4));

        var head = UI.el("div", "results-year-head");
        head.appendChild(UI.el("h3", "results-year-title", UI.pick(y, "label", "labelKn") || y.year));
        if (y.isCurrent) {
          head.appendChild(UI.el("span", "results-current-pill", UI.pick(y, "currentBadge", "currentBadgeKn")));
        }
        card.appendChild(head);

        card.appendChild(
          UI.el(
            "p",
            "results-year-counts",
            appearedPrefix + " " + y.appearedNum + " | " + passedPrefix + " " + y.passedNum
          )
        );

        var pctRow = UI.el("div", "results-pct-row");
        pctRow.appendChild(UI.el("span", "results-pct-hero", y.passRateDisplay));
        var deltaText = UI.pick(y, "yoyDelta", "yoyDeltaKn");
        if (deltaText) {
          pctRow.appendChild(UI.el("span", "results-yoy-tag", deltaText));
        }
        card.appendChild(pctRow);

        card.appendChild(UI.el("span", "results-verified-badge", UI.pick(y, "statusLabel", "statusLabelKn")));
        yearlyGrid.appendChild(card);
      });
    }

    function renderBand3() {
      if (noticeEl) {
        noticeEl.textContent = UI.pick(resultsData, "privacyNotice", "privacyNoticeKn");
      }

      var dist = resultsData.meritDistribution || {};
      var tiers = Array.isArray(dist.tiers) ? dist.tiers : [];

      if (meritBar) {
        UI.clearNode(meritBar);
        tiers.forEach(function (tier) {
          var cls = "merit-seg merit-seg--" + tier.key;
          var label = tier.percent + " " + UI.pick(tier, "shortLabel", "shortLabelKn");
          meritBar.appendChild(UI.el("span", cls, label));
        });
      }

      if (meritGrid) {
        UI.clearNode(meritGrid);
        tiers.forEach(function (tier) {
          var box = UI.el("article", "results-merit-box");
          box.appendChild(UI.el("span", "results-merit-label", UI.pick(tier, "label", "labelKn")));
          box.appendChild(UI.el("strong", "results-merit-count", UI.pick(tier, "count", "countKn")));
          meritGrid.appendChild(box);
        });

        var totalBox = UI.el("article", "results-merit-box results-merit-box--total");
        totalBox.appendChild(UI.el("span", "results-merit-label", UI.t("results.meritTotalPassed", "Total Passed (Past 4 Years)")));
        totalBox.appendChild(UI.el("strong", "results-merit-count", UI.pick(dist, "totalPassedFourYears", "totalPassedFourYearsKn")));
        meritGrid.appendChild(totalBox);
      }
    }

    function renderYearTabs() {
      if (!yearTabs) {
        return;
      }
      UI.clearNode(yearTabs);
      years.forEach(function (y) {
        var btn = UI.el("button", "filter-chip results-year-tab", UI.pick(y, "label", "labelKn") || y.year);
        btn.setAttribute("type", "button");
        btn.setAttribute("data-year", y.year);
        btn.setAttribute("aria-pressed", String(y.year === activeYearId));
        btn.addEventListener("click", function () {
          if (activeYearId === y.year) {
            return;
          }
          activeYearId = y.year;
          renderYearTabs();
          renderClassAccordion();
        });
        yearTabs.appendChild(btn);
      });
    }

    function renderClassAccordion() {
      if (!accordionsWrap) {
        return;
      }
      UI.clearNode(accordionsWrap);

      var yearEntry = getActiveYearEntry();
      if (!yearEntry) {
        return;
      }

      var rows = Array.isArray(yearEntry.rows) ? yearEntry.rows : [];
      var yearExpanded = getYearExpandedMap(yearEntry.year);
      var appearedLabel = UI.t("results.colAppeared", "Appeared");
      var passedLabel = UI.t("results.colPassed", "Passed");
      var rateLabel = UI.t("results.colPassRate", "Pass Rate");

      rows.forEach(function (row) {
        var stdKey = String(row.standard);
        var isExpanded = Boolean(yearExpanded[stdKey]);
        var panelId = "results-std-panel-" + yearEntry.year + "-" + stdKey;

        var item = UI.el("div", "results-std-row");
        var trigger = UI.el("button", "results-std-trigger");
        trigger.setAttribute("type", "button");
        trigger.setAttribute("aria-expanded", String(isExpanded));
        trigger.setAttribute("aria-controls", panelId);

        trigger.appendChild(UI.el("span", "results-std-name", UI.pick(row, "className", "classNameKn")));

        var stats = UI.el("span", "results-std-stats");
        stats.appendChild(UI.el("span", "results-std-stat", appearedLabel + ": " + row.appearedNum));
        stats.appendChild(UI.el("span", "results-std-stat", passedLabel + ": " + row.passedNum));
        stats.appendChild(UI.el("span", "results-std-rate", rateLabel + ": " + row.passRateDisplay));
        trigger.appendChild(stats);

        var chevron = UI.createIcon("arrow-right");
        chevron.setAttribute("class", "btn-icon results-std-chevron");
        trigger.appendChild(chevron);

        var panel = UI.el("div", isExpanded ? "results-std-panel is-open" : "results-std-panel");
        panel.setAttribute("id", panelId);
        panel.hidden = !isExpanded;
        panel.appendChild(UI.el("p", "results-std-detail", UI.pick(row, "subjectStrengths", "subjectStrengthsKn")));
        panel.appendChild(UI.el("p", "results-std-detail", UI.pick(row, "meritSummary", "meritSummaryKn")));

        trigger.addEventListener("click", function () {
          var nextOpen = trigger.getAttribute("aria-expanded") !== "true";
          yearExpanded[stdKey] = nextOpen;
          trigger.setAttribute("aria-expanded", String(nextOpen));
          panel.hidden = !nextOpen;
          if (nextOpen) {
            panel.classList.add("is-open");
          } else {
            panel.classList.remove("is-open");
          }
        });

        item.appendChild(trigger);
        item.appendChild(panel);
        accordionsWrap.appendChild(item);
      });
    }

    function renderBand5() {
      if (!holisticGrid) {
        return;
      }
      UI.clearNode(holisticGrid);
      (resultsData.holisticHighlights || []).forEach(function (item, idx) {
        var card = UI.el("article", "card results-holistic-card reveal-item reveal-delay-" + (idx % 2));
        var iconCircle = UI.el("span", "results-holistic-icon");
        iconCircle.appendChild(UI.createIcon(item.icon || "trophy"));
        card.appendChild(iconCircle);

        var textCol = UI.el("div", "results-holistic-body");
        textCol.appendChild(UI.el("h3", "timeline-title", UI.pick(item, "title", "titleKn")));
        textCol.appendChild(UI.el("p", "results-holistic-desc", UI.pick(item, "description", "descriptionKn")));
        card.appendChild(textCol);

        holisticGrid.appendChild(card);
      });
    }

    function expandActiveYearAndPrint() {
      var yearEntry = getActiveYearEntry();
      if (yearEntry && Array.isArray(yearEntry.rows)) {
        var map = getYearExpandedMap(yearEntry.year);
        yearEntry.rows.forEach(function (r) {
          map[String(r.standard)] = true;
        });
        renderClassAccordion();
      }
      if (typeof window.print === "function") {
        window.print();
      }
    }

    if (printBtn) {
      printBtn.addEventListener("click", expandActiveYearAndPrint);
    }

    function renderAll() {
      renderBand1();
      renderBand2();
      renderBand3();
      renderYearTabs();
      renderClassAccordion();
      renderBand5();

      if (typeof UI.observeReveals === "function") {
        UI.observeReveals(document);
      }
    }

    if (typeof UI.onLanguageChange === "function") {
      UI.onLanguageChange(renderAll);
    }
    renderAll();
  });
})();
