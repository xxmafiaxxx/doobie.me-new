"use client";

import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import Analytics from "@/components/seo/Analytics";

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const consolePage = pathname === "/lidar" || pathname.startsWith("/lidar/") || pathname === "/login" || pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  if (consolePage) return <main id="main">{children}</main>;
  return <><Analytics /><Header /><main id="main">{children}</main><Footer /></>;
}
