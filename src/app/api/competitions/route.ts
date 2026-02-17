import { NextResponse } from "next/server";
import { createServerSupabase, createServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createServiceRoleClient();

    const { data: competitions, error } = await admin
      .from("competitions")
      .select("*")
      .order("starts_at", { ascending: false })
      .limit(10);

    if (error) {
      return NextResponse.json({ error: "Failed to fetch competitions" }, { status: 500 });
    }

    // Enrich with entry counts and user entry status
    const enriched = await Promise.all(
      (competitions || []).map(async (comp: { id: string; title: string; month: string; starts_at: string; ends_at: string; created_at: string }) => {
        const { count } = await admin
          .from("competition_entries")
          .select("*", { count: "exact", head: true })
          .eq("competition_id", comp.id);

        let isEntered = false;
        if (user) {
          const { data: entry } = await admin
            .from("competition_entries")
            .select("competition_id")
            .eq("competition_id", comp.id)
            .eq("user_id", user.id)
            .single();
          isEntered = !!entry;
        }

        return {
          ...comp,
          entry_count: count || 0,
          is_entered: isEntered,
        };
      })
    );

    return NextResponse.json({ competitions: enriched });
  } catch (error) {
    console.error("Competitions error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { competition_id } = await request.json();

    if (!competition_id) {
      return NextResponse.json({ error: "competition_id required" }, { status: 400 });
    }

    const admin = createServiceRoleClient();

    // Check if already entered
    const { data: existing } = await admin
      .from("competition_entries")
      .select("competition_id")
      .eq("competition_id", competition_id)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      return NextResponse.json({ error: "Already entered" }, { status: 409 });
    }

    const { error: entryError } = await admin
      .from("competition_entries")
      .insert({
        competition_id,
        user_id: user.id,
      });

    if (entryError) {
      return NextResponse.json({ error: "Failed to enter competition" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Competition entry error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
