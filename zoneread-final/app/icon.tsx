import { ImageResponse } from "next/og";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/* ZR monogram with the gold chalk stroke, the logo, at favicon scale. */
export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "#0E1B2E",
        color: "#F4F7FB",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 15,
        fontWeight: 700,
        letterSpacing: "-0.5px",
        gap: 2,
      }}
    >
      ZR
      <div style={{ width: 15, height: 2, background: "#E8B93B", borderRadius: 1 }} />
    </div>,
    { ...size }
  );
}
