import { ImageResponse } from "next/og";

export const alt = "My Branson Vacation — family condos near Table Rock Lake";
export const size = { width: 1200, height: 630 };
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
          padding: "72px",
          background: "linear-gradient(135deg, #0c4a6e 0%, #075985 46%, #0ea5e9 100%)",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: 22,
              background: "#ffffff",
              color: "#0c4a6e",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              marginRight: 22,
            }}
          >
            MB
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#fde68a" }}>
            Summers Vacations
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 74, lineHeight: 1.05 }}>
            My Branson Vacation
          </div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 34, color: "#e0f2fe" }}>
            Family condos near Table Rock Lake
          </div>
          <div style={{ display: "flex", marginTop: 16, fontSize: 26, color: "#fde68a" }}>
            We take care of you
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
