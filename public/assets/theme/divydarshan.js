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

// Header, menu and the home page's Daily Darshan section.
// - Desktop header: "Help" (WhatsApp) once CONTACT.whatsapp is filled in. "Daily Darshan"
//   and "My Bookings" are done by divydarshan.css (section 18), so they are there from the
//   first paint. The leftover Panchang menu is hidden by divydarshan.css.
// - Mobile menu: the empty "Explore" grid gets Puja, Bhet, Daily Darshan and My Bookings.
//   Its Help link (the old site's WhatsApp) goes to CONTACT.whatsapp, or is hidden until
//   that is set.
// - Home page: a "Daily Darshan on WhatsApp" section under the hero, with the Join button.
// - The mobile bottom bar is done by divydarshan.css alone (section 16), so it is right
//   from the first paint.
// Everything is added as soon as React has hydrated the header (adding it earlier would be
// undone by hydration), and added again if React re-renders the header or opens the menu.
(function () {
  // Your own support numbers, with country code and no "+" (e.g. "919876543210").
  // whatsapp: the Help links and the green WhatsApp button on puja pages.
  // phone: the blue "Call Us" button on puja pages.
  // Empty: the Help links are not shown, and the puja page buttons keep the old site's number.
  var CONTACT = { whatsapp: "919341171960", phone: "919341171960" };

  var LANG_PREFIX = /^\/(hi|bn|gu|kn|ml|mr|ta|te)(?:\/|$)/;
  var LABELS = {
    en: { bookings: "My Bookings", bookingsTab: "Bookings", help: "Help", home: "Home", puja: "Puja", bhet: "Bhet" },
    hi: { bookings: "मेरी बुकिंग", bookingsTab: "बुकिंग", help: "सहायता", home: "होम", puja: "पूजा", bhet: "भेंट" },
    bn: { bookings: "আমার বুকিং", bookingsTab: "বুকিং", help: "সাহায্য", home: "হোম", puja: "পূজা", bhet: "ভেট" },
    gu: { bookings: "મારી બુકિંગ", bookingsTab: "બુકિંગ", help: "મદદ", home: "હોમ", puja: "પૂજા", bhet: "ભેટ" },
    kn: { bookings: "ನನ್ನ ಬುಕಿಂಗ್", bookingsTab: "ಬುಕಿಂಗ್", help: "ಸಹಾಯ", home: "ಮುಖಪುಟ", puja: "ಪೂಜೆ", bhet: "ಭೇಟ್" },
    ml: { bookings: "എന്റെ ബുക്കിംഗ്", bookingsTab: "ബുക്കിംഗ്", help: "സഹായം", home: "ഹോം", puja: "പൂജ", bhet: "ഭേട്ട്" },
    mr: { bookings: "माझी बुकिंग", bookingsTab: "बुकिंग", help: "मदत", home: "होम", puja: "पूजा", bhet: "भेट" },
    ta: { bookings: "எனது முன்பதிவு", bookingsTab: "முன்பதிவு", help: "உதவி", home: "முகப்பு", puja: "பூஜை", bhet: "பேட்" },
    te: { bookings: "నా బుకింగ్‌లు", bookingsTab: "బుకింగ్", help: "సహాయం", home: "హోమ్", puja: "పూజ", bhet: "భేట్" },
  };

  var m = location.pathname.match(LANG_PREFIX);
  var lang = m ? m[1] : "en";
  var home = m ? "/" + lang : "/";
  var L = LABELS[lang];
  var OLD_HELP = 'a[href*="phone=918044630858"]';
  var OLD_PHONE = 'a[href^="tel:+918044630858"]';
  // The account pages take the language as ?lang= (not a path prefix).
  var BOOKINGS = "/user/bookings" + (m ? "?lang=" + lang : "");
  var DARSHAN = "/daily-darshan" + (m ? "?lang=" + lang : "");
  var JOIN = "/daily-darshan/join" + (m ? "?lang=" + lang : "");

  // Same words as the Daily Darshan page (app/(account)/daily-darshan/text.ts).
  var DARSHAN_TEXT = {
    en: {"navFull": "Daily Darshan", "eyebrow": "Every morning · Free", "title": "Daily Darshan on WhatsApp", "subtitle": "Start your day with the darshan of famous temples. Every day we share fresh photos of the deity's shringar and aarti in our WhatsApp community.", "join": "Join WhatsApp Community", "learn": "How it works", "points": ["Fresh temple photos every day", "Festival & tithi reminders", "First to know about special pujas"], "group": "Divy Darshan Daily", "groupSub": "Community", "cap1": "🌅 Today's morning darshan", "cap2": "🪔 Evening aarti darshan"},
    hi: {"navFull": "दैनिक दर्शन", "eyebrow": "हर सुबह · मुफ़्त", "title": "रोज़ के दर्शन, WhatsApp पर", "subtitle": "प्रसिद्ध मंदिरों के दर्शन से अपने दिन की शुरुआत करें। हम हर दिन भगवान के श्रृंगार और आरती की नई तस्वीरें अपनी WhatsApp कम्युनिटी में भेजते हैं।", "join": "WhatsApp कम्युनिटी से जुड़ें", "learn": "कैसे काम करता है", "points": ["हर दिन मंदिरों की नई तस्वीरें", "त्योहार और तिथि की याद", "विशेष पूजा की सबसे पहले जानकारी"], "group": "दिव्य दर्शन डेली", "groupSub": "कम्युनिटी", "cap1": "🌅 आज के प्रातः दर्शन", "cap2": "🪔 संध्या आरती दर्शन"},
    bn: {"navFull": "প্রতিদিনের দর্শন", "eyebrow": "প্রতিদিন সকালে · বিনামূল্যে", "title": "প্রতিদিনের দর্শন, WhatsApp-এ", "subtitle": "বিখ্যাত মন্দিরের দর্শন দিয়ে আপনার দিন শুরু করুন। আমরা প্রতিদিন দেবতার শৃঙ্গার ও আরতির নতুন ছবি আমাদের WhatsApp কমিউনিটিতে শেয়ার করি।", "join": "WhatsApp কমিউনিটিতে যোগ দিন", "learn": "কীভাবে কাজ করে", "points": ["প্রতিদিন মন্দিরের নতুন ছবি", "পার্বণ ও তিথির রিমাইন্ডার", "বিশেষ পূজার খবর সবার আগে"], "group": "দিব্য দর্শন ডেইলি", "groupSub": "কমিউনিটি", "cap1": "🌅 আজকের প্রভাতী দর্শন", "cap2": "🪔 সন্ধ্যা আরতির দর্শন"},
    gu: {"navFull": "દૈનિક દર્શન", "eyebrow": "દરરોજ સવારે · મફત", "title": "રોજના દર્શન, WhatsApp પર", "subtitle": "પ્રસિદ્ધ મંદિરોના દર્શનથી તમારા દિવસની શરૂઆત કરો. અમે દરરોજ ભગવાનના શૃંગાર અને આરતીના નવા ફોટા અમારી WhatsApp કમ્યુનિટીમાં મોકલીએ છીએ.", "join": "WhatsApp કમ્યુનિટીમાં જોડાઓ", "learn": "કેવી રીતે કામ કરે છે", "points": ["દરરોજ મંદિરોના નવા ફોટા", "તહેવાર અને તિથિની યાદ", "વિશેષ પૂજાની સૌથી પહેલા જાણકારી"], "group": "દિવ્ય દર્શન ડેઇલી", "groupSub": "કમ્યુનિટી", "cap1": "🌅 આજના પ્રાતઃ દર્શન", "cap2": "🪔 સંધ્યા આરતી દર્શન"},
    kn: {"navFull": "ದೈನಂದಿನ ದರ್ಶನ", "eyebrow": "ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ · ಉಚಿತ", "title": "ದಿನನಿತ್ಯದ ದರ್ಶನ, WhatsApp ನಲ್ಲಿ", "subtitle": "ಪ್ರಸಿದ್ಧ ದೇವಾಲಯಗಳ ದರ್ಶನದೊಂದಿಗೆ ನಿಮ್ಮ ದಿನವನ್ನು ಆರಂಭಿಸಿ. ನಾವು ಪ್ರತಿದಿನ ದೇವರ ಅಲಂಕಾರ ಮತ್ತು ಆರತಿಯ ಹೊಸ ಫೋಟೋಗಳನ್ನು ನಮ್ಮ WhatsApp ಕಮ್ಯುನಿಟಿಯಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳುತ್ತೇವೆ.", "join": "WhatsApp ಕಮ್ಯುನಿಟಿಗೆ ಸೇರಿ", "learn": "ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ", "points": ["ಪ್ರತಿದಿನ ದೇವಾಲಯಗಳ ಹೊಸ ಫೋಟೋಗಳು", "ಹಬ್ಬ ಮತ್ತು ತಿಥಿಗಳ ನೆನಪು", "ವಿಶೇಷ ಪೂಜೆಗಳ ಮಾಹಿತಿ ಮೊದಲು"], "group": "ದಿವ್ಯ ದರ್ಶನ ಡೈಲಿ", "groupSub": "ಕಮ್ಯುನಿಟಿ", "cap1": "🌅 ಇಂದಿನ ಪ್ರಾತಃ ದರ್ಶನ", "cap2": "🪔 ಸಂಜೆಯ ಆರತಿ ದರ್ಶನ"},
    ml: {"navFull": "ദിവസേനയുള്ള ദർശനം", "eyebrow": "എല്ലാ ദിവസവും രാവിലെ · സൗജന്യം", "title": "ദിവസേനയുള്ള ദർശനം, WhatsApp-ൽ", "subtitle": "പ്രശസ്ത ക്ഷേത്രങ്ങളുടെ ദർശനത്തോടെ നിങ്ങളുടെ ദിവസം ആരംഭിക്കൂ. എല്ലാ ദിവസവും ദേവന്റെ അലങ്കാരത്തിന്റെയും ആരതിയുടെയും പുതിയ ചിത്രങ്ങൾ ഞങ്ങളുടെ WhatsApp കമ്മ്യൂണിറ്റിയിൽ പങ്കിടുന്നു.", "join": "WhatsApp കമ്മ്യൂണിറ്റിയിൽ ചേരൂ", "learn": "ഇത് എങ്ങനെ പ്രവർത്തിക്കുന്നു", "points": ["എല്ലാ ദിവസവും ക്ഷേത്രങ്ങളുടെ പുതിയ ചിത്രങ്ങൾ", "ആഘോഷങ്ങളുടെയും തിഥികളുടെയും ഓർമ്മപ്പെടുത്തൽ", "പ്രത്യേക പൂജകളെക്കുറിച്ച് ആദ്യം അറിയാം"], "group": "ദിവ്യ ദർശൻ ഡെയ്‌ലി", "groupSub": "കമ്മ്യൂണിറ്റി", "cap1": "🌅 ഇന്നത്തെ പ്രഭാത ദർശനം", "cap2": "🪔 സന്ധ്യാ ആരതി ദർശനം"},
    mr: {"navFull": "दैनिक दर्शन", "eyebrow": "दररोज सकाळी · मोफत", "title": "रोजचे दर्शन, WhatsApp वर", "subtitle": "प्रसिद्ध मंदिरांच्या दर्शनाने तुमच्या दिवसाची सुरुवात करा. आम्ही दररोज देवाच्या शृंगाराचे आणि आरतीचे नवे फोटो आमच्या WhatsApp कम्युनिटीमध्ये शेअर करतो.", "join": "WhatsApp कम्युनिटीमध्ये सामील व्हा", "learn": "हे कसे काम करते", "points": ["दररोज मंदिरांचे नवे फोटो", "सण आणि तिथींची आठवण", "विशेष पूजांची माहिती सर्वात आधी"], "group": "दिव्य दर्शन डेली", "groupSub": "कम्युनिटी", "cap1": "🌅 आजचे प्रातः दर्शन", "cap2": "🪔 संध्या आरती दर्शन"},
    ta: {"navFull": "தினசரி தரிசனம்", "eyebrow": "தினமும் காலை · இலவசம்", "title": "தினசரி தரிசனம், WhatsApp-இல்", "subtitle": "புகழ்பெற்ற கோயில்களின் தரிசனத்துடன் உங்கள் நாளைத் தொடங்குங்கள். தினமும் இறைவனின் அலங்காரம் மற்றும் ஆரத்தியின் புதிய படங்களை எங்கள் WhatsApp சமூகத்தில் பகிர்கிறோம்.", "join": "WhatsApp சமூகத்தில் இணையுங்கள்", "learn": "இது எப்படி செயல்படுகிறது", "points": ["தினமும் கோயில்களின் புதிய படங்கள்", "திருவிழா மற்றும் திதி நினைவூட்டல்கள்", "சிறப்பு பூஜைகள் பற்றி முதலில் அறியலாம்"], "group": "திவ்ய தர்ஷன் டெய்லி", "groupSub": "சமூகம்", "cap1": "🌅 இன்றைய காலை தரிசனம்", "cap2": "🪔 மாலை ஆரத்தி தரிசனம்"},
    te: {"navFull": "రోజువారీ దర్శనం", "eyebrow": "ప్రతిరోజూ ఉదయం · ఉచితం", "title": "రోజువారీ దర్శనం, WhatsApp లో", "subtitle": "ప్రసిద్ధ ఆలయాల దర్శనంతో మీ రోజును ప్రారంభించండి. ప్రతిరోజూ దేవుని అలంకరణ మరియు ఆరతి కొత్త ఫోటోలను మా WhatsApp కమ్యూనిటీలో పంచుకుంటాము.", "join": "WhatsApp కమ్యూనిటీలో చేరండి", "learn": "ఇది ఎలా పనిచేస్తుంది", "points": ["ప్రతిరోజూ ఆలయాల కొత్త ఫోటోలు", "పండుగలు మరియు తిథుల రిమైండర్లు", "ప్రత్యేక పూజల గురించి ముందుగా తెలుసుకోండి"], "group": "దివ్య దర్శన్ డైలీ", "groupSub": "కమ్యూనిటీ", "cap1": "🌅 నేటి ప్రాతః దర్శనం", "cap2": "🪔 సాయంత్రం ఆరతి దర్శనం"},
  };
  var D = DARSHAN_TEXT[lang];

  function helpLink() {
    return "https://wa.me/" + CONTACT.whatsapp;
  }

  function items() {
    var list = [
      { key: "darshan", href: DARSHAN, label: D.navFull },
      { key: "bookings", href: BOOKINGS, label: L.bookings },
    ];
    return list;
  }

  // Desktop header: copies of the Puja link, so they look and behave the same.
  function desktopNav() {
    var nav = document.querySelector("header nav.type-link");
    if (!nav || nav.querySelector("[data-dd-nav]")) return;
    var model = nav.querySelector('a[href$="/puja"]');
    if (!model) return;
    // Daily Darshan and My Bookings are the header's own links, relabelled by divydarshan.css
    // (section 18), so only Help is added here.
    items().filter(function (item) {
      return item.external;
    }).forEach(function (item) {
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
  var EMOJI = { puja: "🪔", bhet: "🙏", darshan: "🛕", bookings: "📋", help: "💬" };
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

  // Home page: the Daily Darshan section, under the hero (and its photo strip).
  var WA_ICON =
    '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.12c-.24.68-1.42 1.3-1.95 1.34-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.94-4.66-4.12-.13-.18-1.1-1.47-1.1-2.8 0-1.33.7-1.99.95-2.26.24-.27.53-.34.71-.34l.51.01c.16 0 .39-.06.6.46.24.56.8 1.94.87 2.08.07.14.12.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.27.14.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.6-.14.25.09 1.57.74 1.84.88.27.14.45.2.52.32.07.11.07.66-.17 1.33Z"/></svg>';
  // Temple photos in the phone (replace with your own daily photos any time).
  var PHOTOS = ["/assets/home/marquee/3img.webp", "/assets/home/marquee/7img.webp"];

  function esc(text) {
    return String(text).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  // Home page: "From the temple to your home", in place of the old site's "How to book" section
  // with its video (that section is hidden by divydarshan.css, section 21).
  var JOURNEY_TEXT = {
    en: { eyebrow: "From the temple to your home", title: ["Your puja, ", "every step", " of the way"], lead: "Book from home. The pandit performs the puja at the temple in your name, and you watch it, receive the prasad and share the blessings.", steps: [["Choose your puja", "Pick the temple, the puja and the date that suit you."], ["Sankalp in your name", "At the temple, the pandit takes the sankalp with your name and gotra."], ["Watch your puja", "Get the photos and video of your puja on WhatsApp."], ["Prasad at your door", "The puja's prasad is delivered to your home."]], book: "Book a Puja" },
    hi: { eyebrow: "मंदिर से आपके घर तक", title: ["आपकी पूजा, ", "हर कदम", " पर आपके साथ"], lead: "घर बैठे बुक करें। पंडित जी मंदिर में आपके नाम से पूजा करते हैं, और आप उसे देखते हैं, प्रसाद पाते हैं और आशीर्वाद परिवार के साथ बाँटते हैं।", steps: [["पूजा चुनें", "अपनी पसंद का मंदिर, पूजा और तारीख चुनें।"], ["आपके नाम से संकल्प", "मंदिर में पंडित जी आपके नाम और गोत्र से संकल्प लेते हैं।"], ["अपनी पूजा देखें", "पूजा की फ़ोटो और वीडियो WhatsApp पर पाएँ।"], ["प्रसाद आपके घर", "पूजा का प्रसाद आपके घर पहुँचाया जाता है।"]], book: "पूजा बुक करें" },
    bn: { eyebrow: "মন্দির থেকে আপনার বাড়ি পর্যন্ত", title: ["আপনার পূজা, ", "প্রতিটি ধাপে", " আপনার সঙ্গে"], lead: "ঘরে বসেই বুক করুন। পুরোহিত মন্দিরে আপনার নামে পূজা করেন, আর আপনি তা দেখেন, প্রসাদ পান এবং আশীর্বাদ পরিবারের সঙ্গে ভাগ করে নেন।", steps: [["পূজা বেছে নিন", "আপনার পছন্দের মন্দির, পূজা ও তারিখ বেছে নিন।"], ["আপনার নামে সংকল্প", "মন্দিরে পুরোহিত আপনার নাম ও গোত্রে সংকল্প নেন।"], ["আপনার পূজা দেখুন", "পূজার ছবি ও ভিডিও WhatsApp-এ পান।"], ["প্রসাদ আপনার দোরগোড়ায়", "পূজার প্রসাদ আপনার বাড়িতে পৌঁছে দেওয়া হয়।"]], book: "পূজা বুক করুন" },
    gu: { eyebrow: "મંદિરથી તમારા ઘર સુધી", title: ["તમારી પૂજા, ", "દરેક પગલે", " તમારી સાથે"], lead: "ઘરે બેઠા બુક કરો. પંડિતજી મંદિરમાં તમારા નામે પૂજા કરે છે, અને તમે તે જુઓ છો, પ્રસાદ મેળવો છો અને આશીર્વાદ પરિવાર સાથે વહેંચો છો.", steps: [["પૂજા પસંદ કરો", "તમારી પસંદગીનું મંદિર, પૂજા અને તારીખ પસંદ કરો."], ["તમારા નામે સંકલ્પ", "મંદિરમાં પંડિતજી તમારા નામ અને ગોત્રથી સંકલ્પ લે છે."], ["તમારી પૂજા જુઓ", "પૂજાના ફોટા અને વિડિયો WhatsApp પર મેળવો."], ["પ્રસાદ તમારા ઘરે", "પૂજાનો પ્રસાદ તમારા ઘરે પહોંચાડવામાં આવે છે."]], book: "પૂજા બુક કરો" },
    kn: { eyebrow: "ದೇವಾಲಯದಿಂದ ನಿಮ್ಮ ಮನೆಯವರೆಗೆ", title: ["ನಿಮ್ಮ ಪೂಜೆ, ", "ಪ್ರತಿ ಹೆಜ್ಜೆಯಲ್ಲೂ", " ನಿಮ್ಮೊಂದಿಗೆ"], lead: "ಮನೆಯಿಂದಲೇ ಬುಕ್ ಮಾಡಿ. ಪಂಡಿತರು ದೇವಾಲಯದಲ್ಲಿ ನಿಮ್ಮ ಹೆಸರಿನಲ್ಲಿ ಪೂಜೆ ಮಾಡುತ್ತಾರೆ; ನೀವು ಅದನ್ನು ನೋಡುತ್ತೀರಿ, ಪ್ರಸಾದ ಪಡೆಯುತ್ತೀರಿ ಮತ್ತು ಆಶೀರ್ವಾದವನ್ನು ಕುಟುಂಬದೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳುತ್ತೀರಿ.", steps: [["ಪೂಜೆ ಆಯ್ಕೆಮಾಡಿ", "ನಿಮಗೆ ಇಷ್ಟವಾದ ದೇವಾಲಯ, ಪೂಜೆ ಮತ್ತು ದಿನಾಂಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ."], ["ನಿಮ್ಮ ಹೆಸರಿನಲ್ಲಿ ಸಂಕಲ್ಪ", "ದೇವಾಲಯದಲ್ಲಿ ಪಂಡಿತರು ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಗೋತ್ರದೊಂದಿಗೆ ಸಂಕಲ್ಪ ಮಾಡುತ್ತಾರೆ."], ["ನಿಮ್ಮ ಪೂಜೆ ನೋಡಿ", "ಪೂಜೆಯ ಫೋಟೋ ಮತ್ತು ವೀಡಿಯೊ WhatsApp ನಲ್ಲಿ ಪಡೆಯಿರಿ."], ["ನಿಮ್ಮ ಮನೆಗೆ ಪ್ರಸಾದ", "ಪೂಜೆಯ ಪ್ರಸಾದವನ್ನು ನಿಮ್ಮ ಮನೆಗೆ ತಲುಪಿಸಲಾಗುತ್ತದೆ."]], book: "ಪೂಜೆ ಬುಕ್ ಮಾಡಿ" },
    ml: { eyebrow: "ക്ഷേത്രത്തിൽ നിന്ന് നിങ്ങളുടെ വീട്ടിലേക്ക്", title: ["നിങ്ങളുടെ പൂജ, ", "ഓരോ ഘട്ടത്തിലും", " നിങ്ങളോടൊപ്പം"], lead: "വീട്ടിലിരുന്ന് ബുക്ക് ചെയ്യൂ. പൂജാരി ക്ഷേത്രത്തിൽ നിങ്ങളുടെ പേരിൽ പൂജ നടത്തുന്നു; നിങ്ങൾ അത് കാണുന്നു, പ്രസാദം സ്വീകരിക്കുന്നു, അനുഗ്രഹം കുടുംബത്തോടൊപ്പം പങ്കിടുന്നു.", steps: [["പൂജ തിരഞ്ഞെടുക്കൂ", "ഇഷ്ടമുള്ള ക്ഷേത്രവും പൂജയും തീയതിയും തിരഞ്ഞെടുക്കൂ."], ["നിങ്ങളുടെ പേരിൽ സങ്കൽപം", "ക്ഷേത്രത്തിൽ പൂജാരി നിങ്ങളുടെ പേരും ഗോത്രവും ചൊല്ലി സങ്കൽപം എടുക്കുന്നു."], ["നിങ്ങളുടെ പൂജ കാണൂ", "പൂജയുടെ ഫോട്ടോകളും വീഡിയോയും WhatsApp-ൽ ലഭിക്കും."], ["പ്രസാദം നിങ്ങളുടെ വീട്ടിൽ", "പൂജയുടെ പ്രസാദം നിങ്ങളുടെ വീട്ടിൽ എത്തിക്കുന്നു."]], book: "പൂജ ബുക്ക് ചെയ്യൂ" },
    mr: { eyebrow: "मंदिरापासून तुमच्या घरापर्यंत", title: ["तुमची पूजा, ", "प्रत्येक टप्प्यावर", " तुमच्यासोबत"], lead: "घरबसल्या बुक करा. पंडितजी मंदिरात तुमच्या नावाने पूजा करतात; तुम्ही ती पाहता, प्रसाद मिळवता आणि आशीर्वाद कुटुंबासोबत वाटता.", steps: [["पूजा निवडा", "तुमच्या आवडीचे मंदिर, पूजा आणि तारीख निवडा."], ["तुमच्या नावाने संकल्प", "मंदिरात पंडितजी तुमचे नाव आणि गोत्र घेऊन संकल्प करतात."], ["तुमची पूजा पाहा", "पूजेचे फोटो आणि व्हिडिओ WhatsApp वर मिळवा."], ["प्रसाद तुमच्या घरी", "पूजेचा प्रसाद तुमच्या घरी पोहोचवला जातो."]], book: "पूजा बुक करा" },
    ta: { eyebrow: "கோவிலிலிருந்து உங்கள் வீடு வரை", title: ["உங்கள் பூஜை, ", "ஒவ்வொரு படியிலும்", " உங்களுடன்"], lead: "வீட்டிலிருந்தே முன்பதிவு செய்யுங்கள். அர்ச்சகர் கோவிலில் உங்கள் பெயரில் பூஜை செய்கிறார்; நீங்கள் அதைப் பார்க்கலாம், பிரசாதம் பெறலாம், ஆசீர்வாதத்தை குடும்பத்துடன் பகிரலாம்.", steps: [["பூஜையைத் தேர்ந்தெடுங்கள்", "உங்களுக்குப் பிடித்த கோவில், பூஜை மற்றும் தேதியைத் தேர்ந்தெடுங்கள்."], ["உங்கள் பெயரில் சங்கல்பம்", "கோவிலில் அர்ச்சகர் உங்கள் பெயர் மற்றும் கோத்திரத்துடன் சங்கல்பம் செய்கிறார்."], ["உங்கள் பூஜையைப் பாருங்கள்", "பூஜையின் புகைப்படங்கள் மற்றும் வீடியோவை WhatsApp-இல் பெறுங்கள்."], ["பிரசாதம் உங்கள் வீட்டுக்கு", "பூஜையின் பிரசாதம் உங்கள் வீட்டுக்கே அனுப்பப்படுகிறது."]], book: "பூஜை முன்பதிவு" },
    te: { eyebrow: "ఆలయం నుండి మీ ఇంటి వరకు", title: ["మీ పూజ, ", "ప్రతి అడుగులో", " మీతో"], lead: "ఇంటి నుండే బుక్ చేయండి. పండితులు ఆలయంలో మీ పేరు మీద పూజ చేస్తారు; మీరు దాన్ని చూస్తారు, ప్రసాదం పొందుతారు, ఆశీర్వాదాలను కుటుంబంతో పంచుకుంటారు.", steps: [["పూజను ఎంచుకోండి", "మీకు నచ్చిన ఆలయం, పూజ మరియు తేదీని ఎంచుకోండి."], ["మీ పేరు మీద సంకల్పం", "ఆలయంలో పండితులు మీ పేరు మరియు గోత్రంతో సంకల్పం చేస్తారు."], ["మీ పూజను చూడండి", "పూజ ఫోటోలు మరియు వీడియోను WhatsApp లో పొందండి."], ["ప్రసాదం మీ ఇంటికి", "పూజ ప్రసాదం మీ ఇంటికే పంపబడుతుంది."]], book: "పూజ బుక్ చేయండి" },
  };
  // One photo and one small icon per step (replace the photos with your own any time).
  var JOURNEY_PICS = [
    ["/assets/home/marquee/8img.webp", "🛕"],
    ["/assets/home/marquee/3img.webp", "🔥"],
    ["/assets/home/marquee/5img.webp", "▶"],
    ["/assets/home/marquee/9img.webp", "🎁"],
  ];

  function journeySection() {
    if (location.pathname !== home && location.pathname !== home + "/") return;
    var main = document.querySelector("main");
    if (!main || main.querySelector("[data-dd-journey]")) return;
    var old = main.querySelector("section.from-pink_600.to-orange_600:has(.aspect-video)");
    if (!old) return;
    var J = JOURNEY_TEXT[lang];
    var box = document.createElement("section");
    box.className = "ddj";
    box.setAttribute("data-dd-journey", "");
    box.setAttribute("aria-labelledby", "ddj-title");
    box.innerHTML =
      '<span class="ddj-mandala" aria-hidden="true"></span>' +
      '<div class="ddj-in">' +
      '<div class="ddj-head">' +
      '<span class="ddj-eyebrow">🪔 ' + esc(J.eyebrow) + "</span>" +
      '<h2 id="ddj-title">' + esc(J.title[0]) + "<em>" + esc(J.title[1]) + "</em>" + esc(J.title[2]) + "</h2>" +
      '<p class="ddj-lead">' + esc(J.lead) + "</p>" +
      "</div>" +
      '<ol class="ddj-steps">' +
      J.steps.map(function (step, i) {
        return (
          '<li class="ddj-step" style="--i:' + i + '">' +
          '<div class="ddj-pic"><img src="' + JOURNEY_PICS[i][0] + '" alt="" loading="lazy">' +
          '<span class="ddj-num">' + (i + 1) + "</span>" +
          '<span class="ddj-icon" aria-hidden="true">' + JOURNEY_PICS[i][1] + "</span></div>" +
          "<h3>" + esc(step[0]) + "</h3><p>" + esc(step[1]) + "</p></li>"
        );
      }).join("") +
      "</ol>" +
      '<div class="ddj-actions">' +
      '<a class="ddj-book" href="' + (m ? home : "") + '/puja">' + esc(J.book) + " →</a>" +
      '<a class="ddj-wa" href="' + DARSHAN + '">' + WA_ICON + "<span>" + esc(D.navFull) + "</span></a>" +
      "</div>" +
      "</div>";
    old.parentElement.insertBefore(box, old);
    // The steps come in one by one when the section scrolls into view.
    if ("IntersectionObserver" in window) {
      var seen = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          box.classList.add("ddj-on");
          seen.disconnect();
        }
      }, { threshold: 0.15 });
      seen.observe(box);
    } else box.classList.add("ddj-on");
  }

  function darshanSection() {
    if (location.pathname !== home && location.pathname !== home + "/") return;
    var main = document.querySelector("main");
    if (!main || main.querySelector("[data-dd-darshan]")) return;
    var h1 = main.querySelector("h1");
    var hero = h1;
    while (hero && hero.parentElement !== main) hero = hero.parentElement;
    if (!hero) return;
    // The hero's photo strip comes right after it: go below that.
    var after = hero.nextElementSibling && hero.nextElementSibling.querySelector("img") && !hero.nextElementSibling.querySelector("h2")
      ? hero.nextElementSibling
      : hero;
    var box = document.createElement("section");
    box.className = "ddc";
    box.setAttribute("data-dd-darshan", "");
    box.setAttribute("aria-labelledby", "ddc-title");
    box.innerHTML =
      '<div class="ddc-in">' +
      '<div class="ddc-text">' +
      '<span class="ddc-eyebrow">🛕 ' + esc(D.eyebrow) + "</span>" +
      '<h2 id="ddc-title">' + esc(D.title) + "</h2>" +
      '<p class="ddc-lead">' + esc(D.subtitle) + "</p>" +
      '<ul class="ddc-points">' +
      D.points.map(function (x) {
        return "<li>" + esc(x) + "</li>";
      }).join("") +
      "</ul>" +
      '<div class="ddc-actions">' +
      '<a class="ddc-join" href="' + JOIN + '" target="_blank" rel="noopener noreferrer">' + WA_ICON + "<span>" + esc(D.join) + "</span></a>" +
      '<a class="ddc-more" href="' + DARSHAN + '">' + esc(D.learn) + " →</a>" +
      "</div>" +
      "</div>" +
      '<a class="ddc-phone" href="' + DARSHAN + '" aria-label="' + esc(D.navFull) + '">' +
      '<span class="ddc-screen">' +
      '<span class="ddc-top"><span class="ddc-avatar">🛕</span><span><b>' + esc(D.group) + "</b><small>" + esc(D.groupSub) + "</small></span></span>" +
      '<span class="ddc-chat">' +
      [D.cap1, D.cap2].map(function (cap, i) {
        return (
          '<span class="ddc-msg"><img src="' + PHOTOS[i] + '" alt="" loading="lazy"><span class="ddc-cap">' + esc(cap) +
          "<time>" + (i ? "19:05" : "6:15") + "</time></span></span>"
        );
      }).join("") +
      "</span>" +
      "</span>" +
      "</a>" +
      "</div>";
    after.after(box);
  }

  // Footer: Divy Darshan's office in the "Company & Office" block (divydarshan.css shows it
  // once it is filled in), the phone number under the email, and the Instagram and Facebook
  // icons to Divy Darshan's pages (the other icons go to the old site's and stay hidden).
  var OFFICE = ["Divy Darshan", "C-1101, 11th Floor, Tower C, Urbtech Trade Center, Sector 132, Noida - 201304"];
  var SOCIAL = {
    instagram: "https://www.instagram.com/divydarshan_official",
    facebook: "https://www.facebook.com/profile.php?id=61552776004309",
  };
  function phoneText() {
    var n = CONTACT.phone.replace(/^91/, "");
    return "+91 " + n.slice(0, 5) + " " + n.slice(5);
  }
  function footer() {
    var foot = document.querySelector("footer");
    if (!foot) return;
    var office = foot.querySelector("div.col-span-2:has(> div.mt-4.flex.flex-col):not([data-dd-company])");
    if (office) {
      var lines = office.querySelector(":scope > div.mt-4");
      var tag = (lines.firstElementChild && lines.firstElementChild.tagName) || "P";
      lines.textContent = "";
      OFFICE.forEach(function (text) {
        var line = document.createElement(tag);
        line.textContent = text;
        lines.appendChild(line);
      });
      office.setAttribute("data-dd-company", "");
    }
    var mail = foot.querySelector('a[href^="mailto:"]');
    if (mail && CONTACT.phone && !foot.querySelector("[data-dd-phone]")) {
      // A copy of the email's list item, so the number gets its own line.
      var row = mail.parentElement.tagName === "LI" ? mail.parentElement : mail;
      var copy = row.cloneNode(true);
      var tel = copy.tagName === "A" ? copy : copy.querySelector("a");
      tel.setAttribute("href", "tel:+" + CONTACT.phone);
      tel.textContent = phoneText();
      copy.setAttribute("data-dd-phone", "");
      row.after(copy);
    }
    Object.keys(SOCIAL).forEach(function (site) {
      var links = foot.querySelectorAll('a[href*="' + site + '.com/utsav"]');
      for (var i = 0; i < links.length; i++) links[i].setAttribute("href", SOCIAL[site]);
    });
  }

  // The old site's PostHog (now never started) left an id in visitors' browsers: removed.
  function analyticsLeftovers() {
    try {
      Object.keys(localStorage).forEach(function (key) {
        if (key.indexOf("ph_phc_") === 0 || key.indexOf("__ph_") === 0) localStorage.removeItem(key);
      });
    } catch (e) {}
    document.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      if (name.indexOf("ph_phc_") === 0) document.cookie = name + "=; Max-Age=0; path=/";
    });
  }

  function apply() {
    desktopNav();
    footer();
    drawerExplore();
    helpButton();
    darshanSection();
    journeySection();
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
    analyticsLeftovers();
    apply();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }

  // Start once React has hydrated the header (its element then carries React's keys),
  // or at the latest when the page has loaded.
  var started = false;
  function startOnce() {
    if (started) return;
    started = true;
    clearInterval(timer);
    start();
  }
  function hydrated() {
    var header = document.querySelector("header");
    if (!header) return false;
    for (var key in header) if (key.indexOf("__reactFiber") === 0) return true;
    return false;
  }
  var timer = setInterval(function () {
    if (hydrated()) startOnce();
  }, 50);
  if (document.readyState === "complete") startOnce();
  else window.addEventListener("load", startOnce);
})();

