
import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

// Parse CSV, including quoted commas, quotes and line breaks.
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  text = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === "," && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(value.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += ch;
    }
  }

  if (quoted) throw new Error("Unclosed CSV quotation.");

  row.push(value.trim());
  if (row.some((v) => v !== "")) rows.push(row);

  return rows;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const codeParam = url.searchParams.get("code");
    const codesParam = url.searchParams.get("codes");

    if (!codeParam && !codesParam) {
      return NextResponse.json(
        { error: "Provide code or codes." },
        { status: 400 }
      );
    }

    const codes = [
      ...new Set(
        (codesParam || codeParam || "")
          .split(",")
          .map((v) => v.trim().toUpperCase())
          .filter(Boolean)
      ),
    ];

    if (
      codes.length === 0 ||
      codes.length > 30 ||
      codes.some((v) => !/^[A-Z0-9]{1,10}$/.test(v))
    ) {
      return NextResponse.json(
        { error: "Provide 1 to 30 valid ticker codes." },
        { status: 400 }
      );
    }

    const filePath = path.join(
      process.cwd(),
      "public",
      "WEB Data.csv"
    );

    const content = await readFile(filePath, "utf8");
    const csv = parseCSV(content);

    if (csv.length < 2) {
      throw new Error("CSV has no data rows.");
    }

    const headers = csv[0];
    const normalised = headers.map((h) => h.trim().toLowerCase());
    const codeIndex = normalised.indexOf("code");

    if (codeIndex < 0) {
      throw new Error("CSV Code column is missing.");
    }

    if (new Set(normalised).size !== normalised.length) {
      throw new Error("Duplicate CSV headers detected.");
    }

    const requested = new Set(codes);
    const byCode = new Map<string, Record<string, string>>();

    for (const values of csv.slice(1)) {
      if (values.length !== headers.length) {
        throw new Error(
          `CSV column mismatch: expected ${headers.length}, got ${values.length}.`
        );
      }

      const ticker = values[codeIndex]?.trim().toUpperCase();

      if (!ticker || !requested.has(ticker)) continue;

      const record: Record<string, string> = {};

      headers.forEach((header, index) => {
        record[header] = values[index] ?? "";
      });

      record["Code"] = ticker;
      byCode.set(ticker, record);
    }

    const rows = codes
      .map((ticker) => byCode.get(ticker))
      .filter((row): row is Record<string, string> => row !== undefined);

    const missingCodes = codes.filter((ticker) => !byCode.has(ticker));

    return NextResponse.json(
      {
        rows,
        count: rows.length,
        missingCodes,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Main WEB Data API error:", error);

    return NextResponse.json(
      { error: "Unable to read WEB Data.csv." },
      { status: 500 }
    );
  }
}