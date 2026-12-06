// Divy Darshan theme script (loaded on every page by app/[[...slug]]/route.js).
// 1. Hero "tilted moving wall". 2. Puja and Bhet only (hide switched-off sections).
// Last: login popup by email, in place of the old phone-number login modal.

// Hero "tilted moving wall": adds a third column of photos next to the site's two.
// The site only puts a photo into a frame once the frame comes into view, so the
// column is built from the photo files themselves rather than copied from the
// page. It is added only after React has rendered the hero (a photo is present),
// so it never interferes with hydration. Purely decorative: hidden from screen
// readers. If the hero isn't there, it does nothing.
(function () {
  var SELECTOR = ".h-\\[560px\\].lg\\:block > .grid";
  // Photos in /assets/home/marquee/, in a different order from the other columns.
  var PHOTOS = [7, 3, 9, 1, 5, 8];
  var tries = 0;

  function photoUrl(n) {
    return "/_next/image?url=%2Fassets%2Fhome%2Fmarquee%2F" + n + "img.webp&w=640&q=75";
  }

  function group(hidden) {
    var g = document.createElement("div");
    g.className = "flex flex-col items-center gap-6 pb-6";
    if (hidden) g.setAttribute("aria-hidden", "true");
    PHOTOS.forEach(function (n) {
      var frame = document.createElement("div");
      frame.className = "flex items-center rounded-2xl overflow-clip justify-center";
      var holder = document.createElement("div");
      holder.className = "w-fit h-fit aspect-auto";
      var img = document.createElement("img");
      img.src = photoUrl(n);
      img.alt = "";
      img.decoding = "async";
      img.className = "object-cover";
      holder.appendChild(img);
      frame.appendChild(holder);
      g.appendChild(frame);
    });
    return g;
  }

  function addThirdColumn() {
    var grid = document.querySelector(SELECTOR);
    if (!grid) return true; // not the home page
    if (grid.querySelector(".dd-wall-col3")) return true;
    if (!grid.querySelector("img")) return false; // React hasn't rendered the hero yet

    var column = document.createElement("div");
    column.className = "relative h-full overflow-hidden dd-wall-col3";
    column.setAttribute("aria-hidden", "true");
    var marquee = document.createElement("div");
    marquee.className = "flex flex-col animate-vertical-marquee";
    marquee.appendChild(group(false));
    marquee.appendChild(group(true)); // second copy makes the scroll loop seamless
    column.appendChild(marquee);
    grid.appendChild(column);
    return true;
  }

  function poll() {
    if (addThirdColumn() || ++tries > 60) return;
    setTimeout(poll, 250);
  }

  if (document.readyState === "complete") poll();
  else window.addEventListener("load", poll);
})();

