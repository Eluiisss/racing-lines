/**
 * Tiny software rasteriser used by the SVG preparation pipeline for hidden-line analysis:
 * scanline polygon fill (nonzero / even-odd, pixel-centre sampling), contour tracing of a
 * binary mask (marching squares) and Douglas–Peucker simplification.
 *
 * Everything works in raster pixel coordinates (x right, y down); callers convert.
 */

/**
 * Scanline fill of closed rings (Float64Array [x0,y0,x1,y1,...], implicitly closed).
 * Calls `span(row, c0, c1)` for every run of pixel columns c0..c1 (inclusive) whose pixel centres
 * (c + 0.5, row + 0.5) are inside according to the fill rule.
 */
export const scanFill = (rings, evenOdd, width, height, span) => {
  const edges = [];
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x0 = ring[2 * i];
      const y0 = ring[2 * i + 1];
      const x1 = ring[2 * j];
      const y1 = ring[2 * j + 1];
      if (y0 === y1) continue;
      const dir = y1 > y0 ? 1 : -1;
      const ya = Math.min(y0, y1);
      const yb = Math.max(y0, y1);
      let r0 = Math.ceil(ya - 0.5);
      let r1 = Math.ceil(yb - 0.5) - 1;
      if (r1 < 0 || r0 >= height) continue;
      r0 = Math.max(0, r0);
      r1 = Math.min(height - 1, r1);
      if (r1 < r0) continue;
      const dxdy = (x1 - x0) / (y1 - y0);
      const xTop = y0 < y1 ? x0 : x1;
      edges.push({ r0, r1, xr0: xTop + (r0 + 0.5 - ya) * dxdy, dxdy, dir });
    }
  }
  if (!edges.length) return;
  edges.sort((a, b) => a.r0 - b.r0);
  let next = 0;
  let active = [];
  const rStart = edges[0].r0;
  let rEnd = 0;
  for (const e of edges) rEnd = Math.max(rEnd, e.r1);
  const xs = [];
  for (let r = rStart; r <= rEnd; r++) {
    while (next < edges.length && edges[next].r0 <= r) active.push(edges[next++]);
    active = active.filter((e) => e.r1 >= r);
    if (!active.length) continue;
    xs.length = 0;
    for (const e of active) xs.push({ x: e.xr0 + (r - e.r0) * e.dxdy, dir: e.dir });
    xs.sort((a, b) => a.x - b.x);
    let wind = 0;
    let startX = 0;
    for (const c of xs) {
      const wasIn = evenOdd ? (wind & 1) === 1 : wind !== 0;
      wind += evenOdd ? 1 : c.dir;
      const isIn = evenOdd ? (wind & 1) === 1 : wind !== 0;
      if (!wasIn && isIn) {
        startX = c.x;
      } else if (wasIn && !isIn) {
        const c0 = Math.max(0, Math.ceil(startX - 0.5));
        const c1 = Math.min(width - 1, Math.ceil(c.x - 0.5) - 1);
        if (c1 >= c0) span(r, c0, c1);
      }
    }
  }
};

/**
 * Traces the boundaries of a binary mask (Uint8Array, 1 = inside) with marching squares.
 * Returns closed contours as arrays of [x, y] in pixel-corner coordinates (a pixel (c, r) spans
 * [c, c+1] × [r, r+1]). Outer boundaries and holes have opposite orientation, so a single
 * nonzero-filled path per outer contour (+ its holes) reproduces the mask.
 */
export const traceContours = (mask, width, height) => {
  const at = (c, r) => (c >= 0 && r >= 0 && c < width && r < height ? mask[r * width + c] : 0);
  // Directed boundary edges between grid corners, keeping the inside on the LEFT of the walk
  // (screen orientation, y down): outer contours come out counter-clockwise, holes clockwise.
  // Key: corner index (r * (width+1) + c) → list of outgoing edges.
  const W1 = width + 1;
  const out = new Map();
  const addEdge = (c0, r0, c1, r1) => {
    const k = r0 * W1 + c0;
    let list = out.get(k);
    if (!list) out.set(k, (list = []));
    list.push(r1 * W1 + c1);
  };
  for (let r = 0; r <= height; r++) {
    for (let c = 0; c <= width; c++) {
      // Horizontal edge between pixel (c, r-1) above and (c, r) below, spanning corners (c,r)-(c+1,r).
      if (c < width) {
        const above = at(c, r - 1);
        const below = at(c, r);
        if (above !== below) {
          if (below) addEdge(c + 1, r, c, r); // inside below → walk right-to-left
          else addEdge(c, r, c + 1, r); // inside above → walk left-to-right
        }
      }
      // Vertical edge between pixel (c-1, r) left and (c, r) right, spanning corners (c,r)-(c,r+1).
      if (r < height) {
        const left = at(c - 1, r);
        const right = at(c, r);
        if (left !== right) {
          if (right) addEdge(c, r, c, r + 1); // inside right → walk downwards
          else addEdge(c, r + 1, c, r); // inside left → walk upwards
        }
      }
    }
  }
  const contours = [];
  for (const [startKey, list] of out) {
    while (list.length) {
      const contour = [];
      let key = startKey;
      let prevDir = null;
      for (;;) {
        const edges = out.get(key);
        if (!edges || !edges.length) break;
        // At saddle corners turn left (keeps diagonally-touching pixels in separate contours).
        let pick = 0;
        if (edges.length > 1 && prevDir) {
          let best = Infinity;
          edges.forEach((to, i) => {
            const dx = (to % W1) - (key % W1);
            const dy = Math.floor(to / W1) - Math.floor(key / W1);
            const cross = prevDir[0] * dy - prevDir[1] * dx; // <0 = left turn on screen (y down)
            if (cross < best) {
              best = cross;
              pick = i;
            }
          });
        }
        const to = edges.splice(pick, 1)[0];
        const x = key % W1;
        const y = Math.floor(key / W1);
        contour.push([x, y]);
        prevDir = [(to % W1) - x, Math.floor(to / W1) - y];
        key = to;
        if (key === startKey) break;
      }
      if (contour.length >= 4) contours.push(contour);
    }
  }
  return contours;
};

/** Signed area of a closed polygon [[x,y],...] (positive = clockwise on screen, y down). */
export const polygonArea = (pts) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
};

/** Douglas–Peucker simplification of a closed polygon. */
export const simplifyClosed = (pts, tol) => {
  if (pts.length <= 4) return pts;
  // Split at the two mutually farthest-ish points (first point and the farthest from it).
  let far = 0;
  let farD = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
    if (d > farD) {
      farD = d;
      far = i;
    }
  }
  const a = simplifyOpen(pts.slice(0, far + 1), tol);
  const b = simplifyOpen([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
};

export const simplifyOpen = (pts, tol) => {
  if (pts.length <= 2) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const tol2 = tol * tol;
  while (stack.length) {
    const [i0, i1] = stack.pop();
    const [ax, ay] = pts[i0];
    const [bx, by] = pts[i1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let best = -1;
    let bestD = tol2;
    for (let i = i0 + 1; i < i1; i++) {
      const [px, py] = pts[i];
      let d2;
      if (len2 === 0) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d2 > bestD) {
        bestD = d2;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([i0, best], [best, i1]);
    }
  }
  return pts.filter((_, i) => keep[i]);
};

/** Point-in-polygon (even-odd ray cast). */
export const pointInPolygon = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
