(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var faculty = (window.SCHOOL_DATA && Array.isArray(window.SCHOOL_DATA.faculty)) ? window.SCHOOL_DATA.faculty : [];
    var UI = window.SCHOOL_UI;
    if (!UI) {
      return;
    }

    var grid = document.getElementById("faculty-grid");
    var modal = document.getElementById("faculty-modal");
    var closeBtn = document.getElementById("faculty-modal-close");
    var modalPhoto = document.getElementById("faculty-modal-photo");
    var modalName = document.getElementById("faculty-modal-name");
    var modalDesignation = document.getElementById("faculty-modal-designation");
    var modalExperience = document.getElementById("faculty-modal-experience");
    var modalSubjects = document.getElementById("faculty-modal-subjects");
    var qualBody = document.getElementById("faculty-qual-body");

    var activeMember = null;
    var lastTrigger = null;

    function populateFacultyModal(member) {
      if (!member) {
        return;
      }
      var localizedName = UI.pick(member, "name", "nameKn");
      modalPhoto.setAttribute("data-fallback-applied", "0");
      modalPhoto.setAttribute("src", UI.isSafeAssetPath(member.photo) ? member.photo : UI.FALLBACK_IMAGE);
      modalPhoto.setAttribute("alt", UI.pick(member, "photoAlt", "photoAltKn") || localizedName);
      modalName.textContent = localizedName;
      modalDesignation.textContent = UI.pick(member, "designation", "designationKn");
      modalExperience.textContent = UI.pick(member, "experience", "experienceKn");
      modalSubjects.textContent = UI.pick(member, "subjectsTaught", "subjectsTaughtKn");

      UI.clearNode(qualBody);
      var quals = Array.isArray(member.qualifications) ? member.qualifications : [];
      if (quals.length === 0) {
        var emptyRow = UI.el("tr");
        var emptyCell = UI.el("td", null, UI.t("faculty.noQual", "Qualification details will be updated soon."));
        emptyCell.setAttribute("colspan", "4");
        emptyRow.appendChild(emptyCell);
        qualBody.appendChild(emptyRow);
      } else {
        quals.forEach(function (q) {
          var tr = UI.el("tr");
          tr.appendChild(UI.el("td", null, UI.pick(q, "degree", "degreeKn")));
          tr.appendChild(UI.el("td", null, UI.pick(q, "institution", "institutionKn")));
          tr.appendChild(UI.el("td", null, UI.pick(q, "year", "yearKn")));
          tr.appendChild(UI.el("td", null, UI.pick(q, "specialisation", "specialisationKn")));
          qualBody.appendChild(tr);
        });
      }
    }

    function openFacultyModal(member, triggerEl) {
      activeMember = member;
      lastTrigger = triggerEl || null;
      populateFacultyModal(member);
      modal.hidden = false;
      document.body.classList.add("modal-open");
      closeBtn.focus();
    }

    function closeFacultyModal() {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      activeMember = null;
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    }

    function renderFacultyGrid() {
      if (!grid) {
        return;
      }
      UI.clearNode(grid);
      var viewProfileText = UI.t("faculty.viewProfile", "View Profile ›");

      faculty.forEach(function (member, idx) {
        var btn = UI.el("button", "faculty-card reveal-item reveal-delay-" + (idx % 3));
        btn.setAttribute("type", "button");

        var localizedName = UI.pick(member, "name", "nameKn");
        var img = UI.el("img", "faculty-card-img");
        img.setAttribute("loading", "lazy");
        img.setAttribute("decoding", "async");
        img.setAttribute("width", "480");
        img.setAttribute("height", "560");
        img.setAttribute("src", UI.isSafeAssetPath(member.photo) ? member.photo : UI.FALLBACK_IMAGE);
        img.setAttribute("alt", UI.pick(member, "photoAlt", "photoAltKn") || localizedName);
        UI.attachImageFallback(img);

        var overlay = UI.el("div", "faculty-card-overlay");
        overlay.appendChild(UI.el("h2", "faculty-card-name", localizedName));
        overlay.appendChild(UI.el("p", "faculty-card-role", UI.pick(member, "designation", "designationKn")));
        overlay.appendChild(UI.el("span", "faculty-card-cta", viewProfileText));

        btn.appendChild(img);
        btn.appendChild(overlay);
        btn.addEventListener("click", function () {
          openFacultyModal(member, btn);
        });

        grid.appendChild(btn);
      });

      if (typeof UI.observeReveals === "function") {
        UI.observeReveals(grid);
      }

      if (modal && !modal.hidden && activeMember) {
        populateFacultyModal(activeMember);
      }
    }

    if (modalPhoto) {
      UI.attachImageFallback(modalPhoto);
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", closeFacultyModal);
    }
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) {
          closeFacultyModal();
        }
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && modal && !modal.hidden) {
        closeFacultyModal();
      }
    });

    if (typeof UI.onLanguageChange === "function") {
      UI.onLanguageChange(renderFacultyGrid);
    }
    renderFacultyGrid();
  });
})();