// Puja and Bhet only: Siddha Store, Panchang, Rashifal, Gyan, Blogs and Festivals are
// switched off. divydarshan.css hides every link to them; this hides a section, card
// or list whose links ALL go there (e.g. "Trending topics"), so nothing is left empty.
// Sections with any other link are left alone. Re-applied when React changes the page.
(function () {
  var REMOVED = /^\/(?:(?:hi|bn|gu|kn|ml|mr|ta|te)\/)?(?:siddha-store|panchang|rashifal|gyan|blogs?|festivals)(?:[\/?#]|$)/;
  var CONTAINERS = "main section, footer div.pb-4, aside";

  function isRemoved(a) {
    var href = a.getAttribute("href") || "";
    try {
      var url = new URL(href, location.href);
      if (url.origin !== location.origin) return false;
      href = url.pathname;
    } catch (e) {}
    return REMOVED.test(href);
  }

  function apply() {
    var boxes = document.querySelectorAll(CONTAINERS);
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      if (box.hasAttribute("data-dd-hidden")) continue;
      var links = box.querySelectorAll("a[href]");
      if (!links.length) continue;
      var all = true;
      for (var j = 0; j < links.length; j++) {
        if (!isRemoved(links[j])) {
          all = false;
          break;
        }
      }
      if (all) {
        box.style.display = "none";
        box.setAttribute("data-dd-hidden", "");
      }
    }
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      apply();
    });
  }

  function start() {
    apply();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }

  // After load, so React has hydrated the page before anything is hidden.
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();

// Header and menu: more options next to Puja and Bhet, all of them working.
// - Desktop header: "Upcoming Pujas" and "How it works" (sections of the home page), and
//   "Help" (WhatsApp) once CONTACT.whatsapp is filled in. The leftover Panchang menu is
//   hidden by divydarshan.css.
// - Mobile menu: the empty "Explore" grid gets Puja, Bhet, Upcoming Pujas and How it works.
//   Its Help link (the old site's WhatsApp) goes to CONTACT.whatsapp, or is hidden until
//   that is set.
// - Mobile bottom bar: the old site's logo tab becomes "Home".
// Everything is added after the page has loaded and React has hydrated it, and added
// again if React re-renders the header or opens the menu.
(function () {
  // Your own support numbers, with country code and no "+" (e.g. "919876543210").
  // whatsapp: the Help links and the green WhatsApp button on puja pages.
  // phone: the blue "Call Us" button on puja pages.
  // Empty: the Help links are not shown, and the puja page buttons keep the old site's number.
  var CONTACT = { whatsapp: "", phone: "" };

  var LANG_PREFIX = /^\/(hi|bn|gu|kn|ml|mr|ta|te)(?:\/|$)/;
  var LABELS = {
    en: { upcoming: "Upcoming Pujas", how: "How it works", help: "Help", home: "Home", puja: "Puja", bhet: "Bhet" },
    hi: { upcoming: "आगामी पूजा", how: "कैसे काम करता है", help: "सहायता", home: "होम", puja: "पूजा", bhet: "भेंट" },
    bn: { upcoming: "আসন্ন পূজা", how: "কীভাবে কাজ করে", help: "সাহায্য", home: "হোম", puja: "পূজা", bhet: "ভেট" },
    gu: { upcoming: "આગામી પૂજા", how: "કેવી રીતે કામ કરે છે", help: "મદદ", home: "હોમ", puja: "પૂજા", bhet: "ભેટ" },
    kn: { upcoming: "ಮುಂಬರುವ ಪೂಜೆ", how: "ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ", help: "ಸಹಾಯ", home: "ಮುಖಪುಟ", puja: "ಪೂಜೆ", bhet: "ಭೇಟ್" },
    ml: { upcoming: "വരാനിരിക്കുന്ന പൂജ", how: "എങ്ങനെ പ്രവർത്തിക്കുന്നു", help: "സഹായം", home: "ഹോം", puja: "പൂജ", bhet: "ഭേട്ട്" },
    mr: { upcoming: "आगामी पूजा", how: "कसे काम करते", help: "मदत", home: "होम", puja: "पूजा", bhet: "भेट" },
    ta: { upcoming: "வரவிருக்கும் பூஜை", how: "எப்படி செயல்படுகிறது", help: "உதவி", home: "முகப்பு", puja: "பூஜை", bhet: "பேட்" },
    te: { upcoming: "రాబోయే పూజ", how: "ఎలా పనిచేస్తుంది", help: "సహాయం", home: "హోమ్", puja: "పూజ", bhet: "భేట్" },
  };

  var m = location.pathname.match(LANG_PREFIX);
  var lang = m ? m[1] : "en";
  var home = m ? "/" + lang : "/";
  var L = LABELS[lang];
  var OLD_HELP = 'a[href*="phone=918044630858"]';
  var OLD_PHONE = 'a[href^="tel:+918044630858"]';

  // Home page sections the links go to (the same markup in every language).
  var ANCHORS = {
    upcoming: "main section.w-full.flex-col.gap-6.py-10",
    "how-it-works": "main section.from-pink_600",
  };

  function homeLink(id) {
    return (location.pathname === home ? "" : home) + "#" + id;
  }

  function helpLink() {
    return "https://wa.me/" + CONTACT.whatsapp;
  }

  function items() {
    var list = [
      { key: "upcoming", href: homeLink("upcoming"), label: L.upcoming },
      { key: "how", href: homeLink("how-it-works"), label: L.how },
    ];
    if (CONTACT.whatsapp) list.push({ key: "help", href: helpLink(), label: L.help, external: true });
    return list;
  }

  function markAnchors() {
    for (var id in ANCHORS) {
      var el = document.querySelector(ANCHORS[id]);
      if (el && !el.id) {
        el.id = id;
        el.style.scrollMarginTop = "80px";
      }
    }
  }

  // Desktop header: copies of the Puja link, so they look and behave the same.
  function desktopNav() {
    var nav = document.querySelector("header nav.type-link");
    if (!nav || nav.querySelector("[data-dd-nav]")) return;
    var model = nav.querySelector('a[href$="/puja"]');
    if (!model) return;
    items().forEach(function (item) {
      var a = model.cloneNode(true);
      a.setAttribute("href", item.href);
      a.setAttribute("data-dd-nav", item.key);
      a.firstChild.nodeValue = item.label;
      if (item.external) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      nav.appendChild(a);
    });
  }

  // Mobile menu "Explore" grid: copies of its own cards (whose links are all hidden).
  var EMOJI = { puja: "🪔", bhet: "🙏", upcoming: "📅", how: "📖", help: "💬" };
  function drawerExplore() {
    var grids = document.querySelectorAll("nav.gap-section-head > div.grid");
    for (var i = 0; i < grids.length; i++) {
      var grid = grids[i];
      if (grid.querySelector("[data-dd-nav]")) continue;
      var model = grid.querySelector("a");
      if (!model) continue;
      var list = [
        { key: "puja", href: (m ? home : "") + "/puja", label: L.puja },
        { key: "bhet", href: (m ? home : "") + "/bhet", label: L.bhet },
      ].concat(items());
      list.forEach(function (item) {
        var a = model.cloneNode(true);
        a.setAttribute("href", item.href);
        a.setAttribute("data-dd-nav", item.key);
        var img = a.querySelector("img");
        if (img) {
          var icon = document.createElement("span");
          icon.className = "size-10 shrink-0 flex items-center justify-center";
          icon.style.fontSize = "28px";
          icon.style.lineHeight = "1";
          icon.setAttribute("aria-hidden", "true");
          icon.textContent = EMOJI[item.key];
          img.replaceWith(icon);
        }
        var text = a.querySelector("span.line-clamp-2") || a.lastElementChild;
        if (text) text.textContent = item.label;
        if (item.external) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        // A link to a section of the page it is on doesn't load a new page: close the menu.
        a.addEventListener("click", function () {
          var menu = this.closest("div.fixed.inset-0");
          var close = menu && menu.querySelector("button[aria-label]");
          if (close && this.getAttribute("href").charAt(0) === "#") close.click();
        });
        grid.appendChild(a);
      });
    }
  }

  // The old site's WhatsApp Help link: to CONTACT.whatsapp, or hidden.
  // Puja pages' "Call Us" and "Chat on WhatsApp" buttons: to CONTACT.phone and
  // CONTACT.whatsapp once those are filled in.
  function openWhatsApp(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    window.open(helpLink(), "_blank", "noopener");
  }
  function helpButton() {
    var links = document.querySelectorAll(OLD_HELP);
    for (var i = 0; i < links.length; i++) {
      if (CONTACT.whatsapp) links[i].setAttribute("href", helpLink());
      else links[i].style.display = "none";
    }
    var calls = document.querySelectorAll(OLD_PHONE);
    for (var j = 0; j < calls.length; j++) {
      var chat = calls[j].parentElement.querySelector("button.bg-green_500");
      if (chat && CONTACT.whatsapp && !chat.hasAttribute("data-dd-contact")) {
        chat.setAttribute("data-dd-contact", "");
        chat.addEventListener("click", openWhatsApp, true);
      }
      if (CONTACT.phone) calls[j].setAttribute("href", "tel:+" + CONTACT.phone);
    }
  }

  // Mobile bottom bar: the logo tab (link to the home page) becomes "Home".
  function bottomBar() {
    var tabs = document.querySelectorAll("nav.fixed.bottom-0 a");
    for (var i = 0; i < tabs.length; i++) {
      var a = tabs[i];
      if (a.getAttribute("href") !== home) continue;
      // The old logo is one glyph, or two (shape and accent colour) on the current page.
      var glyphs = a.querySelectorAll(".tab-glyph");
      for (var j = 0; j < glyphs.length; j++) {
        var g = glyphs[j];
        if (/utsav[a-z-]*-accent/.test(g.className)) {
          g.style.display = "none";
          continue;
        }
        var url = "url(/assets/tabs/home" + (/utsav-active/.test(g.className) ? "-active" : "") + ".svg)";
        if (g.style.getPropertyValue("--tab-glyph") !== url) g.style.setProperty("--tab-glyph", url);
      }
      var label = a.querySelector(".type-tab-label") || a.lastElementChild;
      if (label && label.textContent !== L.home) label.textContent = L.home;
    }
  }

  function apply() {
    markAnchors();
    desktopNav();
    drawerExplore();
    helpButton();
    bottomBar();
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      apply();
    });
  }

  function start() {
    apply();
    // The sections only get their ids now, so go to the one in the address ourselves.
    var target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: "smooth" });
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();

