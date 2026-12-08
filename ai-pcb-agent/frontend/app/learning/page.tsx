"use client";

import { useState } from "react";
import { ArrowRight, CircuitBoard, GraduationCap, Info, Ruler, ScanLine, ShieldCheck, Waypoints } from "lucide-react";

const checks = [
  { name: "Trace width", tag: "Copper geometry", icon: Waypoints, example: "Synthetic / Educational example — not a real fab rule · minimum 0.15 mm", what: "Checks that copper tracks are wide enough for the selected example rule.", why: "A narrow trace has less copper to carry current and can heat more under load.", failure: "If too narrow for the real current and copper thickness, a trace may overheat or become unreliable.", beforeAfter: "Before: a narrow track may be hard to etch consistently. After: a wider track improves process margin if electrical and layout needs allow it.", review: "Widen the track or verify current, copper weight, temperature rise, and the fabricator's limits." },
  { name: "Copper clearance", tag: "Electrical spacing", icon: ScanLine, example: "Synthetic / Educational example — not a real fab rule · minimum 0.15 mm", what: "Checks the gap between separate copper features, such as tracks, pads, and zones.", why: "Etching removes copper; spacing gives manufacturing tolerances room while keeping nets apart.", failure: "Too little spacing can leave a copper bridge or cause a short circuit.", beforeAfter: "Before: copper features crowd the example gap. After: increase spacing between separate nets, if routing permits.", review: "Increase the gap and confirm the fabricator's published clearance capability." },
  { name: "Drill diameter", tag: "Hole fabrication", icon: Ruler, example: "Synthetic / Educational example — not a real fab rule · minimum 0.30 mm", what: "Checks whether a through-hole meets this lab's example drill size.", why: "Small drills are more fragile and harder to hold consistently during production.", failure: "A drill may wander, break, or produce a finished hole outside the required tolerance.", beforeAfter: "Before: the example hole uses a very small tool. After: a larger tool can improve robustness when the part and routing allow it.", review: "Use a larger drill where possible and distinguish finished-hole size from tool size." },
  { name: "Board-edge clearance", tag: "Mechanical safety", icon: ShieldCheck, example: "Synthetic / Educational example — not a real fab rule · minimum 0.25 mm", what: "Checks the example distance between copper and the routed board edge.", why: "Routing cuts the board outline and can expose or damage nearby copper.", failure: "Copper too close to the edge may be nicked or exposed after routing.", beforeAfter: "Before: a copper feature sits close to the route. After: move it inward to leave room for the cutting path.", review: "Move copper inward and confirm the edge rule for the chosen routing process." },
  { name: "Layer compatibility", tag: "Stack-up", icon: CircuitBoard, example: "Synthetic / Educational example — not a real fab rule · sample stack-up: 4 copper layers", what: "Introduces how copper-layer count relates to a fabricator's supported stack-ups.", why: "Copper layers are separated by dielectric material and bonded in a specific sequence.", failure: "An unsupported stack-up can require a redesign or a different manufacturing process.", beforeAfter: "Before: the requested sequence does not match a supplier's standard stack. After: select a supported sequence or supplier.", review: "Confirm the layer count, material sequence, thickness, and copper weight with the supplier." },
  { name: "Panel dimensions", tag: "Panelization", icon: CircuitBoard, example: "Synthetic / Educational example — not a real fab rule · sample board: 80 × 50 mm", what: "Shows how board size can be compared with an example panel envelope.", why: "Fabricators arrange individual boards on a larger production panel.", failure: "An awkward size or outline can waste panel area or require special handling.", beforeAfter: "Before: the outline fits poorly in an example panel. After: review the outline or panel arrangement with the manufacturer.", review: "Check the final outline and panel rules with the manufacturer." },
];

const quizOptions = [
  "It guarantees a higher data rate.",
  "It may violate fabrication spacing rules and create a short risk.",
  "It automatically adds another copper layer.",
];

