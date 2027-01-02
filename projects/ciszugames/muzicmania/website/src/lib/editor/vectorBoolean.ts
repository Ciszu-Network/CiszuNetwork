import type { EditorElement } from '@/types/level';
import { resolveElementAt } from '@/lib/editor/editorModel';

type Point = { x: number; y: number };

export type VectorBooleanOp = 'union' | 'subtract' | 'intersect';

function pushPolygon(out: Point[], sides: number, rx: number, ry: number, rotation = -Math.PI / 2, star = false) {
  const count = Math.max(3, Math.min(96, Math.round(sides)));
  const total = star ? count * 2 : count;
  for (let i = 0; i < total; i += 1) {
    const angle = rotation + (Math.PI * 2 * i) / total;
    const ratio = star && i % 2 === 1 ? 0.45 : 1;
    out.push({ x: Math.cos(angle) * rx * ratio, y: Math.sin(angle) * ry * ratio });
  }
}

function elementLocalPolygon(element: EditorElement, width: number, height: number): Point[] {
  const kind = element.kind;
  const points: Point[] = [];
  const rx = Math.abs(width) / 2;
  const ry = Math.abs(height) / 2;
  if (kind === 'circle' || kind === 'ring') {
    const steps = 40;
    for (let i = 0; i < steps; i += 1) {
      const angle = (Math.PI * 2 * i) / steps;
      points.push({ x: Math.cos(angle) * rx, y: Math.sin(angle) * ry });
    }
    return points;
  }
  if (kind === 'triangle') {
    pushPolygon(points, 3, rx, ry);
    return points;
  }
  if (kind === 'diamond') {
    points.push({ x: 0, y: -ry }, { x: rx, y: 0 }, { x: 0, y: ry }, { x: -rx, y: 0 });
    return points;
  }
  if (kind === 'star') {
    pushPolygon(points, Math.max(3, Math.round(Number(element.sides ?? 5) || 5)), rx, ry, -Math.PI / 2, true);
    return points;
  }
  if (kind === 'polygon' || kind === 'shape') {
    pushPolygon(points, Math.max(3, Math.round(Number(element.sides ?? 5) || 5)), rx, ry, -Math.PI / 2);
    return points;
  }
  if (kind === 'arrow') {
    const s = Math.min(rx, ry);
    points.push(
      { x: 0, y: -s },
      { x: s * 0.78, y: s * 0.1 },
      { x: s * 0.28, y: s * 0.02 },
      { x: s * 0.28, y: s * 0.85 },
      { x: -s * 0.28, y: s * 0.85 },
      { x: -s * 0.28, y: s * 0.02 },
      { x: -s * 0.78, y: s * 0.1 },
    );
    return points;
  }
  if (Array.isArray(element.points) && element.points.length >= 2) {
    const scaleX = element.width > 0 ? width / element.width : 1;
    const scaleY = element.height > 0 ? height / element.height : 1;
    for (const point of element.points) points.push({ x: point.x * scaleX, y: point.y * scaleY });
    return points;
  }
  if (kind === 'line') {
    const thick = Math.max(4, Number(element.strokeWidth ?? 3));
    points.push({ x: -rx, y: -thick / 2 }, { x: rx, y: -thick / 2 }, { x: rx, y: thick / 2 }, { x: -rx, y: thick / 2 });
    return points;
  }
  // Rectángulo, imagen, texto o cualquier trazo genérico: caja.
  points.push({ x: -rx, y: -ry }, { x: rx, y: -ry }, { x: rx, y: ry }, { x: -rx, y: ry });
  return points;
}

export function elementWorldPolygon(element: EditorElement, time = 0): Point[] {
  const resolved = resolveElementAt(element, time);
  const width = Math.max(1, resolved.width * resolved.scale);
  const height = Math.max(1, resolved.height * resolved.scale);
  const local = elementLocalPolygon(element, width, height);
  const angle = (resolved.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return local.map((point) => ({
    x: resolved.x + point.x * cos - point.y * sin,
    y: resolved.y + point.x * sin + point.y * cos,
  }));
}

function pointInPolygon(x: number, y: number, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 0.000001) + xi) inside = !inside;
  }
  return inside;
}

function polygonArea(points: Point[]): number {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    area += points[j].x * points[i].y - points[i].x * points[j].y;
  }
  return area / 2;
}

function simplifyPath(points: Point[], tolerance: number): Point[] {
  if (points.length <= 6) return points;
  const sqTolerance = tolerance * tolerance;
  const pointSegmentDistanceSq = (p: Point, a: Point, b: Point) => {
    let x = a.x;
    let y = a.y;
    let dx = b.x - x;
    let dy = b.y - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) { x = b.x; y = b.y; } else if (t > 0) { x += dx * t; y += dy * t; }
    }
    dx = p.x - x;
    dy = p.y - y;
    return dx * dx + dy * dy;
  };
  const run = (first: number, last: number, output: Point[]) => {
    let maxSq = sqTolerance;
    let index = -1;
    const a = points[first];
    const b = points[last];
    for (let i = first + 1; i < last; i += 1) {
      const sq = pointSegmentDistanceSq(points[i], a, b);
      if (sq > maxSq) { index = i; maxSq = sq; }
    }
    if (index >= 0) {
      run(first, index, output);
      output.push(points[index]);
      run(index, last, output);
    }
  };
  const simplified: Point[] = [points[0]];
  run(0, points.length - 1, simplified);
  simplified.push(points[points.length - 1]);
  return simplified;
}

