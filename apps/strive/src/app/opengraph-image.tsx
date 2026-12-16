import { ImageResponse } from "next/og";

export const alt = "Strive Performance Nutrition — Authentic Gym Supplements in Lebanon";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#050505",
          color: "#f6f4ec",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "10px",
            background: "#c8ff2c",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <svg width="64" height="46" viewBox="0 0 88 64">
              <g fill="#c8ff2c" transform="skewX(-12)">
                <rect x="8" y="48" width="12" height="12" rx="1.5" />
                <rect x="26" y="32" width="12" height="28" rx="1.5" />
                <rect x="44" y="16" width="12" height="44" rx="1.5" />
                <rect x="62" y="2" width="14" height="58" rx="1.5" />
              </g>
            </svg>
            <span
              style={{
                fontSize: "40px",
                fontWeight: 800,
                letterSpacing: "0.14em",
                color: "#f6f4ec",
              }}
            >
              STRIVE
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              border: "1px solid rgba(200, 255, 44, 0.45)",
              borderRadius: "999px",
              padding: "10px 22px",
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#c8ff2c",
            }}
          >
            Lebanon · Sports Nutrition
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "74px",
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: "-0.02em",
              color: "#f6f4ec",
            }}
          >
            Authentic Gym Supplements in Lebanon.
          </div>
          <div
            style={{
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#a7ad9e",
            }}
          >
            Whey protein, creatine monohydrate, pre-workout, and daily essentials from trusted global brands.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(246, 244, 236, 0.16)",
            paddingTop: "26px",
            fontSize: "22px",
            color: "#d9ddd2",
          }}
        >
          <span>Cash on Delivery &amp; Wish Transfer</span>
          <span style={{ color: "#c8ff2c", fontWeight: 700 }}>www.strivesuppslb.com</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
