/**
 * Background map. OpenStreetMap's own tile server is free for light use, with visible credit and
 * no guarantee. If the site gets busy, change these two lines to a hosted tile provider.
 */
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_CREDIT =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';

/** GeoNames asks for credit (CC BY 4.0). Wikipedia filled the towns GeoNames does not list. */
export const LOCATION_CREDIT =
  '<a href="https://www.geonames.org/">GeoNames</a>, <a href="https://en.wikipedia.org/">Wikipedia</a>';
