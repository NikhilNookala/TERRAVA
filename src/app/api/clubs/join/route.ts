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

    const { club_id } = await request.json();

    if (!club_id) {
      return NextResponse.json({ error: "club_id required" }, { status: 400 });
    }

    const admin = createServiceRoleClient();

    // Check if already a member
    const { data: existing } = await admin
      .from("club_members")
      .select("club_id")
      .eq("club_id", club_id)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      return NextResponse.json({ error: "Already a member" }, { status: 409 });
    }

    // Join club
    const { error: joinError } = await admin.from("club_members").insert({
      club_id,
      user_id: user.id,
      role: "member",
    });

    if (joinError) {
      console.error("Club join error:", joinError);
      return NextResponse.json({ error: "Failed to join club" }, { status: 500 });
    }

    // Create activity
    await admin.from("activity").insert({
      user_id: user.id,
      type: "club_joined",
      payload: { club_id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Club join error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
