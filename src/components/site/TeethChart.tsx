import { useState, useMemo } from "react";
import { Check, X, AlertCircle } from "lucide-react";

export type ToothInfo = { problems: string[]; note: string };
export type TeethMap = Record<number, ToothInfo>;

const TOOTH_META: Record<number, string> = {
  1: "Third Molar", 2: "Second Molar", 3: "First Molar", 4: "Second Premolar", 5: "First Premolar",
  6: "Canine", 7: "Lateral Incisor", 8: "Central Incisor", 9: "Central Incisor", 10: "Lateral Incisor",
  11: "Canine", 12: "First Premolar", 13: "Second Premolar", 14: "First Molar", 15: "Second Molar", 16: "Third Molar",
  17: "Third Molar", 18: "Second Molar", 19: "First Molar", 20: "Second Premolar", 21: "First Premolar",
  22: "Canine", 23: "Lateral Incisor", 24: "Central Incisor", 25: "Central Incisor", 26: "Lateral Incisor",
  27: "Canine", 28: "First Premolar", 29: "Second Premolar", 30: "First Molar", 31: "Second Molar", 32: "Third Molar",
};

export const PROBLEM_OPTIONS = [
  "Caries / Cavity",
  "Pain",
  "Sensitivity",
  "Chipped / Broken",
  "Discoloration",
  "Loose tooth",
  "Gum swelling",
  "Filling / Root canal",
];

type ToothTypeInfo = { path: string; grooves: string; scale: number };

const TOOTH_TYPES: Record<string, ToothTypeInfo> = {
  MOLAR: {
    path: "M-16,-12 C-10,-18 10,-18 16,-12 C20,-2 20,10 14,16 C8,22 -8,22 -14,16 C-20,10 -20,-2 -16,-12 Z",
    grooves: "M-10,-5 Q0,0 10,-5 M-10,5 Q0,0 10,5 M-5,-10 Q0,0 -5,10 M5,-10 Q0,0 5,10",
    scale: 1.15,
  },
  PREMOLAR: {
    path: "M-12,-10 C-6,-16 6,-16 12,-10 C16,-2 16,8 10,14 C4,18 -4,18 -10,14 C-16,8 -16,-2 -12,-10 Z",
    grooves: "M-8,0 L8,0",
    scale: 1.05,
  },
  CANINE: {
    path: "M-10,-5 C0,-14 0,-14 10,-5 C14,5 8,14 0,18 C-8,14 -14,5 -10,-5 Z",
    grooves: "",
    scale: 0.95,
  },
  INCISOR: {
    path: "M-12,-4 C-6,-8 6,-8 12,-4 C14,4 10,12 0,14 C-10,12 -14,4 -12,-4 Z",
    grooves: "",
    scale: 0.85,
  },
};

const getToothType = (num: number): ToothTypeInfo => {
  if ([1, 2, 3, 14, 15, 16, 17, 18, 19, 30, 31, 32].includes(num)) return TOOTH_TYPES.MOLAR;
  if ([4, 5, 12, 13, 20, 21, 28, 29].includes(num)) return TOOTH_TYPES.PREMOLAR;
  if ([6, 11, 22, 27].includes(num)) return TOOTH_TYPES.CANINE;
  if ([8, 9].includes(num)) return { ...TOOTH_TYPES.INCISOR, scale: 1.15 };
  if ([7, 10].includes(num)) return { ...TOOTH_TYPES.INCISOR, scale: 1.05 };
  return TOOTH_TYPES.INCISOR;
};

type Pos = { number: number; x: number; y: number; rotation: number; labelX: number; labelY: number };

function calculateArchPositions({
  cx, cy, rx, ry, startAngle, endAngle, numbers,
}: {
  cx: number; cy: number; rx: number; ry: number;
  startAngle: number; endAngle: number; numbers: number[];
}): Pos[] {
  const count = numbers.length;
  return numbers.map((num, i) => {
    const t = startAngle + (i * (endAngle - startAngle)) / (count - 1);
    const rad = (t * Math.PI) / 180;
    const x = cx + rx * Math.cos(rad);
    const y = cy + ry * Math.sin(rad);
    const angleFromCenter = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
    const rotation = angleFromCenter - 90;
    const dx = cx - x;
    const dy = cy - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const labelX = x + (dx / dist) * 45;
    const labelY = y + (dy / dist) * 45;
    return { number: num, x, y, rotation, labelX, labelY };
  });
}

