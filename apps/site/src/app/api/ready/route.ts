import { NextResponse } from "next/server";
import { getSiteReadinessSnapshot } from "../../../lib/runtime-checks";

export async function GET() {
  const snapshot = await getSiteReadinessSnapshot();

  return NextResponse.json(
    { data: snapshot },
    { status: snapshot.ok ? 200 : 503 }
  );
}