function traceRasterBoolean(
  polyA: Point[],
  polyB: Point[],
  op: VectorBooleanOp,
): Point[] | null {
  const all = [...polyA, ...polyB];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of all) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  const pad = 4;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const maxCells = 220;
  const cell = Math.max(width, height) / maxCells;
  const cols = Math.max(2, Math.min(maxCells + 2, Math.ceil(width / cell)));
  const rows = Math.max(2, Math.min(maxCells + 2, Math.ceil(height / cell)));

  const inside = (ix: number, iy: number): boolean => {
    if (ix < 0 || iy < 0 || ix >= cols || iy >= rows) return false;
    const x = minX + (ix + 0.5) * cell;
    const y = minY + (iy + 0.5) * cell;
    const inA = pointInPolygon(x, y, polyA);
    const inB = pointInPolygon(x, y, polyB);
    if (op === 'union') return inA || inB;
    if (op === 'subtract') return inA && !inB;
    return inA && inB;
  };

  const edgeKey = (ax: number, ay: number, bx: number, by: number) => {
    const a = `${ax},${ay}`;
    const b = `${bx},${by}`;
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  };
  const adjacency = new Map<string, string[]>();
  const nodes = new Map<string, { ix: number; iy: number }>();
  const addEdge = (ax: number, ay: number, bx: number, by: number) => {
    const key = edgeKey(ax, ay, bx, by);
    if (usedKeys.has(key)) return;
    const a = `${ax},${ay}`;
    const b = `${bx},${by}`;
    nodes.set(a, { ix: ax, iy: ay });
    nodes.set(b, { ix: bx, iy: by });
    if (!adjacency.has(a)) adjacency.set(a, []);
    if (!adjacency.has(b)) adjacency.set(b, []);
    adjacency.get(a)!.push(b);
    adjacency.get(b)!.push(a);
  };
  const usedKeys = new Set<string>();
  for (let iy = 0; iy < rows; iy += 1) {
    for (let ix = 0; ix < cols; ix += 1) {
      if (!inside(ix, iy)) continue;
      if (!inside(ix, iy - 1)) addEdge(ix, iy, ix + 1, iy);
      if (!inside(ix + 1, iy)) addEdge(ix + 1, iy, ix + 1, iy + 1);
      if (!inside(ix, iy + 1)) addEdge(ix + 1, iy + 1, ix, iy + 1);
      if (!inside(ix - 1, iy)) addEdge(ix, iy + 1, ix, iy);
    }
  }
  if (adjacency.size === 0) return null;

  const usedEdges = new Set<string>();
  const visitedNodes = new Set<string>();
  let best: Point[] | null = null;
  let bestScore = 0;
  for (const start of adjacency.keys()) {
    if (visitedNodes.has(start)) continue;
    const stack = [start];
    const component: string[] = [];
    visitedNodes.add(start);
    while (stack.length > 0) {
      const current = stack.pop()!;
      component.push(current);
      for (const next of adjacency.get(current) ?? []) {
        if (!visitedNodes.has(next)) { visitedNodes.add(next); stack.push(next); }
      }
    }
    // Recorre cada componente como un lazo usando las aristas disponibles.
    let cursor = component[0];
    const loop: string[] = [];
    let guard = 0;
    while (guard < component.length * 4 + 16) {
      guard += 1;
      loop.push(cursor);
      const neighbors = adjacency.get(cursor) ?? [];
      let moved = false;
      for (const next of neighbors) {
        const key = edgeKey(
          nodes.get(cursor)!.ix, nodes.get(cursor)!.iy,
          nodes.get(next)!.ix, nodes.get(next)!.iy,
        );
        if (usedEdges.has(key)) continue;
        usedEdges.add(key);
        cursor = next;
        moved = true;
        break;
      }
      if (!moved) break;
      if (cursor === loop[0]) break;
    }
    if (loop.length < 3) continue;
    const world: Point[] = loop.map((key) => {
      const node = nodes.get(key)!;
      return { x: minX + node.ix * cell, y: minY + node.iy * cell };
    });
    const area = Math.abs(polygonArea(world));
    if (area <= cell * cell * 0.5) continue;
    if (area > bestScore) {
      bestScore = area;
      best = world;
    }
  }
  if (!best) return null;
  const simplified = simplifyPath(best, Math.max(0.35, cell * 0.55));
  return simplified.length >= 3 ? simplified : null;
}

export interface BooleanCombineResult {
  element: EditorElement;
}

export function combineElementsBoolean(
  base: EditorElement,
  other: EditorElement,
  op: VectorBooleanOp,
  time = 0,
): EditorElement | null {
  const polyA = elementWorldPolygon(base, time);
  const polyB = elementWorldPolygon(other, time);
  if (polyA.length < 3 || polyB.length < 3) return null;
  const result = traceRasterBoolean(polyA, polyB, op);
  if (!result || result.length < 3) return null;

  // Asegura sentido horario estable y calcula bounding box.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of result) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const points = result.map((point) => ({
    x: Math.round((point.x - centerX) * 100) / 100,
    y: Math.round((point.y - centerY) * 100) / 100,
  }));
  const id = `el_${Math.random().toString(36).slice(2, 10)}`;
  return {
    ...base,
    id,
    name: `${base.name} ${op === 'union' ? '∪' : op === 'subtract' ? '−' : '∩'} ${other.name}`.slice(0, 80),
    kind: 'path',
    x: Math.round(centerX * 100) / 100,
    y: Math.round(centerY * 100) / 100,
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100,
    rotation: 0,
    scale: 1,
    points,
    vector: true,
    openPath: false,
    fillEnabled: true,
    strokeEnabled: base.strokeEnabled === true || base.stroke !== undefined,
    stroke: base.stroke || base.color,
    strokeWidth: base.strokeWidth ?? 3,
    keyframes: [],
    mask: false,
    locked: false,
  };
}
