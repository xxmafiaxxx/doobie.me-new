import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "Doobie Spatial — proposed Brooklyn and NYC drone LiDAR mapping network";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function LidarOpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", background: "#0d1722", color: "#e8f1f7", padding: "52px 64px", fontFamily: "sans-serif", position: "relative", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "baseline" }}><span style={{ fontSize: 38, fontWeight: 700 }}>doobie</span><span style={{ fontSize: 23, color: "#74ded7" }}>/ spatial</span></div>
        <div style={{ display: "flex", border: "1px solid #35525e", borderRadius: 5, padding: "10px 14px", color: "#edbd67", fontSize: 16, letterSpacing: 2 }}>PRELAUNCH INITIATIVE</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 650 }}>
          <span style={{ fontSize: 18, color: "#74ded7", letterSpacing: 3, marginBottom: 18 }}>BROOKLYN / NEW YORK CITY</span>
          <span style={{ fontSize: 69, lineHeight: 1.08, letterSpacing: -3, fontWeight: 700 }}>Mapping the city robots see.</span>
          <span style={{ fontSize: 24, lineHeight: 1.5, color: "#9eb3c4", marginTop: 24 }}>Drone LiDAR. Public map previews.<br />Future spatial data for robotics.</span>
        </div>
        <div style={{ display: "flex", position: "relative", width: 340, height: 280, border: "1px solid #2d4d5d", background: "#102430", borderRadius: 8 }}>
          {Array.from({ length: 96 }, (_, n) => <div key={n} style={{ display: "flex", position: "absolute", left: 20 + n % 12 * 26, top: 20 + Math.floor(n / 12) * 30, width: 4, height: 4 + n % 5 * 7, borderRadius: 2, background: n % 4 === 0 ? "#c3df85" : "#55d2cd", opacity: .55 + n % 3 * .2 }} />)}
          <div style={{ display: "flex", position: "absolute", bottom: 10, left: 18, color: "#9eb3c4", fontSize: 10, letterSpacing: 2 }}>ILLUSTRATIVE SCAN PREVIEW</div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #2b3e4a", paddingTop: 20, fontSize: 19 }}><span style={{ color: "#9eb3c4" }}>Help fund the drones + LiDAR equipment</span><span style={{ color: "#74ded7" }}>doobie.me/lidar</span></div>
    </div>,
    size,
  );
}
