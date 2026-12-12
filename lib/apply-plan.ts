// "My application plan": one checklist for all the schemes a person qualifies for.
// Built only from facts already stored in lib/schemes.ts: no AI call, nothing invented.

import type { Language } from "./types";

type L = Record<Language, string>;

export type PlaceKey = "csc" | "block" | "anganwadi" | "bank" | "lpg" | "hospital" | "online";

// Where to go first for each scheme (taken from each scheme's "how to apply").
const PLACE_OF: Record<string, PlaceKey> = {
  "pm-kisan": "csc",
  gjay: "csc",
  eshram: "csc",
  "pm-sym": "csc",
  "pm-vishwakarma": "csc",
  pmfby: "csc",
  "cm-kisan": "block",
  "cm-kisan-landless": "block",
  "madhu-babu": "block",
  "pmay-g": "block",
  subhadra: "anganwadi",
  pmmvy: "anganwadi",
  apy: "bank",
  pmjjby: "bank",
  pmsby: "bank",
  kcc: "bank",
  mudra: "bank",
  pmuy: "lpg",
  "pmjay-70": "hospital",
  "post-matric-sc-st": "online",
  "pm-surya-ghar": "online",
};

export const PLACES: Record<PlaceKey, L> = {
  csc: { en: "Common Service Centre (CSC)", hi: "जन सेवा केंद्र (CSC)", or: "ସାଧାରଣ ସେବା କେନ୍ଦ୍ର (CSC)" },
  block: { en: "Block office or Gram Panchayat", hi: "ब्लॉक कार्यालय या ग्राम पंचायत", or: "ବ୍ଲକ୍ ଅଫିସ୍ କିମ୍ବା ଗ୍ରାମ ପଞ୍ଚାୟତ" },
  anganwadi: { en: "Anganwadi centre", hi: "आंगनवाड़ी केंद्र", or: "ଅଙ୍ଗନୱାଡ଼ି କେନ୍ଦ୍ର" },
  bank: { en: "Your bank branch or post office", hi: "आपकी बैंक शाखा या डाकघर", or: "ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ଶାଖା କିମ୍ବା ଡାକଘର" },
  lpg: { en: "Nearest LPG gas agency", hi: "नज़दीकी एलपीजी गैस एजेंसी", or: "ନିକଟସ୍ଥ ଏଲପିଜି ଗ୍ୟାସ୍ ଏଜେନ୍ସି" },
  hospital: { en: "Empanelled hospital or the Ayushman app", hi: "सूचीबद्ध अस्पताल या आयुष्मान ऐप", or: "ତାଲିକାଭୁକ୍ତ ହସ୍ପିଟାଲ୍ କିମ୍ବା ଆୟୁଷ୍ମାନ ଆପ୍" },
  online: { en: "Online (a CSC can help you)", hi: "ऑनलाइन (जन सेवा केंद्र मदद कर सकता है)", or: "ଅନଲାଇନ୍ (CSC ସାହାଯ୍ୟ କରିପାରିବ)" },
};
const PLACE_ORDER: PlaceKey[] = ["csc", "block", "anganwadi", "bank", "lpg", "hospital", "online"];

