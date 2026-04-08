import { NextResponse } from "next/server";
import { getCmsReadinessSnapshot } from "../../../lib/runtime-checks";

export async function GET() {
  const snapshot = await getCmsReadinessSnapshot();

  return NextResponse.json(
    { data: snapshot },
    { status: snapshot.ok ? 200 : 503 }
  );
}
