import { useEffect, useState } from "react";
import { staticFile, useDelayRender } from "remotion";
import { FONT_FAMILY } from "../theme";

/**
 * Chakra Petch — the display face named in DESIGN.md — loaded from assets/fonts/chakra-petch
 * (Latin subset, weights 300–700, no network at render time). The reel keeps the site's current
 * monospace stack (theme.ts FONT_FAMILY); stills that follow DESIGN.md (src/covers) use this.
 */
export const CHAKRA_PETCH = "Chakra Petch";
export const DISPLAY_FONT_FAMILY = `"${CHAKRA_PETCH}", ${FONT_FAMILY}`;

const WEIGHTS = [300, 400, 500, 600, 700] as const;

let loading: Promise<void> | null = null;
let loaded = false;

export const loadChakraPetch = (): Promise<void> => {
  if (!loading) {
    loading = Promise.all(
      WEIGHTS.map((w) =>
        new FontFace(CHAKRA_PETCH, `url("${staticFile(`fonts/chakra-petch/ChakraPetch-${w}.woff2`)}") format("woff2")`, {
          weight: String(w),
          style: "normal",
        })
          .load()
          .then((face) => {
            document.fonts.add(face);
          }),
      ),
    ).then(() => {
      loaded = true;
    });
  }
  return loading;
};

/** True once every weight is ready. Holds the render (delayRender) until then. */
export const useChakraPetch = (): boolean => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [ready, setReady] = useState(loaded);
  const [handle] = useState<number | null>(() => (loaded ? null : delayRender("Loading Chakra Petch")));

  useEffect(() => {
    if (ready) {
      return;
    }
    loadChakraPetch()
      .then(() => {
        setReady(true);
        if (handle !== null) {
          continueRender(handle);
        }
      })
      .catch((err) => cancelRender(err));
  }, [ready, handle, continueRender, cancelRender]);

  return ready;
};

let ctx: CanvasRenderingContext2D | null = null;

/** Rendered width (px) of `text` in Chakra Petch. Call only once useChakraPetch() is true. */
export const measureDisplayText = (text: string, size: number, weight: number, letterSpacingEm = 0): number => {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) {
    return text.length * size * 0.55;
  }
  ctx.font = `${weight} ${size}px ${DISPLAY_FONT_FAMILY}`;
  return ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacingEm * size;
};
