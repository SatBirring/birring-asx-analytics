"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ASX_CODES } from "@/data/asxCodes";

import {
  btnBlue,
  btnGrey,
  btnNavy,
  btnYellow,
  btnOrange,
  btnGreen,
  hoverEnter,
  hoverLeave,
} from "@/components/ButtonStyles";

type StockRow = Record<string, any>;

export default function SearchBar({
  onResult,
  prefill = "",
}: {
  onResult: (data: StockRow[]) => void;
  prefill?: string;
}) {
  const [query, setQuery] = useState(prefill);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  const router = useRouter();

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target.value.toUpperCase();
    setQuery(input);
    setError("");

    if (!input.trim()) {
      setSuggestions([]);
      return;
    }

    const matches = ASX_CODES.filter((code) =>
      code.toUpperCase().startsWith(input.trim())
    );

    setSuggestions(matches.slice(0, 10));
  }

  function handleSelect(code: string) {
    setQuery(code);
    setSuggestions([]);
    router.push(`/${encodeURIComponent(code)}`);
  }

  async function handleSearch() {
    const ticker = query.trim().toUpperCase();
    if (!ticker || searching) return;

    setSearching(true);
    setError("");
    setSuggestions([]);

    try {
      const isExact = ASX_CODES.some(
        (code) => code.toUpperCase() === ticker
      );

      const url = isExact
        ? `/api/mainwebdata?code=${encodeURIComponent(ticker)}`
        : `/api/stock?query=${encodeURIComponent(ticker)}`;

      const res = await fetch(url, { cache: "no-store" });

      if (!res.ok) {
        throw new Error(`Search failed (${res.status}).`);
      }

      const data = await res.json();

      const results: StockRow[] = isExact
        ? (data.rows ?? [])
        : (data.results ?? []);

      if (!Array.isArray(results)) {
        throw new Error("Invalid search response.");
      }

      const sorted = results.slice().sort((a, b) => {
        const aCode = String(a["Code"] ?? a.code ?? "").toUpperCase();
        const bCode = String(b["Code"] ?? b.code ?? "").toUpperCase();

        const aExact = aCode === ticker;
        const bExact = bCode === ticker;

        if (aExact !== bExact) return aExact ? -1 : 1;

        const aStarts = aCode.startsWith(ticker);
        const bStarts = bCode.startsWith(ticker);

        if (aStarts !== bStarts) return aStarts ? -1 : 1;

        return aCode.localeCompare(bCode);
      });

      onResult(sorted);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to search stocks."
      );
      onResult([]);
    } finally {
      setSearching(false);
    }
  }

  function handleReset() {
    setQuery("");
    setSuggestions([]);
    setError("");
    onResult([]);
  }

  return (
    <div style={{
      marginBottom: "20px",
      width: "100%",
      position: "relative",
    }}>
      <input
        type="text"
        placeholder="Search ASX stock (Code)"
        value={query}
        onChange={handleChange}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void handleSearch();
          }
          if (e.key === "Escape") handleReset();
        }}
        style={{
          padding: "10px",
          width: "300px",
          fontSize: "16px",
          marginBottom: "10px",
          border: "3px solid #000000",
          borderRadius: "6px",
          outline: "none",
        }}
      />

      {suggestions.length > 0 && (
        <ul style={{
          position: "absolute",
          top: "48px",
          left: 0,
          width: "300px",
          background: "white",
          color: "black",
          border: "1px solid #ccc",
          borderRadius: "6px",
          listStyle: "none",
          margin: 0,
          padding: 0,
          zIndex: 10,
        }}>
          {suggestions.map((code) => (
            <li
              key={code}
              onClick={() => handleSelect(code)}
              style={{
                padding: "10px",
                cursor: "pointer",
                borderBottom: "1px solid #eee",
              }}
            >
              {code}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p style={{ color: "#ff7777" }}>{error}</p>
      )}

      <div style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "10px",
        marginTop: "10px",
      }}>
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={searching}
          style={{
            ...btnBlue,
            padding: "12px 26px",
            fontSize: "20px",
            opacity: searching ? 0.6 : 1,
          }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          {searching ? "Searching..." : "🔍 Search"}
        </button>

        <button
          type="button"
          onClick={handleReset}
          style={{ ...btnGrey, padding: "12px 26px", fontSize: "20px" }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          Clear
        </button>

        <button
          type="button"
          onClick={() => router.push("/")}
          style={{ ...btnNavy, padding: "12px 26px", fontSize: "20px" }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          Home
        </button>

        <Link
          href="/macro"
          style={{ ...btnYellow, padding: "12px 26px", fontSize: "18px" }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          📊 Market & Sector Data
        </Link>

        <Link
          href="/categories"
          style={{ ...btnOrange, padding: "12px 26px", fontSize: "18px" }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          📁 Stock Categories
        </Link>

        <Link
          href="/watchlist"
          style={{ ...btnGreen, padding: "12px 26px", fontSize: "18px" }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          ⭐ My Watchlist
        </Link>
      </div>
    </div>
  );
}