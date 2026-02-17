import { NextResponse } from "next/server";
import { createServerSupabase, createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, city } = await request.json();

    if (!name || name.trim().length < 2) {
      return NextResponse.json({ error: "Club name must be at least 2 characters" }, { status: 400 });
    }

    const admin = createServiceRoleClient();

    // Check if club name already exists
    const { data: existing } = await admin
      .from("clubs")
      .select("id")
      .eq("name", name.trim())
      .single();

    if (existing) {
      return NextResponse.json({ error: "Club name already taken" }, { status: 409 });
    }

    // Create club
    const { data: club, error: clubError } = await admin
      .from("clubs")
      .insert({
        name: name.trim(),
        city: city || "Bengaluru",
        owner_id: user.id,
      })
      .select()
      .single();

    if (clubError) {
      console.error("Club create error:", clubError);
      return NextResponse.json({ error: "Failed to create club" }, { status: 500 });
    }

    // Add owner as member with admin role
    await admin.from("club_members").insert({
      club_id: club.id,
      user_id: user.id,
      role: "admin",
    });

    return NextResponse.json({ club });
  } catch (error) {
    console.error("Club create error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
