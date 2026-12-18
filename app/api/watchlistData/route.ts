export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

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

    const filePath = path.join(
      process.cwd(),
      "public",
      "WEB Data.csv"
    );

    const fileContent = fs.readFileSync(filePath, "utf8");

    const lines = fileContent
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const header = lines[0]
      .split(",")
      .map((h) => h.trim().toLowerCase());

    const idxCode = header.indexOf("code");
    const idxCompany = header.indexOf("company");
    const idxMomentum = header.indexOf("momentum category");
    const idxFinalScore = header.indexOf("final score");
    const idxStanding = header.indexOf("market standing score");
    const idxCategory = header.indexOf("final verdict");
    const idxPrice = header.indexOf("close price");
    const idxPeValue = header.indexOf("pe valuation");

    const requiredIndexes = [
      idxCode,
      idxCompany,
      idxMomentum,
      idxFinalScore,
      idxStanding,
      idxCategory,
      idxPrice,
      idxPeValue,
    ];

    if (requiredIndexes.some((index) => index < 0)) {
      throw new Error("Required CSV columns are missing.");
    }

    const requestedCodes = new Set(codes);

    const rowsByCode = new Map<string, AnalyticsRow>();

    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(",");

      const stockCode = row[idxCode]
        ?.trim()
        .toUpperCase();

      if (!stockCode || !requestedCodes.has(stockCode)) {
        continue;
      }

      rowsByCode.set(stockCode, {
        code: stockCode,
        name: row[idxCompany],
        momentum: row[idxMomentum],
        pevalue: row[idxPeValue],
        finalScore: parseFloat(row[idxFinalScore]) || 0,
        standing: parseFloat(row[idxStanding]) || 0,
        category: row[idxCategory],
        price: parseFloat(row[idxPrice]) || 0,
      });
    }

    const rows = codes
      .map((code) => rowsByCode.get(code))
      .filter((row): row is AnalyticsRow => row !== undefined);

    return NextResponse.json({ rows });

  } catch (err) {
    console.error("Watchlist Data API Error:", err);

    return NextResponse.json(
      { error: "Unable to load watchlist analytics." },
      { status: 500 }
    );
  }
}