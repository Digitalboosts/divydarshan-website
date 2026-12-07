// Names of the About and policy pages (the site footer's own words) in every language, and the
// few words around the policies, which are written in English.

export type LegalText = {
  about: string;
  terms: string;
  privacy: string;
  refund: string;
  grievance: string;
  contact: string;
  updated: string;
  /** Shown above a policy when the page is in another language. */
  englishOnly: string;
  contents: string;
  write: string;
  call: string;
  whatsapp: string;
  office: string;
};

const LEGAL: Record<string, LegalText> = {
  en: {
    about: "About Us",
    terms: "Terms of Use",
    privacy: "Privacy Policy",
    refund: "Refund & Cancellation Policy",
    grievance: "Grievance Redressal",
    contact: "Contact Us",
    updated: "Last updated",
    englishOnly: "",
    contents: "On this page",
    write: "Email",
    call: "Call",
    whatsapp: "WhatsApp",
    office: "Office",
  },
  hi: {
    about: "हमारे बारे में",
    terms: "उपयोग की शर्तें",
    privacy: "गोपनीयता नीति",
    refund: "रिफंड और रद्दीकरण नीति",
    grievance: "शिकायत निवारण",
    contact: "संपर्क करें",
    updated: "अंतिम अपडेट",
    englishOnly: "यह नीति अंग्रेज़ी में है। कोई सवाल हो तो नीचे दिए नंबर या ईमेल पर हमसे हिंदी में बात करें।",
    contents: "इस पेज पर",
    write: "ईमेल",
    call: "कॉल",
    whatsapp: "WhatsApp",
    office: "ऑफ़िस",
  },
  bn: {
    about: "আমাদের সম্পর্কে",
    terms: "ব্যবহারের শর্তাবলী",
    privacy: "গোপনীয়তা নীতি",
    refund: "রিফান্ড ও বাতিলকরণ নীতি",
    grievance: "অভিযোগ নিবারণ",
    contact: "যোগাযোগ করুন",
    updated: "সর্বশেষ আপডেট",
    englishOnly: "এই নীতিটি ইংরেজিতে লেখা। কোনো প্রশ্ন থাকলে নিচের নম্বর বা ইমেলে আমাদের সঙ্গে যোগাযোগ করুন।",
    contents: "এই পাতায়",
    write: "ইমেল",
    call: "কল",
    whatsapp: "WhatsApp",
    office: "অফিস",
  },
  gu: {
    about: "અમારા વિશે",
    terms: "ઉપયોગની શરતો",
    privacy: "ગોપનીયતા નીતિ",
    refund: "રિફંડ અને રદ કરવાની નીતિ",
    grievance: "ફરિયાદ નિવારણ",
    contact: "સંપર્ક કરો",
    updated: "છેલ્લે અપડેટ",
    englishOnly: "આ નીતિ અંગ્રેજીમાં છે. કોઈ પ્રશ્ન હોય તો નીચેના નંબર અથવા ઇમેઇલ પર અમારો સંપર્ક કરો.",
    contents: "આ પેજ પર",
    write: "ઇમેઇલ",
    call: "કૉલ",
    whatsapp: "WhatsApp",
    office: "ઓફિસ",
  },
  kn: {
    about: "ನಮ್ಮ ಬಗ್ಗೆ",
    terms: "ಬಳಕೆಯ ನಿಯಮಗಳು",
    privacy: "ಗೌಪ್ಯತಾ ನೀತಿ",
    refund: "ಮರುಪಾವತಿ ಮತ್ತು ರದ್ದತಿ ನೀತಿ",
    grievance: "ದೂರು ಪರಿಹಾರ",
    contact: "ಸಂಪರ್ಕಿಸಿ",
    updated: "ಕೊನೆಯ ನವೀಕರಣ",
    englishOnly: "ಈ ನೀತಿ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿದೆ. ಯಾವುದೇ ಪ್ರಶ್ನೆ ಇದ್ದರೆ ಕೆಳಗಿನ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್‌ನಲ್ಲಿ ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    contents: "ಈ ಪುಟದಲ್ಲಿ",
    write: "ಇಮೇಲ್",
    call: "ಕರೆ",
    whatsapp: "WhatsApp",
    office: "ಕಚೇರಿ",
  },
  ml: {
    about: "ഞങ്ങളെക്കുറിച്ച്",
    terms: "ഉപയോഗ നിബന്ധനകൾ",
    privacy: "സ്വകാര്യതാ നയം",
    refund: "റീഫണ്ട് & റദ്ദാക്കൽ നയം",
    grievance: "പരാതി പരിഹാരം",
    contact: "ബന്ധപ്പെടുക",
    updated: "അവസാനം പുതുക്കിയത്",
    englishOnly: "ഈ നയം ഇംഗ്ലീഷിലാണ്. എന്തെങ്കിലും സംശയമുണ്ടെങ്കിൽ താഴെയുള്ള നമ്പറിലോ ഇമെയിലിലോ ഞങ്ങളെ ബന്ധപ്പെടുക.",
    contents: "ഈ പേജിൽ",
    write: "ഇമെയിൽ",
    call: "വിളിക്കുക",
    whatsapp: "WhatsApp",
    office: "ഓഫീസ്",
  },
  mr: {
    about: "आमच्याबद्दल",
    terms: "वापराच्या अटी",
    privacy: "गोपनीयता धोरण",
    refund: "परतावा आणि रद्दीकरण धोरण",
    grievance: "तक्रार निवारण",
    contact: "संपर्क करा",
    updated: "शेवटचे अपडेट",
    englishOnly: "हे धोरण इंग्रजीत आहे. काही प्रश्न असल्यास खालील नंबर किंवा ईमेलवर आमच्याशी संपर्क साधा.",
    contents: "या पानावर",
    write: "ईमेल",
    call: "कॉल",
    whatsapp: "WhatsApp",
    office: "ऑफिस",
  },
  ta: {
    about: "எங்களைப் பற்றி",
    terms: "பயன்பாட்டு விதிமுறைகள்",
    privacy: "தனியுரிமைக் கொள்கை",
    refund: "பணம் திரும்ப மற்றும் ரத்து செய்யும் கொள்கை",
    grievance: "குறைதீர்ப்பு",
    contact: "தொடர்பு கொள்ள",
    updated: "கடைசியாக புதுப்பிக்கப்பட்டது",
    englishOnly: "இந்தக் கொள்கை ஆங்கிலத்தில் உள்ளது. ஏதேனும் கேள்வி இருந்தால் கீழே உள்ள எண் அல்லது மின்னஞ்சலில் எங்களைத் தொடர்பு கொள்ளுங்கள்.",
    contents: "இந்தப் பக்கத்தில்",
    write: "மின்னஞ்சல்",
    call: "அழைக்க",
    whatsapp: "WhatsApp",
    office: "அலுவலகம்",
  },
  te: {
    about: "మా గురించి",
    terms: "వినియోగ నిబంధనలు",
    privacy: "గోప్యతా విధానం",
    refund: "రీఫండ్ మరియు రద్దు విధానం",
    grievance: "ఫిర్యాదు పరిష్కారం",
    contact: "సంప్రదించండి",
    updated: "చివరిగా నవీకరించబడింది",
    englishOnly: "ఈ విధానం ఆంగ్లంలో ఉంది. ఏవైనా ప్రశ్నలు ఉంటే క్రింది నంబర్ లేదా ఇమెయిల్‌లో మమ్మల్ని సంప్రదించండి.",
    contents: "ఈ పేజీలో",
    write: "ఇమెయిల్",
    call: "కాల్",
    whatsapp: "WhatsApp",
    office: "కార్యాలయం",
  },
};

export function legalFor(lang: string): LegalText {
  return LEGAL[lang] ?? LEGAL.en!;
}
