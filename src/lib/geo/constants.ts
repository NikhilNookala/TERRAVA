/**
 * TERRAVA Grid System
 *
 * We use a deterministic lat/lng grid to create ~100m x 100m cells.
 *
 * At the equator: 1 degree latitude  ~= 111,320 meters
 * At ~15°N (India avg): 1 degree longitude ~= 107,550 meters
 *
 * For ~100m cells:
 * - Latitude step:  100 / 111320 ~= 0.000898
 * - Longitude step: 100 / 107550 ~= 0.000930
 *
 * We round to: LAT_STEP = 0.0009, LNG_STEP = 0.0009
 * This gives approximately 100m x ~97-100m cells across India.
 */

export const LAT_STEP = 0.0009;
export const LNG_STEP = 0.0009;

/**
 * Convert a cell_id back to its base lat/lng
 * cell_id format: "cell_{latIdx}_{lngIdx}"
 * where latIdx = floor(lat / LAT_STEP), lngIdx = floor(lng / LNG_STEP)
 */
export const CELL_ID_PREFIX = "cell_";