function Tooth({
  pos, selected, hasProblem, active, hovered, onToggle, onHover,
}: {
  pos: Pos;
  selected: boolean;
  hasProblem: boolean;
  active: boolean;
  hovered: number | null;
  onToggle: (n: number) => void;
  onHover: (n: number | null) => void;
}) {
  const typeInfo = getToothType(pos.number);
  const isHovered = hovered === pos.number;
  const hoverScale = isHovered ? 1.4 : 1;
  return (
    <g
      onMouseEnter={() => onHover(pos.number)}
      onMouseLeave={() => onHover(null)}
      filter={isHovered ? "url(#toothHoverShadow)" : undefined}
    >
      <g
        transform={`translate(${pos.x}, ${pos.y}) rotate(${pos.rotation}) scale(${typeInfo.scale * hoverScale})`}
        onClick={() => onToggle(pos.number)}
        className="cursor-pointer"
        style={{ transition: "transform 200ms ease-out" }}
      >
        <path
          d={typeInfo.path}
          fill={selected ? "url(#toothSelectedGradient)" : isHovered ? "#ecfeff" : "#FFFFFF"}
          stroke={selected ? "#0f766e" : isHovered || active ? "#0f766e" : "#1f2937"}
          strokeWidth={selected || active || isHovered ? 1.5 : 1}
          className="transition-colors duration-200"
        />
        {typeInfo.grooves && (
          <path
            d={typeInfo.grooves}
            fill="none"
            stroke={selected ? "#0f766e" : "#9ca3af"}
            strokeWidth="0.75"
            strokeLinecap="round"
            className="transition-colors duration-200"
          />
        )}
        {hasProblem && (
          <circle cx="14" cy="-14" r="3.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />
        )}
      </g>
      <text
        x={pos.labelX}
        y={pos.labelY}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={isHovered ? 17 : 15}
        fontWeight={isHovered ? 700 : 500}
        fill={isHovered ? "#0f766e" : "#374151"}
        className="select-none pointer-events-none transition-all"
      >
        {pos.number}
      </text>
    </g>
  );
}

