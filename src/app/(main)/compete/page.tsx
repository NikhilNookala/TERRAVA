"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Users, Calendar, ChevronRight, Medal } from "lucide-react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { getCityNames } from "@/lib/geo/cities";
import type { Competition, LeaderboardEntry } from "@/types";

export default function CompetePage() {
  const { profile } = useAuth();
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [metric, setMetric] = useState("territory");
  const [scope, setScope] = useState("global");
  const [city, setCity] = useState(profile?.home_city || "Bengaluru");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => {
    fetchCompetitions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchLeaderboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric, scope, city]);

  const fetchCompetitions = async () => {
    try {
      const res = await fetch("/api/competitions");
      if (res.ok) {
        const data = await res.json();
        setCompetitions(data.competitions || []);
      }
    } catch {
      // ignore
    }
  };

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ metric, scope });
      if (scope === "city") params.set("city", city);
      const res = await fetch(`/api/leaderboard?${params}`);
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data.entries || []);
      }
    } catch {
      // ignore
    }
    setLoading(false);
  };

  const handleJoinCompetition = async (competitionId: string) => {
    setJoining(competitionId);
    try {
      const res = await fetch("/api/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competition_id: competitionId }),
      });
      if (res.ok) {
        fetchCompetitions();
      }
    } catch {
      // ignore
    }
    setJoining(null);
  };

  const rankColor = (rank: number) => {
    if (rank === 1) return "text-yellow-400";
    if (rank === 2) return "text-gray-300";
    if (rank === 3) return "text-amber-600";
    return "text-muted-foreground";
  };

  return (
    <div className="px-4 pt-4 space-y-4">
      <h1 className="text-xl font-bold">Compete</h1>

      {/* Active Competitions */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Active Competitions
        </h2>
        {competitions.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground">
              <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No active competitions</p>
            </CardContent>
          </Card>
        ) : (
          competitions.map((comp) => (
            <motion.div
              key={comp.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-sm">{comp.title}</h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(comp.starts_at).toLocaleDateString()} -{" "}
                        {new Date(comp.ends_at).toLocaleDateString()}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="secondary" className="text-xs">
                          <Users className="h-3 w-3 mr-1" />
                          {comp.entry_count} runners
                        </Badge>
                      </div>
                    </div>
                    <Button
                      variant={comp.is_entered ? "secondary" : "terra"}
                      size="sm"
                      disabled={comp.is_entered || joining === comp.id}
                      onClick={() => handleJoinCompetition(comp.id)}
                    >
                      {comp.is_entered ? "Joined" : "Enter"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </div>

      {/* Leaderboards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Leaderboards
          </h2>
          <Link href="/leaderboard">
            <Button variant="ghost" size="sm" className="text-xs">
              Full Board <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
          </Link>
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
            <SelectTrigger className="w-24 h-8 text-xs">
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
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground">
              <Trophy className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No data yet. Start running!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-1">
            {leaderboard.slice(0, 10).map((entry, i) => (
              <motion.div
                key={entry.user_id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-card/50 transition-colors"
              >
                <span className={`text-sm font-bold w-6 text-center ${rankColor(entry.rank)}`}>
                  {entry.rank <= 3 ? (
                    <Medal className="h-4 w-4 mx-auto" />
                  ) : (
                    entry.rank
                  )}
                </span>
                <Avatar className="h-8 w-8">
                  <AvatarImage src={entry.avatar_url || ""} />
                  <AvatarFallback className="text-xs">
                    {entry.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 text-sm font-medium truncate">{entry.name}</span>
                <span className="text-sm font-mono text-terra-green">
                  {metric === "distance"
                    ? `${entry.value} km`
                    : metric === "territory"
                    ? `${entry.value} cells`
                    : `${entry.value} runs`}
                </span>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