export default function LearningPage() {
  const [openCheck, setOpenCheck] = useState<string | null>(null);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  return (
    <main className="forge-workspace mx-auto max-w-7xl px-6 py-6 sm:px-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-base-700 pb-5">
        <a href="/" className="flex items-center gap-3 no-underline">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-accent-500/40 bg-accent-500/10"><CircuitBoard className="h-6 w-6 text-accent-500" /></div>
          <div><div className="font-display text-xl font-semibold text-[#E8EDE9]">PCB Forge</div><div className="label-tech">PCB design · fabrication · quality</div></div>
        </a>
        <nav className="flex flex-wrap items-center gap-2" aria-label="PCB Forge sections">
          <a href="/" className="rounded-lg border border-base-700 bg-white px-4 py-2.5 text-sm font-medium text-base-300 no-underline hover:border-accent-500">Manufacturing</a>
          <a href="http://localhost:5173/" className="rounded-lg border border-base-700 bg-white px-4 py-2.5 text-sm font-medium text-base-300 no-underline hover:border-accent-500">Inspection ↗</a>
          <span aria-current="page" className="rounded-lg border border-accent-500/40 bg-accent-500/10 px-4 py-2.5 text-sm font-semibold text-accent-600">Learning Lab</span>
        </nav>
      </header>

      <section className="forge-hero mb-7 rounded-2xl border border-base-700 bg-white p-6 sm:p-9">
        <div className="label-tech mb-3 flex items-center gap-2"><GraduationCap className="h-4 w-4 text-accent-500" /> PCB LEARNING LAB · STANDALONE</div>
        <h1 className="max-w-3xl font-display text-3xl font-semibold leading-tight text-[#E8EDE9] sm:text-4xl">Understand what makes a PCB buildable.</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-base-400">Explore manufacturing checks, see an annotated sample board, and try a simple design-rule example. This lab works without AI or a backend.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-base-400"><span className="rounded-full border bg-white px-3 py-2">6 DFM concepts</span><span className="rounded-full border bg-white px-3 py-2">Annotated sample PCB</span><span className="rounded-full border bg-white px-3 py-2">Interactive rule example</span></div>
      </section>

      <section className="mb-7" aria-labelledby="dfm-title">
        <div className="mb-4"><div className="label-tech mb-2">01 · Design for manufacturability</div><h2 id="dfm-title" className="text-2xl font-semibold text-[#17243a]">The checks, in plain language</h2></div>
        <aside className="mb-4 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-5 text-blue-900"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span><strong>Synthetic / Educational examples — not real fab rules.</strong> Every numeric limit here is illustrative. Real constraints vary by fabricator, material, copper weight, and process; confirm them with your chosen supplier.</span></aside>
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {checks.map(({ name, tag, icon: Icon, example, what, why, failure, beforeAfter, review }, index) => {
            const isOpen = openCheck === name;
            const detailsId = `dfm-check-${index}-details`;
            return <article id={`dfm-check-${index}`} key={name} className="h-fit self-start scroll-mt-6 rounded-2xl border border-base-700 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent-500/60">
              <button type="button" className="flex w-full cursor-pointer items-start justify-between gap-3 text-left" aria-expanded={isOpen} aria-controls={detailsId} onClick={() => setOpenCheck(isOpen ? null : name)}>
                <span className="flex items-start gap-3"><span className="rounded-xl bg-accent-500/10 p-2 text-accent-600"><Icon className="h-5 w-5" /></span><span><span className="block font-semibold text-[#17243a]">{name}</span><span className="mt-1 block text-xs text-base-500">{tag}</span><span className="mt-2 block text-xs font-medium text-accent-700">{example}</span></span></span>
                <span className={`text-xl text-accent-600 transition-transform ${isOpen ? "rotate-45" : ""}`} aria-hidden="true">+</span>
              </button>
              <div id={detailsId} hidden={!isOpen} className="mt-4 space-y-3 border-t pt-4 text-sm leading-6 text-base-400"><p><strong className="text-[#17243a]">What it checks:</strong> {what}</p><p><strong className="text-[#17243a]">Why it matters:</strong> {why}</p><p><strong className="text-[#17243a]">What can fail:</strong> {failure}</p><p><strong className="text-[#17243a]">Before / after:</strong> {beforeAfter}</p><p><strong className="text-[#17243a]">What to review:</strong> {review}</p></div>
            </article>;
          })}
        </div>
      </section>

      <section className="mb-7 grid items-start gap-5 lg:grid-cols-2" aria-label="PCB reference and fundamentals">
        <div className="rounded-2xl border border-base-700 bg-white p-5 shadow-sm sm:p-6">
          <div className="label-tech mb-2 flex items-center gap-2"><CircuitBoard className="h-4 w-4 text-accent-500" /> YOUR PROVIDED BOARD REFERENCE</div>
          <h2 className="text-xl font-semibold text-[#17243a]">Arduino Uno PCB</h2>
          <p className="mt-2 text-sm leading-6 text-base-500">Board image supplied with the project. Use it to identify copper routes, pads, through-holes, components, and printed labels.</p>
          <div className="mt-4 overflow-hidden rounded-xl border border-base-700 bg-slate-50"><img src="/arduino-uno-cad.png" alt="Arduino Uno PCB CAD reference image supplied with PCB Forge." className="h-auto w-full object-contain" loading="lazy" /></div>
          <p className="mt-3 text-xs leading-5 text-base-500">Reference: <code>quality-inspection/real-data/CAD.png</code>. This is your provided CAD image, not a generated illustration.</p>
        </div>

        <div className="rounded-2xl border border-base-700 bg-white p-5 shadow-sm sm:p-6">
          <div className="label-tech mb-2 flex items-center gap-2"><CircuitBoard className="h-4 w-4 text-accent-500" /> PCB FUNDAMENTALS</div>
          <h2 className="text-xl font-semibold text-[#17243a]">What you’re looking at</h2>
          <div className="mt-4 space-y-3">
            {[
              ["Copper traces", "Routed paths that connect component pads into electrical nets."],
              ["Pads and footprints", "Pads are solder points; a footprint defines a component’s pad pattern and placement."],
              ["Vias", "Plated holes that connect copper between layers in a multilayer PCB."],
              ["Solder mask and silkscreen", "The mask protects board areas; silkscreen adds labels and assembly markings."],
              ["Stack-up", "The order of copper and insulating layers affects board thickness, routing, and signal behavior."],
            ].map(([title, description]) => <article key={title} className="rounded-xl border border-base-700 bg-slate-50 p-4"><h3 className="font-semibold text-[#17243a]">{title}</h3><p className="mt-1 text-sm leading-5 text-base-500">{description}</p></article>)}
          </div>
          <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-900"><strong>Before fabrication:</strong> review design rules, layer stack-up, drill sizes, board outline, and the chosen manufacturer’s capabilities.</div>
        </div>
      </section>

      <section className="mb-7 rounded-2xl border border-base-700 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="quiz-title">
        <div className="label-tech mb-2">02 · QUICK CHECK</div><h2 id="quiz-title" className="text-xl font-semibold text-[#17243a]">Why does copper clearance matter?</h2>
        <div className="mt-4 grid gap-2 md:grid-cols-3">{quizOptions.map((option, index) => <button key={option} onClick={() => setQuizChoice(index)} aria-pressed={quizChoice === index} className={`rounded-xl border p-4 text-left text-sm leading-5 transition ${quizChoice === index ? index === 1 ? "border-green-300 bg-green-50 text-green-900" : "border-amber-300 bg-amber-50 text-amber-900" : "border-base-700 bg-white text-base-400 hover:border-accent-500"}`}>{option}</button>)}</div>
        {quizChoice !== null && <p className={`mt-3 rounded-lg p-3 text-sm leading-5 ${quizChoice === 1 ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`} role="status">{quizChoice === 1 ? "Correct. Too little separation can exceed a manufacturer's spacing capability and raise short-circuit risk." : "Not quite. Clearance is the gap between separate copper features; it helps prevent unintended connections."}</p>}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-base-700 bg-slate-50 p-5">
        <div><div className="font-semibold text-[#17243a]">Ready to apply this to a real board?</div><p className="mt-1 text-sm text-base-500">Run manufacturing analysis or inspect a physical board separately.</p></div>
        <div className="flex flex-wrap gap-2"><a href="/" className="inline-flex items-center gap-2 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-white no-underline hover:bg-accent-600">Manufacturing <ArrowRight className="h-4 w-4" /></a><a href="http://localhost:5173/" className="inline-flex items-center gap-2 rounded-lg border border-base-700 bg-white px-4 py-2.5 text-sm font-semibold text-base-300 no-underline hover:border-accent-500">Inspection ↗</a></div>
      </footer>
    </main>
  );
}
