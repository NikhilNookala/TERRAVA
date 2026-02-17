"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { LatLng } from "@/types";

interface GeoState {
  position: LatLng | null;
  error: string | null;
  watching: boolean;
}

export function useGeolocation() {
  const [state, setState] = useState<GeoState>({
    position: null,
    error: null,
    watching: false,
  });
  const watchIdRef = useRef<number | null>(null);
  const pathRef = useRef<LatLng[]>([]);

  const startWatching = useCallback(() => {
    if (!navigator.geolocation) {
      setState((s) => ({ ...s, error: "Geolocation is not supported" }));
      return;
    }

    pathRef.current = [];

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const point: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          timestamp: pos.timestamp,
        };
        pathRef.current.push(point);
        setState({ position: point, error: null, watching: true });
      },
      (err) => {
        setState((s) => ({ ...s, error: err.message }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 2000,
      }
    );

    setState((s) => ({ ...s, watching: true }));
  }, []);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setState((s) => ({ ...s, watching: false }));
  }, []);

  const getPath = useCallback(() => {
    return [...pathRef.current];
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return { ...state, startWatching, stopWatching, getPath };
}
