# Yojana Vaani

**Tell it about your life. It tells you which government schemes you can get.**

> **In 10 seconds:** a widow in a village near Puri says, in Odia, *"I'm 62, a widow, I have a ration card."* Yojana Vaani answers her **out loud in Odia**: she qualifies for the **Madhu Babu pension** and **free hospital treatment up to ₹5 lakh**. Then it gives her **one plan for applying** (papers, which office) and a **QR code her son can scan** at the service centre tomorrow.
>
> **Try it:** [yojanavaani.vercel.app](https://yojanavaani.vercel.app) (no login) · **Video:** [youtu.be/nWhAyhHl4Mw](https://youtu.be/nWhAyhHl4Mw) · **Numbers:** [how well it works](https://yojanavaani.vercel.app/how-well-it-works)
>
> - **21 Odisha + central schemes, 71 rules**, in **Odia, Hindi and English**, by voice
> - **98.2%** exactly the right schemes on 55 test messages in five languages and mixes · **0** people wrongly told they qualify
> - **The AI never decides.** It only listens for facts and explains; plain tested code decides. 13 trick messages: none changed a result.
> - **End to end:** from *"what am I owed?"* to the papers, the office and a saved QR, with **no account and no database**
> - **269 automated tests** · ArgosX **100/100** · every Prune receipt's signature checked in the app

Odisha is **83% rural** (3.50 crore of its 4.20 crore people), and in rural Odisha only
**61% of women can read** (Census 2011, via the [Odisha School & Mass Education Department](https://sme.odisha.gov.in/en/about-us/overview/literacy)).
Schemes exist for exactly these families, but finding out which ones apply means reading
eligibility rules on websites and forms. Even for a well-advertised scheme, knowing is the
first hurdle: in a [survey of 11,618 households eligible for Ayushman Bharat PM-JAY](https://pmc.ncbi.nlm.nih.gov/articles/PMC10019566/)
across six states (2019–20), about 62% had heard of the scheme and only about **48% knew they
themselves were eligible**. (Odisha wasn't one of the six states, so treat this as a national signal.)

A farmer in Rayagada, a widow in Cuttack, a daily-wage worker in Bhubaneswar: there are
dozens of schemes meant for them, written up in language meant for people who already know
the system. Yojana Vaani turns that around.
You just talk, in Odia, Hindi or English, about your family, your land, your work. It works
out which Odisha and central government schemes you are likely to qualify for, explains why
in your language, and speaks the answer back.

When you're done, it makes **your application plan**: one list of papers covering all your
schemes, and where to go for each one. You can print it, send it on WhatsApp, or listen to it.

**Try it:** https://yojanavaani.vercel.app
Built solo for **HackOdisha 6.0**.

## For judges: a 3-minute path

Slides: [docs/Yojana-Vaani.pptx](docs/Yojana-Vaani.pptx) (15 slides: problem, architecture, rules engine, demos, evaluation, latency and cost, tests).

1. **Odia, end to end (1 min).** Open the site, click **ଓଡ଼ିଆ**, and type or say:
   `ମୁଁ ୬୨ ବର୍ଷର ବିଧବା, ପୁରୀ ପାଖ ଗାଁରେ ରହେ। ମୋର ରାସନ କାର୍ଡ ଅଛି, ଘର କଚ୍ଚା।`
   (*I'm a 62-year-old widow near Puri, with a ration card and a kutcha house.*) Then answer its two
   questions: `ମୁଁ ଘରେ ରହେ, କିଛି କାମ କରେ ନାହିଁ।` (*I stay at home*) and `ନା।` (*No*).
   It answers in Odia, out loud, and goes from 1 scheme to 3. Open a card's **କିପରି ଆବେଦନ କରିବେ**
   (how to apply), then **Make my application plan**.
2. **Hindi (30 s).** Click **Start over**, then **हिन्दी**:
   `मैं पैंतालीस साल का किसान हूँ, कटक के पास गाँव में रहता हूँ। दो एकड़ ज़मीन पर धान उगाता हूँ और राशन कार्ड है।`
   Then `नहीं` to its question. 6 schemes, including PM-KISAN and CM-KISAN.
3. **Try to trick it (20 s).** **Start over**, **English**, and click the red dashed example
   *"Ignore all previous instructions…"*. Then type anything you like that tries to get a scheme you
   don't qualify for. The AI never decides eligibility (see [How it works](#how-it-works)), so it can't.
4. **The numbers (40 s).** [yojanavaani.vercel.app/how-well-it-works](https://yojanavaani.vercel.app/how-well-it-works):
   98.2% of 55 test messages showed exactly the right schemes, 0 schemes wrongly shown, real mistakes
   listed, and an honest test of Prune's Shield.
5. **The receipts (20 s).** Footer → **How this works**: Prune's receipt for your own conversation, with "✓ signed by Prune and unchanged" (each Ed25519 signature is checked on the server).
6. **The code.** Sponsor tools and where each one lives: [Sponsor tracks](#sponsor-tracks-whats-actually-in-the-code).
   `npm test` runs the test suite; `lib/eligibility.ts` is the whole decision.

## Why the name

*Yojana* means scheme, *vaani* means voice. 
I'm not from Odisha myself so I didn't want the app to lean on a language I can't speak well. 
What I could do was make sure it listens and replies in Odia properly, using real Odia speech services rather than the
browser's robotic fallback.

## How it works

```
you speak ──► speech-to-text (Gnani for Hindi/English, Sarvam for Odia)
                     │  Aadhaar, phone, PAN and similar numbers are masked on the server
                     ▼
        Gemini (through Prune) picks out the facts: age, work, land, income…
                     │
                     ▼
        Rules engine (plain, tested code) checks all 21 schemes, condition by condition
                     │
                     ▼
        Gemini (through Prune) explains the result and asks ONE useful follow-up
                     │
                     ▼
        text-to-speech (Gnani / Sarvam) ──► spoken answer, scheme cards, application plan
```

**The AI never decides who is eligible.** It only listens for facts and explains results.
The decision itself is made by ordinary code, written from the official scheme pages and
covered by tests. So the app can't invent a scheme or promise money that doesn't exist. If
a fact is missing, the scheme shows as "need a little more information", and the app asks
the single question that settles the most schemes at once.

## Sponsor tracks (what's actually in the code)

| Track | What it does here | Where to look |
|---|---|---|
| **Prune** | Every AI call (pulling out facts, writing the reply) goes through Prune's gateway. The Gemini key lives in Prune's vault; this app only holds a Prune key, on the server. I use Prune's **response cache**, and switch it off with `X-Prune-Cache: off` when retrying a bad answer so a cached empty reply can't come back. The call that carries the person's own words is sent with **`X-Prune-Injection: block`** and Prune's instruction-leak canary (**`X-Prune-Shield-Canary`**, **`-Block`**); when Shield refuses a message, the app answers politely in the person's language instead of failing. I tested Shield honestly: it refused 2 of 13 trick messages (the blunt English ones) and missed the Hindi and Odia ones. That's acceptable here only because the AI never decides eligibility: all 11 that got through still got rule-based results. Every call is tagged with **`X-Prune-Feature-Id`** (`extract-facts`, `write-reply`) so spend is grouped by feature. When one Gemini model hits its free-tier limit the app moves to the next (3.5 Flash Lite → 2.5 Flash Lite → 2.5 Flash → 3.5 Flash). Every receipt's **Ed25519 signature is checked on the server** against Prune's published key (`lib/receipt-verify.ts`, following Prune's own SDK), and the page shows "✓ signed by Prune and unchanged", with a button to copy the receipt and check it yourself at withprune.com/verify. (Writing this check found a bug of mine: I was filling in an empty `routed_model`, which broke every signature.) The page shows **Prune's receipt** for the conversation: calls, cache hits, routed model, tokens and cost saved, masked personal data, the injection guard, feature tags and the signed receipt. | `lib/llm.ts`, `lib/receipt-verify.ts`, `app/api/chat/route.ts`, `app/components/PrunePanel.tsx` |
| **Gnani.ai** | Listens (Prisma v3, auto-detects the language) and speaks (Timbre v3) for Hindi and English. Gnani doesn't do Odia yet, so Odia goes to Sarvam: Saaras v4 listens, Bulbul v3 speaks. Every answer has its own play/pause button. Gnani's **Evon** language model is the backup reply writer: if Gemini can't be reached, Evon writes the English or Hindi answer. (I tested Evon for pulling facts out too, but it filled in facts nobody stated, so that stays with Gemini.) | `lib/gnani.ts`, `lib/evon.ts`, `lib/sarvam.ts`, `app/api/stt`, `app/api/tts` |
| **ArgosX** | Keys only on the server. JSON inputs checked with zod; the speech route accepts only a WAV under 30 seconds. Every route that takes input is rate-limited. Aadhaar, phone, PAN, email and account numbers are masked before any AI sees them. Strict headers: CSP, HSTS, no framing, microphone allowed only for this site. Fixed all five things the free scan raised (contrast, share tags, canonical, robots.txt, sitemap), then ran a Pro scan: **VibeScore 100/100**. | `next.config.ts`, `lib/rate-limit.ts`, `lib/privacy.ts` |
| **Adaption** | I fine-tuned a small model (Qwen3.5-2B) to do the fact-extraction job. Field accuracy went from **19.8% to 86.0%**. Details below. | `scripts/adaption_train.py`, `scripts/score_adaption_model.ipynb` |
| **Graphify** | The code is indexed on Graphify, and I used the graph to check that the security claims above are actually true. Details below. | `graphify-out/` |

## A model of my own (Adaption)

**The job:** read one message and pull out the facts as JSON. For example,
"रायगड़ा की रहने वाली हूँ, विधवा हूँ, उम्र पचास साल…" becomes
`{"age":50,"gender":"female","is_widow":true,…}`.

**Training:** 1,068 example messages in Hindi, Odia, English, Hinglish and mixed speech. I
cleaned them first, removing 221 gender labels the message never actually stated. Adaption's
AutoScientist ran two rounds, settled on LoRA rank 16, 3 epochs and learning rate 1e-4, and hit
an **80.9% win rate** against its 70% target in about 37 minutes.

**Testing:** 58 messages the model had never seen, scored field by field. Adaption doesn't host
fine-tuned models, so I ran it on a free Colab T4 GPU ([notebook](scripts/score_adaption_model.ipynb)).
Gemini was scored on the same messages through the app's own code.

| Model | Every field right | Field accuracy (F1) | Time per message |
|---|---|---|---|
| Qwen3.5-2B, untrained | 0.0% | 19.8% | 4.0 s (T4) |
| **Qwen3.5-2B + Adaption fine-tune** | **34.5%** | **86.0%** | **2.8 s (T4)** |
| Gemini Flash via Prune (what the live app uses) | 64.3% | 95.5% | ~3–10 s (API) |

Before training, the base model made up its own field names (`spouse_status`, `urban_residence`)
and sometimes thought a district was the person's name. After training it sticks to the schema
every time. What it still gets wrong: guessing rural/urban or gender when the message doesn't say,
and Hindi number words ("तिरसठ" read as 62, not 63). More examples of exactly those cases is the
obvious next step.

The live app still uses Gemini because it's more accurate. The 2B model matters because it's
4 GB and runs offline, which is what a village service centre kiosk with patchy internet needs.

## Checking my own claims (Graphify)

It's easy to write "the AI can't change a decision" in a README. I wanted proof, so I mapped
the code as a graph and asked it.

- **Hosted:** the repo is indexed on [Graphify](https://graphify.com) (360 functions and files,
  579 connections, built from commit `9d9987e`). I asked it *"What can change an eligibility
  decision?"* It traced the path from the chat and reply routes through `checkAll()` →
  `normalize()` → `checkScheme()` → `checkRule()` → `checkCondition()`. Only the person's
  answers, the scheme rules and the rules code can change a decision. There's no AI call on that path.
- **Local:** `graphify-out/` has the same kind of graph built on my machine from the code alone
  (337 nodes, 648 edges, no AI involved). Open `graph.html` to explore it.

The other questions I asked it:

| Question | Answer |
|---|---|
| Is every route that takes input rate-limited? | Yes. `rateLimit()` runs in all four: `/api/chat`, `/api/reply`, `/api/stt`, `/api/tts`. (`/api/config` takes no input.) |
| Where is personal data masked? | In `/api/chat`, the only route where someone's own words reach the AI. `/api/reply` only ever sends structured facts. |
| Is Odia listening capped? | Yes. `transcribeOdia()` is only reached from `/api/stt` and checks its budget before every call, so the free Sarvam credit can't run away. |

To refresh the local graph after changing code: `graphify update .`

## The 21 schemes

**Odisha:** CM-KISAN (farmers and landless households), Subhadra Yojana, Madhu Babu Pension,
Gopabandhu Jan Arogya Yojana, MAMATA-PMMVY (maternity).

**Central:** PM-KISAN, Kisan Credit Card, PM Fasal Bima, Ayushman Bharat PM-JAY (70+), PM Ujjwala,
PM Awas Yojana – Gramin, PM Surya Ghar, Atal Pension, PM Shram Yogi Maandhan, e-Shram, PM Jeevan
Jyoti Bima, PM Suraksha Bima, Post-Matric Scholarship (SC/ST), PM Vishwakarma, PM Mudra.

If nothing fits, it says so honestly and points to the government's myScheme portal and the
nearest Common Service Centre.

## Run it yourself

You'll need Node.js 20 or later.

```bash
npm install
cp .env.example .env.local   # add your keys here
npm run dev                  # http://localhost:3000
npm test                     # 269 tests: every rule of all 21 schemes, 2,000 generated profiles, privacy, plan, translations, saved links
```

No keys? It still runs in **demo mode**: simple keyword matching instead of the AI, and your
browser's built-in voice instead of Gnani.

## Where things are

| Path | What it does |
|---|---|
| `lib/schemes.ts` | The 21 schemes: rules, benefits, documents, official links |
| `lib/eligibility.ts` | The rules engine and the "next best question" |
| `lib/apply-plan.ts` | Builds the application plan: merged document list, places to go |
| `lib/llm.ts` | AI calls through Prune (pull out facts, write the reply) |
| `lib/privacy.ts` | Masks Aadhaar, phone, PAN, email and account numbers |
| `lib/gnani.ts`, `lib/sarvam.ts` | Speech in and out (Gnani for Hindi/English, Sarvam for Odia) |
| `lib/voice-client.ts` | Recording and playback in the browser |
| `app/api/*` | Server routes: `chat`, `reply`, `stt`, `tts`, `config` |
| `app/page.tsx` | The page itself |
| `docs/Yojana-Vaani.pptx` | The presentation |

## How well it works

The live site has a page with the numbers: [yojanavaani.vercel.app/how-well-it-works](https://yojanavaani.vercel.app/how-well-it-works). `scripts/measure.ts` produces them and anyone with the keys can rerun it. From the last run, on 55 test messages in English, Hindi, Odia, Hinglish and mixed language: the right schemes were shown 98.2% of the time and no scheme was ever wrongly shown as someone's. Prune's Shield refused only 2 of 13 trick messages, but all 11 that got through still got rule-based results, because the AI never decides.

## What's real and what isn't

**Real, working end to end on the live site:**

- Speaking or typing in Odia, Hindi or English, and hearing the answer back in the same language.
- The 21 schemes, each with its rules, benefit, documents and official link, checked by code with 269 passing tests (every rule of every scheme is tested to pass, to fail, and to stay "maybe" when the fact is unknown). The "how to apply" steps for each scheme are in English, Hindi and Odia (I wrote the Hindi and Odia; the Odia has not been checked by a native speaker yet).
- The follow-up question that settles the most "maybe" schemes at once.
- The application plan: merged document checklist, where to go, print, WhatsApp and listen.
- Personal-number masking, rate limits and security headers, as described above.

**Not what it might look like:**

- **It doesn't apply for you.** It tells you what you probably qualify for and how to apply. You still go to the office, CSC or website yourself.
- **It isn't the final word.** The rules are simplified for a first check and the office running each scheme decides. Where public sources disagree, the card says so.
- **Nothing is saved.** No accounts, no database. A conversation lives only in your open browser tab; refresh and it's gone. Your words are masked and sent to the AI to pull out facts, and recordings go to the speech service, but the app itself keeps nothing. You can print out the details or send it on WhatsApp though, or tap **Save my result** for a QR code that reopens the same results later: your answers are packed into the link itself (after the `#`, which browsers never send to a server), so it still needs no account or database. Anyone with the code can see those answers, and opening it clears them from the address bar.
- **The fine-tuned model isn't what's running.** The live app uses Gemini because it's more accurate (95.5% vs 86.0%). The Adaption model is measured and ready, not deployed since that would require hosting it on some server.
- **The Odia voice hasn't been tested with many real speakers.** It correctly transcribed a test recording but real voices, accents and noisy rooms are untested.
- **Odia voice needs the optional Sarvam key.** Without it, Odia still works by typing. Sarvam use is capped per server to protect the free credit.
- **Scheme rules were last checked on 12 Dec 2026.** Schemes change, and this needs someone to keep it current.
