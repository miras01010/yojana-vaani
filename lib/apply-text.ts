// "How to apply" for each scheme in Hindi and Odia. The English text lives with each scheme in
// schemes.ts. Website addresses, helpline numbers and short forms like CSC stay in English
// letters, because that is how people will see them on a phone or a signboard.
// Written by me (not a native Odia speaker); worth a check by someone who is.

import type { Language } from "./types";

type Local = { hi: string; or: string };

const CSC_HI = "कॉमन सर्विस सेंटर (CSC)";
const CSC_OR = "କମନ ସର୍ଭିସ ସେଣ୍ଟର (CSC)";
const BANK_YEARLY: Local = {
  hi: "अपनी बैंक शाखा, डाकघर या बैंक ऐप से जुड़ें (प्रीमियम हर साल खाते से अपने-आप कटता है)।",
  or: "ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ଶାଖା, ଡାକଘର କିମ୍ବା ବ୍ୟାଙ୍କ ଆପ୍ ମାଧ୍ୟମରେ ଯୋଗ ଦିଅନ୍ତୁ (ପ୍ରିମିୟମ ପ୍ରତି ବର୍ଷ ଖାତାରୁ ନିଜେ କଟିଯାଏ)।",
};

export const HOW_TO_APPLY: Record<string, Local> = {
  "pm-kisan": {
    hi: `pmkisan.gov.in (Farmer Corner) पर या किसी ${CSC_HI} पर पंजीकरण कराएँ।`,
    or: `pmkisan.gov.in (Farmer Corner) ରେ କିମ୍ବା କୌଣସି ${CSC_OR} ରେ ପଞ୍ଜୀକରଣ କରନ୍ତୁ।`,
  },
  "cm-kisan": {
    hi: "cmkisan.odisha.gov.in पर या गाँव के कृषि अधिकारी के ज़रिए आवेदन करें। हेल्पलाइन 155333।",
    or: "cmkisan.odisha.gov.in ରେ କିମ୍ବା ଗାଁର କୃଷି ଅଧିକାରୀଙ୍କ ମାଧ୍ୟମରେ ଆବେଦନ କରନ୍ତୁ। ହେଲ୍ପଲାଇନ 155333।",
  },
  "cm-kisan-landless": {
    hi: "cmkisan.odisha.gov.in पर या ब्लॉक कार्यालय में आवेदन करें। हेल्पलाइन 155333।",
    or: "cmkisan.odisha.gov.in ରେ କିମ୍ବା ବ୍ଲକ ଅଫିସରେ ଆବେଦନ କରନ୍ତୁ। ହେଲ୍ପଲାଇନ 155333।",
  },
  subhadra: {
    hi: "subhadra.odisha.gov.in पर, या आंगनवाड़ी केंद्र, ब्लॉक कार्यालय या मो सेवा केंद्र में आवेदन करें।",
    or: "subhadra.odisha.gov.in ରେ, କିମ୍ବା ଅଙ୍ଗନୱାଡ଼ି କେନ୍ଦ୍ର, ବ୍ଲକ ଅଫିସ କିମ୍ବା ମୋ ସେବା କେନ୍ଦ୍ରରେ ଆବେଦନ କରନ୍ତୁ।",
  },
  "madhu-babu": {
    hi: "ब्लॉक कार्यालय (गाँव में) या नगर निकाय कार्यालय (शहर में) में, या SSEPD पोर्टल पर ऑनलाइन आवेदन करें।",
    or: "ବ୍ଲକ ଅଫିସ (ଗାଁରେ) କିମ୍ବା ପୌର ସଂସ୍ଥା ଅଫିସ (ସହରରେ) ରେ, କିମ୍ବା SSEPD ପୋର୍ଟାଲରେ ଅନଲାଇନ ଆବେଦନ କରନ୍ତୁ।",
  },
  gjay: {
    hi: `कार्ड किसी ${CSC_HI} या योजना से जुड़े अस्पताल में बनवाएँ। हेल्पलाइन 104।`,
    or: `କାର୍ଡଟି କୌଣସି ${CSC_OR} କିମ୍ବା ଯୋଜନା ସହ ଯୁକ୍ତ ଡାକ୍ତରଖାନାରେ କରାନ୍ତୁ। ହେଲ୍ପଲାଇନ 104।`,
  },
  "pmjay-70": {
    hi: "आयुष्मान ऐप या beneficiary.nha.gov.in पर, या योजना से जुड़े अस्पताल में नाम दर्ज कराएँ।",
    or: "ଆୟୁଷ୍ମାନ ଆପ୍ କିମ୍ବା beneficiary.nha.gov.in ରେ, କିମ୍ବା ଯୋଜନା ସହ ଯୁକ୍ତ ଡାକ୍ତରଖାନାରେ ନାମ ଲେଖାନ୍ତୁ।",
  },
  pmuy: {
    hi: "pmuy.gov.in पर या नज़दीकी गैस (LPG) एजेंसी में आवेदन करें।",
    or: "pmuy.gov.in ରେ କିମ୍ବା ନିକଟତମ ଗ୍ୟାସ (LPG) ଏଜେନ୍ସିରେ ଆବେଦନ କରନ୍ତୁ।",
  },
  "pmay-g": {
    hi: "ग्राम पंचायत या ब्लॉक कार्यालय में पूछें; चयन आवास+ सर्वे सूची से होता है।",
    or: "ଗ୍ରାମ ପଞ୍ଚାୟତ କିମ୍ବା ବ୍ଲକ ଅଫିସରେ ପଚାରନ୍ତୁ; ଆବାସ+ ସର୍ଭେ ତାଲିକାରୁ ବଛାଯାଏ।",
  },
  pmmvy: {
    hi: "गर्भावस्था के दौरान अपने आंगनवाड़ी केंद्र में पंजीकरण कराएँ।",
    or: "ଗର୍ଭାବସ୍ଥା ସମୟରେ ଆପଣଙ୍କ ଅଙ୍ଗନୱାଡ଼ି କେନ୍ଦ୍ରରେ ପଞ୍ଜୀକରଣ କରନ୍ତୁ।",
  },
  apy: {
    hi: "अपनी बैंक शाखा या डाकघर में पूछें, या अपने बैंक के ऐप से जुड़ें।",
    or: "ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ଶାଖା କିମ୍ବା ଡାକଘରରେ ପଚାରନ୍ତୁ, କିମ୍ବା ବ୍ୟାଙ୍କ ଆପ୍ ମାଧ୍ୟମରେ ଯୋଗ ଦିଅନ୍ତୁ।",
  },
  pmjjby: BANK_YEARLY,
  pmsby: BANK_YEARLY,
  "post-matric-sc-st": {
    hi: "नेशनल स्कॉलरशिप पोर्टल (scholarships.gov.in) या ओडिशा के राज्य छात्रवृत्ति पोर्टल पर आवेदन करें।",
    or: "ନ୍ୟାସନାଲ ସ୍କଲାରସିପ ପୋର୍ଟାଲ (scholarships.gov.in) କିମ୍ବା ଓଡ଼ିଶାର ରାଜ୍ୟ ଛାତ୍ରବୃତ୍ତି ପୋର୍ଟାଲରେ ଆବେଦନ କରନ୍ତୁ।",
  },
  "pm-vishwakarma": {
    hi: `किसी ${CSC_HI} के ज़रिए pmvishwakarma.gov.in पर पंजीकरण कराएँ।`,
    or: `କୌଣସି ${CSC_OR} ମାଧ୍ୟମରେ pmvishwakarma.gov.in ରେ ପଞ୍ଜୀକରଣ କରନ୍ତୁ।`,
  },
  kcc: {
    hi: `किसी भी बैंक शाखा, सहकारी बैंक या ${CSC_HI} में आवेदन करें।`,
    or: `ଯେକୌଣସି ବ୍ୟାଙ୍କ ଶାଖା, ସମବାୟ ବ୍ୟାଙ୍କ କିମ୍ବା ${CSC_OR} ରେ ଆବେଦନ କରନ୍ତୁ।`,
  },
  pmfby: {
    hi: `फ़सल के मौसम की अंतिम तारीख से पहले अपने बैंक, ${CSC_HI} या pmfby.gov.in पर नाम दर्ज कराएँ।`,
    or: `ଋତୁର ଶେଷ ତାରିଖ ପୂର୍ବରୁ ଆପଣଙ୍କ ବ୍ୟାଙ୍କ, ${CSC_OR} କିମ୍ବା pmfby.gov.in ରେ ନାମ ଲେଖାନ୍ତୁ।`,
  },
  mudra: {
    hi: "किसी भी बैंक, स्मॉल फ़ाइनेंस बैंक या माइक्रोफ़ाइनेंस संस्था में, या उद्यमीमित्र (Udyamimitra) पोर्टल पर आवेदन करें।",
    or: "ଯେକୌଣସି ବ୍ୟାଙ୍କ, ସ୍ମଲ ଫାଇନାନ୍ସ ବ୍ୟାଙ୍କ କିମ୍ବା ମାଇକ୍ରୋଫାଇନାନ୍ସ ସଂସ୍ଥାରେ, କିମ୍ବା ଉଦ୍ୟମୀମିତ୍ର (Udyamimitra) ପୋର୍ଟାଲରେ ଆବେଦନ କରନ୍ତୁ।",
  },
  eshram: {
    hi: `eshram.gov.in पर या किसी ${CSC_HI} पर मुफ़्त पंजीकरण कराएँ।`,
    or: `eshram.gov.in ରେ କିମ୍ବା କୌଣସି ${CSC_OR} ରେ ମାଗଣାରେ ପଞ୍ଜୀକରଣ କରନ୍ତୁ।`,
  },
  "pm-sym": {
    hi: `किसी ${CSC_HI} पर या maandhan.in पर नाम दर्ज कराएँ।`,
    or: `କୌଣସି ${CSC_OR} ରେ କିମ୍ବା maandhan.in ରେ ନାମ ଲେଖାନ୍ତୁ।`,
  },
  "pm-surya-ghar": {
    hi: "pmsuryaghar.gov.in पर आवेदन करें; बिजली कंपनी (DISCOM) जाँच करके मंज़ूरी देती है।",
    or: "pmsuryaghar.gov.in ରେ ଆବେଦନ କରନ୍ତୁ; ବିଦ୍ୟୁତ କମ୍ପାନୀ (DISCOM) ଯାଞ୍ଚ କରି ଅନୁମୋଦନ ଦିଏ।",
  },
};

/** The "how to apply" line in the chosen language, falling back to English. */
export function howToApplyIn(id: string, english: string, lang: Language): string {
  if (lang === "en") return english;
  return HOW_TO_APPLY[id]?.[lang] ?? english;
}
