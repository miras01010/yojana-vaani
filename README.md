# Yojana Vaani

**Speak about your life, hear which government schemes you can get.**
A voice assistant for people in Odisha. You speak (or type) in Odia, Hindi or English, and it
tells you which Odisha and central government schemes you are likely eligible for, and why.
Answers are shown and spoken in English, Hindi or Odia. At the end it builds **your application
plan**: one checklist of papers for all your schemes and where to go for each, to print, send on
WhatsApp or listen to.

Built solo for **HackOdisha 6.0**. **Live:** https://yojanavaani.vercel.app

## How it works

```
voice ──► Gnani speech-to-text ──► text
                                   │  personal numbers (Aadhaar, phone, PAN…) masked on our server
                                   ▼
            Gemini via Prune: pull out facts as JSON (age, occupation, land, income…)
                                   │
                                   ▼
            Rules engine (plain code): checks 21 schemes, ✓ / ✗ / ? for every condition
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
| **Gnani.ai** | Speech-to-text (Prisma v3, auto language detection) and text-to-speech (Timbre v3) for Hindi and English. Gnani has no Odia yet, so Odia goes to Sarvam: Saaras v4 listens and Bulbul v3 speaks. |
| **ArgosX** | Security: keys only on the server, input validation (zod), rate limiting, personal-data masking before any AI call, strict security headers (CSP, HSTS, frame denial, microphone-only permissions). |
| **Adaption** | We fine-tuned **Qwen3.5-2B** with Adaption's AutoScientist to turn a person's message (Hindi, Odia, English, Hinglish) into the 17 eligibility facts. Field accuracy went from **19.8% to 86.0%**. Results below. |
| **Graphify** | The codebase is indexed on Graphify (hosted) and mapped as a local knowledge graph (337 nodes, 648 edges, 13 communities) in `graphify-out/`, and we used it to audit the security paths. See below. |

## Custom model (Adaption)

**Task:** read one message and return the eligibility facts as JSON, e.g.
"रायगड़ा की रहने वाली हूँ, विधवा हूँ, उम्र पचास साल…" → `{"age":50,"gender":"female","is_widow":true,…}`.

**Training:** 1,068 examples in Hindi, Odia, English, Hinglish and mixed speech, generated and then
cleaned (we removed 221 gender labels the message did not actually state). Adaption's AutoScientist
ran 2 rounds, picked LoRA rank 16, 3 epochs, learning rate 1e-4, and reached an **80.9% win rate**
against its 70% target (about 37 minutes).

**Test:** 58 held-out messages the model never saw, scored field by field. The trained adapter was
run on a free Colab T4 GPU ([notebook](scripts/score_adaption_model.ipynb)), because Adaption does
not host fine-tuned models for inference. Gemini was scored on the same rows through the app's own code.

| Model | Every field right | Field accuracy (F1) | Time per message |
|---|---|---|---|
| Qwen3.5-2B, no training | 0.0% | 19.8% | 4.0 s (T4) |
| **Qwen3.5-2B + Adaption fine-tune** | **34.5%** | **86.0%** | **2.8 s (T4)** |
| Gemini Flash family via Prune (3.5 Flash Lite, falling back to 2.5 on rate limits) | 64.3% | 95.5% | ~3–10 s (API) |

Before training, the base model invented its own field names (`spouse_status`, `urban_residence`)
and mistook a district for the person's name. After training it uses our schema in every answer.
Its remaining mistakes are mostly guessing rural/urban or gender when the message does not say,
and reading Hindi number words ("तिरसठ" as 62 instead of 63). More training rows of exactly those
kinds are the next step. The live app still uses Gemini; the 2B model is a 4 GB, offline-capable option
for a CSC kiosk or a low-cost deployment.

## Code graph (Graphify)

Two graphs of this codebase exist:

- **Hosted:** `miras01010/yojana-vaani` is indexed on [Graphify](https://graphify.com) from commit `d154c37`
  (360 functions and files, 579 connections, TypeScript 91.8%). Its most connected areas are `llm.ts`
  (chat and profile extraction, 45 links) and `page.tsx` (the scheme screen, 35 links).
  Asked on the hosted graph *"What can change an eligibility decision?"*, it traced
  `POST()` (chat and reply routes) → `checkAll()` → `normalize()` → `checkScheme()` → `checkRule()` →
  `checkCondition()`, all marked "extracted": only the person's profile answers, the scheme rules and the rules
  code itself can change a decision. No AI call is on that path.
- **Local:** described below.

`graphify-out/` holds a knowledge graph of this repository, built with the Graphify CLI straight from the
code (`graphify update .`, no AI calls): **337 nodes, 648 edges, 13 communities**, from 40 files. Open
`graphify-out/graph.html` to explore it, or read `graphify-out/GRAPH_REPORT.md`.

The most connected parts are the page (`Home()`), the AI reply writer (`writeReply()`), the rules engine
(`checkAll()`) and the profile extractor. We used the graph to check the security story instead of
trusting it:

| Question | What the graph showed |
|---|---|
| Is every route that accepts input rate-limited? | `rateLimit()` is called by `POST()` in all four input routes: `/api/chat`, `/api/reply`, `/api/stt`, `/api/tts`. `/api/config` only returns true/false and takes no input. |
| Where is personal data masked before the AI sees it? | `maskPII()` is called only from `/api/chat`, which is the one route where free text reaches the AI. `/api/reply` sends only the structured profile (age, occupation and so on), never the person's words. |
| Who decides eligibility? | `checkAll()` is called by `/api/chat` and `/api/reply` and by the tests, and calls only `normalize()` and `checkScheme()`. No AI call sits on that path, so the AI cannot change a decision. |
| What does Odia listening touch? | `transcribeOdia()` is called only by `/api/stt` and checks `sttBudget()` before every call, so the free Sarvam credit is capped. |

Run `graphify update .` after code changes to refresh it.

## Schemes covered (21)

**Odisha:** CM-KISAN (farmers and landless households), Subhadra Yojana, Madhu Babu Pension,
Gopabandhu Jan Arogya Yojana, MAMATA-PMMVY (maternity).
**Central:** PM-KISAN, Kisan Credit Card, PM Fasal Bima, Ayushman Bharat PM-JAY (70+), PM Ujjwala,
PM Awas Yojana – Gramin, PM Surya Ghar, Atal Pension, PM Shram Yogi Maandhan, e-Shram, PM Jeevan
Jyoti Bima, PM Suraksha Bima, Post-Matric Scholarship (SC/ST), PM Vishwakarma, PM Mudra.

If nothing fits, the app says so and links to the government's myScheme portal and the nearest
Common Service Centre.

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

- Gnani doesn't support Odia yet, so Odia listening and speaking use Sarvam (optional key). Without it, Odia works by typing, and answers are shown as text. Sarvam use is capped per server copy to protect the free credit.
- Scheme rules are simplified and were last checked on 12 Dec 2026.
