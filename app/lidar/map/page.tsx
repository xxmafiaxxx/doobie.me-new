import LidarTracker from "@/components/lidar/LidarTracker";
import JsonLd from "@/components/seo/JsonLd";
import { lidarMetadata, lidarSchemas } from "@/lib/lidar-seo";

export const metadata = lidarMetadata("map");
export default function Page() {
  return <><JsonLd data={lidarSchemas("map")} /><LidarTracker /></>;
}
