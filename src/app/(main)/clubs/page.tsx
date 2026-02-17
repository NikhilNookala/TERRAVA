"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, Users, MapPin, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { createClient } from "@/lib/supabase/client";
import { getCityNames } from "@/lib/geo/cities";
import type { Club } from "@/types";

export default function ClubsPage() {
  const { user, profile } = useAuth();
  const supabase = createClient();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [myClubs, setMyClubs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [clubName, setClubName] = useState("");
  const [clubCity, setClubCity] = useState(profile?.home_city || "Bengaluru");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchClubs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchClubs = async () => {
    setLoading(true);
    const { data: allClubs } = await supabase
      .from("clubs")
      .select("*")
      .order("created_at", { ascending: false });

    if (allClubs) {
      // Get member counts
      const clubsWithCounts = await Promise.all(
        allClubs.map(async (club: Club) => {
          const { count } = await supabase
            .from("club_members")
            .select("*", { count: "exact", head: true })
            .eq("club_id", club.id);
          return { ...club, member_count: count || 0 };
        })
      );
      setClubs(clubsWithCounts);
    }

    // Get user's club memberships
    if (user) {
      const { data: memberships } = await supabase
        .from("club_members")
        .select("club_id")
        .eq("user_id", user.id);
      if (memberships) {
        setMyClubs(memberships.map((m: { club_id: string }) => m.club_id));
      }
    }

    setLoading(false);
  };

  const handleCreate = async () => {
    if (!clubName.trim()) return;
    setCreating(true);
    setError("");

    try {
      const res = await fetch("/api/clubs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clubName.trim(), city: clubCity }),
      });

      if (res.ok) {
        setShowCreate(false);
        setClubName("");
        fetchClubs();
      } else {
        const data = await res.json();
        setError(data.error || "Failed to create club");
      }
    } catch {
      setError("Network error");
    }
    setCreating(false);
  };

  const handleJoin = async (clubId: string) => {
    setJoining(clubId);
    try {
      const res = await fetch("/api/clubs/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ club_id: clubId }),
      });
      if (res.ok) {
        fetchClubs();
      }
    } catch {
      // ignore
    }
    setJoining(null);
  };

  return (
    <div className="px-4 pt-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Clubs</h1>
        <Button variant="terra" size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Create
        </Button>
      </div>

      {/* My Clubs */}
      {myClubs.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            My Clubs
          </h2>
          {clubs
            .filter((c) => myClubs.includes(c.id))
            .map((club) => (
              <Link key={club.id} href={`/clubs/${club.id}`}>
                <Card className="border-terra-green/20 hover:bg-card/80 transition-colors">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-sm">{club.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{club.city}</span>
                        <Users className="h-3 w-3 text-muted-foreground ml-2" />
                        <span className="text-xs text-muted-foreground">
                          {club.member_count}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            ))}
        </div>
      )}

      {/* All Clubs */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          All Clubs
        </h2>

        {loading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : clubs.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              <Users className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p>No clubs yet. Create the first one!</p>
            </CardContent>
          </Card>
        ) : (
          clubs.map((club, i) => {
            const isMember = myClubs.includes(club.id);
            return (
              <motion.div
                key={club.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-sm">{club.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <MapPin className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{club.city}</span>
                        <Users className="h-3 w-3 text-muted-foreground ml-2" />
                        <span className="text-xs text-muted-foreground">
                          {club.member_count} members
                        </span>
                      </div>
                    </div>
                    <Button
                      variant={isMember ? "secondary" : "outline"}
                      size="sm"
                      disabled={isMember || joining === club.id}
                      onClick={() => handleJoin(club.id)}
                    >
                      {isMember ? "Joined" : joining === club.id ? "..." : "Join"}
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Create Club Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a Club</DialogTitle>
            <DialogDescription>
              Start a crew and dominate your city together.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Club Name</Label>
              <Input
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                placeholder="e.g., Bengaluru Beasts"
              />
            </div>
            <div className="space-y-2">
              <Label>City</Label>
              <Select value={clubCity} onValueChange={setClubCity}>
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
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              variant="terra"
              className="w-full"
              onClick={handleCreate}
              disabled={creating || !clubName.trim()}
            >
              {creating ? "Creating..." : "Create Club"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
