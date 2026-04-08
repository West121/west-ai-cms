import { NextResponse } from "next/server";
import { getCmsHealthSnapshot } from "../../../lib/runtime-checks";

export async function GET() {
  return NextResponse.json({ data: getCmsHealthSnapshot() }, { status: 200 });
}
