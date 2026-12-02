/**
 * Bounded in-memory handoff cache so tapping a property card from Explore,
 * Saved, or Map Carousel paints Property Details instantaneously on Frame 1
 * and expands smoothly from the tapped card's exact screen coordinates.
 */

export interface PropertyTransitionOrigin {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: number;
}

const MAX_ENTRIES = 40;
const previewCache = new Map<string, Record<string, any>>();
const originCache = new Map<string, PropertyTransitionOrigin>();

export function primePropertyPreview(
  property: Record<string, any> | null | undefined,
  origin?: PropertyTransitionOrigin | null
): void {
  if (!property || !property.id) return;
  const key = String(property.id);

  if (previewCache.has(key)) {
    previewCache.delete(key);
  }
  previewCache.set(key, { ...property });
  if (previewCache.size > MAX_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) {
      previewCache.delete(oldestKey);
    }
  }

  if (originCache.has(key)) {
    originCache.delete(key);
  }
  if (origin && origin.width > 0 && origin.height > 0) {
    originCache.set(key, { ...origin });
    if (originCache.size > MAX_ENTRIES) {
      const oldestOriginKey = originCache.keys().next().value;
      if (oldestOriginKey !== undefined) {
        originCache.delete(oldestOriginKey);
      }
    }
  }
}

export function getPropertyPreview(id?: string | null): Record<string, any> | undefined {
  if (!id) return undefined;
  return previewCache.get(String(id));
}

export function getPropertyTransitionOrigin(id?: string | null): PropertyTransitionOrigin | undefined {
  if (!id) return undefined;
  return originCache.get(String(id));
}

export function clearPropertyTransitionOrigin(id?: string | null): void {
  if (!id) return;
  originCache.delete(String(id));
}
