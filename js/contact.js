(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var contacts = window.SCHOOL_DATA && window.SCHOOL_DATA.contacts;
    var UI = window.SCHOOL_UI;
    if (!contacts || !UI) {
      return;
    }

    var addressEl = document.getElementById("contact-full-address");
    var hoursEl = document.getElementById("contact-office-hours");
    var mapIframe = document.getElementById("contact-map-iframe");
    var mapOpenLink = document.getElementById("contact-map-open-link");

    function renderLocalizedContact() {
      if (addressEl) {
        addressEl.textContent = UI.pick(contacts, "fullAddress", "fullAddressKn");
      }
      if (hoursEl) {
        hoursEl.textContent = UI.pick(contacts, "officeHours", "officeHoursKn");
      }
    }

    if (mapIframe && UI.isSafeHttpsUrl(contacts.googleMapsEmbedUrl, ["www.google.com", "maps.google.com"])) {
      mapIframe.setAttribute("src", contacts.googleMapsEmbedUrl);
      mapIframe.setAttribute("title", contacts.mapTitle || "School location map");
    }

    var mapsHref = typeof UI.getSchoolMapsUrl === "function"
      ? UI.getSchoolMapsUrl()
      : "https://maps.app.goo.gl/zNx91WnNF9t39QZg9?g_st=ac";
    if (mapOpenLink && UI.isSafeHttpsUrl(mapsHref, ["maps.app.goo.gl", "www.google.com", "maps.google.com"])) {
      mapOpenLink.setAttribute("href", mapsHref);
      mapOpenLink.setAttribute("target", "_blank");
      mapOpenLink.setAttribute("rel", "noopener noreferrer");
    }

    if (typeof UI.onLanguageChange === "function") {
      UI.onLanguageChange(renderLocalizedContact);
    }
    renderLocalizedContact();
  });
})();
