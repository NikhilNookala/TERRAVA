"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, Square, MapPin, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TerritoryMap } from "@/components/map/territory-map";
import { useAuth } from "@/hooks/use-auth";
import { useGeolocation } from "@/hooks/use-geolocation";
import { pathDistance, generateSimulatedPath } from "@/lib/geo";
import { getCityByName, INDIA_CITIES } from "@/lib/geo/cities";
import { formatDuration, formatPace, formatDistance } from "@/lib/utils";
import type { LatLng } from "@/types";

type RunState = "idle" | "running" | "paused";

export default function PlayPage() {
  const { user, profile } = useAuth();
  const geo = useGeolocation();

  const [runState, setRunState] = useState<RunState>("idle");
  const [runId, setRunId] = useState<string>("");
  const [path, setPath] = useState<LatLng[]>([]);
  const [duration, setDuration] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [showSimDialog, setShowSimDialog] = useState(false);
  const [simCity, setSimCity] = useState("Bengaluru");
  const [simDistance, setSimDistance] = useState("2");
  const [saving, setSaving] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [summary, setSummary] = useState<{
    distance: number;
    duration: number;
    pace: number;
    cellsCaptured: number;
    cellsStolen: number;
    xpGained: number;
  } | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Timer
  useEffect(() => {
    if (runState === "running") {
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [runState]);

  // Update path from GPS
  useEffect(() => {
    if (runState === "running" && geo.position) {
      setPath((prev) => {
        const last = prev[prev.length - 1];
        if (
          last &&
          Math.abs(last.lat - geo.position!.lat) < 0.000001 &&
          Math.abs(last.lng - geo.position!.lng) < 0.000001
        ) {
          return prev;
        }
        return [...prev, geo.position!];
      });
    }
  }, [runState, geo.position]);

  const distance = pathDistance(path);
  const pace = duration > 0 && distance > 0 ? duration / distance : 0;

  const handleStart = useCallback(() => {
    const hasGeo = "geolocation" in navigator;
    if (!hasGeo) {
      setShowSimDialog(true);
      return;
    }

    setRunId(uuidv4());
    setPath([]);
    setDuration(0);
    setStartTime(Date.now());
    setRunState("running");
    geo.startWatching();
  }, [geo]);

  const handlePause = () => {
    setRunState("paused");
    geo.stopWatching();
  };

  const handleResume = () => {
    setRunState("running");
    geo.startWatching();
  };

  const handleStop = async () => {
    setRunState("idle");
    geo.stopWatching();

    if (path.length < 2) return;

    setSaving(true);
    try {
      const res = await fetch("/api/run/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          run_id: runId,
          path,
          started_at: startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
          ended_at: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSummary({
          distance: data.distance_km,
          duration: data.duration_sec,
          pace: data.avg_pace_sec_per_km,
          cellsCaptured: data.cells_captured || 0,
          cellsStolen: data.cells_stolen || 0,
          xpGained: data.xp_gained || 0,
        });
        setShowSummary(true);
      }
    } catch (e) {
      console.error("Failed to save run:", e);
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateRun = async () => {
    setShowSimDialog(false);
    const city = getCityByName(simCity);
    if (!city) return;

    const dist = parseFloat(simDistance) || 2;
    const simulatedPath = generateSimulatedPath(city.center.lat, city.center.lng, dist);
    const newRunId = uuidv4();

    setSaving(true);
    try {
      const startedAt = new Date(simulatedPath[0].timestamp || Date.now());
      const endedAt = new Date(
        simulatedPath[simulatedPath.length - 1].timestamp || Date.now()
      );

      const res = await fetch("/api/run/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          run_id: newRunId,
          path: simulatedPath,
          started_at: startedAt.toISOString(),
          ended_at: endedAt.toISOString(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setPath(simulatedPath);
        setSummary({
          distance: data.distance_km,
          duration: data.duration_sec,
          pace: data.avg_pace_sec_per_km,
          cellsCaptured: data.cells_captured || 0,
          cellsStolen: data.cells_stolen || 0,
          xpGained: data.xp_gained || 0,
        });
        setShowSummary(true);
      }
    } catch (e) {
      console.error("Simulation failed:", e);
    } finally {
      setSaving(false);
    }
  };

  const mapCenter = geo.position || (
    profile?.home_city
      ? getCityByName(profile.home_city)?.center
      : undefined
  ) || { lat: 12.9716, lng: 77.5946 };

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tighter">
          <span className="text-terra-green">TERRA</span>VA
        </h1>
        <div className="flex gap-2">
          {geo.error && (
            <Badge variant="outline" className="text-terra-orange text-xs">
              GPS unavailable
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSimDialog(true)}
          >
            <Zap className="h-3 w-3 mr-1" />
            Simulate
          </Button>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative mx-4 rounded-lg overflow-hidden">
        <TerritoryMap
          center={mapCenter}
          zoom={runState !== "idle" ? 16 : 14}
          runPath={path}
          currentPosition={runState !== "idle" ? geo.position : null}
          userId={user?.id}
          showCells={true}
        />
      </div>

      {/* Stats bar */}
      <AnimatePresence>
        {runState !== "idle" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="px-4 pt-3"
          >
            <Card className="bg-card/90 backdrop-blur">
              <CardContent className="p-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-terra-green">
                      {formatDistance(distance)}
                    </p>
                    <p className="text-xs text-muted-foreground">km</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{formatDuration(duration)}</p>
                    <p className="text-xs text-muted-foreground">duration</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-terra-blue">
                      {formatPace(pace)}
                    </p>
                    <p className="text-xs text-muted-foreground">min/km</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls */}
      <div className="px-4 py-4 flex items-center justify-center gap-4">
        {runState === "idle" && (
          <motion.div whileTap={{ scale: 0.95 }}>
            <Button
              variant="terra"
              size="lg"
              className="h-16 w-16 rounded-full text-lg"
              onClick={handleStart}
              disabled={saving}
            >
              <Play className="h-6 w-6" />
            </Button>
          </motion.div>
        )}
        {runState === "running" && (
          <>
            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                variant="outline"
                size="lg"
                className="h-14 w-14 rounded-full"
                onClick={handlePause}
              >
                <Pause className="h-5 w-5" />
              </Button>
            </motion.div>
            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                variant="destructive"
                size="lg"
                className="h-14 w-14 rounded-full"
                onClick={handleStop}
              >
                <Square className="h-5 w-5" />
              </Button>
            </motion.div>
          </>
        )}
        {runState === "paused" && (
          <>
            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                variant="terra"
                size="lg"
                className="h-14 w-14 rounded-full"
                onClick={handleResume}
              >
                <Play className="h-5 w-5" />
              </Button>
            </motion.div>
            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                variant="destructive"
                size="lg"
                className="h-14 w-14 rounded-full"
                onClick={handleStop}
              >
                <Square className="h-5 w-5" />
              </Button>
            </motion.div>
          </>
        )}
      </div>

      {/* Simulate Dialog */}
      <Dialog open={showSimDialog} onOpenChange={setShowSimDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Simulate Run</DialogTitle>
            <DialogDescription>
              No GPS? Simulate a run near a city to test territory capture.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">City</label>
              <Select value={simCity} onValueChange={setSimCity}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INDIA_CITIES.map((c) => (
                    <SelectItem key={c.name} value={c.name}>
                      <span className="flex items-center gap-2">
                        <MapPin className="h-3 w-3" />
                        {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Distance (km)</label>
              <Select value={simDistance} onValueChange={setSimDistance}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 km</SelectItem>
                  <SelectItem value="2">2 km</SelectItem>
                  <SelectItem value="3">3 km</SelectItem>
                  <SelectItem value="5">5 km</SelectItem>
                  <SelectItem value="10">10 km</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="terra" className="w-full" onClick={handleSimulateRun}>
              <Zap className="h-4 w-4 mr-2" />
              Start Simulated Run
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Summary Dialog */}
      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-center text-xl">Run Complete!</DialogTitle>
          </DialogHeader>
          {summary && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-3xl font-bold text-terra-green">
                    {formatDistance(summary.distance)}
                  </p>
                  <p className="text-xs text-muted-foreground">km</p>
                </div>
                <div>
                  <p className="text-3xl font-bold">
                    {formatDuration(summary.duration)}
                  </p>
                  <p className="text-xs text-muted-foreground">duration</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-terra-blue">
                    {formatPace(summary.pace)}
                  </p>
                  <p className="text-xs text-muted-foreground">pace</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center px-2">
                  <span className="text-muted-foreground">Cells captured</span>
                  <Badge variant="terra">{summary.cellsCaptured}</Badge>
                </div>
                <div className="flex justify-between items-center px-2">
                  <span className="text-muted-foreground">Cells stolen</span>
                  <Badge variant="destructive">{summary.cellsStolen}</Badge>
                </div>
                <div className="flex justify-between items-center px-2">
                  <span className="text-muted-foreground">XP gained</span>
                  <Badge className="bg-terra-purple text-white">+{summary.xpGained} XP</Badge>
                </div>
              </div>

              <Button
                variant="terra"
                className="w-full"
                onClick={() => {
                  setShowSummary(false);
                  setPath([]);
                }}
              >
                Done
              </Button>
            </motion.div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
