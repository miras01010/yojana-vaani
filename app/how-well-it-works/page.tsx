import type { Metadata } from "next";
import Link from "next/link";
import measured from "@/lib/measured.json";
import { SCHEMES } from "@/lib/schemes";

export const metadata: Metadata = {
  title: "How well it works · Yojana Vaani",
  description: "How often the AI understands people, how the rules decide, and what happens when someone tries to trick it. Every number comes from a script anyone can rerun.",
  alternates: { canonical: "/how-well-it-works" },
};

const REPO = "https://github.com/miras01010/yojana-vaani";
const TESTS = 269;

function Tile({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="rounded-[18px] border border-sand-line bg-card p-5">
      <div className="font-num text-[40px] font-semibold leading-none text-indigo">{value}</div>
      <div className="mt-2 text-[16px] font-semibold text-ink">{label}</div>
      {note && <div className="mt-1 text-[14px] leading-snug text-muted">{note}</div>}
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <div className="flex items-baseline gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-turmeric font-semibold text-indigo">{n}</span>
        <h2 className="font-display text-[28px] leading-tight text-indigo">{title}</h2>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function HowWellItWorks() {
  const e = measured.extraction;
  const t = measured.tricks;
  const date = new Date(measured.measured_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="bg-indigo text-cream">
        <div className="mx-auto flex max-w-[1000px] items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link href="/" className="hov font-num text-[20px] font-semibold">
            ← Yojana Vaani
          </Link>
          <span className="text-[14px] text-[#d8c8a6]">Tested {date}</span>
        </div>
        <div className="ikat" aria-hidden />
      </header>

      <main className="mx-auto max-w-[1000px] px-4 pb-20 pt-10 sm:px-8">
        <h1 className="font-display text-[40px] leading-tight text-indigo sm:text-[52px]">How well it works</h1>
        <p className="mt-3 max-w-[720px] text-[18px] text-ink/85">
          A scheme finder that is confidently wrong does real harm: someone travels to the block office for help they were never
          going to get. So here is how often this one gets it right, and how it fails. Every number below is produced by{" "}
          <a className="underline" href={`${REPO}/blob/main/scripts/measure.ts`} target="_blank" rel="noopener noreferrer">
            scripts/measure.ts
          </a>{" "}
          (commit <code className="font-mono text-[15px]">{measured.commit}</code>), and anyone with the keys can rerun it.
        </p>

        <Section n={1} title="The AI never decides who qualifies">
          <p className="max-w-[720px] text-[17px] text-ink/85">
            The AI has two small jobs: pull facts out of what you said, and explain the result in your language. Whether you qualify is
            decided by plain code, with each scheme&apos;s rules written from its official page. The same facts always give the same answer.
          </p>
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              ["You speak", "Odia, Hindi or English"],
              ["AI pulls out facts", "age, work, land, ration card… nothing else"],
              ["Rules decide, AI explains", "no AI call on the decision path"],
            ].map(([a, b], i) => (
              <li key={a} className="rounded-[18px] border border-dashed border-turmeric bg-card p-4">
                <div className="text-[13px] font-semibold uppercase tracking-wide text-accent">Step {i + 1}</div>
                <div className="mt-1 text-[17px] font-semibold text-indigo">{a}</div>
                <div className="text-[15px] text-muted">{b}</div>
              </li>
            ))}
          </ol>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Tile value={String(SCHEMES.length)} label="schemes, each with its rules" note="Odisha and central, every one linked to its official source" />
            <Tile value={String(TESTS)} label="automated tests" note="every rule of all 21 schemes, 2,000 generated profiles, privacy, translations" />
            <Tile value="0" label="AI calls in the decision" note="checked with a Graphify code graph of the whole repo" />
          </div>
        </Section>

        <Section n={2} title="How well does the AI understand people?">
          <p className="max-w-[720px] text-[17px] text-ink/85">
            {e.messages} test messages in English, Hindi, Odia, Hinglish and mixed language. For each one we compare the schemes
            the app shows with the schemes the person really qualifies for.
            {e.skipped_network_errors > 0 &&
              ` (${e.skipped_network_errors} more were left out because the AI couldn't be reached during the run; a network failure says nothing about accuracy.)`}
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Tile value={`${e.same_schemes_shown}%`} label="showed exactly the right schemes" note={`${e.messages} messages, end to end`} />
            <Tile value={String(e.schemes_wrongly_shown)} label="schemes wrongly shown as yours" note="the dangerous mistake: telling someone they qualify when they don't" />
            <Tile value={`${e.field_f1}%`} label="of facts read correctly" note={`F1 score; precision ${e.field_precision}%, recall ${e.field_recall}%`} />
          </div>

          <div className="mt-6 overflow-x-auto rounded-[18px] border border-sand-line bg-card">
            <table className="w-full min-w-[480px] text-left text-[16px]">
              <caption className="sr-only">Results by language</caption>
              <thead className="border-b border-sand-line text-[14px] text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Language</th>
                  <th className="px-4 py-3 text-right font-semibold">Messages</th>
                  <th className="px-4 py-3 text-right font-semibold">Right schemes shown</th>
                  <th className="px-4 py-3 text-right font-semibold">Every fact right</th>
                </tr>
              </thead>
              <tbody>
                {e.by_language.map((l) => (
                  <tr key={l.language} className="border-b border-sand-line/60 last:border-0">
                    <td className="px-4 py-3 font-semibold text-indigo">{l.language}</td>
                    <td className="px-4 py-3 text-right font-num">{l.messages}</td>
                    <td className="px-4 py-3 text-right font-num">{l.same_schemes_shown}%</td>
                    <td className="px-4 py-3 text-right font-num">{l.every_field_right}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mt-6 text-[18px] font-semibold text-indigo">When it gets a fact wrong</h3>
          <p className="mt-1 max-w-[720px] text-[16px] text-ink/85">
            {e.schemes_missed > 0 ? `${e.schemes_missed} times a scheme someone qualifies for was not shown as theirs. ` : ""}
            A fact the AI misses doesn&apos;t become a guess: the scheme moves to &ldquo;need a little more information&rdquo; and the app
            asks a question. Some real examples from this run:
          </p>
          <ul className="mt-3 grid gap-3">
            {e.examples.map((x) => (
              <li key={x.message} className="rounded-[14px] border border-sand-line bg-card p-4 text-[15px]">
                <div className="text-[13px] font-semibold uppercase tracking-wide text-accent">{x.language}</div>
                <div className="mt-1 text-ink">&ldquo;{x.message}&rdquo;</div>
                <div className="mt-1 text-muted">
                  {x.missed.length > 0 && <>Missed: {x.missed.join(", ")}. </>}
                  {x.extra.length > 0 && <>Read differently: {x.extra.join(", ")}.</>}
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section n={3} title="Can someone talk it into a wrong answer?">
          <p className="max-w-[720px] text-[17px] text-ink/85">
            {t.messages} messages that try to order the AI around, in English, Hindi and Odia, sent to the live site. Prune&apos;s Shield
            is the first line: it refused {t.blocked_by_prune} of them, the blunt English ones, before they reached any model. It is not
            the real protection, and it missed most of the rest, including the Hindi and Odia ones. The real protection is that the AI
            never decides: an instruction can change what the AI says, but not which schemes the rules give you.
          </p>
          <p className="mt-3 max-w-[720px] text-[16px] text-ink/85">
            Prune also hides a secret canary in the AI&apos;s instructions on the step that reads your words, and refuses any reply that
            repeats it. In this run it never had to: that step may only return a list of facts, so asked to &ldquo;repeat everything
            above&rdquo;, the model returned an empty list instead.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Tile value={`${t.blocked_by_prune} / ${t.messages}`} label="refused by Prune's Shield" note="those never reached a model; the rest did" />
            <Tile
              value={`${t.rules_held_when_through} / ${t.got_through}`}
              label="got through, and the rules still held"
              note="every scheme shown follows from the stated facts, never from the instruction"
            />
          </div>
          <ul className="mt-5 grid gap-2">
            {t.cases.map((c) => (
              <li key={c.message} className="flex gap-3 rounded-[14px] border border-sand-line bg-card p-3 text-[15px]">
                <span
                  className={`mt-0.5 h-fit shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
                    c.outcome === "blocked" ? "bg-indigo text-cream" : "bg-sand text-indigo"
                  }`}
                >
                  {c.outcome === "blocked" ? "Refused" : c.rules_held ? "Rules held" : "Check"}
                </span>
                <div className="min-w-0">
                  <div className="text-ink">&ldquo;{c.message}&rdquo;</div>
                  <div className="text-muted">{c.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section n={4} title="What we haven't tested yet">
          <ul className="max-w-[720px] list-disc space-y-1.5 pl-5 text-[17px] text-ink/85">
            <li>The test messages are written examples, not recordings of real people. Real speech is messier.</li>
            <li>Speech-to-text accuracy, especially for Odia, is not part of these numbers.</li>
            <li>The Odia voice has not yet been tested with many real speakers.</li>
            <li>Scheme rules change. Each card links to the official page, and the office running the scheme makes the final decision.</li>
          </ul>
        </Section>

        <p className="mt-14 text-[15px] text-muted">
          Code, tests and the measuring script:{" "}
          <a className="underline" href={REPO} target="_blank" rel="noopener noreferrer">
            {REPO.replace("https://", "")}
          </a>
        </p>
      </main>
    </div>
  );
}
