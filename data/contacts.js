window.SCHOOL_DATA = window.SCHOOL_DATA || {};

var SCHOOL_MAPS_URL = "https://maps.app.goo.gl/zNx91WnNF9t39QZg9?g_st=ac";

function getSchoolMapsUrl() {
  return SCHOOL_MAPS_URL;
}

window.SCHOOL_DATA.SCHOOL_MAPS_URL = SCHOOL_MAPS_URL;
window.SCHOOL_DATA.getSchoolMapsUrl = getSchoolMapsUrl;

window.SCHOOL_DATA.contacts = {
  schoolName: "St. Peter's Higher Primary School",
  shortAddress: "Kottara, Derebail, Mangalore - 575006",
  fullAddress: "St. Peter's Higher Primary School, Kottara, Derebail, Mangalore - 575006, Karnataka, India",
  fullAddressKn: "ಸೇಂಟ್ ಪೀಟರ್ಸ್ ಹಿರಿಯ ಪ್ರಾಥಮಿಕ ಶಾಲೆ, ಕೊಟ್ಟಾರ, ದೇರೆಬೈಲ್, ಮಂಗಳೂರು - 575006, ಕರ್ನಾಟಕ, ಭಾರತ",
  principalLabel: "Headmistress",
  phoneDisplay: "+91 97314 37452",
  phoneHref: "tel:+919731437452",
  emails: [
    "patricialobo452@gmail.com",
    "stpetersschool201@gmail.com"
  ],
  officeHours: "Monday to Friday : 9:00 AM – 4:00 PM | Saturday : 9:00 AM – 12:30 PM",
  officeHoursKn: "ಸೋಮವಾರದಿಂದ ಶುಕ್ರವಾರ : ಬೆಳಿಗ್ಗೆ 9:00 – ಸಂಜೆ 4:00 | ಶನಿವಾರ : ಬೆಳಿಗ್ಗೆ 9:00 – ಮಧ್ಯಾಹ್ನ 12:30",
  SCHOOL_MAPS_URL: SCHOOL_MAPS_URL,
  getSchoolMapsUrl: getSchoolMapsUrl,
  googleMapsEmbedUrl:
    "https://www.google.com/maps?q=St.+Peter%27s+Higher+Primary+School,+Kottara,+Derebail,+Mangalore+575006&output=embed",
  googleMapsOpenUrl: SCHOOL_MAPS_URL,
  mapTitle: "Location map of St. Peter's Higher Primary School, Kottara, Derebail, Mangalore"
};
