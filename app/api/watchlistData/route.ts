import { NextResponse } from "next/server";
import { GET as getMainWebData } from "../mainwebdata/route";

export const dynamic = "force-dynamic";

type MainRow = Record<string, string>;

type AnalyticsRow = {
  code: string;
  name: string;
  momentum: string;
  pevalue: string;
  finalScore: number;
  standing: number;
  category: string;
  price: number;
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const codesParam = searchParams.get("codes");

    if (!codesParam) {
      return NextResponse.json({ rows: [] });
    }

    const codes = [
      ...new Set(
        codesParam
          .split(",")
          .map((code) => code.trim().toUpperCase())
          .filter(Boolean)
      ),
    ];

    if (codes.length > 30) {
      return NextResponse.json(
        { error: "Maximum 30 stocks allowed." },
        { status: 400 }
      );
    }

    const response = await getMainWebData(request);

    if (!response.ok) {
      const result = await response.json();

      return NextResponse.json(
        {
          error:
            result.error || "Unable to load watchlist analytics.",
        },
        { status: response.status }
      );
    }

    const result = await response.json();

    const rows: AnalyticsRow[] = (
      (result.rows ?? []) as MainRow[]
    ).map((row) => ({
      code: row["Code"],
      name: row["Company"],
      momentum: row["Momentum Category"],
      pevalue: row["PE Valuation"],
      finalScore: parseFloat(row["Final Score"]) || 0,
      standing: parseFloat(row["Market Standing Score"]) || 0,
      category: row["Final Verdict"],
      price: parseFloat(row["Close Price"]) || 0,
    }));

    return NextResponse.json({ rows });
  } catch (err) {
    console.error("Watchlist Data API Error:", err);

    return NextResponse.json(
      { error: "Unable to load watchlist analytics." },
      { status: 500 }
    );
  }
}