// Documents, merged across schemes. Order matters: the first pattern that matches wins.
const DOCS: { key: string; test: RegExp; label: L }[] = [
  { key: "aadhaar", test: /^aadhaar/i, label: { en: "Aadhaar card", hi: "आधार कार्ड", or: "ଆଧାର କାର୍ଡ" } },
  { key: "mobile", test: /mobile/i, label: { en: "Mobile number linked to Aadhaar", hi: "आधार से जुड़ा मोबाइल नंबर", or: "ଆଧାର ସହ ଯୋଡ଼ା ମୋବାଇଲ ନମ୍ବର" } },
  { key: "bank", test: /bank|savings|jan dhan/i, label: { en: "Bank passbook (account in your name)", hi: "बैंक पासबुक (आपके नाम का खाता)", or: "ବ୍ୟାଙ୍କ ପାସବୁକ୍ (ଆପଣଙ୍କ ନାମରେ ଖାତା)" } },
  { key: "ration", test: /^ration/i, label: { en: "Ration card", hi: "राशन कार्ड", or: "ରାସନ କାର୍ଡ" } },
  { key: "income", test: /income|bpl/i, label: { en: "Income certificate", hi: "आय प्रमाण पत्र", or: "ଆୟ ପ୍ରମାଣପତ୍ର" } },
  { key: "land", test: /land|tenancy/i, label: { en: "Land records (patta) or tenancy proof", hi: "ज़मीन के कागज़ (पट्टा) या बटाई का सबूत", or: "ଜମି ପଟ୍ଟା କିମ୍ବା ଭାଗଚାଷ ପ୍ରମାଣ" } },
  { key: "caste", test: /caste/i, label: { en: "Caste certificate", hi: "जाति प्रमाण पत्र", or: "ଜାତି ପ୍ରମାଣପତ୍ର" } },
  { key: "marksheet", test: /marksheet/i, label: { en: "Previous marksheet", hi: "पिछली मार्कशीट", or: "ପୂର୍ବ ମାର୍କସିଟ୍" } },
  { key: "age", test: /age proof/i, label: { en: "Age proof", hi: "उम्र का प्रमाण", or: "ବୟସ ପ୍ରମାଣ" } },
  { key: "photo", test: /photo/i, label: { en: "Passport-size photo", hi: "पासपोर्ट साइज़ फ़ोटो", or: "ପାସପୋର୍ଟ ସାଇଜ୍ ଫଟୋ" } },
  { key: "mcp", test: /mcp/i, label: { en: "Mother and child (MCP) card", hi: "माँ-बच्चा सुरक्षा (MCP) कार्ड", or: "ମା' ଓ ଶିଶୁ ସୁରକ୍ଷା (MCP) କାର୍ଡ" } },
  { key: "electricity", test: /electricity/i, label: { en: "Electricity bill", hi: "बिजली का बिल", or: "ବିଜୁଳି ବିଲ୍" } },
  { key: "house", test: /house ownership/i, label: { en: "Proof that you own the house", hi: "घर के मालिक होने का कागज़", or: "ଘର ମାଲିକାନା ପ୍ରମାଣ" } },
  { key: "pan", test: /^pan/i, label: { en: "PAN card (if you have one)", hi: "पैन कार्ड (अगर हो)", or: "ପାନ୍ କାର୍ଡ (ଯଦି ଥାଏ)" } },
  { key: "business", test: /business plan|quotation/i, label: { en: "Simple business plan or price quotation", hi: "काम की छोटी योजना या कोटेशन", or: "ବ୍ୟବସାୟର ସରଳ ଯୋଜନା କିମ୍ବା କୋଟେସନ୍" } },
  { key: "sowing", test: /sowing/i, label: { en: "Sowing certificate", hi: "बुवाई प्रमाण पत्र", or: "ବୁଣା ପ୍ରମାଣପତ୍ର" } },
  { key: "jobcard", test: /job card/i, label: { en: "MGNREGA job card (if any)", hi: "मनरेगा जॉब कार्ड (अगर हो)", or: "ମନରେଗା ଜବ୍ କାର୍ଡ (ଯଦି ଥାଏ)" } },
  { key: "widow", test: /widow|disability/i, label: { en: "Widow or disability certificate (if it applies)", hi: "विधवा या दिव्यांग प्रमाण पत्र (अगर लागू हो)", or: "ବିଧବା କିମ୍ବା ଭିନ୍ନକ୍ଷମ ପ୍ରମାଣପତ୍ର (ଯଦି ପ୍ରଯୁଜ୍ୟ)" } },
  { key: "gjaycard", test: /gjay|ayushman card/i, label: { en: "Gopabandhu / Ayushman card (if you have one)", hi: "गोपबंधु / आयुष्मान कार्ड (अगर हो)", or: "ଗୋପବନ୍ଧୁ / ଆୟୁଷ୍ମାନ କାର୍ଡ (ଯଦି ଥାଏ)" } },
];

export interface PlanScheme {
  id: string;
  name: string;
  documents: string[];
  howToApply: string;
  sourceUrl: string;
}

export interface PlanDoc {
  key: string;
  label: string;
  schemes: string[]; // scheme names that need it
}

export interface Plan {
  docs: PlanDoc[];
  places: { key: PlaceKey; label: string; schemes: PlanScheme[] }[];
}

/** A document name in the chosen language, or the original text if it isn't one we know. */
export function docLabel(raw: string, lang: Language): string {
  return DOCS.find((x) => x.test.test(raw))?.label[lang] ?? raw;
}

export function buildPlan(schemes: PlanScheme[], lang: Language): Plan {
  const docs = new Map<string, PlanDoc>();
  for (const s of schemes) {
    for (const raw of s.documents) {
      const d = DOCS.find((x) => x.test.test(raw));
      const key = d?.key ?? raw.toLowerCase();
      const entry = docs.get(key) ?? { key, label: d ? d.label[lang] : raw, schemes: [] };
      if (!entry.schemes.includes(s.name)) entry.schemes.push(s.name);
      docs.set(key, entry);
    }
  }
  const places = PLACE_ORDER.map((key) => ({
    key,
    label: PLACES[key][lang],
    schemes: schemes.filter((s) => (PLACE_OF[s.id] ?? "csc") === key),
  })).filter((p) => p.schemes.length > 0);

  return { docs: [...docs.values()].sort((a, b) => b.schemes.length - a.schemes.length), places };
}

