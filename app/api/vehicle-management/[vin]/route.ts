import db from "@/app/lib/db";
import { NextRequest,NextResponse } from "next/server";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ vin: string }> }
) {
  const { vin } = await context.params;

  try {
    await db.sql('DELETE FROM vehicle_data WHERE vehicle_VIN = ?', [vin]);
    return NextResponse.json({ message: `vehicle was deleted` });
  } catch {
    return NextResponse.json({ error: "could not delete vehicle" }, { status: 500 });
  }
}
