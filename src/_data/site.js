/**
 * Central site configuration.
 *
 * Empty optional values are hidden on the website.
 */
module.exports = {
    name: "Florian Velser",
    initials: "FV",
    role: "Python / Full-stack developer",
    tagline: "I am a passionate programmer with experience in web development and Python programming.",

    // Used for canonical URLs, Open Graph tags and the sitemap.
    url: "https://florianvelser.de",
    lang: "en",
    locale: "en_US",

    yearsCoding: "8+",

    location: "Germany",
    timezone: "CET (UTC+1)",

    languages: ["German (native)", "English (good)"],

    // Status shown on the home page and about page.
    // Set `open` to false to show it in amber instead of green.
    availability: {
        open: true,
        label: "Dual student at Weidmüller",
    },

    // Optional reply time on the contact page. Leave empty ("") to hide it.
    responseTime: "",

    // Path to a CV PDF placed in src/ (e.g. "/cv.pdf"). Leave empty ("") to hide the button.
    cv: "",

    // Portrait for the about page, e.g. "/images/portrait.webp". Leave empty for the monogram.
    portrait: "",

    // Empty values are hidden everywhere.
    social: {
        github: "https://github.com/florianvelser",
        linkedin: "",
        email: "kontakt@florianvelser.de",
    },

    // Data for the legal notice (Impressum) and privacy policy
    legal: {
        name: "Florian Velser",
        street: "Richard Wagner Straße 6",
        city: "32657 Lemgo",
        country: "Germany",
        email: "kontakt@florianvelser.de",
        phone: "", // optional
        vatId: "", // USt-IdNr., only if you have one
        businessId: "", // Wirtschafts-Identifikationsnummer, only if you have one
        // Provider of the VPS and the mailbox
        hoster: "IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany",
        lastUpdated: "December 2026",
    },
};