export function TeethChart({
  value,
  onChange,
}: {
  value: TeethMap;
  onChange: (next: TeethMap) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const upperNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  const lowerNumbers = [32, 31, 30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18, 17];

  const upperPositions = useMemo(
    () => calculateArchPositions({ cx: 350, cy: 440, rx: 230, ry: 260, startAngle: 190, endAngle: 350, numbers: upperNumbers }),
    [],
  );
  const lowerPositions = useMemo(
    () => calculateArchPositions({ cx: 350, cy: 460, rx: 230, ry: 260, startAngle: 170, endAngle: 10, numbers: lowerNumbers }),
    [],
  );

  const toggleTooth = (n: number) => {
    if (value[n]) {
      const { [n]: _, ...rest } = value;
      onChange(rest);
      if (active === n) setActive(null);
    } else {
      onChange({ ...value, [n]: { problems: [], note: "" } });
      setActive(n);
    }
  };

  const updateTooth = (n: number, patch: Partial<ToothInfo>) => {
    onChange({ ...value, [n]: { ...value[n], ...patch } });
  };

  const toggleProblem = (n: number, p: string) => {
    const cur = value[n]?.problems ?? [];
    updateTooth(n, {
      problems: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p],
    });
  };

  const clearAll = () => {
    onChange({});
    setActive(null);
  };

  const selectedCount = Object.keys(value).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-semibold">Select problem teeth</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tap the teeth that need care, then tick what's wrong.
          </p>
        </div>
        {selectedCount > 0 && (
          <button
            onClick={clearAll}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50"
          >
            Clear all
          </button>
        )}
      </div>

      <div className="mt-6 w-full rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <svg viewBox="0 0 700 900" className="h-auto w-full select-none overflow-visible">
          <defs>
            <linearGradient id="toothSelectedGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
            <filter id="toothHoverShadow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0f766e" floodOpacity="0.35" />
            </filter>
          </defs>

          <text x="350" y="340" textAnchor="middle" fontSize="16" fill="#374151" fontWeight="600" letterSpacing="1.5">
            UPPER
          </text>
          <text x="350" y="560" textAnchor="middle" fontSize="16" fill="#374151" fontWeight="600" letterSpacing="1.5">
            LOWER
          </text>

          {upperPositions.map((pos) => (
            <Tooth
              key={`upper-${pos.number}`}
              pos={pos}
              selected={!!value[pos.number]}
              hasProblem={!!value[pos.number]?.problems.length}
              active={active === pos.number}
              onToggle={toggleTooth}
              hovered={hovered}
              onHover={setHovered}
            />
          ))}
          {lowerPositions.map((pos) => (
            <Tooth
              key={`lower-${pos.number}`}
              pos={pos}
              selected={!!value[pos.number]}
              hasProblem={!!value[pos.number]?.problems.length}
              active={active === pos.number}
              onToggle={toggleTooth}
              hovered={hovered}
              onHover={setHovered}
            />
          ))}
        </svg>

        <div className="mt-4 flex min-h-[3rem] items-end justify-between border-t border-gray-100 pt-4">
          <div className="text-sm text-gray-500">
            {hovered ? (
              <span>
                <strong className="text-gray-900">Tooth {hovered}</strong> — {TOOTH_META[hovered]}
              </span>
            ) : (
              "Hover or click a tooth"
            )}
          </div>
          {selectedCount > 0 && (
            <div className="text-right">
              <div className="mb-1 text-sm font-medium text-gray-800">
                {selectedCount} {selectedCount === 1 ? "tooth" : "teeth"} selected
              </div>
              <div className="max-w-[250px] truncate rounded bg-gray-100 px-2 py-1 font-mono text-xs text-gray-600">
                {Object.keys(value).map(Number).sort((a, b) => a - b).join(", ")}
              </div>
            </div>
          )}
        </div>
      </div>

      {active && value[active] && (
        <div className="clay mt-6 rounded-3xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="clay-teal grid h-10 w-10 place-items-center rounded-2xl text-sm font-bold">{active}</span>
              <div>
                <div className="font-display text-lg font-semibold">{TOOTH_META[active]}</div>
                <div className="text-xs text-foreground/60">Tooth #{active} · {active <= 16 ? "Upper" : "Lower"}</div>
              </div>
            </div>
            <button
              onClick={() => setActive(null)}
              className="clay-sm grid h-8 w-8 place-items-center rounded-full text-foreground/60 hover:text-foreground"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-foreground/60">What's the issue?</div>
            <div className="flex flex-wrap gap-2">
              {PROBLEM_OPTIONS.map((p) => {
                const on = value[active].problems.includes(p);
                return (
                  <button
                    key={p}
                    onClick={() => toggleProblem(active, p)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      on ? "clay-teal" : "clay-sm text-foreground/70"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5" />}
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-foreground/60">
              Anything else? (optional)
            </label>
            <textarea
              value={value[active].note}
              onChange={(e) => updateTooth(active, { note: e.target.value })}
              placeholder="e.g. Sensitive to cold since last week…"
              rows={2}
              className="clay-sm w-full resize-none rounded-2xl bg-transparent px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={() => toggleTooth(active)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
            >
              <X className="h-3.5 w-3.5" /> Remove this tooth
            </button>
          </div>
        </div>
      )}

      {selectedCount === 0 && (
        <div className="clay-mint mt-6 flex items-center gap-3 rounded-3xl p-4 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-primary" />
          <span className="text-foreground/70">
            Not sure which tooth? Skip this step — your doctor will identify it during your visit.
          </span>
        </div>
      )}
    </div>
  );
}

export function summarizeTeeth(map: TeethMap): string {
  const entries = Object.entries(map);
  if (entries.length === 0) return "";
  return entries
    .map(([n, info]) => {
      const parts = [`Tooth #${n} (${TOOTH_META[Number(n)] ?? ""})`];
      if (info.problems.length) parts.push(info.problems.join(", "));
      if (info.note.trim()) parts.push(info.note.trim());
      return parts.join(": ");
    })
    .join(" | ");
}
