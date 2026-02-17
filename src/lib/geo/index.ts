import { LAT_STEP, LNG_STEP, CELL_ID_PREFIX } from "./constants";
import type { LatLng, BBox } from "@/types";

/**
 * Haversine formula to calculate the distance (in km)
 * between two lat/lng points on Earth.
 */
export function haversineDistance(a: LatLng, b: LatLng): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculate total distance of a polyline path in km.
 */
export function pathDistance(path: LatLng[]): number {
  let dist = 0;
  for (let i = 1; i < path.length; i++) {
    dist += haversineDistance(path[i - 1], path[i]);
  }
  return dist;
}

/**
 * Convert a lat/lng point to a deterministic cell_id.
 */
export function latLngToCellId(lat: number, lng: number): string {
  const latIdx = Math.floor(lat / LAT_STEP);
  const lngIdx = Math.floor(lng / LNG_STEP);
  return `${CELL_ID_PREFIX}${latIdx}_${lngIdx}`;
}

/**
 * Parse a cell_id to get latIdx and lngIdx.
 */
export function parseCellId(cellId: string): { latIdx: number; lngIdx: number } {
  const parts = cellId.replace(CELL_ID_PREFIX, "").split("_");
  return { latIdx: parseInt(parts[0], 10), lngIdx: parseInt(parts[1], 10) };
}

/**
 * Convert a cell_id to a GeoJSON polygon (4 corners + closing point).
 * Returns coordinates as [lng, lat] pairs (GeoJSON standard).
 */
export function cellIdToPolygon(cellId: string): [number, number][] {
  const { latIdx, lngIdx } = parseCellId(cellId);
  const south = latIdx * LAT_STEP;
  const west = lngIdx * LNG_STEP;
  const north = south + LAT_STEP;
  const east = west + LNG_STEP;
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south], // close ring
  ];
}

/**
 * Get all cell_ids within a bounding box.
 */
export function cellsInBBox(bbox: BBox): string[] {
  const cells: string[] = [];
  const minLatIdx = Math.floor(bbox.south / LAT_STEP);
  const maxLatIdx = Math.floor(bbox.north / LAT_STEP);
  const minLngIdx = Math.floor(bbox.west / LNG_STEP);
  const maxLngIdx = Math.floor(bbox.east / LNG_STEP);

  // Limit to prevent too many cells
  const latRange = maxLatIdx - minLatIdx;
  const lngRange = maxLngIdx - minLngIdx;
  if (latRange * lngRange > 10000) {
    return []; // Too many cells, zoom in
  }

  for (let lat = minLatIdx; lat <= maxLatIdx; lat++) {
    for (let lng = minLngIdx; lng <= maxLngIdx; lng++) {
      cells.push(`${CELL_ID_PREFIX}${lat}_${lng}`);
    }
  }
  return cells;
}

/**
 * Get unique cell_ids touched by a path.
 */
export function cellsTouchedByPath(path: LatLng[]): string[] {
  const cellSet = new Set<string>();
  for (const point of path) {
    cellSet.add(latLngToCellId(point.lat, point.lng));
  }
  // Also interpolate between consecutive points to avoid gaps
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dist = haversineDistance(a, b);
    // Interpolate every ~50 meters
    const steps = Math.ceil((dist * 1000) / 50);
    for (let s = 0; s <= steps; s++) {
      const t = s / Math.max(steps, 1);
      const lat = a.lat + (b.lat - a.lat) * t;
      const lng = a.lng + (b.lng - a.lng) * t;
      cellSet.add(latLngToCellId(lat, lng));
    }
  }
  return Array.from(cellSet);
}

/**
 * Generate a simulated running loop path near a given center point.
 * Creates a roughly rectangular loop ~1-2km around the center.
 */
export function generateSimulatedPath(
  centerLat: number,
  centerLng: number,
  distanceKm: number = 2
): LatLng[] {
  const path: LatLng[] = [];
  const now = Date.now();
  const paceMs = 360000; // 6 min/km in ms

  // Create an oval loop
  const radiusLat = (distanceKm / 4) * 0.009; // rough deg
  const radiusLng = (distanceKm / 4) * 0.011;
  const points = Math.max(40, Math.floor(distanceKm * 20));

  for (let i = 0; i <= points; i++) {
    const angle = (2 * Math.PI * i) / points;
    // Add slight randomness for realism
    const jitterLat = (Math.random() - 0.5) * 0.0001;
    const jitterLng = (Math.random() - 0.5) * 0.0001;
    const lat = centerLat + radiusLat * Math.sin(angle) + jitterLat;
    const lng = centerLng + radiusLng * Math.cos(angle) + jitterLng;
    const timestamp = now + (i / points) * distanceKm * paceMs;
    path.push({ lat, lng, timestamp });
  }

  return path;
}
