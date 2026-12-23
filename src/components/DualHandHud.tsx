import { FINGER_INFO, FingerNumber, CrossoverKind } from '../piano/constants';

interface DualHandHudProps {
  targetFinger: FingerNumber | null;
  activeLeftChord: boolean;
  crossoverKind?: CrossoverKind;
}

const LEFT_FINGERS: Array<{ num: FingerNumber; x: number; y: number; h: number }> = [
  { num: 5, x: 18, y: 28, h: 30 },
  { num: 4, x: 32, y: 18, h: 40 },
  { num: 3, x: 46, y: 12, h: 46 },
  { num: 2, x: 60, y: 19, h: 39 },
  { num: 1, x: 76, y: 36, h: 24 },
];

const RIGHT_FINGERS: Array<{ num: FingerNumber; x: number; y: number; h: number }> = [
  { num: 1, x: 14, y: 36, h: 24 },
  { num: 2, x: 30, y: 19, h: 39 },
  { num: 3, x: 44, y: 12, h: 46 },
  { num: 4, x: 58, y: 18, h: 40 },
  { num: 5, x: 72, y: 28, h: 30 },
];

export function DualHandHud({
  targetFinger,
  activeLeftChord,
  crossoverKind,
}: DualHandHudProps) {
  return (
    <div
      className="pointer-events-none select-none rounded-lg border border-white/10 bg-[#12161d]/92 px-3 py-2 text-[#eceef2]"
      aria-label="Dual hand finger placement diagram"
    >
      <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-slate-400">
        <span>Left Hand</span>
        {crossoverKind ? (
          <span className="font-mono-tech font-medium text-amber-400">
            {crossoverKind === 'thumb-under' ? 'Thumb Under' : 'Cross Over'}
          </span>
        ) : (
          <span>Right Hand</span>
        )}
      </div>
      <div className="flex items-end gap-3">
        {/* Left Hand SVG */}
        <svg width="96" height="80" viewBox="0 0 96 80" className="overflow-visible">
          <rect x="20" y="50" width="54" height="24" rx="10" fill="#232936" stroke="rgba(255,255,255,0.12)" />
          {LEFT_FINGERS.map((f) => {
            const active = activeLeftChord && (f.num === 5 || f.num === 3 || f.num === 1);
            const info = FINGER_INFO[f.num];
            return (
              <g key={f.num}>
                <rect
                  x={f.x}
                  y={f.y}
                  width="11"
                  height={f.h}
                  rx="5.5"
                  fill={active ? '#38bdf8' : '#2a3140'}
                  stroke={active ? '#e0f2fe' : info.color}
                  strokeWidth={active ? 1.5 : 0.9}
                />
                <text
                  x={f.x + 5.5}
                  y={f.y + 11}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill={active ? '#0f172a' : '#cbd5e1'}
                  className="font-mono-tech"
                >
                  {f.num}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="h-12 w-px bg-white/10" aria-hidden="true" />

        {/* Right Hand SVG */}
        <svg width="96" height="80" viewBox="0 0 96 80" className="overflow-visible">
          <rect x="20" y="50" width="54" height="24" rx="10" fill="#232936" stroke="rgba(255,255,255,0.12)" />
          {RIGHT_FINGERS.map((f) => {
            const active = targetFinger === f.num;
            const info = FINGER_INFO[f.num];
            return (
              <g key={f.num}>
                <rect
                  x={f.x}
                  y={f.y}
                  width="11"
                  height={f.h}
                  rx="5.5"
                  fill={active ? info.color : '#2a3140'}
                  stroke={active ? '#fef3c7' : info.color}
                  strokeWidth={active ? 1.6 : 0.9}
                />
                <text
                  x={f.x + 5.5}
                  y={f.y + 11}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill={active ? '#0e1014' : '#cbd5e1'}
                  className="font-mono-tech"
                >
                  {f.num}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono-tech">
        {([1, 2, 3, 4, 5] as FingerNumber[]).map((num) => (
          <span key={num} className="inline-flex items-center gap-1">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: FINGER_INFO[num].color }}
            />
            {num}:{FINGER_INFO[num].name[0]}
          </span>
        ))}
      </div>
    </div>
  );
}