// The old site's name in the page text becomes Divy Darshan, in every language.
// The text comes from the original site's own JS, so it is changed in the page after React
// has rendered it (and again whenever React changes it), never before, so hydration is
// untouched. Only the brand is changed: in Indian languages the same word also means
// "festival", so each language has its own patterns for the brand forms only.
// Not changed: the legal pages and About Us. They are the old company's own documents
// and need your own text instead.
(function () {
  var SKIP_PAGES = /^\/(?:(?:hi|bn|gu|kn|ml|mr|ta|te)\/)?(?:about-us|terms-of-use|privacy-and-cookie-policy|refund-policy|vendor-terms-policy)\/?$/;
  if (SKIP_PAGES.test(location.pathname)) return;

  var m = location.pathname.match(/^\/(hi|bn|gu|kn|ml|mr|ta|te)(?:\/|$)/);
  var lang = m ? m[1] : "en";
  var END = "(?=\\s|[?:,.!।)\"']|$)";

  var ENGLISH = [
    // Footer copyright line: the old company becomes Divy Darshan.
    // (every language: the company name up to "Ltd." / "लि." / "লিমিটেড।" etc.)
    [/©\s*[\d০-৯]{4}\s+(?:Nirvann|निर्वाण|নির্বান|નિર્વાણ|ನಿರ್ವಣ್).*?(?:Ltd|लि|লিমিটেড|લિ|ಲಿಮಿಟೆಡ್)[.।]/g, "© " + new Date().getFullYear() + " Divy Darshan."],
    [/\b(?:the )?Utsav App\b/g, "Divy Darshan"],
    [/\bUTSAV APP\b/g, "DIVY DARSHAN"],
    [/\bUtsav\b/g, "Divy Darshan"],
  ];
  var RULES = {
    hi: [
      [/उत्सव\s?(?:ऐप|एप|App)/g, "दिव्य दर्शन"],
      [new RegExp("उत्सव(?=\\s(?:पर|के|को|का|की|से|में|ने)" + END + "|\\s?[?:,।]|\\s*$)", "g"), "दिव्य दर्शन"],
    ],
    mr: [
      [/उत्सव\s?(?:अ‍ॅप|ॲप|अॅप|App)/g, "दिव्य दर्शन"],
      [new RegExp("उत्सव(?=(?:सोबत|वरील|वर|बद्दल|ला|चे|ची|चा)" + END + "|\\sहे" + END + "|[?:,।]|$)", "g"), "दिव्य दर्शन"],
    ],
    bn: [[new RegExp("উৎসব(?=(?:ের|এর|ে|কে)?" + END + ")(?!\\sও\\s)", "g"), "দিব্য দর্শন"]],
    gu: [[new RegExp("ઉત્સવ(?=(?:ને|ની|નો|ના|માં)?" + END + ")", "g"), "દિવ્ય દર્શન"]],
    kn: [[new RegExp("ಉತ್ಸವ್?(?=(?:ದೊಂದಿಗೆ|ವು|ದಲ್ಲಿ|ದ|ಕ್ಕೆ)?" + END + ")", "g"), "ದಿವ್ಯ ದರ್ಶನ"]],
    ml: [
      [/ഉത്സവിനൊപ്പം/g, "ദിവ്യ ദർശനൊപ്പം"],
      [/ഉത്സവിനെക്കുറിച്ച്/g, "ദിവ്യ ദർശനെക്കുറിച്ച്"],
      [/ഉത്സവിലെ/g, "ദിവ്യ ദർശനിലെ"],
      [/ഉത്സവിൽ/g, "ദിവ്യ ദർശനിൽ"],
      [/ഉത്സവിന്/g, "ദിവ്യ ദർശന്"],
      [/ഉത്സവ്/g, "ദിവ്യ ദർശൻ"],
    ],
    ta: [[/உத்சவ்/g, "திவ்ய தர்ஷன்"]],
    te: [[/ఉత్సవ్/g, "దివ్య దర్శన్"]],
  };
  var rules = (RULES[lang] || []).concat(ENGLISH);
  var TEST = /Nirvann|निर्वाण|নির্বান|નિર્વાણ|ನಿರ್ವಣ್|utsav|उत्सव|উৎসব|ઉત્સવ|ಉತ್ಸವ|ഉത്സവ|உத்சவ்|ఉత్సవ్/i;

  function fix(text) {
    if (!TEST.test(text)) return text;
    for (var i = 0; i < rules.length; i++) text = text.replace(rules[i][0], rules[i][1]);
    return text;
  }

  function fixNode(node) {
    var v = node.nodeValue;
    if (!v || !TEST.test(v)) return;
    var p = node.parentNode;
    if (p && /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(p.nodeName)) return;
    var out = fix(v);
    if (out !== v) node.nodeValue = out;
  }

  function fixTree(root) {
    if (root.nodeType === 3) return fixNode(root);
    if (root.nodeType !== 1) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (var n = walker.nextNode(); n; n = walker.nextNode()) fixNode(n);
  }

  function fixTitle() {
    var t = fix(document.title);
    if (t !== document.title) document.title = t;
  }

  function start() {
    fixTree(document.body);
    fixTitle();
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === "characterData") fixNode(r.target);
        else for (var j = 0; j < r.addedNodes.length; j++) fixTree(r.addedNodes[j]);
      }
      fixTitle();
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();

// Login: a popup like the old pages' login modal, but by email (the old one asked for a
// phone number and showed the old brand). The header's Login button opens it; if the old
// modal opens any other way it is closed and this one opens instead. Steps: email → 6-digit
// code (emailed) → first login only: confirm the name (the server already named the account
// from the email address, so closing the popup there still leaves the user logged in). It uses /api/v1/auth/otp/*, which sets the
// session cookie, then writes the user into the old pages' store (localStorage
// "utsav_data", as app/(account)/_lib/client.ts does) and reloads, so the header shows them.
(function () {
  var LANG = (location.pathname.match(/^\/(hi|bn|gu|kn|ml|mr|ta|te)(?=\/|$)/) || [])[1] || "en";
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var EN = {
    sideTitle: "Start your spiritual journey with us.",
    sideText: "Book pujas at famous temples in your name and gotra, and offer bhet & seva from home.",
    points: ["Puja video on WhatsApp", "Prasad delivered to your home", "Safe & secure payments"],
    emailTitle: "Enter your email",
    emailNote: "We will email you a 6-digit login code",
    emailPh: "Enter your email",
    getOtp: "Get OTP",
    codeTitle: "Enter the 6-digit code",
    sentTo: "Code sent to",
    change: "Change",
    spam: "Not in your inbox? Check the Spam / Promotions folder.",
    verify: "Verify",
    resend: "Resend code",
    resendIn: "Resend in",
    nameTitle: "Confirm your name",
    nameNote: "Your puja will be done in this name. Change it if needed.",
    wait: "Please wait…",
    namePh: "Enter your name",
    save: "Continue",
    testCode: "Test code (development)",
    badEmail: "Enter a valid email address.",
    failed: "Something went wrong. Please try again.",
    agree: "By signing in you agree to Divy Darshan's",
    terms: "T&C",
    and: "and",
    privacy: "Privacy Policy",
    refund: "Refund Policy",
    close: "Close",
  };
  var HI = {
    sideTitle: "हमारे साथ अपनी आध्यात्मिक यात्रा शुरू करें।",
    sideText: "प्रसिद्ध मंदिरों में अपने नाम और गोत्र से पूजा बुक करें, और घर बैठे भेंट व सेवा अर्पित करें।",
    points: ["पूजा का वीडियो WhatsApp पर", "प्रसाद आपके घर तक", "सुरक्षित भुगतान"],
    emailTitle: "अपना ईमेल दर्ज करें",
    emailNote: "हम आपके ईमेल पर 6 अंकों का लॉगिन कोड भेजेंगे",
    emailPh: "अपना ईमेल दर्ज करें",
    getOtp: "OTP पाएँ",
    codeTitle: "6 अंकों का कोड दर्ज करें",
    sentTo: "कोड भेजा गया",
    change: "बदलें",
    spam: "इनबॉक्स में नहीं दिखा? Spam / Promotions फ़ोल्डर देखें।",
    verify: "जाँचें",
    resend: "कोड दोबारा भेजें",
    resendIn: "दोबारा भेजें",
    nameTitle: "अपने नाम की पुष्टि करें",
    nameNote: "आपकी पूजा इसी नाम से होगी। ज़रूरत हो तो बदल लें।",
    wait: "कृपया रुकें…",
    namePh: "अपना नाम दर्ज करें",
    save: "आगे बढ़ें",
    testCode: "टेस्ट कोड (डेवलपमेंट)",
    badEmail: "सही ईमेल पता दर्ज करें।",
    failed: "कुछ गड़बड़ हुई। कृपया फिर से कोशिश करें।",
    agree: "लॉगिन करके आप दिव्य दर्शन की",
    terms: "नियम व शर्तें",
    and: "और",
    privacy: "गोपनीयता नीति",
    refund: "रिफंड नीति",
    close: "बंद करें",
  };
  var t = LANG === "hi" ? HI : EN;
  var path = function (p) {
    return LANG === "en" ? p : "/" + LANG + p;
  };

  // ------------------------------------------------------------ API
  function api(p, body, method) {
    return fetch("/api/v1/" + p, {
      method: method || "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (res.ok) return data;
          var e = data && data.error;
          throw new Error((e && ((e.details && e.details[0] && e.details[0].message) || e.message)) || t.failed);
        });
    });
  }

  // The old pages' store: zustand "utsav_data", AES-GCM with a SHA-256 key of a fixed string,
  // saved as "v2:" + base64(iv + ciphertext).
  var STORE = "utsav_data";
  function storeKey() {
    return crypto.subtle
      .digest("SHA-256", new TextEncoder().encode("AIzaSyAxUwyrofmYdruofmjegrBVtJW-swUhCJ8"))
      .then(function (hash) {
        return crypto.subtle.importKey("raw", hash, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      });
  }
  function saveUser(me) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve();
    return storeKey()
      .then(function (key) {
        var raw = localStorage.getItem(STORE);
        var read =
          raw && raw.indexOf("v2:") === 0
            ? (function () {
                var bytes = Uint8Array.from(atob(raw.slice(3)), function (c) {
                  return c.charCodeAt(0);
                });
                return crypto.subtle
                  .decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12))
                  .then(function (plain) {
                    var parsed = JSON.parse(new TextDecoder().decode(plain));
                    return parsed && typeof parsed.state === "object" ? parsed : null;
                  })
                  .catch(function () {
                    return null;
                  });
              })()
            : Promise.resolve(null);
        return read.then(function (store) {
          store = store || { state: {}, version: 2 };
          var auth = store.state.AuthSlice || {};
          store.state.AuthSlice = Object.assign({}, auth, {
            lastPaymentOption: null,
            user: {
              name: me.name,
              uid: me.id,
              authType: "1766",
              email: me.email,
              contact: me.phone || me.email,
              isLoggedIn: true,
              gotra: me.gotra,
              offeringName: [],
              dp: null,
              alternateContact: null,
              language: me.language,
              alias: null,
              userSavedAddID: null,
              preferredUPIApp: null,
            },
          });
          store.version = 2;
          var iv = crypto.getRandomValues(new Uint8Array(12));
          return crypto.subtle
            .encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(JSON.stringify(store)))
            .then(function (cipher) {
              var all = new Uint8Array(12 + cipher.byteLength);
              all.set(iv, 0);
              all.set(new Uint8Array(cipher), 12);
              var bin = "";
              for (var i = 0; i < all.length; i++) bin += String.fromCharCode(all[i]);
              localStorage.setItem(STORE, "v2:" + btoa(bin));
            });
        });
      })
      .catch(function () {});
  }

  // ------------------------------------------------------------ popup
  var root = null;
  var fresh = function () {
    return { step: "email", email: "", code: "", devCode: null, wait: 0, busy: false, error: null, user: null };
  };
  var state = fresh();
  var timer = null;

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") n.textContent = attrs[k];
      else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) {
      if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }

  function open() {
    if (root) return;
    state = fresh();
    root = el("div", { class: "ddm", role: "dialog", "aria-modal": "true", "aria-labelledby": "ddm-title" });
    root.addEventListener("mousedown", function (e) {
      if (e.target === root) close();
    });
    document.addEventListener("keydown", onKey, true);
    document.documentElement.classList.add("ddm-lock");
    document.body.appendChild(root);
    render();
  }

  function close() {
    if (!root) return;
    clearInterval(timer);
    document.removeEventListener("keydown", onKey, true);
    document.documentElement.classList.remove("ddm-lock");
    root.remove();
    root = null;
    // Logged in already (closed on the name step): reload so the page shows the user.
    if (state.user) location.reload();
  }

  function onKey(e) {
    if (e.key === "Escape") close();
  }

  function set(patch) {
    for (var k in patch) state[k] = patch[k];
    render();
  }

  function run(promise) {
    set({ busy: true, error: null });
    return promise.then(
      function () {
        if (root) set({ busy: false });
      },
      function (err) {
        if (root) set({ busy: false, error: err.message || t.failed });
      },
    );
  }

  function send() {
    var email = state.email.trim();
    if (!EMAIL.test(email)) return set({ error: t.badEmail });
    return run(
      api("auth/otp/send", { email: email, lang: LANG, next: location.pathname + location.search }).then(function (res) {
        state.devCode = res.devCode || null;
        state.code = "";
        state.step = "code";
        state.wait = 30;
        clearInterval(timer);
        timer = setInterval(function () {
          state.wait -= 1;
          if (state.wait <= 0) clearInterval(timer);
          var r = root && root.querySelector(".ddm-resend");
          if (r) r.replaceWith(resendLine());
        }, 1000);
      }),
    );
  }

  function finish(user) {
    return saveUser(user).then(function () {
      location.reload();
      return new Promise(function () {}); // stay busy until the page reloads
    });
  }

  function verify(code) {
    return run(
      api("auth/otp/verify", { email: state.email.trim(), code: code }).then(function (res) {
        if (!res.isNew) return finish(res.user);
        // Logged in, with a name made from the email; let them confirm or change it.
        state.user = res.user;
        state.step = "name";
        return saveUser(res.user);
      }),
    );
  }

  function saveName(name) {
    if (name === state.user.name) return run(finish(state.user));
    return run(
      api("me", { name: name }, "PATCH").then(function (res) {
        return finish(Object.assign({}, state.user, res.user));
      }),
    );
  }

  function resendLine() {
    return el(
      "p",
      { class: "ddm-muted ddm-resend" },
      state.wait > 0
        ? [t.resendIn + " " + state.wait + "s"]
        : [el("button", { type: "button", class: "ddm-link", onclick: send, text: t.resend })],
    );
  }

  function render() {
    if (!root) return;
    var focus = null;
    var form;
    if (state.step === "email") {
      var email = el("input", {
        class: "ddm-input",
        type: "email",
        inputmode: "email",
        autocomplete: "email",
        maxlength: "254",
        placeholder: t.emailPh,
        "aria-label": t.emailPh,
      });
      email.value = state.email;
      email.addEventListener("input", function () {
        state.email = email.value;
        btn.disabled = state.busy || !EMAIL.test(email.value.trim());
      });
      var btn = el("button", { class: "ddm-btn", text: state.busy ? t.wait : t.getOtp });
      btn.disabled = state.busy || !EMAIL.test(state.email.trim());
      form = el("form", {}, [
        el("h3", { id: "ddm-title", class: "ddm-title", text: t.emailTitle }),
        el("p", { class: "ddm-muted", text: t.emailNote }),
        email,
        btn,
      ]);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!state.busy) send();
      });
      focus = email;
    } else if (state.step === "code") {
      // No maxlength: a pasted code may come with spaces or text around it ("470584 is your…");
      // only its digits are kept.
      var code = el("input", {
        class: "ddm-input ddm-otp",
        inputmode: "numeric",
        autocomplete: "one-time-code",
        "aria-label": t.codeTitle,
      });
      code.value = state.code;
      var vbtn = el("button", { class: "ddm-btn", text: state.busy ? t.wait : t.verify });
      vbtn.disabled = state.code.length !== 6;
      code.addEventListener("input", function () {
        var digits = code.value.replace(/\D/g, "").slice(0, 6);
        code.value = digits;
        state.code = digits;
        vbtn.disabled = state.busy || digits.length !== 6;
        if (digits.length === 6 && !state.busy) verify(digits);
      });
      form = el("form", {}, [
        el("h3", { id: "ddm-title", class: "ddm-title", text: t.codeTitle }),
        el("p", { class: "ddm-muted" }, [
          t.sentTo + " ",
          el("b", { text: state.email.trim() }),
          " · ",
          el("button", {
            type: "button",
            class: "ddm-link",
            text: t.change,
            onclick: function () {
              set({ step: "email", error: null, devCode: null });
            },
          }),
        ]),
        state.devCode ? el("p", { class: "ddm-note" }, [t.testCode + ": ", el("b", { text: state.devCode })]) : null,
        code,
        vbtn,
        resendLine(),
        el("p", { class: "ddm-muted ddm-small", text: t.spam }),
      ]);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!state.busy && code.value.length === 6) verify(code.value);
      });
      focus = code;
    } else {
      var name = el("input", { class: "ddm-input", autocomplete: "name", maxlength: "80", placeholder: t.namePh, "aria-label": t.namePh });
      name.value = (state.user && state.user.name) || "";
      var nbtn = el("button", { class: "ddm-btn", text: state.busy ? t.wait : t.save });
      nbtn.disabled = !name.value.trim();
      name.addEventListener("input", function () {
        nbtn.disabled = state.busy || !name.value.trim();
      });
      form = el("form", {}, [
        el("h3", { id: "ddm-title", class: "ddm-title", text: t.nameTitle }),
        el("p", { class: "ddm-muted", text: t.nameNote }),
        name,
        nbtn,
      ]);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!state.busy && name.value.trim()) saveName(name.value.trim());
      });
      focus = name;
    }
    if (state.busy) form.querySelectorAll("button, input").forEach(function (n) {
      n.disabled = true;
    });
    if (state.error) form.appendChild(el("p", { class: "ddm-error", role: "alert", text: state.error }));

    root.replaceChildren(
      el("div", { class: "ddm-box" }, [
        el("button", { type: "button", class: "ddm-close", "aria-label": t.close, onclick: close, text: "×" }),
        el("aside", { class: "ddm-side" }, [
          el("img", { src: "/assets/brand/divy-darshan-logo-white.webp", alt: "Divy Darshan", class: "ddm-logo" }),
          el("h2", { text: t.sideTitle }),
          el("p", { text: t.sideText }),
          el(
            "ul",
            {},
            t.points.map(function (x) {
              return el("li", { text: x });
            }),
          ),
        ]),
        el("section", { class: "ddm-main" }, [
          el("div", { class: "ddm-form" }, [form]),
          el("p", { class: "ddm-legal" }, [
            t.agree + " ",
            el("a", { href: path("/terms-of-use"), text: t.terms }),
            " " + t.and + " ",
            el("a", { href: path("/privacy-and-cookie-policy"), text: t.privacy }),
            " | ",
            el("a", { href: path("/refund-policy"), text: t.refund }),
          ]),
        ]),
      ]),
    );
    if (focus && !state.busy) {
      focus.focus();
      try {
        focus.setSelectionRange(focus.value.length, focus.value.length); // caret after a filled-in name
      } catch (e) {} // email inputs do not allow it
    }
  }

  window.ddOpenLogin = open;

  // ------------------------------------------------------------ the old modal
  function isLoginButton(target) {
    var b = target && target.closest && target.closest("button");
    if (!b || (root && root.contains(b)) || !b.closest("header, [role=dialog], .fixed")) return false;
    return /^\s*(login|log in|sign in|लॉगिन|लॉग इन)\s*$/i.test(b.textContent || "");
  }

  document.addEventListener(
    "click",
    function (e) {
      if (!isLoginButton(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      open();
    },
    true,
  );

  function oldModal() {
    var input = document.querySelector('.fixed.inset-0 input[autocomplete="tel-national"]');
    var overlay = input && input.closest(".fixed.inset-0");
    return overlay && /OTP/i.test(overlay.textContent || "") ? overlay : null;
  }

  function check() {
    var overlay = oldModal();
    if (!overlay || overlay.getAttribute("data-dd-replaced")) return;
    overlay.setAttribute("data-dd-replaced", "1");
    overlay.style.visibility = "hidden";
    // Close it with its own (icon-only) close button, then open the email popup.
    var buttons = overlay.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i++) {
      if (!(buttons[i].textContent || "").trim() && buttons[i].querySelector("svg")) {
        buttons[i].click();
        break;
      }
    }
    open();
  }

  function start() {
    check();
    new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
