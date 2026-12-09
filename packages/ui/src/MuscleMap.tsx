import Model from 'react-body-highlighter';
import type { IExerciseData, Muscle } from 'react-body-highlighter';
import { MUSCLE_ZONES } from '@tamreenak/content';
import type { Locale, MuscleTarget } from '@tamreenak/core';

export interface MuscleMapProps {
  primary: MuscleTarget[];
  secondary: MuscleTarget[];
  locale: Locale;
  compact?: boolean;
  showChips?: boolean;
  className?: string;
}

const VALID_HIGHLIGHTER_MUSCLES = new Set<Muscle>([
  'trapezius',
  'upper-back',
  'lower-back',
  'chest',
  'biceps',
  'triceps',
  'forearm',
  'back-deltoids',
  'front-deltoids',
  'abs',
  'obliques',
  'adductor',
  'abductors',
  'hamstring',
  'quadriceps',
  'calves',
  'gluteal',
  'head',
  'neck',
]);

function mapTargetsToSlugs(targets: MuscleTarget[]): Muscle[] {
  const result: Muscle[] = [];
  for (const target of targets) {
    const slug = MUSCLE_ZONES[target.zone]?.highlighterSlug as Muscle | undefined;
    if (slug && VALID_HIGHLIGHTER_MUSCLES.has(slug) && !result.includes(slug)) {
      result.push(slug);
    }
  }
  return result;
}

export function MuscleMap({
  primary,
  secondary,
  locale,
  compact = false,
  showChips = true,
  className = '',
}: MuscleMapProps) {
  const isEn = locale === 'en';
  const primarySlugs = mapTargetsToSlugs(primary);
  const secondarySlugs = mapTargetsToSlugs(secondary).filter((s) => !primarySlugs.includes(s));

  const data: IExerciseData[] = [];
  if (secondarySlugs.length > 0) {
    data.push({ name: 'secondary', muscles: secondarySlugs, frequency: 1 });
  }
  if (primarySlugs.length > 0) {
    data.push({ name: 'primary', muscles: primarySlugs, frequency: 2 });
  }

  const hasPrimaryHipFlexor = primary.some((m) => m.zone === 'hip_flexors');
  const hasSecondaryHipFlexor =
    !hasPrimaryHipFlexor && secondary.some((m) => m.zone === 'hip_flexors');
  const modelHeight = compact ? 150 : 210;

  return (
    <div className={['space-y-4', className].filter(Boolean).join(' ')} data-testid="muscle-map">
      {showChips && (primary.length > 0 || secondary.length > 0) ? (
        <div className="flex flex-wrap gap-2">
          {primary.map((m) => (
            <span
              key={`p-${m.zone}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#F3F6FB] border border-border/60 px-3 py-1.5 text-[0.825rem] font-semibold text-ink"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#0B63F6]" aria-hidden="true" />
              <span>{isEn ? m.name_en : m.name_ar}</span>
              {m.is_deep ? (
                <span className="text-[0.7rem] text-muted">({isEn ? 'deep' : 'عميقة'})</span>
              ) : null}
            </span>
          ))}
          {secondary.map((m) => (
            <span
              key={`s-${m.zone}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#F3F6FB] border border-border/60 px-3 py-1.5 text-[0.825rem] font-medium text-ink"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#7CC4FA]" aria-hidden="true" />
              <span>{isEn ? m.name_en : m.name_ar}</span>
            </span>
          ))}
        </div>
      ) : null}

      <div
        className="grid grid-cols-2 items-center justify-items-center gap-2"
        dir="ltr"
        role="img"
        aria-label={
          isEn
            ? `Target muscles: ${primary.map((m) => m.name_en).join(', ')}`
            : `العضلات المستهدفة: ${primary.map((m) => m.name_ar).join('، ')}`
        }
      >
        <div className="relative flex flex-col items-center">
          <div className="relative" style={{ width: compact ? 102 : 140 }}>
            <Model
              type="anterior"
              data={data}
              bodyColor="#D4DCE6"
              highlightedColors={['#7CC4FA', '#0B63F6']}
              svgStyle={{ height: modelHeight, width: '100%' }}
            />
            {hasPrimaryHipFlexor || hasSecondaryHipFlexor ? (
              <svg
                viewBox="0 0 100 200"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <ellipse
                  cx="39"
                  cy="97"
                  rx="6"
                  ry="9"
                  transform="rotate(18 39 97)"
                  fill={hasPrimaryHipFlexor ? '#0B63F6' : '#7CC4FA'}
                  opacity="0.92"
                />
                <ellipse
                  cx="61"
                  cy="97"
                  rx="6"
                  ry="9"
                  transform="rotate(-18 61 97)"
                  fill={hasPrimaryHipFlexor ? '#0B63F6' : '#7CC4FA'}
                  opacity="0.92"
                />
              </svg>
            ) : null}
          </div>
          {!compact ? (
            <span className="mt-1 text-[0.75rem] font-semibold text-muted">
              {isEn ? 'Front' : 'الأمام'}
            </span>
          ) : null}
        </div>

        <div className="flex flex-col items-center">
          <div style={{ width: compact ? 102 : 140 }}>
            <Model
              type="posterior"
              data={data}
              bodyColor="#D4DCE6"
              highlightedColors={['#7CC4FA', '#0B63F6']}
              svgStyle={{ height: modelHeight, width: '100%' }}
            />
          </div>
          {!compact ? (
            <span className="mt-1 text-[0.75rem] font-semibold text-muted">
              {isEn ? 'Back' : 'الخلف'}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
