/* ============================================================================
   HOME PAGE RENDERER (Original Layout + Image-2 Tactile Buttons)
   ============================================================================ */
(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var data = window.SCHOOL_DATA || {};
    var home = data.home;
    var events = Array.isArray(data.events) ? data.events : [];
    var UI = window.SCHOOL_UI;
    if (!home || !UI) {
      return;
    }

    // Hero
    var heroEyebrow = document.getElementById("hero-eyebrow");
    var heroWelcomeImg = document.getElementById("hero-welcome-img");
    var heroWelcomeKn = document.getElementById("hero-welcome-kn");
    var heroTitle = document.getElementById("hero-title");
    var heroSubtitle = document.getElementById("hero-subtitle");
    var heroSlider = document.getElementById("hero-slider");
    var heroDots = document.getElementById("hero-dots");
    var contacts = data.contacts || {};
    var heroContactPill = document.getElementById("hero-contact-pill");
    var heroLocationPill = document.getElementById("hero-location-pill");

    if (heroContactPill) {
      var rawTel = String(contacts.phoneHref || contacts.phoneDisplay || "+919731437452").replace(/^tel:/i, "");
      var normalizedTel = rawTel.replace(/[^\d+]/g, "");
      if (normalizedTel) {
        heroContactPill.setAttribute("href", "tel:" + normalizedTel);
      }
    }
    var mapsHref = typeof UI.getSchoolMapsUrl === "function"
      ? UI.getSchoolMapsUrl()
      : "https://maps.app.goo.gl/zNx91WnNF9t39QZg9?g_st=ac";
    if (heroLocationPill && UI.isSafeHttpsUrl(mapsHref, ["maps.app.goo.gl", "www.google.com", "maps.google.com"])) {
      heroLocationPill.setAttribute("href", mapsHref);
      heroLocationPill.setAttribute("target", "_blank");
      heroLocationPill.setAttribute("rel", "noopener noreferrer");
    }

    var slidesData = Array.isArray(home.hero.images) && home.hero.images.length > 0
      ? home.hero.images
      : [{ src: home.hero.image, alt: home.hero.imageAlt || home.hero.title }];

    if (heroSlider) {
      UI.clearNode(heroSlider);

      var slideCount = slidesData.length;
      var hasLoop = slideCount > 1;
      var currentIndex = 0;
      var autoTimer = null;
      var touchStartX = 0;
      var AUTO_INTERVAL_MS = 2000;

      var heroTrack = UI.el("div", "hero-track");
      heroTrack.setAttribute("id", "hero-track");

      function createSlideNode(item, index) {
        var slideCls = index === 0 ? "hero-slide is-active" : "hero-slide";
        if (item.focus === "top" || item.focus === "left" || item.focus === "front" || item.focus === "center") {
          slideCls += " hero-slide--" + item.focus;
        }
        var slide = UI.el("div", slideCls);
        slide.setAttribute("aria-hidden", String(index !== 0));

        var img = UI.el("img");
        img.setAttribute("width", "1024");
        img.setAttribute("height", "768");
        img.setAttribute("loading", "eager");
        if (index === 0) {
          img.setAttribute("fetchpriority", "high");
        } else {
          img.setAttribute("decoding", "async");
        }
        img.setAttribute(
          "src",
          UI.isSafeAssetPath(item.src) ? item.src : "assets/images/campus/school-front.webp"
        );
        img.setAttribute("alt", item.alt || home.hero.title);
        UI.attachImageFallback(img);
        slide.appendChild(img);
        return slide;
      }

      var slideNodes = slidesData.map(function (item, idx) {
        var node = createSlideNode(item, idx);
        heroTrack.appendChild(node);
        return node;
      });
      heroSlider.appendChild(heroTrack);
      heroSlider.setAttribute("data-index", "0");

      function updateDots(index) {
        if (!heroDots) return;
        var dotBtns = heroDots.children;
        for (var i = 0; i < dotBtns.length; i += 1) {
          dotBtns[i].setAttribute("aria-current", String(i === index));
        }
      }

      function goToSlide(targetIdx) {
        if (slideCount === 0) return;
        var nextIdx = ((targetIdx % slideCount) + slideCount) % slideCount;
        if (nextIdx === currentIndex) {
          return;
        }
        var prevIdx = currentIndex;
        currentIndex = nextIdx;

        for (var i = 0; i < slideNodes.length; i += 1) {
          var node = slideNodes[i];
          node.classList.remove("is-leaving");
          if (i === prevIdx) {
            node.classList.remove("is-active");
            node.classList.add("is-leaving");
            node.setAttribute("aria-hidden", "true");
          } else if (i === nextIdx) {
            node.classList.add("is-active");
            node.setAttribute("aria-hidden", "false");
          } else {
            node.classList.remove("is-active");
            node.setAttribute("aria-hidden", "true");
          }
        }

        heroSlider.setAttribute("data-index", String(currentIndex));
        updateDots(currentIndex);
      }

      function nextSlide() {
        if (!hasLoop) return;
        goToSlide(currentIndex + 1);
      }

      function prevSlide() {
        if (!hasLoop) return;
        goToSlide(currentIndex - 1);
      }

      function stopAutoTimer() {
        if (autoTimer && typeof window.clearInterval === "function") {
          window.clearInterval(autoTimer);
          autoTimer = null;
        }
      }

      function restartAutoTimer() {
        stopAutoTimer();
        if (!hasLoop || document.hidden || typeof window.setInterval !== "function") {
          return;
        }
        autoTimer = window.setInterval(function () {
          if (!document.hidden) {
            nextSlide();
          }
        }, AUTO_INTERVAL_MS);
      }

      document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
          stopAutoTimer();
        } else {
          restartAutoTimer();
        }
      });

      if (heroDots) {
        UI.clearNode(heroDots);
        if (hasLoop) {
          slidesData.forEach(function (_item, idx) {
            var dot = UI.el("button", "hero-dot");
            dot.setAttribute("type", "button");
            dot.setAttribute("aria-label", "Show campus photo " + (idx + 1));
            dot.setAttribute("aria-current", String(idx === 0));
            dot.addEventListener("click", function () {
              goToSlide(idx);
              restartAutoTimer();
            });
            heroDots.appendChild(dot);
          });
        } else {
          heroDots.hidden = true;
        }
      }

      heroSlider.addEventListener("touchstart", function (event) {
        if (event.touches && event.touches.length > 0) {
          touchStartX = event.touches[0].clientX;
        }
      }, { passive: true });

      heroSlider.addEventListener("touchend", function (event) {
        if (!hasLoop || !event.changedTouches || event.changedTouches.length === 0) return;
        var deltaX = event.changedTouches[0].clientX - touchStartX;
        if (deltaX < -40) {
          nextSlide();
          restartAutoTimer();
        } else if (deltaX > 40) {
          prevSlide();
          restartAutoTimer();
        }
      }, { passive: true });

      heroSlider.addEventListener("keydown", function (event) {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          prevSlide();
          restartAutoTimer();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          nextSlide();
          restartAutoTimer();
        }
      });

      restartAutoTimer();
    }

    var videoPlayer = document.getElementById("home-video-player");
    var videoSource = document.getElementById("home-video-source");
    var videoFacade = document.getElementById("home-video-facade");
    var videoPoster = document.getElementById("home-video-poster");
    var videoOverlayEyebrow = document.getElementById("home-video-overlay-eyebrow");
    var videoOverlayTitle = document.getElementById("home-video-overlay-title");
    var videoFallback = document.getElementById("home-video-fallback");
    var videoFallbackImg = document.getElementById("home-video-fallback-img");
    var videoFallbackNote = document.getElementById("home-video-fallback-note");
    var videoCfg = home.featuredVideo;

    function showHomeVideoFallback() {
      if (videoFacade) {
        videoFacade.hidden = true;
      }
      if (videoPlayer) {
        videoPlayer.hidden = true;
      }
      if (videoFallback) {
        videoFallback.hidden = false;
      }
    }

    if (videoPlayer && videoCfg) {
      var safePoster = UI.isSafeAssetPath(videoCfg.poster) ? videoCfg.poster : UI.FALLBACK_IMAGE;
      videoPlayer.setAttribute("poster", safePoster);
      if (videoPoster) {
        videoPoster.setAttribute("src", safePoster);
        UI.attachImageFallback(videoPoster);
      }
      if (videoFallbackImg) {
        videoFallbackImg.setAttribute("src", safePoster);
        UI.attachImageFallback(videoFallbackImg);
      }
      if (videoSource && UI.isSafeAssetPath(videoCfg.src)) {
        if (videoSource.getAttribute("src") !== videoCfg.src) {
          videoSource.setAttribute("src", videoCfg.src);
          videoSource.setAttribute("type", videoCfg.type || "video/mp4");
          if (typeof videoPlayer.load === "function") {
            videoPlayer.load();
          }
        }
        videoSource.addEventListener("error", showHomeVideoFallback);
        videoPlayer.addEventListener("error", showHomeVideoFallback);
      } else {
        showHomeVideoFallback();
      }
    }

    if (videoFacade && videoPlayer) {
      videoFacade.addEventListener("click", function () {
        videoFacade.hidden = true;
        if (typeof videoPlayer.play === "function") {
          var playPromise = videoPlayer.play();
          if (playPromise && typeof playPromise.catch === "function") {
            playPromise.catch(function () {});
          }
        }
      });
      videoPlayer.addEventListener("play", function () {
        if (videoFacade) {
          videoFacade.hidden = true;
        }
      });
    }

    function renderLocalizedHome() {
      var lang = typeof UI.getLanguage === "function" ? UI.getLanguage() : "en";

      if (heroEyebrow) heroEyebrow.textContent = UI.t("hero.welcome", home.hero.eyebrow);
      if (heroWelcomeImg) {
        heroWelcomeImg.setAttribute("alt", UI.t("hero.welcome", home.hero.eyebrow));
        heroWelcomeImg.hidden = lang === "kn";
      }
      if (heroWelcomeKn) {
        heroWelcomeKn.textContent = UI.t("hero.welcome", "ಸ್ವಾಗತ");
        heroWelcomeKn.hidden = lang !== "kn";
      }
      if (heroTitle) heroTitle.textContent = UI.t("hero.title", home.hero.title);
      if (heroSubtitle) heroSubtitle.textContent = UI.t("hero.subtitle", home.hero.subtitle);
      if (heroContactPill) {
        heroContactPill.setAttribute(
          "aria-label",
          UI.t("hero.contactAria", "Call St. Peter's Higher Primary School office at " + (contacts.phoneDisplay || "+91 97314 37452"))
        );
      }
      if (heroLocationPill) {
        heroLocationPill.setAttribute(
          "aria-label",
          UI.t("hero.locationAria", "Open St. Peter's Higher Primary School location in Google Maps")
        );
      }

      var introHeading = document.getElementById("intro-heading");
      var introBody = document.getElementById("intro-body");
      if (introHeading) introHeading.textContent = UI.t("intro.heading", home.introduction.heading);
      if (introBody) {
        UI.clearNode(introBody);
        (home.introduction.paragraphs || []).forEach(function (para, idx) {
          introBody.appendChild(UI.el("p", null, UI.t("intro.p" + (idx + 1), para)));
        });
      }

      var pm = home.principalMessage;
      var pmHeading = document.getElementById("principal-heading");
      var pmPhoto = document.getElementById("principal-photo");
      var pmQuote = document.getElementById("principal-quote");
      var pmMessage = document.getElementById("principal-message");
      var pmName = document.getElementById("principal-name");
      var pmRole = document.getElementById("principal-role");
      if (pmHeading) pmHeading.textContent = UI.t("principal.heading", pm.heading);
      if (pmPhoto) {
        pmPhoto.setAttribute("src", UI.isSafeAssetPath(pm.photo) ? pm.photo : UI.FALLBACK_IMAGE);
        pmPhoto.setAttribute("alt", UI.t("principal.photoAlt", pm.photoAlt || pm.name));
        UI.attachImageFallback(pmPhoto);
      }
      if (pmQuote) pmQuote.textContent = UI.t("principal.quote", pm.quote);
      if (pmMessage) pmMessage.textContent = UI.t("principal.message", pm.message);
      if (pmName) pmName.textContent = UI.t("principal.name", pm.name);
      if (pmRole) pmRole.textContent = UI.t("principal.designation", pm.designation);

      var highlightsGrid = document.getElementById("highlights-grid");
      if (highlightsGrid) {
        UI.clearNode(highlightsGrid);
        (home.highlights || []).forEach(function (item, idx) {
          var card = UI.el("article", "highlight-card reveal-item reveal-delay-" + (idx % 3));
          card.appendChild(UI.el("span", "highlight-label", UI.t("highlights." + idx + ".label", item.label)));
          card.appendChild(UI.el("h3", "highlight-value", UI.t("highlights." + idx + ".value", item.value)));
          card.appendChild(UI.el("p", "highlight-note", UI.t("highlights." + idx + ".note", item.note)));
          highlightsGrid.appendChild(card);
        });
      }

      var latestEventsGrid = document.getElementById("latest-events-grid");
      if (latestEventsGrid) {
        UI.clearNode(latestEventsGrid);
        events.slice(0, 3).forEach(function (ev, idx) {
          var card = UI.el("article", "event-card reveal-item reveal-delay-" + (idx % 3));
          var media = UI.el("div", "event-media");
          var img = UI.el("img");
          img.setAttribute("loading", "lazy");
          img.setAttribute("decoding", "async");
          img.setAttribute("width", "800");
          img.setAttribute("height", "550");
          img.setAttribute("src", UI.isSafeAssetPath(ev.coverImage) ? ev.coverImage : UI.FALLBACK_IMAGE);
          var localizedTitle = UI.pick(ev, "title", "titleKn");
          img.setAttribute("alt", UI.pick(ev, "coverAlt", "coverAltKn") || localizedTitle);
          UI.attachImageFallback(img);
          media.appendChild(img);

          var body = UI.el("div", "event-body");
          body.appendChild(UI.el("span", "event-date", UI.pick(ev, "dateDisplay", "dateDisplayKn")));
          body.appendChild(UI.el("h3", "event-title", localizedTitle));
          body.appendChild(UI.el("p", "event-desc", UI.pick(ev, "description", "descriptionKn")));
          body.appendChild(UI.createSoftPillButton({
            href: "events.html",
            text: UI.t("latestEvents.cta", "View in Events Gallery"),
            iconRight: "arrow-right"
          }));

          card.appendChild(media);
          card.appendChild(body);
          latestEventsGrid.appendChild(card);
        });
      }

      if (videoCfg) {
        var videoHeading = document.getElementById("home-video-heading");
        var videoSubtitle = document.getElementById("home-video-subtitle");
        var videoCaption = document.getElementById("home-video-caption");
        if (videoHeading) videoHeading.textContent = UI.pick(videoCfg, "heading", "headingKn");
        if (videoSubtitle) videoSubtitle.textContent = UI.pick(videoCfg, "subtitle", "subtitleKn");
        if (videoCaption) videoCaption.textContent = UI.pick(videoCfg, "caption", "captionKn");
        if (videoFallbackNote) videoFallbackNote.textContent = UI.pick(videoCfg, "missingNote", "missingNoteKn");
        if (videoOverlayEyebrow) videoOverlayEyebrow.textContent = UI.pick(videoCfg, "overlayEyebrow", "overlayEyebrowKn");
        if (videoOverlayTitle) videoOverlayTitle.textContent = UI.pick(videoCfg, "overlayTitle", "overlayTitleKn");
        if (videoFacade) {
          videoFacade.setAttribute("aria-label", UI.pick(videoCfg, "playAria", "playAriaKn") || "Play video");
        }
        if (videoPoster) {
          videoPoster.setAttribute("alt", UI.pick(videoCfg, "posterAlt", "posterAltKn") || "School campus");
        }
        if (videoFallbackImg) {
          videoFallbackImg.setAttribute("alt", UI.pick(videoCfg, "posterAlt", "posterAltKn") || "School campus");
        }
      }

      var quickLinksGrid = document.getElementById("quick-links-grid");
      if (quickLinksGrid) {
        UI.clearNode(quickLinksGrid);
        (home.quickLinks || []).forEach(function (item, idx) {
          var card = UI.el("article", "card card-accent reveal-item reveal-delay-" + (idx % 3));
          card.appendChild(UI.el("h3", "timeline-title", UI.t("quickLinks." + idx + ".title", item.title)));
          card.appendChild(UI.el("p", null, UI.t("quickLinks." + idx + ".desc", item.description)));
          if (UI.isSafeAssetPath(item.href)) {
            card.appendChild(UI.createSoftPillButton({
              href: item.href,
              text: UI.t("quickLinks." + idx + ".cta", item.cta),
              iconRight: "arrow-right"
            }));
          }
          quickLinksGrid.appendChild(card);
        });
      }

      if (typeof UI.observeReveals === "function") {
        UI.observeReveals(document);
      }
    }

    if (typeof UI.onLanguageChange === "function") {
      UI.onLanguageChange(renderLocalizedHome);
    }
    renderLocalizedHome();
  });
})();
