"use client";

import "./globals.css";

/** The last net: the frame of the app itself broke, so nothing of it can be used here. */
export default function GlobalError() {
  return (
    <html lang="en">
      <body>
        <title>MIMO</title>
        <main
          style={{
            minHeight: "100dvh",
            display: "grid",
            placeContent: "center",
            justifyItems: "center",
            gap: 14,
            padding: 24,
            textAlign: "center",
            fontFamily: "system-ui, sans-serif",
            color: "#fff",
            background: "linear-gradient(#2546d8, #7f94f7 55%, #3d5fe6 56%, #2342c9)",
          }}
        >
          <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.03em" }}>MIMO didn’t open</h1>
          <p style={{ fontSize: 18, maxWidth: 420 }}>Check your connection, then try again. Your words and answers are safe.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ minHeight: 54, padding: "0 28px", borderRadius: 16, background: "#e9ff5e", color: "#15171e", fontSize: 18, fontWeight: 700 }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
