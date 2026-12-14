"use client";

/** Last-resort boundary for errors in the root layout itself. Must render
 *  its own <html>/<body>; providers are unavailable here, so no hooks. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#FAF6EE", color: "#231812", fontFamily: "system-ui, sans-serif", padding: 24 }}>
        <div style={{ maxWidth: 440, textAlign: "center", border: "1px solid #EBDDC9", borderRadius: 16, padding: 32, background: "#FFFCF6" }}>
          <h1 style={{ fontSize: 18, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ fontSize: 14, color: "#5C4A3F", margin: "0 0 20px", lineHeight: 1.5 }}>Please try again. If it keeps happening, contact the Janman team.</p>
          {error.digest && <p style={{ fontSize: 11, color: "#8A7766", fontFamily: "monospace" }}>ref: {error.digest}</p>}
          <button onClick={() => reset()} style={{ background: "#C8431F", color: "#FFFCF6", border: 0, borderRadius: 10, padding: "10px 18px", fontWeight: 600, cursor: "pointer" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
