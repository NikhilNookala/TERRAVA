"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  Settings,
  LogOut,
  MapPin,
  Timer,

  ChevronRight,
  Award,
  Dumbbell,
  Users,
  Shield,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { createClient } from "@/lib/supabase/client";
import { getCityNames } from "@/lib/geo/cities";
import { xpForLevel, formatDistance, formatDuration } from "@/lib/utils";
import type { Run } from "@/types";

export default function MePage() {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const router = useRouter();
  const supabase = createClient();
  const [showSettings, setShowSettings] = useState(false);
  const [name, setName] = useState("");
  const [homeCity, setHomeCity] = useState("Bengaluru");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({
    totalRuns: 0,
    totalDistance: 0,
    totalDuration: 0,
    totalCells: 0,
  });
  const [recentRuns, setRecentRuns] = useState<Run[]>([]);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setHomeCity(profile.home_city);
      setIsPublic(profile.is_public);
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;

    const fetchStats = async () => {
      // Fetch runs
      const { data: runs } = await supabase
        .from("runs")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (runs) {
        setRecentRuns(runs as Run[]);
        const totalDistance = runs.reduce((sum: number, r: Run) => sum + Number(r.distance_km), 0);
        const totalDuration = runs.reduce((sum: number, r: Run) => sum + r.duration_sec, 0);

        // Fetch total run count
        const { count: runCount } = await supabase
          .from("runs")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id);

        // Fetch cell count
        const { count: cellCount } = await supabase
          .from("cells")
          .select("*", { count: "exact", head: true })
          .eq("owner_id", user.id);

        setStats({
          totalRuns: runCount || 0,
          totalDistance: Math.round(totalDistance * 100) / 100,
          totalDuration,
          totalCells: cellCount || 0,
        });
      }
    };

    fetchStats();
  }, [user, supabase]);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, home_city: homeCity, is_public: isPublic }),
      });
      if (refreshProfile) refreshProfile();
      setShowSettings(false);
    } catch {
      // ignore
    }
    setSaving(false);
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  const xpRequired = xpForLevel(profile?.level || 1);
  const xpProgress = profile
    ? ((profile.xp % xpRequired) / xpRequired) * 100
    : 0;

  const menuItems = [
    { label: "Vault & Rewards", icon: Award, href: "/vault" },
    { label: "Training Plan", icon: Dumbbell, href: "/training" },
    { label: "Clubs", icon: Users, href: "/clubs" },
    { label: "Leaderboard", icon: Shield, href: "/leaderboard" },
  ];

  return (
    <div className="px-4 pt-4 space-y-4">
      {/* Profile Header */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={profile?.avatar_url || ""} />
              <AvatarFallback className="text-xl">
                {(profile?.name || "?").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h2 className="text-lg font-bold">{profile?.name || "Runner"}</h2>
              <div className="flex items-center gap-2 mt-1">
                <MapPin className="h-3 w-3 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {profile?.home_city || "Set your city"}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="terra">Lv. {profile?.level || 1}</Badge>
                <span className="text-xs text-muted-foreground">
                  {profile?.xp || 0} XP
                </span>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setShowSettings(true)}>
              <Settings className="h-5 w-5" />
            </Button>
          </div>

          {/* XP Progress */}
          <div className="mt-4 space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Level {profile?.level || 1}</span>
              <span>Level {(profile?.level || 1) + 1}</span>
            </div>
            <Progress value={xpProgress} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-terra-green">
              {formatDistance(stats.totalDistance)}
            </p>
            <p className="text-xs text-muted-foreground">Total km</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{stats.totalRuns}</p>
            <p className="text-xs text-muted-foreground">Total Runs</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-terra-blue">{stats.totalCells}</p>
            <p className="text-xs text-muted-foreground">Cells Owned</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-terra-purple">
              {formatDuration(stats.totalDuration)}
            </p>
            <p className="text-xs text-muted-foreground">Time Running</p>
          </CardContent>
        </Card>
      </div>

      {/* Menu Items */}
      <div className="space-y-2">
        {menuItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="hover:bg-card/80 transition-colors cursor-pointer">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <item.icon className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm font-medium">{item.label}</span>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent Runs */}
      {recentRuns.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Recent Runs
          </h3>
          {recentRuns.map((run) => (
            <Card key={run.id}>
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-terra-green/10 flex items-center justify-center">
                    <Timer className="h-4 w-4 text-terra-green" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {formatDistance(Number(run.distance_km))} km
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(run.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <span className="text-sm text-muted-foreground">
                  {formatDuration(run.duration_sec)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Sign Out */}
      <Button variant="ghost" className="w-full text-destructive" onClick={handleSignOut}>
        <LogOut className="h-4 w-4 mr-2" />
        Sign Out
      </Button>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Home City</Label>
              <Select value={homeCity} onValueChange={setHomeCity}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getCityNames().map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label>Public Profile</Label>
              <Button
                variant={isPublic ? "terra" : "secondary"}
                size="sm"
                onClick={() => setIsPublic(!isPublic)}
              >
                {isPublic ? "Public" : "Private"}
              </Button>
            </div>
            <Button
              variant="terra"
              className="w-full"
              onClick={handleSaveProfile}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
