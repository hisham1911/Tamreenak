import type { MuscleId } from '@/types/domain';

export interface MuscleDiagramProps {
  muscles: MuscleId[];
  className?: string;
}

export function MuscleDiagram({ muscles, className = '' }: MuscleDiagramProps) {
  const active = new Set<MuscleId>(muscles);
  const label =
    muscles.length > 0 ? `Target muscles: ${muscles.join(', ')}` : 'Anatomical muscle diagram';

  return (
    <svg
      viewBox="0 0 220 176"
      role="img"
      aria-label={label}
      className={['w-full max-w-[240px] select-none', className].filter(Boolean).join(' ')}
    >
      <defs>
        <style>{`
          .md-body { fill: var(--surface-2); stroke: var(--rig-body); stroke-width: 1.5; stroke-linejoin: round; }
          .md-muscle { fill: var(--rig-muscle); opacity: 0.85; }
          .md-label { fill: var(--muted); font-size: 9px; font-weight: 600; text-anchor: middle; }
        `}</style>
      </defs>

      {/* FRONT SILHOUETTE (centered at x = 58) */}
      <g>
        <text x="58" y="13" className="md-label">
          FRONT
        </text>
        {/* Head & Neck */}
        <circle cx="58" cy="28" r="9.5" className="md-body" />
        <rect x="54" y="37" width="8" height="7" rx="3" className="md-body" />
        {/* Torso */}
        <path d="M41 46 Q58 43 75 46 L72 86 Q58 90 44 86 Z" className="md-body" />
        {/* Arms */}
        <path
          d="M40 48 L30 76 L26 98"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M76 48 L86 76 L90 98"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        {/* Pelvis & Legs */}
        <path d="M44 86 L72 86 L69 102 L47 102 Z" className="md-body" />
        <path
          d="M50 100 L46 134 L45 162"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M66 100 L70 134 L71 162"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="9"
          strokeLinecap="round"
        />

        {/* Front Muscle Highlights */}
        {active.has('neck') && (
          <rect x="53.5" y="36" width="9" height="9" rx="3" className="md-muscle" />
        )}
        {active.has('shoulders') && (
          <>
            <ellipse cx="40" cy="50" rx="5.5" ry="6.5" className="md-muscle" />
            <ellipse cx="76" cy="50" rx="5.5" ry="6.5" className="md-muscle" />
          </>
        )}
        {active.has('chest') && (
          <>
            <path d="M44 48 Q51 47 57 50 L56 61 Q49 62 44 58 Z" className="md-muscle" />
            <path d="M72 48 Q65 47 59 50 L60 61 Q67 62 72 58 Z" className="md-muscle" />
          </>
        )}
        {active.has('abs') && (
          <rect x="49.5" y="62" width="17" height="24" rx="5" className="md-muscle" />
        )}
        {active.has('hip_flexors') && (
          <>
            <path d="M45 87 L54 90 L52 106 L44 102 Z" className="md-muscle" />
            <path d="M71 87 L62 90 L64 106 L72 102 Z" className="md-muscle" />
          </>
        )}
        {active.has('outer_hip') && (
          <>
            <ellipse cx="43.5" cy="96" rx="4" ry="8" className="md-muscle" />
            <ellipse cx="72.5" cy="96" rx="4" ry="8" className="md-muscle" />
          </>
        )}
      </g>

      {/* Divider */}
      <line
        x1="110"
        y1="18"
        x2="110"
        y2="164"
        stroke="var(--border)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      {/* BACK SILHOUETTE (centered at x = 162) */}
      <g>
        <text x="162" y="13" className="md-label">
          BACK
        </text>
        {/* Head & Neck */}
        <circle cx="162" cy="28" r="9.5" className="md-body" />
        <rect x="158" y="37" width="8" height="7" rx="3" className="md-body" />
        {/* Torso */}
        <path d="M145 46 Q162 43 179 46 L176 86 Q162 90 148 86 Z" className="md-body" />
        {/* Arms */}
        <path
          d="M144 48 L134 76 L130 98"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M180 48 L190 76 L194 98"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        {/* Pelvis & Legs */}
        <path d="M148 86 L176 86 L173 102 L151 102 Z" className="md-body" />
        <path
          d="M154 100 L150 134 L149 162"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M170 100 L174 134 L175 162"
          fill="none"
          stroke="var(--rig-body)"
          strokeWidth="9"
          strokeLinecap="round"
        />

        {/* Back Muscle Highlights */}
        {active.has('neck') && (
          <rect x="157.5" y="35" width="9" height="9" rx="3" className="md-muscle" />
        )}
        {active.has('upper_traps') && (
          <path d="M145 47 Q162 39 179 47 L170 56 L162 59 L154 56 Z" className="md-muscle" />
        )}
        {active.has('shoulders') && (
          <>
            <ellipse cx="144" cy="50" rx="5.5" ry="6.5" className="md-muscle" />
            <ellipse cx="180" cy="50" rx="5.5" ry="6.5" className="md-muscle" />
          </>
        )}
        {active.has('upper_back') && (
          <path d="M148 51 Q162 49 176 51 L173 69 Q162 72 151 69 Z" className="md-muscle" />
        )}
        {active.has('lower_back') && (
          <rect x="151" y="69" width="22" height="16" rx="5" className="md-muscle" />
        )}
        {active.has('glutes') && (
          <>
            <ellipse cx="155" cy="92" rx="7.5" ry="8.5" className="md-muscle" />
            <ellipse cx="169" cy="92" rx="7.5" ry="8.5" className="md-muscle" />
          </>
        )}
        {active.has('outer_hip') && (
          <>
            <ellipse cx="147" cy="94" rx="4" ry="8" className="md-muscle" />
            <ellipse cx="177" cy="94" rx="4" ry="8" className="md-muscle" />
          </>
        )}
      </g>
    </svg>
  );
}
