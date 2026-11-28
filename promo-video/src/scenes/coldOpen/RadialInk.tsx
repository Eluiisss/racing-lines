import React, { useMemo } from "react";
import { COLOR } from "../../theme";
import { hash01 } from "../../lib/ease";
import type { PreparedDrawing, Tier } from "../../lib/drawing";
import { DEFAULT_TIER_STYLE, type TierStyle } from "../../components/InkDrawing";
import { buildPenRuns, type PenRun } from "./penRuns";
import { INK, P207, SCALE, inkStartFrame } from "./layout";

/**
 * The P207's front wheel blooming out of the datum: every stroke near the hub starts when the
 * wavefront reaches it and draws away from the hub at pen speed (see penRuns.ts). Same stroke
 * styling and pen-tip trick as <InkDrawing>, but with an explicit per-run schedule.
 *
 * Renders SVG children in DATUM-LOCAL px (origin = hub); `zoom` is the camera scale applied by the
 * parent group, so stroke widths stay in true screen pixels.
 */
export type RadialInkProps = {
  drawing: PreparedDrawing;
  frame: number;
  zoom: number;
  /** Per-tier style overrides (widths in screen px). */
  tierStyle?: Partial<Record<Tier, Partial<TierStyle>>>;
  /** Pen-tip markers on runs that are mid-draw (tiers listed here only). */
  penTipTiers?: Tier[];
};

type Scheduled = PenRun & { start: number };

export const useSchedule = (drawing: PreparedDrawing): Scheduled[] =>
  useMemo(() => {
    return buildPenRuns(drawing, P207.hub, INK.maxR).map((run) => ({
      ...run,
      start: inkStartFrame(run.r0, run.a0) + INK.tierLag[run.tier] + (hash01(run.id) - 0.5) * 2 * INK.jitter,
    }));
  }, [drawing]);

export const RadialInk: React.FC<RadialInkProps> = ({ drawing, frame, zoom, tierStyle, penTipTiers = [3] }) => {
  const schedule = useSchedule(drawing);
  const styles = useMemo(() => {
    const merged = { ...DEFAULT_TIER_STYLE };
    for (const t of [1, 2, 3] as Tier[]) {
      merged[t] = { ...DEFAULT_TIER_STYLE[t], ...(tierStyle?.[t] ?? {}) };
    }
    return merged;
  }, [tierStyle]);

  const unitsPerPx = 1 / (SCALE * zoom);
  const f = frame;

  const live = schedule.flatMap((run) => {
    const drawn = (f - run.start) * INK.penSpeed;
    if (drawn <= 0) {
      return [];
    }
    return [{ run, t: Math.min(1, drawn / run.len) }];
  });

  return (
    <g transform={`scale(${SCALE}) translate(${-P207.hub[0]} ${-P207.hub[1]})`}>
      {/* Detail first, contours on top. */}
      {([1, 2, 3] as Tier[]).map((tier) => (
        <g key={tier} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {live
            .filter(({ run }) => run.tier === tier)
            .map(({ run, t }) => {
              const s = styles[tier];
              const dash = run.len * 1.02 + 2 * unitsPerPx;
              return (
                <path
                  key={run.id}
                  d={run.d}
                  stroke={s.stroke}
                  strokeOpacity={s.opacity}
                  strokeWidth={s.width * unitsPerPx}
                  strokeDasharray={t < 1 ? `${dash} ${dash}` : undefined}
                  strokeDashoffset={t < 1 ? dash * (1 - t) : undefined}
                />
              );
            })}
        </g>
      ))}
      <g fill="none" stroke={COLOR.ink} strokeLinecap="round">
        {live
          // A tip only once its line is a few px long (no isolated specks on touch-down).
          .filter(({ run, t }) => t < 1 && penTipTiers.includes(run.tier) && run.len * t >= 4 * unitsPerPx)
          .map(({ run, t }) => {
            const dash = run.len * 1.02 + 2 * unitsPerPx;
            const head = dash * t;
            const tip = 2.5 * unitsPerPx;
            return (
              <path
                key={run.id}
                d={run.d}
                strokeWidth={4 * unitsPerPx}
                strokeDasharray={`${tip} ${dash * 2 + tip}`}
                strokeDashoffset={-(head - tip)}
              />
            );
          })}
      </g>
    </g>
  );
};
