import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kavijam",
    short_name: "Kavijam",
    description: "Write poems together, one line at a time.",
    start_url: "/feed",
    display: "standalone",
    background_color: "#faf6ef",
    theme_color: "#1f2147",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
