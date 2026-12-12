import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://yojanavaani.vercel.app/", changeFrequency: "weekly", priority: 1 },
    { url: "https://yojanavaani.vercel.app/how-well-it-works", changeFrequency: "weekly", priority: 0.5 },
  ];
}
