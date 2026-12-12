# Graph Report - yojana-saathi  (2026-12-12)

## Corpus Check
- 40 files · ~23,932 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: .example 1, (none) 1, .ico 1)

## Summary
- 337 nodes · 648 edges · 13 communities (12 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4bf92c65`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- page.tsx
- llm.ts
- package.json
- gen-dataset.ts
- apply-plan.ts
- types.ts
- tts/route.ts
- layout.tsx
- compilerOptions
- adaption_train.py
- Firefly: step-by-step guide for the scheme pictures
- Yojana Vaani
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `Home()` - 25 edges
2. `compilerOptions` - 16 edges
3. `writeReply()` - 13 edges
4. `checkAll()` - 10 edges
5. `extractAnswer()` - 10 edges
6. `cleanProfile()` - 10 edges
7. `POST()` - 9 edges
8. `extractProfile()` - 9 edges
9. `rateLimit()` - 9 edges
10. `next` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Project layout` --references--> `chat()`  [INFERRED]
  README.md → lib/llm.ts
- `POST()` --calls--> `isMock()`  [EXTRACTED]
  app/api/chat/route.ts → lib/llm.ts
- `POST()` --calls--> `rateLimit()`  [EXTRACTED]
  app/api/stt/route.ts → lib/rate-limit.ts
- `POST()` --calls--> `rateLimit()`  [EXTRACTED]
  app/api/tts/route.ts → lib/rate-limit.ts
- `ApplyPlan()` --calls--> `speak()`  [EXTRACTED]
  app/components/ApplyPlan.tsx → lib/voice-client.ts

## Import Cycles
- None detected.

## Communities (13 total, 1 thin omitted)

### Community 0 - "page.tsx"
Cohesion: 0.07
Nodes (41): PrunePanel(), Row(), Stat(), Badge(), Corner(), Home(), botMsg(), reset() (+33 more)

### Community 1 - "llm.ts"
Cohesion: 0.09
Nodes (41): Body, POST(), Body, POST(), checkAll(), nextQuestion(), normalize(), statusOf() (+33 more)

### Community 2 - "package.json"
Cohesion: 0.07
Nodes (38): eslintConfig, dependencies, openai@^7.74.0, react-dom@19.3.1, zod@^4.6.7, devDependencies, eslint@^10, eslint-config-next@16.5.1 (+30 more)

### Community 3 - "gen-dataset.ts"
Cohesion: 0.10
Nodes (30): responseText(), clean(), worker(), client, judge(), main(), messageOf(), parseCsv() (+22 more)

### Community 4 - "apply-plan.ts"
Cohesion: 0.10
Nodes (24): ApplyPlan(), ART, CHECK, CHECK_LABEL, ICON, Mark(), SchemeCard(), SchemeView (+16 more)

### Community 5 - "types.ts"
Cohesion: 0.10
Nodes (25): checkCondition(), checkRule(), checkScheme(), ORDER, bank, notGovtEmployee, notTaxPayer, odisha (+17 more)

### Community 6 - "tts/route.ts"
Cohesion: 0.20
Nodes (19): GET(), POST(), Body, POST(), gnaniCanSpeak(), gnaniEnabled(), key(), synthesize() (+11 more)

### Community 7 - "layout.tsx"
Cohesion: 0.11
Nodes (11): fraunces, metadata, mukta, oriya, oriyaSerif, tiro, viewport, csp (+3 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "adaption_train.py"
Cohesion: 0.23
Nodes (6): load_key(), save(), state(), status(), train(), upload()

### Community 10 - "Firefly: step-by-step guide for the scheme pictures"
Cohesion: 0.25
Nodes (7): Common mistakes, Firefly: step-by-step guide for the scheme pictures, Optional: sharper versions of the existing three, Part A: set up once (about 3 minutes), Part B: for each picture (repeat 7 times), The 7 pictures, The style line (paste after every prompt)

### Community 11 - "Yojana Vaani"
Cohesion: 0.25
Nodes (7): Custom model (Adaption), How it works, Limits, Run it, Schemes covered (21), Sponsor tracks, Yojana Vaani

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `layout.tsx` to `page.tsx`, `package.json`, `apply-plan.ts`, `tts/route.ts`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Should `page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07272727272727272 - nodes in this community are weakly interconnected._
- **Why does `openai` connect `package.json` to `llm.ts`, `gen-dataset.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `llm.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0946938775510204 - nodes in this community are weakly interconnected._
- **Why does `chat()` connect `llm.ts` to `gen-dataset.ts`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06794871794871794 - nodes in this community are weakly interconnected._
- **Should `gen-dataset.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09747899159663866 - nodes in this community are weakly interconnected._