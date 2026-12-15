import { chartGeometry, chartSeries, type SeriesId } from "@/lib/names/history";
import type { NameEntry } from "@/lib/types";

const W = 326;
const H = 124;
const fmt = (n: number) => n.toLocaleString("he-IL");
const COLORS: Record<SeriesId, string> = { girls: "var(--color-rose-dark)", boys: "var(--color-lavender-dark)", all: "var(--color-lavender-dark)" };
const LABELS: Record<SeriesId, string> = { girls: "בנות", boys: "בנים", all: "תינוקות" };

/** The yearly counts as a static chart, drawn on the server. Same look as the app's graph sheet. */
export function NameChart({ entry }: { entry: NameEntry }) {
  const series = chartSeries(entry.stats);
  const chart = chartGeometry(
    entry.stats.map((s) => s.year),
    series,
    W,
    H,
  );
  const first = entry.stats[0].year;
  const last = entry.stats.at(-1)!.year;
  return (
    <figure className="flex flex-col gap-2">
      {series.length > 1 && (
        <ul aria-hidden className="flex gap-3.5 text-xs text-ink-soft">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span className="h-[3px] w-4 rounded-full" style={{ background: COLORS[s.id] }} />
              {LABELS[s.id]}
            </li>
          ))}
        </ul>
      )}
      <svg
        style={{ direction: "ltr" }}
        viewBox={`-34 -20 ${W + 40} ${H + 40}`}
        className="w-full"
        role="img"
        aria-label={`מספר התינוקות בשם ${entry.nameHe} בכל שנה מ-${first} עד ${last}. השיא: ${fmt(chart.peak.count)} ב-${chart.peak.year}.`}
      >
        <g stroke="var(--color-line)" strokeWidth="1">
          {chart.ticks.map((t) => (
            <line key={t.value} x1="0" x2={W} y1={t.y} y2={t.y} strokeDasharray={t.value ? "3 3" : undefined} />
          ))}
        </g>
        <g fontSize="10" fill="var(--color-ink-soft)" textAnchor="end">
          {chart.ticks.map((t) => (
            <text key={t.value} x="-6" y={t.y + 3}>
              {fmt(t.value)}
            </text>
          ))}
        </g>
        {chart.lines.map((line) => (
          <g key={line.id} fill={COLORS[line.id]}>
            <path d={line.path} fill="none" stroke={COLORS[line.id]} strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx={line.last.x} cy={line.last.y} r="3.5" />
          </g>
        ))}
        <g fontSize="10" fill="var(--color-ink-soft)" textAnchor="middle">
          {chart.years.map((y) => (
            <text key={y.year} x={Math.min(Math.max(y.x, 12), W - 12)} y={H + 16}>
              {y.year}
            </text>
          ))}
        </g>
      </svg>
      <figcaption className="text-xs text-ink-soft">
        לפי הלמ״ס · תינוקות יהודים · {first}–{last}
      </figcaption>
    </figure>
  );
}
