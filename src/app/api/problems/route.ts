import { NextResponse } from "next/server";
import { getAllProblems } from "@/lib/pipeline";

export const dynamic = "force-dynamic";

export async function GET() {
  const problems = await getAllProblems();
  // Same public data for everyone: let the browser and Vercel's edge reuse it briefly.
  return NextResponse.json(
    { problems },
    {
      headers: {
        "Cache-Control": "public, max-age=10, s-maxage=30, stale-while-revalidate=120",
      },
    }
  );
}
