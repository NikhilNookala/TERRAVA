"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Award, Zap, Shield, Star, Target, Flame } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { createClient } from "@/lib/supabase/client";
import { xpForLevel } from "@/lib/utils";

interface VaultBadge {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  earned: boolean;
}

export default function VaultPage() {
  const { user, profile } = useAuth();
  const supabase = createClient();
  const [stats, setStats] = useState({
    totalRuns: 0,
    totalDistance: 0,
    totalCells: 0,
    cellsStolen: 0,
    competitionsEntered: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchVault = async () => {
      const [
        { count: runCount },
        { data: runs },
        { count: cellCount },
        { count: stolenCount },
        { count: compCount },
      ] = await Promise.all([
        supabase
          .from("runs")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("runs")
          .select("distance_km")
          .eq("user_id", user.id),
        supabase
          .from("cells")
          .select("*", { count: "exact", head: true })
          .eq("owner_id", user.id),
        supabase
          .from("activity")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("type", "cell_stolen"),
        supabase
          .from("competition_entries")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id),
      ]);

      const totalDistance = (runs || []).reduce(
        (sum: number, r: { distance_km: number }) => sum + Number(r.distance_km),
        0
      );

      setStats({
        totalRuns: runCount || 0,
        totalDistance: Math.round(totalDistance * 100) / 100,
        totalCells: cellCount || 0,
        cellsStolen: stolenCount || 0,
        competitionsEntered: compCount || 0,
      });
      setLoading(false);
    };

    fetchVault();
  }, [user, supabase]);

  const badges: VaultBadge[] = [
    {
      id: "first_run",
      name: "First Steps",
      description: "Complete your first run",
      icon: <Star className="h-6 w-6" />,
      earned: stats.totalRuns >= 1,
    },
    {
      id: "5k_runner",
      name: "5K Runner",
      description: "Run 5km in total",
      icon: <Target className="h-6 w-6" />,
      earned: stats.totalDistance >= 5,
    },
    {
      id: "territory_lord",
      name: "Territory Lord",
      description: "Own 10 cells",
      icon: <Shield className="h-6 w-6" />,
      earned: stats.totalCells >= 10,
    },
    {
      id: "cell_thief",
      name: "Cell Thief",
      description: "Steal a cell from another runner",
      icon: <Zap className="h-6 w-6" />,
      earned: stats.cellsStolen >= 1,
    },
    {
      id: "marathon",
      name: "Marathon Total",
      description: "Run 42.2km in total",
      icon: <Flame className="h-6 w-6" />,
      earned: stats.totalDistance >= 42.2,
    },
    {
      id: "competitor",
      name: "Competitor",
      description: "Enter a competition",
      icon: <Award className="h-6 w-6" />,
      earned: stats.competitionsEntered >= 1,
    },
  ];

  const xpRequired = xpForLevel(profile?.level || 1);
  const xpProgress = profile
    ? ((profile.xp % xpRequired) / xpRequired) * 100
    : 0;
  const earnedCount = badges.filter((b) => b.earned).length;

  if (loading) {
    return (
      <div className="px-4 pt-4 space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="px-4 pt-4 space-y-4">
      <h1 className="text-xl font-bold">Vault</h1>

      {/* Level Card */}
      <Card className="border-terra-green/30">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-4xl font-black text-terra-green">
                {profile?.level || 1}
              </p>
              <p className="text-sm text-muted-foreground">Level</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">{profile?.xp || 0}</p>
              <p className="text-sm text-muted-foreground">Total XP</p>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{profile?.xp ? profile.xp % xpRequired : 0} XP</span>
              <span>{xpRequired} XP needed</span>
            </div>
            <Progress value={xpProgress} className="h-3" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <p className="font-mono text-muted-foreground">10/km</p>
              <p className="text-muted-foreground">Distance</p>
            </div>
            <div>
              <p className="font-mono text-muted-foreground">2/cell</p>
              <p className="text-muted-foreground">Capture</p>
            </div>
            <div>
              <p className="font-mono text-muted-foreground">5/steal</p>
              <p className="text-muted-foreground">Steal</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Badges */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Badges
          </h2>
          <Badge variant="secondary">
            {earnedCount}/{badges.length}
          </Badge>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {badges.map((badge, i) => (
            <motion.div
              key={badge.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card
                className={
                  badge.earned
                    ? "border-terra-green/30 bg-terra-green/5"
                    : "opacity-40"
                }
              >
                <CardContent className="p-3 text-center">
                  <div
                    className={`mx-auto mb-2 ${
                      badge.earned ? "text-terra-green" : "text-muted-foreground"
                    }`}
                  >
                    {badge.icon}
                  </div>
                  <p className="text-xs font-semibold">{badge.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {badge.description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Stats Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Stats Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Distance</span>
            <span className="font-mono">{stats.totalDistance} km</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Total Runs</span>
            <span className="font-mono">{stats.totalRuns}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Cells Owned</span>
            <span className="font-mono">{stats.totalCells}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Cells Stolen</span>
            <span className="font-mono">{stats.cellsStolen}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Competitions</span>
            <span className="font-mono">{stats.competitionsEntered}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
