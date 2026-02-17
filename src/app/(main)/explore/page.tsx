"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Info, X } from "lucide-react";
import { TerritoryMap } from "@/components/map/territory-map";
import { useAuth } from "@/hooks/use-auth";
import { getCityByName } from "@/lib/geo/cities";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Cell } from "@/types";

export default function ExplorePage() {
  const { user, profile } = useAuth();
  const [selectedCell, setSelectedCell] = useState<Cell | null>(null);

  const city = profile?.home_city
    ? getCityByName(profile.home_city)
    : null;

  const center = city?.center || { lat: 12.9716, lng: 77.5946 };

  return (
    <div className="flex flex-col h-screen">
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <h1 className="text-xl font-bold">Territory Map</h1>
        <Badge variant="terra" className="text-xs">
          {profile?.home_city || "Bengaluru"}
        </Badge>
      </div>

      <div className="flex-1 relative mx-4 rounded-lg overflow-hidden mb-4">
        <TerritoryMap
          center={center}
          zoom={14}
          showCells={true}
          userId={user?.id}
          onCellClick={(cell) => setSelectedCell(cell)}
        />

        {/* Cell Info Overlay */}
        {selectedCell && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-4 left-4 right-4"
          >
            <Card className="bg-card/95 backdrop-blur">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-mono">
                        {selectedCell.cell_id}
                      </span>
                    </div>
                    <p className="text-sm">
                      {selectedCell.owner_id
                        ? selectedCell.owner_id === user?.id
                          ? "You own this cell"
                          : "Owned by another runner"
                        : "Unclaimed territory"}
                    </p>
                    {selectedCell.owned_since && (
                      <p className="text-xs text-muted-foreground">
                        Since {new Date(selectedCell.owned_since).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => setSelectedCell(null)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex gap-2">
                  <Badge
                    variant={
                      selectedCell.owner_id
                        ? selectedCell.owner_id === user?.id
                          ? "terra"
                          : "destructive"
                        : "secondary"
                    }
                  >
                    {selectedCell.owner_id
                      ? selectedCell.owner_id === user?.id
                        ? "Yours"
                        : "Contested"
                      : "Unclaimed"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>

      {/* City battle stats */}
      <div className="px-4 pb-4">
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-2">
              {profile?.home_city || "City"} Battle
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-terra-green/10 rounded-lg p-2">
                <p className="font-mono text-terra-green text-lg">--</p>
                <p className="text-muted-foreground">Your Cells</p>
              </div>
              <div className="bg-terra-red/10 rounded-lg p-2">
                <p className="font-mono text-terra-red text-lg">--</p>
                <p className="text-muted-foreground">Others</p>
              </div>
              <div className="bg-terra-blue/10 rounded-lg p-2">
                <p className="font-mono text-terra-blue text-lg">--</p>
                <p className="text-muted-foreground">Unclaimed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
