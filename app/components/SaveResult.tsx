"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { encodeSave } from "@/lib/save-link";
import type { Language, Profile } from "@/lib/types";

export const SAVE_T: Record<Language, { open: string; title: string; body: string; copy: string; copied: string; whatsapp: string; hide: string; opened: string; share: string }> = {
  en: {
    open: "Save my result",
    title: "Save your result",
    body: "Scan this code on any phone to open these results again later, or send the link. Nothing is stored on our server: your answers are inside the code itself. Anyone with the code can see them.",
    copy: "Copy link",
    copied: "Copied",
    whatsapp: "Send on WhatsApp",
    hide: "Hide",
    opened: "Opened your saved result.",
    share: "My Yojana Vaani result:",
  },
  hi: {
    open: "मेरा नतीजा सहेजें",
    title: "अपना नतीजा सहेजें",
    body: "किसी भी फ़ोन से यह कोड स्कैन करके बाद में यही नतीजे फिर खोलें, या लिंक भेजें। हमारे सर्वर पर कुछ भी सेव नहीं होता: आपकी जानकारी इसी कोड के अंदर है। जिसके पास यह कोड होगा, वह इसे देख सकता है।",
    copy: "लिंक कॉपी करें",
    copied: "कॉपी हो गया",
    whatsapp: "व्हाट्सऐप पर भेजें",
    hide: "छिपाएँ",
    opened: "आपका सहेजा हुआ नतीजा खुल गया।",
    share: "मेरा योजना वाणी नतीजा:",
  },
  or: {
    open: "ମୋ ଫଳାଫଳ ସେଭ୍ କରନ୍ତୁ",
    title: "ଆପଣଙ୍କ ଫଳାଫଳ ସେଭ୍ କରନ୍ତୁ",
    body: "ଯେକୌଣସି ଫୋନରେ ଏହି କୋଡ୍ ସ୍କାନ୍ କରି ପରେ ଏହି ଫଳାଫଳ ପୁଣି ଖୋଲନ୍ତୁ, କିମ୍ବା ଲିଙ୍କ ପଠାନ୍ତୁ। ଆମ ସର୍ଭରରେ କିଛି ସେଭ୍ ହୁଏ ନାହିଁ: ଆପଣଙ୍କ ସୂଚନା ଏହି କୋଡ୍ ଭିତରେ ଅଛି। ଯାହା ପାଖରେ ଏହି କୋଡ୍ ଥିବ, ସେ ଏହାକୁ ଦେଖିପାରିବେ।",
    copy: "ଲିଙ୍କ କପି କରନ୍ତୁ",
    copied: "କପି ହେଲା",
    whatsapp: "ହ୍ୱାଟସଆପରେ ପଠାନ୍ତୁ",
    hide: "ଲୁଚାନ୍ତୁ",
    opened: "ଆପଣଙ୍କ ସେଭ୍ ହୋଇଥିବା ଫଳାଫଳ ଖୋଲିଲା।",
    share: "ମୋ ଯୋଜନା ବାଣୀ ଫଳାଫଳ:",
  },
};

/** A QR code and link that reopen these results later. The facts live in the link (after #), not on a server. */
export function SaveResult({ profile, lang }: { profile: Profile; lang: Language }) {
  const t = SAVE_T[lang];
  const [open, setOpen] = useState(false);
  const [svg, setSvg] = useState("");
  const [copied, setCopied] = useState(false);
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/#${encodeSave(profile, lang)}`;

  useEffect(() => {
    if (!open || !link) return;
    let live = true;
    QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c2450", light: "#fffaf0" } })
      .then((s) => live && setSvg(s))
      .catch(() => live && setSvg(""));
    return () => {
      live = false;
    };
  }, [open, link]);

  if (Object.keys(profile).length === 0) return null;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="no-print hov inline-flex min-h-[48px] items-center justify-center gap-2 self-start rounded-full border-2 border-indigo px-5 text-[16px] font-semibold text-indigo">
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
        </svg>
        {t.open}
      </button>
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the link is still shown below to copy by hand.
    }
  }

  return (
    <section aria-label={t.title} className="no-print rounded-[18px] border border-dashed border-turmeric bg-card p-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="mx-auto h-[180px] w-[180px] shrink-0 rounded-xl bg-[#fffaf0] p-1 sm:mx-0" role="img" aria-label={t.title} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[22px] leading-tight text-indigo">{t.title}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{t.body}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="hov min-h-[44px] rounded-full bg-indigo px-4 text-[15px] font-semibold text-cream">
              {copied ? `✓ ${t.copied}` : t.copy}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${t.share} ${link}`)}`} target="_blank" rel="noopener noreferrer" className="hov inline-flex min-h-[44px] items-center rounded-full border-2 border-indigo px-4 text-[15px] font-semibold text-indigo">
              {t.whatsapp}
            </a>
            <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] px-2 text-[14px] text-muted underline">
              {t.hide}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
