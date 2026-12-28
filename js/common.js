/* ============================================================================
   SHARED UTILITIES, SAFE SVG ICONS, TACTILE BUTTONS & LAYOUT HYDRATION
   Security:
   - Never uses innerHTML with data or templates.
   - Builds SVG icons via createElementNS so strict CSP ('self') holds everywhere.
   - Validates asset paths, HTTPS URLs, and YouTube IDs before setting attributes.
   ============================================================================ */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var FALLBACK_IMAGE = "assets/images/placeholders/image-fallback.svg";
  var LANG_STORAGE_KEY = "school_lang";
  var activeLang = "en";
  var langListeners = [];

  function attachImageFallback(img, fallbackSrc) {
    if (!img) {
      return;
    }
    img.addEventListener("error", function () {
      if (img.getAttribute("data-fallback-applied") === "1") {
        return;
      }
      img.setAttribute("data-fallback-applied", "1");
      img.setAttribute("src", fallbackSrc || FALLBACK_IMAGE);
    });
  }

  var ICON_PATHS = {
    "arrow-left": [
      { tag: "path", attrs: { d: "M19 12H5" } },
      { tag: "path", attrs: { d: "M12 19l-7-7 7-7" } }
    ],
    "arrow-right": [
      { tag: "path", attrs: { d: "M5 12h14" } },
      { tag: "path", attrs: { d: "M12 5l7 7-7 7" } }
    ],
    "send": [
      { tag: "path", attrs: { d: "M22 2L11 13" } },
      { tag: "path", attrs: { d: "M22 2l-7 20-4-9-9-4 20-7z" } }
    ],
    "check": [
      { tag: "path", attrs: { d: "M20 6L9 17l-5-5" } }
    ],
    "phone": [
      {
        tag: "path",
        attrs: {
          d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
        }
      }
    ],
    "mail": [
      { tag: "rect", attrs: { x: "2", y: "4", width: "20", height: "16", rx: "2" } },
      { tag: "path", attrs: { d: "m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" } }
    ],
    "map-pin": [
      { tag: "path", attrs: { d: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" } },
      { tag: "circle", attrs: { cx: "12", cy: "10", r: "3" } }
    ],
    "globe": [
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
      { tag: "path", attrs: { d: "M2 12h20" } },
      { tag: "path", attrs: { d: "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" } }
    ],
    "book": [
      { tag: "path", attrs: { d: "M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" } }
    ],
    "trophy": [
      { tag: "path", attrs: { d: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6" } },
      { tag: "path", attrs: { d: "M18 9h1.5a2.5 2.5 0 0 0 0-5H18" } },
      { tag: "path", attrs: { d: "M4 22h16" } },
      { tag: "path", attrs: { d: "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" } },
      { tag: "path", attrs: { d: "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" } },
      { tag: "path", attrs: { d: "M18 2H6v7a6 6 0 0 0 12 0V2Z" } }
    ],
    "camera": [
      { tag: "path", attrs: { d: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" } },
      { tag: "circle", attrs: { cx: "12", cy: "13", r: "3" } }
    ],
    "gallery": [
      { tag: "rect", attrs: { x: "3", y: "3", width: "18", height: "18", rx: "2" } },
      { tag: "circle", attrs: { cx: "9", cy: "9", r: "2" } },
      { tag: "path", attrs: { d: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" } }
    ],
    "users": [
      { tag: "path", attrs: { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" } },
      { tag: "circle", attrs: { cx: "9", cy: "7", r: "4" } },
      { tag: "path", attrs: { d: "M22 21v-2a4 4 0 0 0-3-3.87" } },
      { tag: "path", attrs: { d: "M16 3.13a4 4 0 0 1 0 7.75" } }
    ],
    "school": [
      { tag: "path", attrs: { d: "m4 6 8-4 8 4" } },
      { tag: "path", attrs: { d: "m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2" } },
      { tag: "path", attrs: { d: "M14 22v-4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v4" } },
      { tag: "path", attrs: { d: "M18 5v17" } },
      { tag: "path", attrs: { d: "M6 5v17" } },
      { tag: "circle", attrs: { cx: "12", cy: "9", r: "2" } }
    ],
    "water": [
      { tag: "path", attrs: { d: "M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" } }
    ],
    "monitor": [
      { tag: "rect", attrs: { x: "2", y: "3", width: "20", height: "14", rx: "2" } },
      { tag: "path", attrs: { d: "M8 21h8" } },
      { tag: "path", attrs: { d: "M12 17v4" } }
    ]
  };

  var SCHOOL_MAPS_URL = "https://maps.app.goo.gl/zNx91WnNF9t39QZg9?g_st=ac";
  var ALLOWED_MAP_HOSTS = ["maps.app.goo.gl", "www.google.com", "maps.google.com"];

  function getSchoolMapsUrl() {
    var contacts = window.SCHOOL_DATA && window.SCHOOL_DATA.contacts;
    var candidate = contacts && (contacts.googleMapsOpenUrl || contacts.SCHOOL_MAPS_URL);
    if (candidate && isSafeHttpsUrl(candidate, ALLOWED_MAP_HOSTS)) {
      return candidate;
    }
    return SCHOOL_MAPS_URL;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function createIcon(name) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "btn-icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    var shapes = ICON_PATHS[name] || ICON_PATHS["arrow-right"];
    shapes.forEach(function (spec) {
      var child = document.createElementNS(SVG_NS, spec.tag);
      Object.keys(spec.attrs).forEach(function (key) {
        child.setAttribute(key, spec.attrs[key]);
      });
      svg.appendChild(child);
    });
    return svg;
  }

  function createOrbButton(options) {
    var tag = options.href ? "a" : "button";
    var variantClass = "btn-orb--" + (options.variant || "blue");
    var btn = el(tag, "btn-orb " + variantClass);
    if (options.href) {
      btn.setAttribute("href", options.href);
    } else {
      btn.setAttribute("type", "button");
    }
    var orb = el("span", "btn-orb-circle");
    orb.appendChild(createIcon(options.icon || "send"));
    btn.appendChild(orb);
    btn.appendChild(el("span", null, options.text || ""));
    return btn;
  }

  function createSoftPillButton(options) {
    var tag = options.href ? "a" : "button";
    var btn = el(tag, "btn-pill-soft");
    if (options.href) {
      btn.setAttribute("href", options.href);
    } else {
      btn.setAttribute("type", "button");
    }
    if (options.iconLeft) {
      btn.appendChild(createIcon(options.iconLeft));
    }
    btn.appendChild(el("span", null, options.text || ""));
    if (options.iconRight) {
      btn.appendChild(createIcon(options.iconRight));
    }
    return btn;
  }

  function isSafeAssetPath(path) {
    if (typeof path !== "string") {
      return false;
    }
    var trimmed = path.trim();
    if (!trimmed || /^([a-z]+:|\/\/)/i.test(trimmed)) {
      return false;
    }
    return /^[a-zA-Z0-9_./-]+$/.test(trimmed);
  }

  function isSafeHttpsUrl(url, allowedHosts) {
    if (typeof url !== "string") {
      return false;
    }
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== "https:") {
        return false;
      }
      if (!allowedHosts || allowedHosts.length === 0) {
        return true;
      }
      return allowedHosts.indexOf(parsed.hostname) !== -1;
    } catch (_err) {
      return false;
    }
  }

  function isValidYouTubeId(id) {
    return typeof id === "string" && /^[A-Za-z0-9_-]{11}$/.test(id.trim());
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function secureExternalLinks() {
    if (typeof document.querySelectorAll !== "function") {
      return;
    }
    var links = document.querySelectorAll('a[target="_blank"]');
    links.forEach(function (anchor) {
      var rel = (anchor.getAttribute("rel") || "").trim();
      var tokens = rel ? rel.split(/\s+/) : [];
      if (tokens.indexOf("noopener") === -1) {
        tokens.push("noopener");
      }
      if (tokens.indexOf("noreferrer") === -1) {
        tokens.push("noreferrer");
      }
      anchor.setAttribute("rel", tokens.join(" "));
    });
  }

  function setupProtectedForms() {
    if (typeof document.querySelectorAll !== "function") {
      return;
    }
    var forms = document.querySelectorAll("form");
    forms.forEach(function (form) {
      if (form.getAttribute("data-form-guarded") === "1" || form.getAttribute("data-custom-form") === "1") {
        return;
      }
      form.setAttribute("data-form-guarded", "1");

      var honeypot = form.querySelector('input[name="website_hp"]');
      if (!honeypot) {
        honeypot = el("input", "hp-field");
        honeypot.setAttribute("type", "text");
        honeypot.setAttribute("name", "website_hp");
        honeypot.setAttribute("aria-hidden", "true");
        honeypot.setAttribute("tabindex", "-1");
        honeypot.setAttribute("autocomplete", "off");
        form.appendChild(honeypot);
      }

      var feedback = form.querySelector(".form-feedback");
      if (!feedback) {
        feedback = el("p", "form-feedback");
        feedback.setAttribute("aria-live", "polite");
        form.appendChild(feedback);
      }

      var lastSubmitMs = 0;
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var isKn = activeLang === "kn";
        if (honeypot.value && honeypot.value.trim() !== "") {
          feedback.className = "form-feedback form-feedback--error";
          feedback.textContent = isKn
            ? "ಸಲ್ಲಿಕೆಯನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ."
            : "Submission blocked. Please try again.";
          return;
        }

        var now = Date.now();
        if (now - lastSubmitMs < 5000) {
          feedback.className = "form-feedback form-feedback--error";
          feedback.textContent = isKn
            ? "ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಕಳುಹಿಸುವ ಮೊದಲು ಕೆಲವು ಕ್ಷಣ ಕಾಯಿರಿ."
            : "Please wait a few seconds before submitting again.";
          return;
        }

        if (typeof form.checkValidity === "function" && !form.checkValidity()) {
          feedback.className = "form-feedback form-feedback--error";
          feedback.textContent = isKn
            ? "ದಯವಿಟ್ಟು ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಸರಿಯಾಗಿ ಭರ್ತಿ ಮಾಡಿ."
            : "Please fill in all required fields accurately.";
          return;
        }

        lastSubmitMs = now;
        var submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
        if (submitBtn) {
          submitBtn.disabled = true;
          if (typeof window.setTimeout === "function") {
            window.setTimeout(function () {
              submitBtn.disabled = false;
            }, 5000);
          }
        }
        feedback.className = "form-feedback form-feedback--ok";
        feedback.textContent = isKn
          ? "ನಿಮ್ಮ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ."
          : "Your details have been validated.";
      });
    });
  }

  function setupMobileNav() {
    var toggle = document.getElementById("nav-toggle");
    var nav = document.getElementById("site-nav");
    if (!toggle || !nav) {
      return;
    }

    function setNavOpen(open) {
      if (open) {
        nav.classList.add("is-open");
      } else {
        nav.classList.remove("is-open");
      }
      toggle.setAttribute("aria-expanded", String(Boolean(open)));
    }

    toggle.addEventListener("click", function () {
      var isOpen = nav.classList.contains("is-open");
      setNavOpen(!isOpen);
    });

    nav.addEventListener("click", function (event) {
      if (event.target && event.target.tagName === "A") {
        setNavOpen(false);
      }
    });

    document.addEventListener("click", function (event) {
      if (!nav.classList.contains("is-open")) {
        return;
      }
      var header = document.querySelector(".site-header");
      if (header && typeof header.contains === "function" && !header.contains(event.target)) {
        setNavOpen(false);
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setNavOpen(false);
        toggle.focus();
      }
    });

    if (typeof window.addEventListener === "function") {
      window.addEventListener("resize", function () {
        if (window.innerWidth >= 960 && nav.classList.contains("is-open")) {
          setNavOpen(false);
        }
      });
    }
  }

  function hydrateContactsInLayout() {
    var data = window.SCHOOL_DATA && window.SCHOOL_DATA.contacts;
    if (!data) {
      return;
    }

    var phoneLinks = document.querySelectorAll("[data-school-phone]");
    phoneLinks.forEach(function (link) {
      var labelSpan = link.querySelector("[data-phone-text]");
      if (labelSpan) {
        labelSpan.textContent = data.phoneDisplay;
      } else {
        link.textContent = data.phoneDisplay;
      }
      if (typeof data.phoneHref === "string" && data.phoneHref.indexOf("tel:") === 0) {
        link.setAttribute("href", data.phoneHref);
      }
    });

    var addressNodes = document.querySelectorAll("[data-school-address]");
    addressNodes.forEach(function (node) {
      node.textContent = data.shortAddress;
    });

    var emailLists = document.querySelectorAll("[data-school-emails]");
    emailLists.forEach(function (container) {
      clearNode(container);
      (data.emails || []).forEach(function (email) {
        var li = el("li");
        var anchor = el("a", null, email);
        anchor.setAttribute("href", "mailto:" + email);
        li.appendChild(anchor);
        container.appendChild(li);
      });
    });

    var dockMail = document.getElementById("dock-email-link");
    if (dockMail && Array.isArray(data.emails) && data.emails[0]) {
      dockMail.setAttribute("href", "mailto:" + data.emails[0]);
    }

    var dockMap = document.getElementById("dock-map-link");
    if (dockMap) {
      dockMap.setAttribute("href", getSchoolMapsUrl());
      dockMap.setAttribute("target", "_blank");
      dockMap.setAttribute("rel", "noopener noreferrer");
    }
  }

  function getStoredLanguage() {
    try {
      var saved = window.localStorage && window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === "kn" ? "kn" : "en";
    } catch (_err) {
      return "en";
    }
  }

  function saveLanguage(lang) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      }
    } catch (_err) {
      /* Storage unavailable */
    }
  }

  function t(key, fallback) {
    var all = window.SCHOOL_DATA && window.SCHOOL_DATA.translations;
    if (all) {
      var currentDict = all[activeLang];
      if (currentDict && Object.prototype.hasOwnProperty.call(currentDict, key)) {
        return currentDict[key];
      }
      var enDict = all.en;
      if (enDict && Object.prototype.hasOwnProperty.call(enDict, key)) {
        return enDict[key];
      }
    }
    return fallback !== undefined ? fallback : "";
  }

  function onLanguageChange(fn) {
    if (typeof fn === "function" && langListeners.indexOf(fn) === -1) {
      langListeners.push(fn);
    }
  }

  function pick(item, enKey, knKey) {
    if (!item) {
      return "";
    }
    if (activeLang === "kn" && item[knKey]) {
      return item[knKey];
    }
    return item[enKey] || "";
  }

  function applyLanguage(lang) {
    activeLang = lang === "kn" ? "kn" : "en";
    if (document.documentElement) {
      document.documentElement.setAttribute("lang", activeLang);
    }

    var pageId = document.body && document.body.getAttribute("data-page");
    if (pageId) {
      var localizedDocTitle = t("docTitle." + pageId);
      if (localizedDocTitle) {
        document.title = localizedDocTitle;
      }
    }

    var textNodes = document.querySelectorAll("[data-i18n]");
    textNodes.forEach(function (node) {
      var key = node.getAttribute("data-i18n");
      var val = t(key);
      if (val) {
        node.textContent = val;
      }
    });

    var altNodes = document.querySelectorAll("[data-i18n-alt]");
    altNodes.forEach(function (node) {
      var key = node.getAttribute("data-i18n-alt");
      var val = t(key);
      if (val) {
        node.setAttribute("alt", val);
      }
    });

    var ariaNodes = document.querySelectorAll("[data-i18n-aria-label]");
    ariaNodes.forEach(function (node) {
      var key = node.getAttribute("data-i18n-aria-label");
      var val = t(key);
      if (val) {
        node.setAttribute("aria-label", val);
      }
    });

    var langSwitch = document.getElementById("lang-switch");
    if (langSwitch) {
      var btns = langSwitch.children;
      for (var i = 0; i < btns.length; i += 1) {
        var btn = btns[i];
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang") === activeLang));
      }
    }

    var welcomeImg = document.getElementById("hero-welcome-img");
    var welcomeKn = document.getElementById("hero-welcome-kn");
    if (welcomeImg && welcomeKn) {
      welcomeImg.hidden = activeLang === "kn";
      welcomeKn.hidden = activeLang !== "kn";
    }

    langListeners.forEach(function (fn) {
      fn(activeLang);
    });
  }

  function triggerI18nSwap() {
    if (typeof document.querySelectorAll !== "function") {
      return;
    }
    var targets = document.querySelectorAll("[data-i18n], #hero-title, #hero-subtitle, #intro-body, #principal-quote, #principal-message, #home-video-section, #events-grid, #history-timeline, #history-record-note, #history-founders-grid, #history-facts-grid, #history-infra-grid, #history-enrollment-grid, #results-kpi-grid, #results-yearly-grid, #results-merit-grid, #results-accordions, #results-holistic-grid");
    targets.forEach(function (node) {
      if (!node || !node.classList) return;
      node.classList.remove("i18n-swap");
      if (typeof node.offsetWidth === "number") {
        void node.offsetWidth;
      }
      node.classList.add("i18n-swap");
    });
  }

  function setupScrollTideBar() {
    var bar = document.getElementById("scroll-tide-bar");
    if (!bar || typeof window.addEventListener !== "function") {
      return;
    }
    var ticking = false;
    function updateBar() {
      ticking = false;
      var docEl = document.documentElement;
      var scrollTop = window.scrollY || (docEl && docEl.scrollTop) || 0;
      var maxScroll = docEl ? (docEl.scrollHeight - window.innerHeight) : 0;
      var pct = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
      bar.value = Math.round(pct * 1000);
    }
    window.addEventListener("scroll", function () {
      if (!ticking) {
        ticking = true;
        if (typeof window.requestAnimationFrame === "function") {
          window.requestAnimationFrame(updateBar);
        } else {
          updateBar();
        }
      }
    }, { passive: true });
    updateBar();
  }

  var revealObserver = null;

  function ensureRevealObserver() {
    if (revealObserver || typeof window.IntersectionObserver !== "function") {
      return revealObserver;
    }
    revealObserver = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    return revealObserver;
  }

  function observeReveals(rootNode) {
    var scope = rootNode || document;
    if (!scope || typeof scope.querySelectorAll !== "function") {
      return;
    }
    var items = scope.querySelectorAll(".reveal-item");
    var prefersReduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var observer = prefersReduced ? null : ensureRevealObserver();

    items.forEach(function (item, idx) {
      if (item.classList.contains("is-visible")) {
        return;
      }
      if (!item.classList.contains("reveal-delay-0") &&
          !item.classList.contains("reveal-delay-1") &&
          !item.classList.contains("reveal-delay-2") &&
          !item.classList.contains("reveal-delay-3")) {
        item.classList.add("reveal-delay-" + (idx % 3));
      }
      var inView = typeof item.getBoundingClientRect === "function" &&
        typeof window.innerHeight === "number" &&
        item.getBoundingClientRect().top <= window.innerHeight * 0.98;

      if (!observer || inView) {
        item.classList.add("is-visible");
      } else {
        observer.observe(item);
      }
    });
  }

  function setLanguage(lang) {
    var nextLang = lang === "kn" ? "kn" : "en";
    saveLanguage(nextLang);
    applyLanguage(nextLang);
    triggerI18nSwap();
  }

  function setupLanguageToggle() {
    var langSwitch = document.getElementById("lang-switch");
    if (!langSwitch) {
      var headerTop = document.querySelector(".header-top");
      if (!headerTop) {
        return;
      }
      var actions = headerTop.querySelector(".header-actions");
      if (!actions) {
        actions = el("div", "header-actions");
        headerTop.appendChild(actions);
      }
      langSwitch = el("div", "lang-switch");
      langSwitch.setAttribute("id", "lang-switch");
      langSwitch.setAttribute("role", "group");
      langSwitch.setAttribute("aria-label", t("lang.groupLabel", "Language selection"));

      var enBtn = el("button", "lang-btn", "ENG");
      enBtn.setAttribute("type", "button");
      enBtn.setAttribute("data-lang", "en");
      var knBtn = el("button", "lang-btn", "ಕನ್ನಡ");
      knBtn.setAttribute("type", "button");
      knBtn.setAttribute("data-lang", "kn");
      knBtn.setAttribute("lang", "kn");

      langSwitch.appendChild(enBtn);
      langSwitch.appendChild(knBtn);
      actions.insertBefore(langSwitch, actions.firstChild);
    }

    var buttons = langSwitch.children;
    for (var i = 0; i < buttons.length; i += 1) {
      (function (btn) {
        btn.addEventListener("click", function () {
          setLanguage(btn.getAttribute("data-lang"));
        });
      })(buttons[i]);
    }
  }

  window.SCHOOL_UI = {
    FALLBACK_IMAGE: FALLBACK_IMAGE,
    el: el,
    clearNode: clearNode,
    createIcon: createIcon,
    createOrbButton: createOrbButton,
    createSoftPillButton: createSoftPillButton,
    attachImageFallback: attachImageFallback,
    escapeHtml: escapeHtml,
    secureExternalLinks: secureExternalLinks,
    setupProtectedForms: setupProtectedForms,
    observeReveals: observeReveals,
    t: t,
    pick: pick,
    getLanguage: function () { return activeLang; },
    setLanguage: setLanguage,
    onLanguageChange: onLanguageChange,
    SCHOOL_MAPS_URL: SCHOOL_MAPS_URL,
    getSchoolMapsUrl: getSchoolMapsUrl,
    isSafeAssetPath: isSafeAssetPath,
    isSafeHttpsUrl: isSafeHttpsUrl,
    isValidYouTubeId: isValidYouTubeId
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.add("js-reveal");
    }
    setupMobileNav();
    hydrateContactsInLayout();
    secureExternalLinks();
    setupProtectedForms();
    setupLanguageToggle();
    applyLanguage(getStoredLanguage());
    setupScrollTideBar();
    observeReveals(document);
  });
})();
