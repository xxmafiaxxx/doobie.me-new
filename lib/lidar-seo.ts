import type { Metadata } from "next";
import { absUrl, site } from "./site";

type LidarPage = "funding" | "map";
const pages = {
  funding: {
    path: "/lidar",
    name: "Brooklyn & NYC Drone LiDAR Mapping",
    title: "Brooklyn & NYC Drone LiDAR Mapping | Fund the Fleet",
    description: "Support Brooklyn and NYC drone LiDAR mapping with a one-time Stripe contribution. Watch drone footage, explore the city map demo and discuss robotics data licenses.",
  },
  map: {
    path: "/lidar/map",
    name: "Brooklyn & NYC LiDAR Map Demo",
    title: "Brooklyn & NYC LiDAR Map | Drone Survey Demo",
    description: "Explore a GPS map demo of Brooklyn and NYC LiDAR survey sectors, synthetic point clouds and flight paths. Live drone mapping and robotics datasets are planned.",
  },
} satisfies Record<LidarPage, { path: string; name: string; title: string; description: string }>;

export function lidarMetadata(page: LidarPage): Metadata {
  const info = pages[page];
  const image = { url: absUrl("/lidar/opengraph-image"), width: 1200, height: 630, alt: "Doobie Spatial — proposed Brooklyn and NYC drone LiDAR mapping network" };
  return {
    title: { absolute: `${info.title} | Doobie` },
    description: info.description,
    alternates: { canonical: absUrl(info.path) },
    keywords: ["Brooklyn LiDAR mapping", "NYC drone mapping", "New York City LiDAR", "drone LiDAR crowdfunding", "robotics spatial data", "point cloud mapping", "LiDAR map demo", "proposed live city mapping"],
    category: "Technology",
    openGraph: { type: "website", locale: site.locale, siteName: "Doobie Spatial", url: absUrl(info.path), title: info.title, description: info.description, images: [image] },
    twitter: { card: "summary_large_image", title: info.title, description: info.description, images: [image], creator: "@doobiedrone" },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  };
}

/** Describes a proposed service, never an existing dataset or active flight. */
export function lidarSchemas(page: LidarPage): Record<string, unknown> {
  const info = pages[page];
  const url = absUrl(info.path);
  const organization = { "@id": `${absUrl("/")}#organization` };
  const serviceId = `${absUrl("/lidar")}#planned-mapping-service`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": `${url}#webpage`, url, name: info.name, description: info.description,
        inLanguage: "en-US", publisher: organization,
        breadcrumb: { "@id": `${url}#breadcrumb` },
        about: { "@id": serviceId },
        relatedLink: absUrl(page === "map" ? "/lidar" : "/lidar/map"),
        primaryImageOfPage: { "@type": "ImageObject", url: absUrl("/lidar/opengraph-image"), width: 1200, height: 630 },
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
          { "@type": "ListItem", position: 2, name: "Drone LiDAR mapping", item: absUrl("/lidar") },
          ...(page === "map" ? [{ "@type": "ListItem", position: 3, name: "City map demo", item: url }] : []),
        ],
      },
      {
        "@type": "Service", "@id": serviceId,
        name: "Proposed Brooklyn and NYC drone LiDAR mapping program",
        serviceType: "Planned aerial LiDAR surveying and robotics spatial data licensing",
        description: "Prelaunch drone LiDAR mapping initiative accepting one-time equipment funding contributions through Stripe. Live surveys, point-cloud publication and commercial data licenses are planned, subject to approvals, survey validation and agreed terms. Current map data is synthetic demonstration data.",
        url: absUrl("/lidar"), provider: organization,
        areaServed: [
          { "@type": "Place", name: "Brooklyn, New York City" },
          { "@type": "City", name: "New York City", containedInPlace: { "@type": "State", name: "New York" } },
        ],
      },
    ],
  };
}
