"use client";

import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { useUser, useSession } from "@clerk/nextjs";
import Link from "next/link";
import { createClerkSupabaseClient } from "@/lib/supabase";
import {
  btnBlue, btnNavy, btnLime, btnRed,
  hoverEnter, hoverLeave,
} from "@/components/ButtonStyles";

type Row = Record<string, string>;

const cell: CSSProperties = {
  padding: "10px",
  whiteSpace: "nowrap",
};

const buttonSize: CSSProperties = {
  padding: "10px 18px",
  fontSize: "16px",
  marginRight: 0,
  marginBottom: 0,
  border: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const columns = [
  { title: "Code", field: "Code" },
  { title: "Price", field: "Price Close Today" },
  { title: "Target Price", field: "Target Price Limit" },
  { title: "Verdict", field: "Final Verdict" },
  { title: "Momentum", field: "Momentum Category" },
  { title: "Historical Ceiling", field: "Ceiling" },
  { title: "Historical Floor", field: "Floor" },
  { title: "PE Valuation", field: "PE Valuation" },
];

function displayValue(row: Row | undefined, field: string) {
  if (!row) return "—";
  const value = row[field];
  if (!value || value.trim() === "") return "—";

  if (field === "Ceiling" || field === "Floor") {
    const number = Number(value);
    return Number.isFinite(number)
      ? `$${number.toFixed(3)}`
      : value;
  }

  return value;
}

export default function WatchlistPage() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { session } = useSession();

  const [stocks, setStocks] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [analyticsError, setAnalyticsError] = useState("");

  // Load saved ticker codes from Supabase
  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !user || !session) {
      setStocks([]);
      setRows([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const db = createClerkSupabaseClient(
          async () => session!.getToken()
        );

        const { data, error } = await db
          .from("watchlist")
          .select("code")
          .eq("user_id", user!.id)
          .order("created_at", { ascending: true });

        if (error) throw error;

        if (!cancelled) {
          setStocks(
            (data ?? []).map((x) =>
              String(x.code).trim().toUpperCase()
            )
          );
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Unable to load watchlist."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, user, session]);

  // Fetch full records directly from mainwebdata
  useEffect(() => {
    if (loading) return;

    if (stocks.length === 0) {
      setRows([]);
      setAnalyticsLoading(false);
      setAnalyticsError("");
      return;
    }

    const controller = new AbortController();

    async function load() {
      setAnalyticsLoading(true);
      setAnalyticsError("");
      setRows([]);

      try {
        const codes = encodeURIComponent(stocks.join(","));
        const res = await fetch(
          `/api/mainwebdata?codes=${codes}`,
          { cache: "no-store", signal: controller.signal }
        );

        if (!res.ok) {
          throw new Error(`Analytics request failed (${res.status}).`);
        }

        const data = await res.json();

        if (!Array.isArray(data.rows)) {
          throw new Error("Unexpected analytics response.");
        }

        if (!controller.signal.aborted) {
          setRows(data.rows);
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setAnalyticsError(
            e instanceof Error ? e.message : "Unable to load analytics."
          );
        }
      } finally {
        if (!controller.signal.aborted) setAnalyticsLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [stocks, loading]);

  // Add stock with button or Enter key
  async function addStock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ticker = code.trim().toUpperCase();

    if (saving || removing !== null || loading) return;
    if (!ticker) return setError("Enter an ASX code.");
    if (!/^[A-Z0-9]{1,10}$/.test(ticker))
      return setError("Enter a valid ASX ticker code.");
    if (!user || !session) return setError("Please sign in.");
    if (stocks.includes(ticker)) return setError("Already saved.");
    if (stocks.length >= 30) return setError("Maximum 30 stocks.");

    setSaving(true);
    setError("");

    try {
      const db = createClerkSupabaseClient(
        async () => session.getToken()
      );

      const { error } = await db.from("watchlist").insert({
        user_id: user.id,
        code: ticker,
      });

      if (error) throw error;

      setStocks((previous) => [...previous, ticker]);
      setCode("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to add stock."
      );
    } finally {
      setSaving(false);
    }
  }

  // Remove only this user's matching ticker
  async function removeStock(ticker: string) {
    if (!user || !session || saving || removing !== null || loading) return;

    setRemoving(ticker);
    setError("");

    try {
      const db = createClerkSupabaseClient(
        async () => session.getToken()
      );

      const { data, error } = await db
        .from("watchlist")
        .delete()
        .eq("user_id", user.id)
        .eq("code", ticker)
        .select("code");

      if (error) throw error;
      if (!data?.length) throw new Error("Stock was not removed.");

      setStocks((previous) =>
        previous.filter((item) => item !== ticker)
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to remove stock."
      );
    } finally {
      setRemoving(null);
    }
  }

  const page: CSSProperties = {
    minHeight: "100vh",
    background: "linear-gradient(180deg, #133f05, #310812)",
    color: "white",
    padding: "40px 20px",
    fontFamily: "Arial",
  };

  if (!isLoaded) return <div style={page}>Loading...</div>;

  if (!isSignedIn) {
    return (
      <div style={{ ...page, textAlign: "center" }}>
        <h1>Please Sign In</h1>
        <p>You must be signed in to access your watchlist.</p>
        <Link href="/sign-in" style={{ ...btnBlue, ...buttonSize }}>
          Login
        </Link>
      </div>
    );
  }

  return (
    <div style={page}>
      <h1 style={{ color: "#fbdd59" }}>⭐ My Watchlist</h1>

      <p style={{
        color: "#c9de25",
        fontSize: "18px",
        margin: "25px 0 30px",
      }}>
        Stocks Saved: {stocks.length} / 30
      </p>

      {loading && <p style={{ color: "#9cc9ff" }}>Loading watchlist...</p>}
      {error && <p style={{ color: "#ff9999" }}>{error}</p>}

      <div style={{
        display: "flex",
        gap: "10px",
        flexWrap: "wrap",
        alignItems: "center",
        marginBottom: "30px",
      }}>
        <form onSubmit={addStock} style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
        }}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ENTER ASX CODE"
            aria-label="ASX code"
            style={{
              padding: "12px",
              width: "220px",
              fontSize: "16px",
              borderRadius: "8px",
              border: "1px solid #1c3558",
              background: "#115c33",
              color: "white",
            }}
          />

          <button
            type="submit"
            disabled={saving || loading || removing !== null}
            style={{
              ...btnBlue,
              ...buttonSize,
              opacity: saving || loading || removing !== null ? 0.6 : 1,
            }}
            onMouseEnter={hoverEnter}
            onMouseLeave={hoverLeave}
          >
            {saving ? "Saving..." : "⭐ Add Stock"}
          </button>
        </form>

        <Link
          href="/"
          style={{ ...btnNavy, ...buttonSize }}
          onMouseEnter={hoverEnter}
          onMouseLeave={hoverLeave}
        >
          🏠 Home
        </Link>
      </div>

      <div style={{
        background: "#164c61",
        padding: "20px",
        borderRadius: "10px",
        border: "1px solid #1c3558",
      }}>
        <h2 style={{ color: "#fbdd59", marginBottom: "20px" }}>
          My Saved Stocks
        </h2>

        {!loading && stocks.length === 0 && (
          <p style={{ color: "#c9de25" }}>
            Your watchlist is empty.
          </p>
        )}

        {analyticsLoading && (
          <p style={{ color: "#9cc9ff" }}>Loading analytics...</p>
        )}

        {analyticsError && (
          <p style={{ color: "#ff9999" }}>
            Analytics error: {analyticsError}
          </p>
        )}

        {!loading && !analyticsLoading &&
          !analyticsError && stocks.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table style={{
              width: "100%",
              minWidth: "1050px",
              borderCollapse: "collapse",
            }}>
              <thead>
                <tr style={{ color: "#fbdd59", textAlign: "left" }}>
                  {columns.map((column) => (
                    <th key={column.field} style={cell}>
                      {column.title}
                    </th>
                  ))}
                  <th style={cell}>Action</th>
                </tr>
              </thead>

              <tbody>
                {stocks.map((ticker) => {
                  const row = rows.find((r) => r["Code"] === ticker);

                  return (
                    <tr key={ticker} style={{
                      color: "#c9de25",
                      borderBottom: "1px solid #1c3558",
                    }}>
                      {columns.map((column) => (
                        <td key={column.field} style={cell}>
                          {column.field === "Code"
                            ? ticker
                            : displayValue(row, column.field)}
                        </td>
                      ))}

                      <td style={cell}>
                        <div style={{
                          display: "flex",
                          gap: "8px",
                          alignItems: "center",
                        }}>
                          <Link
                            href={`/lookup?code=${encodeURIComponent(ticker)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ ...btnLime, ...buttonSize }}
                            onMouseEnter={hoverEnter}
                            onMouseLeave={hoverLeave}
                          >
                            Report ⧉
                          </Link>

                          <button
                            type="button"
                            disabled={removing !== null || saving || loading}
                            onClick={() => removeStock(ticker)}
                            style={{
                              ...btnRed,
                              ...buttonSize,
                              opacity:
                                removing !== null || saving || loading
                                  ? 0.6 : 1,
                            }}
                            onMouseEnter={hoverEnter}
                            onMouseLeave={hoverLeave}
                          >
                            {removing === ticker
                              ? "Removing..."
                              : "❌ Remove"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}