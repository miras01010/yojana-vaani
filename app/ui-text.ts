import type { Language } from "@/lib/types";

// Interface text in the three languages.
// The Odia strings should be checked by a native speaker before the demo.
export const T: Record<Language, Record<string, string>> = {
  en: {
    tagline: "Tell me about yourself. I'll find the government schemes you can get.",
    tapToSpeak: "Tap to speak",
    tapToStop: "Tap when done",
    thinking: "Checking schemes…",
    typeHere: "Or type here…",
    send: "Send",
    eligible: "You can likely get",
    maybe: "Need a little more information",
    notEligible: "Not a match right now",
    documents: "Documents to carry",
    howToApply: "How to apply",
    source: "Official page",
    whatWeKnow: "What I understood",
    startOver: "Start over",
    noVoice: "No voice available for this language on this device. Please read the answer above.",
    examples: "Try saying",
    note: "This is a first check, not a final decision. The office that runs each scheme decides.",
  },
  hi: {
    tagline: "अपने बारे में बताइए। मैं बताऊँगा कि आपको कौन-सी सरकारी योजनाएँ मिल सकती हैं।",
    tapToSpeak: "बोलने के लिए दबाएँ",
    tapToStop: "बोलने के बाद दबाएँ",
    thinking: "योजनाएँ देख रहा हूँ…",
    typeHere: "या यहाँ लिखें…",
    send: "भेजें",
    eligible: "आपको शायद मिल सकती है",
    maybe: "थोड़ी और जानकारी चाहिए",
    notEligible: "अभी मेल नहीं खाती",
    documents: "साथ ले जाने वाले कागज़",
    howToApply: "आवेदन कैसे करें",
    source: "सरकारी पेज",
    whatWeKnow: "मैंने क्या समझा",
    startOver: "फिर से शुरू करें",
    noVoice: "इस डिवाइस पर इस भाषा की आवाज़ नहीं है। कृपया ऊपर का जवाब पढ़ें।",
    examples: "ऐसे बोलकर देखें",
    note: "यह शुरुआती जाँच है, अंतिम फ़ैसला नहीं। अंतिम फ़ैसला योजना चलाने वाला दफ़्तर करता है।",
  },
  or: {
    tagline: "ଆପଣଙ୍କ ବିଷୟରେ କୁହନ୍ତୁ। ଆପଣ କେଉଁ ସରକାରୀ ଯୋଜନା ପାଇପାରିବେ ମୁଁ କହିବି।",
    tapToSpeak: "କହିବା ପାଇଁ ଦବାନ୍ତୁ",
    tapToStop: "କହିସାରିଲେ ଦବାନ୍ତୁ",
    thinking: "ଯୋଜନା ଯାଞ୍ଚ କରୁଛି…",
    typeHere: "କିମ୍ବା ଏଠାରେ ଲେଖନ୍ତୁ…",
    send: "ପଠାନ୍ତୁ",
    eligible: "ଆପଣ ସମ୍ଭବତଃ ପାଇପାରିବେ",
    maybe: "ଆଉ ଟିକେ ତଥ୍ୟ ଦରକାର",
    notEligible: "ବର୍ତ୍ତମାନ ମେଳ ଖାଉନାହିଁ",
    documents: "ସାଙ୍ଗରେ ନେବାକୁ ଥିବା କାଗଜପତ୍ର",
    howToApply: "କିପରି ଆବେଦନ କରିବେ",
    source: "ସରକାରୀ ପୃଷ୍ଠା",
    whatWeKnow: "ମୁଁ ଯାହା ବୁଝିଲି",
    startOver: "ପୁଣି ଆରମ୍ଭ କରନ୍ତୁ",
    noVoice: "ଏହି ଡିଭାଇସରେ ଓଡ଼ିଆ ସ୍ୱର ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ଉପରର ଉତ୍ତର ପଢ଼ନ୍ତୁ।",
    examples: "ଏପରି କହି ଦେଖନ୍ତୁ",
    note: "ଏହା ପ୍ରାଥମିକ ଯାଞ୍ଚ, ଶେଷ ନିଷ୍ପତ୍ତି ନୁହେଁ। ଶେଷ ନିଷ୍ପତ୍ତି ଯୋଜନା ପରିଚାଳନା କରୁଥିବା କାର୍ଯ୍ୟାଳୟ ନିଏ।",
  },
};

export const EXAMPLES: Record<Language, string[]> = {
  en: [
    "I'm a farmer in Kalahandi with 2 acres of land. I'm 45 and have a ration card.",
    "I'm a 32 year old woman in a village near Puri. Our family earns about 1.5 lakh a year.",
    "My mother is 72 and lives with us in Cuttack.",
  ],
  hi: [
    "मैं कालाहांडी का किसान हूँ, मेरे पास 2 एकड़ ज़मीन है, उम्र 45 साल, राशन कार्ड है।",
    "मैं पुरी के पास गाँव में रहने वाली 32 साल की महिला हूँ। घर की सालाना आमदनी करीब डेढ़ लाख है।",
  ],
  or: [
    "ମୁଁ କଳାହାଣ୍ଡିର ଜଣେ ଚାଷୀ, ମୋର ୨ ଏକର ଜମି ଅଛି।",
  ],
};

export const LANG_LABEL: Record<Language, string> = { en: "English", hi: "हिन्दी", or: "ଓଡ଼ିଆ" };
