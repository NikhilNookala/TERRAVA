import { NextResponse } from "next/server";
import { createServerSupabase, createServiceRoleClient } from "@/lib/supabase/server";
import { pathDistance, cellsTouchedByPath } from "@/lib/geo";
import { cellIdToPolygon } from "@/lib/geo";
import type { LatLng } from "@/types";

export async function POST(request: Request) {
  try {
    // Auth check
    const supabase = createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { run_id, path, started_at, ended_at } = body as {
      run_id: string;
      path: LatLng[];
      started_at: string;
      ended_at: string;
    };

    if (!run_id || !path || path.length < 2) {
      return NextResponse.json({ error: "Invalid run data" }, { status: 400 });
    }

    // Use service role for DB writes
    const admin = createServiceRoleClient();

    // Check idempotency - if run already exists, return existing data
    const { data: existingRun } = await admin
      .from("runs")
      .select("*")
      .eq("id", run_id)
      .single();

    if (existingRun) {
      return NextResponse.json({
        run_id: existingRun.id,
        distance_km: existingRun.distance_km,
        duration_sec: existingRun.duration_sec,
        avg_pace_sec_per_km: existingRun.avg_pace_sec_per_km,
        cells_captured: 0,
        cells_stolen: 0,
        xp_gained: 0,
      });
    }

    // Calculate run metrics
    const distanceKm = Math.round(pathDistance(path) * 1000) / 1000;
    const start = new Date(started_at);
    const end = new Date(ended_at);
    const durationSec = Math.round((end.getTime() - start.getTime()) / 1000);
    const avgPace = distanceKm > 0 ? Math.round(durationSec / distanceKm) : 0;

    // Save run
    const { error: runError } = await admin.from("runs").insert({
      id: run_id,
      user_id: user.id,
      started_at,
      ended_at,
      distance_km: distanceKm,
      duration_sec: durationSec,
      avg_pace_sec_per_km: avgPace,
      path,
    });

    if (runError) {
      console.error("Run insert error:", runError);
      return NextResponse.json({ error: "Failed to save run" }, { status: 500 });
    }

    // Compute cells touched
    const cellIds = cellsTouchedByPath(path);
    const today = new Date().toISOString().split("T")[0];

    let cellsCaptured = 0;
    let cellsStolen = 0;
    let xpGained = 0;

    // XP for distance: 10 per km
    xpGained += Math.round(distanceKm * 10);

    // Process each cell
    for (const cellId of cellIds) {
      // Ensure cell exists in DB
      const polygon = cellIdToPolygon(cellId);
      const wkt = `POLYGON((${polygon
        .map((p) => `${p[0]} ${p[1]}`)
        .join(", ")}))`;

      const { data: existingCell } = await admin
        .from("cells")
        .select("cell_id, owner_id")
        .eq("cell_id", cellId)
        .single();

      if (!existingCell) {
        // Create cell and claim it
        await admin.from("cells").insert({
          cell_id: cellId,
          geom: wkt,
          owner_id: user.id,
          owned_since: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        cellsCaptured++;
        xpGained += 2; // 2 XP per new cell
      } else if (!existingCell.owner_id) {
        // Unowned cell -> claim immediately
        await admin
          .from("cells")
          .update({
            owner_id: user.id,
            owned_since: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("cell_id", cellId);
        cellsCaptured++;
        xpGained += 2;
      } else if (existingCell.owner_id !== user.id) {
        // Owned by someone else -> contest
        // Upsert claim for today
        const { data: claimData } = await admin
          .from("cell_claims")
          .select("*")
          .eq("cell_id", cellId)
          .eq("user_id", user.id)
          .eq("claim_date", today)
          .single();

        if (claimData) {
          await admin
            .from("cell_claims")
            .update({ touches: claimData.touches + 1 })
            .eq("id", claimData.id);
        } else {
          await admin.from("cell_claims").insert({
            cell_id: cellId,
            user_id: user.id,
            claim_date: today,
            touches: 1,
          });
        }

        // Check if user has 3 distinct days of claims
        const { count } = await admin
          .from("cell_claims")
          .select("*", { count: "exact", head: true })
          .eq("cell_id", cellId)
          .eq("user_id", user.id);

        if (count && count >= 3) {
          // Steal the cell!
          await admin
            .from("cells")
            .update({
              owner_id: user.id,
              owned_since: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("cell_id", cellId);
          cellsStolen++;
          xpGained += 5; // 5 XP per steal

          // Create steal activity
          await admin.from("activity").insert({
            user_id: user.id,
            type: "cell_stolen",
            payload: {
              cell_id: cellId,
              previous_owner: existingCell.owner_id,
            },
          });
        }
      }
      // If cell is already owned by user, do nothing
    }

    // Update user XP
    if (xpGained > 0) {
      const { data: currentProfile } = await admin
        .from("profiles")
        .select("xp, level")
        .eq("id", user.id)
        .single();

      if (currentProfile) {
        const newXp = (currentProfile.xp || 0) + xpGained;
        let newLevel = currentProfile.level || 1;

        // Recalculate level
        let lvl = 1;
        let req = 100;
        let tot = 0;
        while (tot + req <= newXp) {
          tot += req;
          lvl++;
          req = lvl * 100;
        }
        newLevel = lvl;

        const leveledUp = newLevel > (currentProfile.level || 1);

        await admin
          .from("profiles")
          .update({ xp: newXp, level: newLevel })
          .eq("id", user.id);

        if (leveledUp) {
          await admin.from("activity").insert({
            user_id: user.id,
            type: "level_up",
            payload: { new_level: newLevel },
          });
        }
      }
    }

    // Create run completed activity
    await admin.from("activity").insert({
      user_id: user.id,
      type: "run_completed",
      payload: {
        run_id,
        distance_km: distanceKm,
        duration_sec: durationSec,
        cells_captured: cellsCaptured,
        cells_stolen: cellsStolen,
      },
    });

    return NextResponse.json({
      run_id,
      distance_km: distanceKm,
      duration_sec: durationSec,
      avg_pace_sec_per_km: avgPace,
      cells_captured: cellsCaptured,
      cells_stolen: cellsStolen,
      xp_gained: xpGained,
    });
  } catch (error) {
    console.error("Run stop error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
