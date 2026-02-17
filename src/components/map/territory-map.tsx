"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { cellIdToPolygon } from "@/lib/geo";
import type { Cell, LatLng } from "@/types";
import { Skeleton } from "@/components/ui/skeleton";

interface TerritoryMapProps {
  center?: LatLng;
  zoom?: number;
  runPath?: LatLng[];
  currentPosition?: LatLng | null;
  showCells?: boolean;
  onCellClick?: (cell: Cell) => void;
  className?: string;
  userId?: string;
}

export function TerritoryMap({
  center = { lat: 12.9716, lng: 77.5946 },
  zoom = 14,
  runPath,
  currentPosition,
  showCells = true,
  onCellClick,
  className = "w-full h-full",
  userId,
}: TerritoryMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [cells, setCells] = useState<Cell[]>([]);

  const fetchCells = useCallback(async (bounds: mapboxgl.LngLatBounds) => {
    try {
      const bbox = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
      const res = await fetch(`/api/cells?bbox=${bbox}`);
      if (res.ok) {
        const data = await res.json();
        setCells(data.cells || []);
      }
    } catch {
      // Silently fail on cell fetch
    }
  }, []);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (!token) return;

    mapboxgl.accessToken = token;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [center.lng, center.lat],
      zoom,
      attributionControl: false,
    });

    map.current.on("load", () => {
      setLoaded(true);

      // Add cells source
      map.current!.addSource("cells", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.current!.addLayer({
        id: "cells-fill",
        type: "fill",
        source: "cells",
        paint: {
          "fill-color": ["get", "color"],
          "fill-opacity": 0.4,
        },
      });

      map.current!.addLayer({
        id: "cells-outline",
        type: "line",
        source: "cells",
        paint: {
          "line-color": ["get", "color"],
          "line-width": 0.5,
          "line-opacity": 0.6,
        },
      });

      // Add run path source
      map.current!.addSource("run-path", {
        type: "geojson",
        data: { type: "Feature", geometry: { type: "LineString", coordinates: [] }, properties: {} },
      });

      map.current!.addLayer({
        id: "run-path-line",
        type: "line",
        source: "run-path",
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": "#00FF87",
          "line-width": 4,
          "line-opacity": 0.9,
        },
      });

      // Click handler for cells
      map.current!.on("click", "cells-fill", (e) => {
        if (e.features && e.features[0] && onCellClick) {
          const props = e.features[0].properties;
          if (props) {
            onCellClick({
              cell_id: props.cell_id,
              owner_id: props.owner_id || null,
              owned_since: props.owned_since || null,
              updated_at: props.updated_at,
              polygon: [],
            });
          }
        }
      });

      map.current!.on("mouseenter", "cells-fill", () => {
        if (map.current) map.current.getCanvas().style.cursor = "pointer";
      });
      map.current!.on("mouseleave", "cells-fill", () => {
        if (map.current) map.current.getCanvas().style.cursor = "";
      });

      // Fetch cells on initial load
      if (showCells && map.current) {
        const bounds = map.current.getBounds();
        if (bounds) fetchCells(bounds);
      }
    });

    // Fetch cells on map move
    map.current.on("moveend", () => {
      if (showCells && map.current && map.current.getZoom() >= 13) {
        const bounds = map.current.getBounds();
        if (bounds) fetchCells(bounds);
      }
    });

    return () => {
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update cells on map
  useEffect(() => {
    if (!map.current || !loaded) return;

    const source = map.current.getSource("cells") as mapboxgl.GeoJSONSource;
    if (!source) return;

    const features = cells.map((cell) => {
      const polygon = cellIdToPolygon(cell.cell_id);
      const isMine = cell.owner_id === userId;
      return {
        type: "Feature" as const,
        geometry: {
          type: "Polygon" as const,
          coordinates: [polygon],
        },
        properties: {
          cell_id: cell.cell_id,
          owner_id: cell.owner_id || "",
          owned_since: cell.owned_since || "",
          updated_at: cell.updated_at,
          color: cell.owner_id
            ? isMine
              ? "#00FF87"
              : "#FF3366"
            : "#333333",
        },
      };
    });

    source.setData({ type: "FeatureCollection", features });
  }, [cells, loaded, userId]);

  // Update run path
  useEffect(() => {
    if (!map.current || !loaded || !runPath) return;

    const source = map.current.getSource("run-path") as mapboxgl.GeoJSONSource;
    if (!source) return;

    const coordinates = runPath.map((p) => [p.lng, p.lat]);
    source.setData({
      type: "Feature",
      geometry: { type: "LineString", coordinates },
      properties: {},
    });
  }, [runPath, loaded]);

  // Update current position marker
  useEffect(() => {
    if (!map.current || !loaded || !currentPosition) return;

    if (!markerRef.current) {
      const el = document.createElement("div");
      el.className = "w-4 h-4 bg-terra-green rounded-full border-2 border-white shadow-lg";
      el.style.width = "16px";
      el.style.height = "16px";
      el.style.backgroundColor = "#00FF87";
      el.style.borderRadius = "50%";
      el.style.border = "2px solid white";
      el.style.boxShadow = "0 0 10px rgba(0,255,135,0.5)";
      markerRef.current = new mapboxgl.Marker(el)
        .setLngLat([currentPosition.lng, currentPosition.lat])
        .addTo(map.current);
    } else {
      markerRef.current.setLngLat([currentPosition.lng, currentPosition.lat]);
    }

    map.current.easeTo({
      center: [currentPosition.lng, currentPosition.lat],
      duration: 500,
    });
  }, [currentPosition, loaded]);

  if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) {
    return (
      <div className={`${className} flex items-center justify-center bg-card rounded-lg`}>
        <p className="text-muted-foreground text-sm text-center p-4">
          Set NEXT_PUBLIC_MAPBOX_TOKEN in .env.local to enable the map
        </p>
      </div>
    );
  }

  return (
    <div className={`${className} relative`}>
      {!loaded && (
        <div className="absolute inset-0 z-10">
          <Skeleton className="w-full h-full rounded-lg" />
        </div>
      )}
      <div ref={mapContainer} className="w-full h-full rounded-lg" />
    </div>
  );
}
