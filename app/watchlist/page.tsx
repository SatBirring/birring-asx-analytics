"use client";

import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { useUser, useSession } from "@clerk/nextjs";
import Link from "next/link";
import { createClerkSupabaseClient } from "@/lib/supabase";
import {
  btnBlue,
  btnNavy,
  btnLime,
  btnRed,
  hoverEnter,
  hoverLeave,
} from "@/components/ButtonStyles";

type Row = {
  code: string;
  price: number;
  momentum: string;
  finalScore: number;
  standing: number;
  pevalue: string;
  category: string;
};

const cell: CSSProperties = { padding: "10px" };

const buttonSize: CSSProperties = {
  padding: "10px 18px",
  fontSize: "16px",
  marginRight: 0,
  marginBottom: 0,
  border: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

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

  // LOAD SAVED STOCKS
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
          setError(e instanceof Error ? e.message : "Load failed");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, user, session]);

  // LOAD CSV ANALYTICS
  useEffect(() => {
    if (loading) return;

    if (!stocks.length) {
      setRows([]);
      setAnalyticsLoading(false);
      return;
    }

    const controller = new AbortController();

    async function load() {
      setAnalyticsLoading(true);
      setRows([]);

      try {
        const codes = encodeURIComponent(stocks.join(","));
        const res = await fetch(`/api/watchlistData?codes=${codes}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Analytics error: ${res.status}`);

        const data = await res.json();
        if (!controller.signal.aborted) setRows(data.rows ?? []);
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : "Analytics failed");
        }
      } finally {
        if (!controller.signal.aborted) setAnalyticsLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [stocks, loading]);

  // ADD STOCK
  async function addStock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ticker = code.trim().toUpperCase();

    if (saving || removing || loading) return;
    if (!ticker) return setError("Enter an ASX code.");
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

      setStocks((s) => [...s, ticker]);
      setCode("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to add stock");
    } finally {
      setSaving(false);
    }
  }

  // REMOVE STOCK
  async function removeStock(ticker: string) {
    if (!user || !session || saving || removing || loading) return;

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

      setStocks((s) => s.filter((x) => x !== ticker));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to remove stock");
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

      {loading && <p>Loading watchlist...</p>}
      {error && <p style={{ color: "#ff9999" }}>{error}</p>}

      {/* ADD STOCK AND NAVIGATION */}
      <div style={{
        display: "flex",
        gap: "10px",
        flexWrap: "wrap",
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

      {/* PERSONALISED ANALYTICS TABLE */}
      <div style={{
        background: "#164c61",
        padding: "20px",
        borderRadius: "10px",
        border: "1px solid #1c3558",
      }}>
        <h2 style={{
          color: "#fbdd59",
          marginBottom: "20px",
        }}>
          My Saved Stocks
        </h2>

        {!loading && stocks.length === 0 && (
          <p style={{ color: "#c9de25" }}>
            Your watchlist is empty.
          </p>
        )}

        {analyticsLoading && <p>Loading analytics...</p>}

        {!loading && !analyticsLoading && stocks.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table style={{
              width: "100%",
              minWidth: "850px",
              borderCollapse: "collapse",
            }}>
              <thead>
                <tr style={{ color: "#fbdd59", textAlign: "left" }}>
                  {[
                    "Code",
                    "Price",
                    "Momentum",
                    "Final Score",
                    "Market Standing",
                    "PE Valuation",
                    "Verdict",
                    "Action",
                  ].map((h) => (
                    <th key={h} style={cell}>{h}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {stocks.map((ticker) => {
                  const r = rows.find((x) => x.code === ticker);

                  return (
                    <tr key={ticker} style={{
                      color: "#c9de25",
                      borderBottom: "1px solid #1c3558",
                    }}>
                      <td style={{ ...cell, fontWeight: 600 }}>{ticker}</td>
                      <td style={cell}>{r?.price ?? "—"}</td>
                      <td style={cell}>{r?.momentum ?? "—"}</td>
                      <td style={cell}>{r ? `${r.finalScore}%` : "—"}</td>
                      <td style={cell}>{r?.standing ?? "—"}</td>
                      <td style={cell}>{r?.pevalue ?? "—"}</td>
                      <td style={cell}>{r?.category ?? "Not in CSV"}</td>

                      <td style={cell}>

                        <div style={{ display: "flex", gap: "8px" }}>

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
                              opacity: removing !== null || saving || loading
                                ? 0.6 : 1,
                            }}
                            onMouseEnter={hoverEnter}
                            onMouseLeave={hoverLeave}
                          >
                            {removing === ticker ? "Removing..." : "❌ Remove"}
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