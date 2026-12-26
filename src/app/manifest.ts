import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SFX Altar Servers Ministry",
    short_name: "SFX Servers",
    description: "Altar Servers Management Platform — St. Francis Xavier Church, Chinchwad",
    start_url: "/portal",
    display: "standalone",
    background_color: "#FAF8F2",
    theme_color: "#641E29",
  };
}
