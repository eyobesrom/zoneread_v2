import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "ZoneRead. Read the deal. Track the deal. Stay in control.";

/* Link previews matter here: distribution is trainers and parents sharing a link in a
 text thread, and a blank or off-brand preview reads as untrustworthy.
 Must match the live hero: a preview that contradicts the page is worse than none.
 NOTE: Satori requires explicit display:flex on any element with >1 child. */
export default function OG() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "#FFFFFF",
        color: "#14263F",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        padding: "72px 80px",
        textAlign: "center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 34 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 10,
            background: "#14263F",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
            fontWeight: 700,
            color: "#fff",
            gap: 3,
          }}
        >
          <div style={{ display: "flex" }}>ZR</div>
          <div
            style={{
              width: 21,
              height: 3,
              background: "#E8B93B",
              borderRadius: 2,
              display: "flex",
            }}
          />
        </div>
        <div style={{ fontSize: 27, fontWeight: 700, letterSpacing: "-0.5px", display: "flex" }}>
          ZoneRead
        </div>
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 25,
          color: "#0E4C47",
          letterSpacing: "3px",
          fontWeight: 700,
          marginBottom: 26,
        }}
      >
        PAID ONLY BY THE ATHLETE
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 62,
          fontWeight: 700,
          letterSpacing: "-2px",
          lineHeight: 1.08,
          maxWidth: 900,
          justifyContent: "center",
        }}
      >
        Read the deal. Track the deal. Stay in control.
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 25,
          color: "#5B6B7F",
          marginTop: 30,
          maxWidth: 780,
          lineHeight: 1.4,
          justifyContent: "center",
        }}
      >
        ZoneRead reads any NIL deal in plain English, flags what could cost you, and keeps every
        deal on track.
      </div>
    </div>,
    { ...size }
  );
}
