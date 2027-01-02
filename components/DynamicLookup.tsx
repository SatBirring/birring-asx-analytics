"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useParams } from "next/navigation";

import styles from "./LookupGrid.module.css";

import SearchBar from "@/components/SearchBar";
import StockInfoBlock from "@/components/blocks/StockInfoBlock";
import PriceProfileBlock from "@/components/blocks/PriceProfileBlock";
import PriceLimitsBlock from "@/components/blocks/PriceLimitsBlock";
import MainVerdictBlock from "@/components/blocks/MainVerdictBlock";
import SupportingIndicatorsBlock from "@/components/blocks/SupportingIndicatorsBlock";
import RiskBlock from "@/components/blocks/RiskBlock";
import MacroMicroBlock from "@/components/blocks/MacroMicroBlock";
import SecondarySupportSignalsBlock from "@/components/blocks/SecondarySupportSignalsBlock";
import DelayedLivePrice from "@/components/blocks/DelayedLivePrice";
import FiftyTwoWeekChart from "@/components/FiftyTwoWeekChart";

function LookupContent() {
  const [results, setResults] = useState<any[]>([]);

  // NEW: read both URL path params AND search params
  const params = useParams();
  const searchParams = useSearchParams();

  const autoCode =
    (params?.code as string) ||
    searchParams.get("code") ||
    "";

  useEffect(() => {
  if (!autoCode) return;

  const controller = new AbortController();

  async function autoSearch() {
    try {
      const ticker = autoCode.trim().toUpperCase();

      const res = await fetch(
        `/api/mainwebdata?code=${encodeURIComponent(ticker)}`,
        {
          cache: "no-store",
          signal: controller.signal,
        }
      );

      if (!res.ok) {
        throw new Error(`Lookup failed (${res.status})`);
      }

      const data = await res.json();

      if (!controller.signal.aborted) {
        setResults(Array.isArray(data.rows) ? data.rows.slice(0, 1) : []);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        console.error("Automatic lookup failed:", err);
        setResults([]);
      }
    }
  }

  void autoSearch();

  return () => controller.abort();
}, [autoCode]);

  return (
    <>
      <SearchBar onResult={setResults} prefill={autoCode || ""} />

      {results.length === 0 && (
        <p style={{ marginTop: "20px" }}>No results yet. Try searching.</p>
      )}

      {results.length > 0 && (
        <div style={{ marginTop: "20px" }}>
          <h2>Results</h2>

          {results.map((row, index) => (
            <div key={index} className={styles.grid}>
              
              {/* FULL WIDTH */}
              <div className={styles.fullWidth}>
                <StockInfoBlock row={row} />
              </div>

              <div className={styles.fullWidth}>
                <FiftyTwoWeekChart code={row.code || row["Code"]} />
              </div>

              <div className={styles.fullWidth}>
                <MainVerdictBlock row={row} />
              </div>

              {/* FIRST PAIR */}
              <div className={styles.block550}>
                <PriceProfileBlock row={row} />
              </div>

              <div className={styles.block500}>
                <PriceLimitsBlock row={row} />
              </div>

              <div className={styles.block550}>
                <SupportingIndicatorsBlock row={row} />
              </div>

              {/* AUTO-FIT REMAINING */}
              <div className={styles.block500}>
                <SecondarySupportSignalsBlock row={row} />
              </div>

              <div className={styles.block550}>
                <RiskBlock row={row} />
              </div>

              <div className={styles.block550}>
                <MacroMicroBlock row={row} />
              </div> 

              
              
              <div className={styles.block500}>
                <DelayedLivePrice code={row["Code"]} />
              </div>

            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function DynamicLookup() {
  return (
    <Suspense fallback={<p>Loading search...</p>}>
      <LookupContent />
    </Suspense>
  );
}
