import { useEffect, useState } from "react";
import { useDelayRender } from "remotion";
// The site's own drawings (../public/drawings), READ-ONLY: imported through the bundler so the
// covers show exactly what the car pages show, with no copies to drift out of date.
import beetleFront from "../../../public/drawings/volkswagen-beetle/volkswagen-beetle-front.svg";
import beetleSide from "../../../public/drawings/volkswagen-beetle/volkswagen-beetle.svg";
import beetleRear from "../../../public/drawings/volkswagen-beetle/volkswagen-beetle-rear.svg";
import ae86Side from "../../../public/drawings/toyota-a86-trueno/toyota-a86-trueno.svg";
import p207Front from "../../../public/drawings/peugeot-207-super-2000/peugeot-207-super-2000-front.svg";
import p207Side from "../../../public/drawings/peugeot-207-super-2000/peugeot-207-super-2000.svg";
import p207Rear from "../../../public/drawings/peugeot-207-super-2000/peugeot-207-super-2000-rear.svg";
import fordGtFront from "../../../public/drawings/ford-gt/ford-gt-front.svg";
import fordGtSide from "../../../public/drawings/ford-gt/ford-gt.svg";
import fordGtRear from "../../../public/drawings/ford-gt/ford-gt-rear.svg";
import valkyrieFront from "../../../public/drawings/aston-martin-valkyrie/aston-martin-valkyrie-front.svg";
import valkyrieSide from "../../../public/drawings/aston-martin-valkyrie/aston-martin-valkyrie.svg";
import valkyrieRear from "../../../public/drawings/aston-martin-valkyrie/aston-martin-valkyrie-rear.svg";

export type CarView = "front" | "side" | "rear";

/** The site's line drawings per ARCHIVE slug. Every car has a side view; front/rear where drawn. */
export const CAR_DRAWINGS: Record<string, Partial<Record<CarView, string>> & { side: string }> = {
  "volkswagen-beetle-1963": { front: beetleFront, side: beetleSide, rear: beetleRear },
  "toyota-sprinter-trueno-ae86": { side: ae86Side },
  "peugeot-207-super-2000": { front: p207Front, side: p207Side, rear: p207Rear },
  "ford-gt-2017": { front: fordGtFront, side: fordGtSide, rear: fordGtRear },
  "aston-martin-valkyrie-amr-pro": { front: valkyrieFront, side: valkyrieSide, rear: valkyrieRear },
};

/** The cover's drawing: the requested view (default front), falling back to the side view. */
export const coverDrawing = (slug: string, view: CarView = "front"): { src: string; view: CarView } => {
  const set = CAR_DRAWINGS[slug];
  if (!set) {
    throw new Error(`No drawings mapped for ${slug} (src/covers/drawings.ts)`);
  }
  const src = set[view];
  return src ? { src, view } : { src: set.side, view: "side" };
};

export type SvgSize = { width: number; height: number };

const sizes = new Map<string, SvgSize>();

/** The SVG's viewBox size (a Figma frame = the art's bounds), read once per URL; holds the render until known. */
export const useSvgSize = (src: string): SvgSize | null => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [size, setSize] = useState<SvgSize | null>(() => sizes.get(src) ?? null);
  const [handle] = useState<number | null>(() => (sizes.has(src) ? null : delayRender(`Reading size of ${src}`)));

  useEffect(() => {
    if (size) {
      return;
    }
    fetch(src)
      .then((res) => res.text())
      .then((text) => {
        const vb = /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(text);
        if (!vb) {
          throw new Error(`${src}: no viewBox`);
        }
        const s = { width: Number(vb[3]), height: Number(vb[4]) };
        sizes.set(src, s);
        setSize(s);
        if (handle !== null) {
          continueRender(handle);
        }
      })
      .catch((err) => cancelRender(err));
  }, [src, size, handle, continueRender, cancelRender]);

  return size;
};