// The old site's name in the page text becomes Divy Darshan, in every language.
// The text comes from the original site's own JS, so it is changed in the page after React
// has rendered it (and again whenever React changes it), never before, so hydration is
// untouched. Only the brand is changed: in Indian languages the same word also means
// "festival", so each language has its own patterns for the brand forms only.
// (About Us and the policies are our own pages, app/(account)/about-us etc., which do not load this file.)
(function () {
  var m = location.pathname.match(/^\/(hi|bn|gu|kn|ml|mr|ta|te)(?:\/|$)/);
  var lang = m ? m[1] : "en";
  var END = "(?=\\s|[?:,.!।)\"']|$)";
  var SUPPORT_EMAIL = "support@divydarshan.in";

  var ENGLISH = [
    // Footer copyright line: the old company becomes Divy Darshan.
    // (every language: the company name up to "Ltd." / "लि." / "লিমিটেড।" etc.)
    [/©\s*[\d০-৯]{4}\s+(?:Nirvann|निर्वाण|নির্বান|નિર્વાણ|ನಿರ್ವಣ್).*?(?:Ltd|लि|লিমিটেড|લિ|ಲಿಮಿಟೆಡ್)[.।]/g, "© " + new Date().getFullYear() + " Divy Darshan."],
    [/support@utsavapp\.in/g, SUPPORT_EMAIL],
    [/\b(?:the )?Utsav App\b/g, "Divy Darshan"],
    [/\bUTSAV APP\b/g, "DIVY DARSHAN"],
    [/\bUtsav\b/g, "Divy Darshan"],
  ];
  var RULES = {
    hi: [
      [/उत्सव\s?(?:ऐप|एप|App)/g, "दिव्य दर्शन"],
      // Page titles: "उत्सव पूजा | …", "उत्सव - …"
      [/^उत्सव(?= (?:पूजा|-))/, "दिव्य दर्शन"],
      [new RegExp("उत्सव(?=\\s(?:पर|के|को|का|की|से|में|ने)" + END + "|\\s?[?:,।]|\\s*$)", "g"), "दिव्य दर्शन"],
    ],
    mr: [
      [/उत्सव\s?(?:अ‍ॅप|ॲप|अॅप|App)/g, "दिव्य दर्शन"],
      [/^उत्सव(?= (?:पूजा|-))/, "दिव्य दर्शन"],
      [/उत्सव(?= का निवडा)/g, "दिव्य दर्शन"],
      [new RegExp("उत्सव(?=(?:मध्ये|सोबत|वरील|वर|बद्दल|ला|चे|ची|चा)" + END + "|\\sहे" + END + "|[?:,।]|$)", "g"), "दिव्य दर्शन"],
    ],
    bn: [[new RegExp("উৎসব(?=(?:ের|এর|ে|কে)?" + END + ")(?!\\sও\\s)", "g"), "দিব্য দর্শন"]],
    gu: [[new RegExp("ઉત્સવ(?=(?:ને|ની|નો|ના|માં)?" + END + ")", "g"), "દિવ્ય દર્શન"]],
    kn: [
      [/ಉತ್ಸವವನ್ನು(?= ಏಕೆ ಆಯ್ಕೆ)/g, "ದಿವ್ಯ ದರ್ಶನವನ್ನು"],
      [new RegExp("ಉತ್ಸವ್?(?=(?:ದೊಂದಿಗೆ|ವು|ದಲ್ಲಿ|ದ|ಕ್ಕೆ)?" + END + ")", "g"), "ದಿವ್ಯ ದರ್ಶನ"],
    ],
    ml: [
      [/ഉത്സവിലേക്ക്/g, "ദിവ്യ ദർശനിലേക്ക്"],
      [/ഉത്സവിനൊപ്പം/g, "ദിവ്യ ദർശനൊപ്പം"],
      [/ഉത്സവിനെക്കുറിച്ച്/g, "ദിവ്യ ദർശനെക്കുറിച്ച്"],
      [/ഉത്സവിലെ/g, "ദിവ്യ ദർശനിലെ"],
      [/ഉത്സവിൽ/g, "ദിവ്യ ദർശനിൽ"],
      [/ഉത്സവിന്/g, "ദിവ്യ ദർശന്"],
      [/ഉത്സവ്/g, "ദിവ്യ ദർശൻ"],
    ],
    ta: [
      // "Utsav" + a case ending (உத்சவ்வுக்கு, உத்சவ்வில், …): the ending joins தர்ஷன.
      [/உத்சவ்வ(?=[\u0BBE-\u0BCC])/g, "திவ்ய தர்ஷன"],
      [/உத்சவ்/g, "திவ்ய தர்ஷன்"],
    ],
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
    var mails = root.querySelectorAll('a[href^="mailto:support@utsavapp"]');
    for (var i = 0; i < mails.length; i++) mails[i].setAttribute("href", "mailto:" + SUPPORT_EMAIL);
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