export const PLAN_T: Record<Language, Record<string, string>> = {
  en: {
    open: "Make my application plan",
    title: "Your application plan",
    intro: "Everything for your {n} schemes on one page. Gather the papers once, then visit each place below.",
    docs: "Papers to take",
    neededFor: "needed for {n} schemes",
    neededFor1: "needed for 1 scheme",
    where: "Where to go",
    tip: "Take the original and one photocopy of each paper. Applying is free: never pay an agent.",
    print: "Print",
    whatsapp: "Send on WhatsApp",
    listen: "Listen",
    close: "Close plan",
    official: "Official site",
    sayDocs: "Take these papers: {docs}.",
  },
  hi: {
    open: "मेरी आवेदन योजना बनाएँ",
    title: "आपकी आवेदन योजना",
    intro: "आपकी {n} योजनाओं का सब कुछ एक पन्ने पर। कागज़ एक बार इकट्ठा करें, फिर नीचे दी गई जगहों पर जाएँ।",
    docs: "साथ ले जाने वाले कागज़",
    neededFor: "{n} योजनाओं के लिए ज़रूरी",
    neededFor1: "1 योजना के लिए ज़रूरी",
    where: "कहाँ जाना है",
    tip: "हर कागज़ की असली कॉपी और एक फ़ोटोकॉपी साथ रखें। आवेदन मुफ़्त है: किसी दलाल को पैसे न दें।",
    print: "प्रिंट करें",
    whatsapp: "व्हाट्सऐप पर भेजें",
    listen: "सुनें",
    close: "बंद करें",
    official: "सरकारी साइट",
    sayDocs: "ये कागज़ साथ ले जाइए: {docs}।",
  },
  or: {
    open: "ମୋ ଆବେଦନ ଯୋଜନା ତିଆରି କରନ୍ତୁ",
    title: "ଆପଣଙ୍କ ଆବେଦନ ଯୋଜନା",
    intro: "ଆପଣଙ୍କ {n}ଟି ଯୋଜନାର ସବୁକିଛି ଗୋଟିଏ ପୃଷ୍ଠାରେ। କାଗଜପତ୍ର ଥରେ ଏକାଠି କରନ୍ତୁ, ତା'ପରେ ତଳେ ଦିଆଯାଇଥିବା ସ୍ଥାନକୁ ଯାଆନ୍ତୁ।",
    docs: "ସାଙ୍ଗରେ ନେବାକୁ ଥିବା କାଗଜପତ୍ର",
    neededFor: "{n}ଟି ଯୋଜନା ପାଇଁ ଦରକାର",
    neededFor1: "1ଟି ଯୋଜନା ପାଇଁ ଦରକାର",
    where: "କେଉଁଠିକୁ ଯିବେ",
    tip: "ପ୍ରତ୍ୟେକ କାଗଜର ମୂଳ କପି ଓ ଗୋଟିଏ ଫଟୋକପି ନିଅନ୍ତୁ। ଆବେଦନ ମାଗଣା: କୌଣସି ଦଲାଲକୁ ଟଙ୍କା ଦିଅନ୍ତୁ ନାହିଁ।",
    print: "ପ୍ରିଣ୍ଟ କରନ୍ତୁ",
    whatsapp: "ହ୍ୱାଟସଆପରେ ପଠାନ୍ତୁ",
    listen: "ଶୁଣନ୍ତୁ",
    close: "ବନ୍ଦ କରନ୍ତୁ",
    official: "ସରକାରୀ ସାଇଟ୍",
    sayDocs: "ଏହି କାଗଜପତ୍ର ସାଙ୍ଗରେ ନିଅନ୍ତୁ: {docs}।",
  },
};

const end = (lang: Language) => (lang === "en" ? "." : "।");

/** Plain text for WhatsApp. */
export function planText(plan: Plan, lang: Language): string {
  const t = PLAN_T[lang];
  const lines = [`*${t.title}* (Yojana Vaani)`, "", `*${t.docs}*`, ...plan.docs.map((d) => `☐ ${d.label}`), "", `*${t.where}*`];
  for (const p of plan.places) lines.push(`• ${p.label}: ${p.schemes.map((s) => s.name).join(", ")}`);
  lines.push("", t.tip);
  return lines.join("\n");
}

/** Short spoken version (the voice API takes up to 800 characters). */
export function planSpeech(plan: Plan, lang: Language): string {
  const t = PLAN_T[lang];
  const parts = [t.sayDocs.replace("{docs}", plan.docs.map((d) => d.label.replace(/\s*\(.*?\)/g, "")).join(", "))];
  for (const p of plan.places) parts.push(`${p.label.replace(/\s*\(.*?\)/g, "")}: ${p.schemes.map((s) => s.name.replace(/\s*\(.*?\)/g, "")).join(", ")}${end(lang)}`);
  let out = "";
  for (const part of parts) {
    if ((out + " " + part).length > 780) break;
    out = out ? `${out} ${part}` : part;
  }
  return out;
}
