import type { PCBAnalysis, DFMIssue } from "@/types";

function value(value: number | null | undefined, unit = ""): string {
  return value == null ? "Not available" : `${value}${unit}`;
}

export default function DFMBoardMap({ pcb, issues }: { pcb: PCBAnalysis; issues: DFMIssue[] }) {
  const located = issues.filter((issue) => Boolean(issue.location)).length;
  const boardLevel = issues.length - located;
  const details = [
    ["Board size", pcb.board_width_mm != null && pcb.board_height_mm != null ? `${pcb.board_width_mm} × ${pcb.board_height_mm} mm` : "Not available"],
    ["Copper layers", value(pcb.layers)],
    ["Components", value(pcb.components)],
    ["Pads", value(pcb.pads)],
    ["Track segments", value(pcb.tracks)],
    ["Vias", value(pcb.vias)],
    ["Zones", value(pcb.zones)],
    ["Minimum trace width", value(pcb.min_trace_width_mm, " mm")],
    ["Minimum drill", value(pcb.min_drill_diameter_mm, " mm")],
  ];

  return (
    <section className="rounded-xl border border-base-700 bg-base-850 p-4" aria-label="Parsed KiCad board details">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-base-200">Board details · parsed from KiCad</h3>
        <span className="text-xs text-base-500">{located} located · {boardLevel} board-level review</span>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {details.map(([label, result]) => (
          <div key={label} className="rounded-lg border border-base-700 bg-base-900/60 px-3 py-2">
            <dt className="text-xs text-base-500">{label}</dt>
            <dd className="mt-1 text-sm font-medium text-base-200">{result}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-base-500">Values come from the uploaded board file. Missing measurements are shown as unavailable; no board image is generated here.</p>
    </section>
  );
}
