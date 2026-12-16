"use client";

import { useUser } from "@clerk/nextjs";

export default function WatchlistPage() {
  const { isSignedIn } = useUser();

  if (!isSignedIn) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "linear-gradient(180deg, #133f05, #310812)",
          color: "white",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Arial",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <h1>Please Sign In</h1>
          <p>You must be signed in to access your watchlist.</p>
          <a
            href="/sign-in"
            style={{
              display: "inline-block",
              marginTop: "20px",
              padding: "12px 24px",
              backgroundColor: "#2196F3",
              color: "white",
              borderRadius: "8px",
              textDecoration: "none",
            }}
          >
            Login
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #133f05, #310812)",
        color: "white",
        padding: "40px",
        fontFamily: "Arial",
      }}
    >
      <h1
        style={{
          color: "#fbdd59",
          marginBottom: "20px",
        }}
      >
        ⭐ My Watchlist
      </h1>

      <p
        style={{
          color: "#c9de25",
          marginBottom: "30px",
          fontSize: "18px",
        }}
      >
        Stocks Saved: 0 / 30
      </p>
      
<div
  style={{
    display: "flex",
    gap: "10px",
    marginBottom: "30px",
    flexWrap: "wrap",
  }}
>
  <input
    type="text"
    placeholder="Enter ASX Code"
    style={{
      padding: "12px",
      fontSize: "16px",
      borderRadius: "8px",
      border: "1px solid #1c3558",
      backgroundColor: "#115c33",
      color: "white",
      width: "220px",
      textTransform: "uppercase",
    }}
  />

  <button
    style={{
      padding: "12px 24px",
      borderRadius: "8px",
      border: "none",
      backgroundColor: "#2196F3",
      color: "white",
      fontWeight: "600",
      cursor: "pointer",
    }}
  >
    ⭐ Add Stock
  </button>
</div>
      <div
        style={{
          backgroundColor: "#102544",
          borderRadius: "10px",
          padding: "20px",
          border: "1px solid #1c3558",
        }}
      >
        <p style={{ color: "#9cc9ff" }}>
          Your watchlist is currently empty.
        </p>

        <p style={{ color: "#c9de25" }}>
          Search for a stock and add it to your watchlist.
        </p>
      </div>
    </div>
  );
}
