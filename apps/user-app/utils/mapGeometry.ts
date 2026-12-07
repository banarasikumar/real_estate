/**
 * Geospatial and screen-space polygon geometry utilities for Zillow-style
 * custom boundary drawing, polygon simplification, and viewport intersection.
 */

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface LatLngPoint {
  latitude: number;
  longitude: number;
}

export interface GeoBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/**
 * Perpendicular distance from point P to line segment AB.
 */
function perpendicularDistance(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Iterative Ramer-Douglas-Peucker simplification for screen-space polylines.
 */
function rdpSimplify(points: ScreenPoint[], epsilon: number): ScreenPoint[] {
  if (points.length <= 2) return points;

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, points.length - 1]];

  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDist = -1;
    let index = -1;

    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistance(points[i], points[start], points[end]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }

    if (maxDist > epsilon && index !== -1) {
      keep[index] = 1;
      stack.push([start, index]);
      stack.push([index, end]);
    }
  }

  const out: ScreenPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

/**
 * Simplifies a raw freehand finger path into a clean Zillow-style faceted polygon
 * (typically 10-36 crisp vertices) and removes duplicate tail points before closing.
 */
export function simplifyFreehandPolygon(
  rawPoints: ScreenPoint[],
  epsilon: number = 9,
  maxVertices: number = 36
): ScreenPoint[] {
  if (!Array.isArray(rawPoints) || rawPoints.length < 3) {
    return rawPoints || [];
  }

  let currentEpsilon = epsilon;
  let simplified = rdpSimplify(rawPoints, currentEpsilon);

  // If still overly dense, gently raise epsilon until vertex count is clean
  let guard = 0;
  while (simplified.length > maxVertices && guard < 8) {
    currentEpsilon *= 1.35;
    simplified = rdpSimplify(rawPoints, currentEpsilon);
    guard++;
  }

  // Drop trailing vertex if it sits almost on top of the starting vertex
  if (simplified.length > 3) {
    const first = simplified[0];
    const last = simplified[simplified.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 12) {
      simplified = simplified.slice(0, -1);
    }
  }

  // Ensure at least 3 distinct vertices
  if (simplified.length < 3) {
    const mid = rawPoints[Math.floor(rawPoints.length / 2)];
    return [rawPoints[0], mid, rawPoints[rawPoints.length - 1]];
  }

  return simplified;
}

/**
 * Checks whether a freehand screen stroke spans enough area to form a real search boundary
 * (filtering out accidental single taps or micro-jitters).
 */
export function isValidFreehandStroke(points: ScreenPoint[], minSpanPx: number = 28): boolean {
  if (!Array.isArray(points) || points.length < 3) return false;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const { x, y } = points[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return maxX - minX >= minSpanPx || maxY - minY >= minSpanPx;
}

/**
 * Ray-casting point-in-polygon check for [longitude, latitude] coordinates.
 */
export function isPointInPolygon(
  point: [number, number],
  polygon: Array<[number, number]>
): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Computes axis-aligned bounding box of a polygon of LatLngPoint or [lng, lat] pairs.
 */
export function getPolygonBounds(
  coords: Array<LatLngPoint | [number, number]>
): GeoBounds | null {
  if (!Array.isArray(coords) || coords.length === 0) return null;
  let north = -Infinity;
  let south = Infinity;
  let east = -Infinity;
  let west = Infinity;

  for (let i = 0; i < coords.length; i++) {
    const item = coords[i];
    const lat = Array.isArray(item) ? item[1] : item.latitude;
    const lng = Array.isArray(item) ? item[0] : item.longitude;
    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) continue;
    if (lat > north) north = lat;
    if (lat < south) south = lat;
    if (lng > east) east = lng;
    if (lng < west) west = lng;
  }

  if (!isFinite(north) || !isFinite(south) || !isFinite(east) || !isFinite(west)) {
    return null;
  }
  return { north, south, east, west };
}

/**
 * Checks whether two geographic bounding boxes intersect.
 */
export function doBoundsIntersect(a: GeoBounds, b: GeoBounds): boolean {
  return !(a.east < b.west || a.west > b.east || a.north < b.south || a.south > b.north);
}

/**
 * Checks whether a geographic point lies inside the given bounding box
 * (with optional fractional padding so pins near the edge stay included).
 */
export function isPointInBounds(
  lat: number,
  lng: number,
  bounds: GeoBounds,
  paddingFraction: number = 0
): boolean {
  const latPad = (bounds.north - bounds.south) * paddingFraction;
  const lngPad = (bounds.east - bounds.west) * paddingFraction;
  return (
    lat >= bounds.south - latPad &&
    lat <= bounds.north + latPad &&
    lng >= bounds.west - lngPad &&
    lng <= bounds.east + lngPad
  );
}

/**
 * Formats a price cleanly for compact Zillow-style map pins using crisp uppercase K / L / Cr
 * notation (e.g. ₹1.4K, ₹2.4K, ₹28K, ₹95K, ₹1.4L, ₹2.4Cr).
 */
export function formatCompactPinPrice(price: number): string {
  if (price === undefined || price === null || Number.isNaN(price) || price <= 0) {
    return '₹--';
  }
  // INR Crores (>= 1,00,00,000)
  if (price >= 10000000) {
    const cr = price / 10000000;
    const str = cr >= 10 ? cr.toFixed(0) : parseFloat(cr.toFixed(1)).toString();
    return `₹${str}Cr`;
  }
  // INR Lakhs (>= 1,00,000)
  if (price >= 100000) {
    const l = price / 100000;
    const str = l >= 10 ? l.toFixed(0) : parseFloat(l.toFixed(1)).toString();
    return `₹${str}L`;
  }
  // Thousands (>= 1,000) — crisp uppercase K like 1.4K, 2.4K, 28K, 95K
  if (price >= 1000) {
    const k = price / 1000;
    const str = k >= 10 ? Math.round(k).toString() : parseFloat(k.toFixed(1)).toString();
    return `₹${str}K`;
  }
  return `₹${Math.round(price).toLocaleString('en-IN')}`;
}
