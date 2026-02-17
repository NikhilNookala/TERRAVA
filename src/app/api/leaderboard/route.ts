import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope") || "global";
    const metric = searchParams.get("metric") || "territory";
    const city = searchParams.get("city") || "";

    const admin = createServiceRoleClient();

    let entries: Array<{
      user_id: string;
      name: string;
      avatar_url: string | null;
      value: number;
      rank: number;
    }> = [];

    if (metric === "territory") {
      // Count cells owned per user
      const { data: cells } = await admin
        .from("cells")
        .select("owner_id")
        .not("owner_id", "is", null);

      if (cells) {
        const counts: Record<string, number> = {};
        cells.forEach((c: { owner_id: string }) => {
          counts[c.owner_id] = (counts[c.owner_id] || 0) + 1;
        });

        const userIds = Object.keys(counts);
        if (userIds.length > 0) {
          let profileQuery = admin
            .from("profiles")
            .select("id, name, avatar_url, home_city")
            .in("id", userIds);

          if (scope === "city" && city) {
            profileQuery = profileQuery.eq("home_city", city);
          }

          const { data: profiles } = await profileQuery;

          if (profiles) {
            entries = profiles
              .map((p: { id: string; name: string; avatar_url: string | null }) => ({
                user_id: p.id,
                name: p.name || "Runner",
                avatar_url: p.avatar_url,
                value: counts[p.id] || 0,
                rank: 0,
              }))
              .sort((a: { value: number }, b: { value: number }) => b.value - a.value)
              .map((e: { user_id: string; name: string; avatar_url: string | null; value: number; rank: number }, i: number) => ({
                ...e,
                rank: i + 1,
              }));
          }
        }
      }
    } else if (metric === "distance") {
      if (scope === "city" && city) {
        // Get users from specific city
        const { data: cityUsers } = await admin
          .from("profiles")
          .select("id")
          .eq("home_city", city);

        if (!cityUsers || cityUsers.length === 0) {
          return NextResponse.json({ entries: [] });
        }

        const userIds = cityUsers.map((u: { id: string }) => u.id);

        const { data: runs } = await admin
          .from("runs")
          .select("user_id, distance_km")
          .in("user_id", userIds);

        if (runs) {
          const sums: Record<string, number> = {};
          runs.forEach((r: { user_id: string; distance_km: number }) => {
            sums[r.user_id] = (sums[r.user_id] || 0) + Number(r.distance_km);
          });

          const { data: profiles } = await admin
            .from("profiles")
            .select("id, name, avatar_url")
            .in("id", Object.keys(sums));

          if (profiles) {
            entries = profiles
              .map((p: { id: string; name: string; avatar_url: string | null }) => ({
                user_id: p.id,
                name: p.name || "Runner",
                avatar_url: p.avatar_url,
                value: Math.round((sums[p.id] || 0) * 100) / 100,
                rank: 0,
              }))
              .sort((a: { value: number }, b: { value: number }) => b.value - a.value)
              .map((e: { user_id: string; name: string; avatar_url: string | null; value: number; rank: number }, i: number) => ({
                ...e,
                rank: i + 1,
              }));
          }
        }

        return NextResponse.json({ entries: entries.slice(0, 50) });
      }

      // Global distance
      const { data: runs } = await admin
        .from("runs")
        .select("user_id, distance_km");

      if (runs) {
        const sums: Record<string, number> = {};
        runs.forEach((r: { user_id: string; distance_km: number }) => {
          sums[r.user_id] = (sums[r.user_id] || 0) + Number(r.distance_km);
        });

        const userIds = Object.keys(sums);
        if (userIds.length > 0) {
          const { data: profiles } = await admin
            .from("profiles")
            .select("id, name, avatar_url")
            .in("id", userIds);

          if (profiles) {
            entries = profiles
              .map((p: { id: string; name: string; avatar_url: string | null }) => ({
                user_id: p.id,
                name: p.name || "Runner",
                avatar_url: p.avatar_url,
                value: Math.round((sums[p.id] || 0) * 100) / 100,
                rank: 0,
              }))
              .sort((a: { value: number }, b: { value: number }) => b.value - a.value)
              .map((e: { user_id: string; name: string; avatar_url: string | null; value: number; rank: number }, i: number) => ({
                ...e,
                rank: i + 1,
              }));
          }
        }
      }
    } else if (metric === "runs") {
      // Count runs per user
      const { data: runs } = await admin
        .from("runs")
        .select("user_id");

      if (runs) {
        const counts: Record<string, number> = {};
        runs.forEach((r: { user_id: string }) => {
          counts[r.user_id] = (counts[r.user_id] || 0) + 1;
        });

        const userIds = Object.keys(counts);
        if (userIds.length > 0) {
          let profileQuery = admin
            .from("profiles")
            .select("id, name, avatar_url, home_city")
            .in("id", userIds);

          if (scope === "city" && city) {
            profileQuery = profileQuery.eq("home_city", city);
          }

          const { data: profiles } = await profileQuery;

          if (profiles) {
            entries = profiles
              .map((p: { id: string; name: string; avatar_url: string | null }) => ({
                user_id: p.id,
                name: p.name || "Runner",
                avatar_url: p.avatar_url,
                value: counts[p.id] || 0,
                rank: 0,
              }))
              .sort((a: { value: number }, b: { value: number }) => b.value - a.value)
              .map((e: { user_id: string; name: string; avatar_url: string | null; value: number; rank: number }, i: number) => ({
                ...e,
                rank: i + 1,
              }));
          }
        }
      }
    }

    return NextResponse.json({ entries: entries.slice(0, 50) });
  } catch (error) {
    console.error("Leaderboard error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
