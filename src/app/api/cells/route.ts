import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { cellIdToPolygon, cellsInBBox } from "@/lib/geo";
import type { BBox } from "@/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bboxParam = searchParams.get("bbox");

    if (!bboxParam) {
      return NextResponse.json({ error: "bbox required" }, { status: 400 });
    }

    const [west, south, east, north] = bboxParam.split(",").map(Number);
    if ([west, south, east, north].some(isNaN)) {
      return NextResponse.json({ error: "Invalid bbox" }, { status: 400 });
    }

    const bbox: BBox = { west, south, east, north };

    // Generate all possible cell IDs in the bbox
    const possibleCellIds = cellsInBBox(bbox);

    if (possibleCellIds.length === 0) {
      return NextResponse.json({ cells: [] });
    }

    // Fetch owned cells from DB that are in this bbox
    const admin = createServiceRoleClient();
    const { data: ownedCells, error } = await admin
      .from("cells")
      .select("cell_id, owner_id, owned_since, updated_at")
      .in("cell_id", possibleCellIds);

    if (error) {
      console.error("Cell fetch error:", error);
      return NextResponse.json({ cells: [] });
    }

    // Build response with owned cells
    const cells = (ownedCells || []).map((cell: { cell_id: string; owner_id: string | null; owned_since: string | null; updated_at: string }) => ({
      cell_id: cell.cell_id,
      owner_id: cell.owner_id,
      owned_since: cell.owned_since,
      updated_at: cell.updated_at,
      polygon: cellIdToPolygon(cell.cell_id),
    }));

    return NextResponse.json({ cells });
  } catch (error) {
    console.error("Cells API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
