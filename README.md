# Yojana Saathi

**Speak about your life, hear which government schemes you can get.**
A voice assistant for people in Odisha. You speak in Hindi or English (or type in Odia), and it
tells you which Odisha and central government schemes you are likely eligible for, why, which
documents to carry and where to apply. Answers are shown in English, Hindi or Odia.

Built solo for **HackOdisha 6.0**.

## How it works

```
voice ──► Gnani speech-to-text ──► text
                                   │  personal numbers (Aadhaar, phone, PAN…) masked on our server
                                   ▼
            Gemini via Prune: pull out facts as JSON (age, occupation, land, income…)
                                   │
                                   ▼
            Rules engine (plain code): checks 15 schemes, ✓ / ✗ / ? for every condition
                                   │
                                   ▼
            Gemini via Prune: explain the result in the chosen language, ask ONE follow-up
                                   │
                                   ▼
            Gnani text-to-speech (Hindi/English) ──► spoken answer + scheme cards
```

**The AI never decides eligibility.** It only extracts facts and explains. Eligibility is
checked by tested code against criteria taken from official scheme pages, so the app can't
invent a scheme or an amount. If a fact is missing, the scheme is shown as "need more
information" and the app asks the one question that settles the most schemes.

## Sponsor tracks

| Track | How it is used |
|---|---|
| **Prune** | Every AI call goes through Prune's gateway. The Gemini key lives in Prune's vault, not in this app. The page shows Prune's receipt: cache hits, model routing, tokens/cost saved, masked personal data and the signed receipt. |
| **Gnani.ai** | Speech-to-text (Prisma v3, auto language detection) and text-to-speech (Timbre v3) for Hindi and English. Odia is spoken with Sarvam's Bulbul, because Gnani has no Odia voice yet. |
| **ArgosX** | Security: keys only on the server, input validation (zod), rate limiting, personal-data masking before any AI call, strict security headers (CSP, HSTS, frame denial, microphone-only permissions). |
| **Adaption** | *(in progress)* a small model specialized for extracting profiles from Indian-language speech. |

## Schemes covered

PM-KISAN, CM-KISAN (farmers and landless households), Subhadra Yojana, Madhu Babu Pension,
Gopabandhu Jan Arogya Yojana, Ayushman Bharat PM-JAY (70+), PM Ujjwala, PM Awas Yojana –
Gramin, PM Matru Vandana, Atal Pension, PM Jeevan Jyoti Bima, PM Suraksha Bima, Post-Matric
Scholarship (SC/ST), PM Vishwakarma.

Criteria are simplified for a first check. Where public sources disagree, the app shows a
warning on the card. The office that runs each scheme makes the final decision.

## Run it

Needs Node.js 20 or later.

```bash
npm install
cp .env.example .env.local   # then add your keys
npm run dev                  # http://localhost:3000
npm test                     # rules engine and privacy tests
```

Without any keys the app runs in **demo mode**: simple keyword matching instead of the AI,
and the browser's own voice instead of Gnani.

## Project layout

| Path | What it does |
|---|---|
| `lib/schemes.ts` | The schemes: rules, benefits, documents, official links |
| `lib/eligibility.ts` | Rules engine and "next best question" |
| `lib/llm.ts` | AI calls through Prune (extract facts, write the reply) |
| `lib/privacy.ts` | Masks Aadhaar, phone, PAN, email and account numbers |
| `lib/gnani.ts` | Gnani speech-to-text and text-to-speech |
| `lib/voice-client.ts` | Microphone recording (to WAV) and playback in the browser |
| `app/api/*` | Server endpoints: `chat`, `reply`, `stt`, `tts`, `config` |
| `app/page.tsx` | The single-page interface |

## Limits

- Gnani's text-to-speech doesn't support Odia yet, so Odia is spoken with Sarvam (optional key). Without it, Odia answers are shown as text.
- Scheme rules are simplified and were last checked on 12 Dec 2026.
