"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Users, MapPin, Crown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import type { Club, ClubMember } from "@/types";

export default function ClubDetailPage() {
  const params = useParams();
  const clubId = params.id as string;
  const supabase = createClient();
  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalDistance: 0, totalCells: 0 });

  useEffect(() => {
    const fetchClub = async () => {
      // Fetch club
      const { data: clubData } = await supabase
        .from("clubs")
        .select("*")
        .eq("id", clubId)
        .single();

      if (clubData) setClub(clubData as Club);

      // Fetch members with profiles
      const { data: memberData } = await supabase
        .from("club_members")
        .select("*, profiles(id, name, avatar_url, xp, level)")
        .eq("club_id", clubId);

      if (memberData) {
        setMembers(memberData as unknown as ClubMember[]);

        // Compute club stats
        const memberIds = memberData.map((m: ClubMember) => m.user_id);

        if (memberIds.length > 0) {
          const { data: runs } = await supabase
            .from("runs")
            .select("distance_km")
            .in("user_id", memberIds);

          const { count: cellCount } = await supabase
            .from("cells")
            .select("*", { count: "exact", head: true })
            .in("owner_id", memberIds);

          const totalDistance = (runs || []).reduce(
            (sum: number, r: { distance_km: number }) => sum + Number(r.distance_km),
            0
          );

          setStats({
            totalDistance: Math.round(totalDistance * 100) / 100,
            totalCells: cellCount || 0,
          });
        }
      }

      setLoading(false);
    };

    fetchClub();
  }, [clubId, supabase]);

  if (loading) {
    return (
      <div className="px-4 pt-4 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!club) {
    return (
      <div className="px-4 pt-4">
        <p className="text-muted-foreground">Club not found</p>
      </div>
    );
  }

  return (
    <div className="px-4 pt-4 space-y-4">
      <Link href="/clubs">
        <Button variant="ghost" size="sm" className="mb-2">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
      </Link>

      {/* Club Info */}
      <Card>
        <CardContent className="p-6">
          <h1 className="text-2xl font-bold">{club.name}</h1>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" />
              {club.city}
            </div>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              {members.length} members
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Club Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-terra-green">
              {stats.totalDistance}
            </p>
            <p className="text-xs text-muted-foreground">Total km</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-terra-blue">{stats.totalCells}</p>
            <p className="text-xs text-muted-foreground">Cells Owned</p>
          </CardContent>
        </Card>
      </div>

      {/* Members */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Members</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {members.map((member) => {
            const profile = member.profiles;
            return (
              <div key={member.user_id} className="flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={profile?.avatar_url || ""} />
                  <AvatarFallback className="text-xs">
                    {(profile?.name || "?").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="text-sm font-medium">{profile?.name || "Runner"}</p>
                </div>
                {member.role === "admin" && (
                  <Badge variant="terra" className="text-[10px]">
                    <Crown className="h-3 w-3 mr-1" />
                    Admin
                  </Badge>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
