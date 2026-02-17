"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Trophy, Medal, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { getCityNames } from "@/lib/geo/cities";
import type { LeaderboardEntry } from "@/types";

export default function LeaderboardPage() {
  const { profile } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [metric, setMetric] = useState("territory");
  const [scope, setScope] = useState("global");
  const [city, setCity] = useState(profile?.home_city || "Bengaluru");
  const [loading, setLoading] = useState(true);

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ metric, scope });
      if (scope === "city") params.set("city", city);
      const res = await fetch(`/api/leaderboard?${params}`);
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
      }
    } catch {
      // ignore
    }
    setLoading(false);
  }, [metric, scope, city]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const rankColor = (rank: number) => {
    if (rank === 1) return "text-yellow-400";
    if (rank === 2) return "text-gray-300";
    if (rank === 3) return "text-amber-600";
    return "text-muted-foreground";
  };

  const metricSuffix = (value: number) => {
    if (metric === "distance") return `${value} km`;
    if (metric === "territory") return `${value} cells`;
    return `${value} runs`;
  };

  return (
    <div className="px-4 pt-4 space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/compete">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold">Leaderboard</h1>
      </div>

      <Tabs value={metric} onValueChange={setMetric}>
        <TabsList className="w-full">
          <TabsTrigger value="territory" className="flex-1">Territory</TabsTrigger>
          <TabsTrigger value="distance" className="flex-1">Distance</TabsTrigger>
          <TabsTrigger value="runs" className="flex-1">Runs</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex gap-2">
        <Select value={scope} onValueChange={setScope}>
          <SelectTrigger className="w-28 h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="global">Global</SelectItem>
            <SelectItem value="city">City</SelectItem>
          </SelectContent>
        </Select>
        {scope === "city" && (
          <Select value={city} onValueChange={setCity}>
            <SelectTrigger className="flex-1 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {getCityNames().map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-3">
              <Skeleton className="h-6 w-6" />
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground">
            <Trophy className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No runners yet. Be the first!</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Top 3 Podium */}
          {entries.length >= 3 && (
            <div className="flex items-end justify-center gap-3 py-4">
              {[entries[1], entries[0], entries[2]].map((entry, i) => {
                const podiumHeight = i === 1 ? "h-24" : i === 0 ? "h-16" : "h-12";
                const rank = i === 1 ? 1 : i === 0 ? 2 : 3;
                return (
                  <motion.div
                    key={entry.user_id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex flex-col items-center"
                  >
                    <Avatar className="h-10 w-10 mb-2">
                      <AvatarImage src={entry.avatar_url || ""} />
                      <AvatarFallback className="text-xs">
                        {entry.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <p className="text-xs font-medium truncate max-w-[80px]">{entry.name}</p>
                    <p className="text-xs text-terra-green font-mono">{metricSuffix(entry.value)}</p>
                    <div
                      className={`${podiumHeight} w-20 mt-2 rounded-t-lg flex items-center justify-center ${
                        rank === 1
                          ? "bg-yellow-400/20"
                          : rank === 2
                          ? "bg-gray-300/20"
                          : "bg-amber-600/20"
                      }`}
                    >
                      <span className={`text-2xl font-black ${rankColor(rank)}`}>
                        {rank}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Full List */}
          <div className="space-y-1">
            {entries.map((entry, i) => (
              <motion.div
                key={entry.user_id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-card/50 transition-colors"
              >
                <span
                  className={`text-sm font-bold w-8 text-center ${rankColor(entry.rank)}`}
                >
                  {entry.rank <= 3 ? (
                    <Medal className="h-5 w-5 mx-auto" />
                  ) : (
                    entry.rank
                  )}
                </span>
                <Avatar className="h-9 w-9">
                  <AvatarImage src={entry.avatar_url || ""} />
                  <AvatarFallback className="text-xs">
                    {entry.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 text-sm font-medium truncate">{entry.name}</span>
                <span className="text-sm font-mono text-terra-green">
                  {metricSuffix(entry.value)}
                </span>
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
