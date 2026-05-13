import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg,#4f46e5 0%,#7c3aed 55%,#312e81 100%)",
          color: "#fafafa",
          fontSize: 96,
          fontWeight: 800,
          fontFamily: "system-ui,sans-serif",
        }}
      >
        P
      </div>
    ),
    { ...size },
  );
}
