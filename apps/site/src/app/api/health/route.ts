import { NextResponse } from "next/server";
import { getSiteHealthSnapshot } from "../../../lib/runtime-checks";

export async function GET() {
  return NextResponse.json({ data: getSiteHealthSnapshot() }, { status: 200 });
}
