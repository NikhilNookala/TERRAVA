import type { BBox } from "@/types";

interface CityData {
  name: string;
  center: { lat: number; lng: number };
  bbox: BBox;
}

export const INDIA_CITIES: CityData[] = [
  {
    name: "Bengaluru",
    center: { lat: 12.9716, lng: 77.5946 },
    bbox: { south: 12.85, west: 77.45, north: 13.15, east: 77.78 },
  },
  {
    name: "Hyderabad",
    center: { lat: 17.385, lng: 78.4867 },
    bbox: { south: 17.28, west: 78.35, north: 17.52, east: 78.62 },
  },
  {
    name: "Mumbai",
    center: { lat: 19.076, lng: 72.8777 },
    bbox: { south: 18.89, west: 72.77, north: 19.27, east: 72.99 },
  },
  {
    name: "Delhi",
    center: { lat: 28.6139, lng: 77.209 },
    bbox: { south: 28.4, west: 76.95, north: 28.85, east: 77.35 },
  },
  {
    name: "Chennai",
    center: { lat: 13.0827, lng: 80.2707 },
    bbox: { south: 12.9, west: 80.12, north: 13.23, east: 80.33 },
  },
  {
    name: "Kolkata",
    center: { lat: 22.5726, lng: 88.3639 },
    bbox: { south: 22.45, west: 88.25, north: 22.65, east: 88.48 },
  },
  {
    name: "Pune",
    center: { lat: 18.5204, lng: 73.8567 },
    bbox: { south: 18.4, west: 73.73, north: 18.63, east: 73.99 },
  },
  {
    name: "Ahmedabad",
    center: { lat: 23.0225, lng: 72.5714 },
    bbox: { south: 22.92, west: 72.47, north: 23.12, east: 72.68 },
  },
  {
    name: "Jaipur",
    center: { lat: 26.9124, lng: 75.7873 },
    bbox: { south: 26.8, west: 75.68, north: 27.02, east: 75.9 },
  },
  {
    name: "Lucknow",
    center: { lat: 26.8467, lng: 80.9462 },
    bbox: { south: 26.75, west: 80.85, north: 26.95, east: 81.05 },
  },
  {
    name: "Chandigarh",
    center: { lat: 30.7333, lng: 76.7794 },
    bbox: { south: 30.67, west: 76.71, north: 30.8, east: 76.85 },
  },
  {
    name: "Kochi",
    center: { lat: 9.9312, lng: 76.2673 },
    bbox: { south: 9.85, west: 76.18, north: 10.02, east: 76.38 },
  },
  {
    name: "Goa",
    center: { lat: 15.4909, lng: 73.8278 },
    bbox: { south: 15.35, west: 73.7, north: 15.65, east: 73.96 },
  },
  {
    name: "Indore",
    center: { lat: 22.7196, lng: 75.8577 },
    bbox: { south: 22.62, west: 75.76, north: 22.82, east: 75.96 },
  },
  {
    name: "Coimbatore",
    center: { lat: 11.0168, lng: 76.9558 },
    bbox: { south: 10.92, west: 76.86, north: 11.12, east: 77.06 },
  },
];

export function getCityByName(name: string): CityData | undefined {
  return INDIA_CITIES.find((c) => c.name === name);
}

export function getCityNames(): string[] {
  return INDIA_CITIES.map((c) => c.name);
}
