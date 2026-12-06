"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

function Follow({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();
  useEffect(() => { map.setView([latitude, longitude], map.getZoom()); }, [map, latitude, longitude]);
  return null;
}

export default function TelemetryMap({ latitude, longitude, name }: { latitude: number; longitude: number; name: string }) {
  return <MapContainer center={[latitude, longitude]} zoom={16} scrollWheelZoom={false} style={{ height: "100%", width: "100%", zIndex: 0 }}>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <CircleMarker center={[latitude, longitude]} radius={10} pathOptions={{ color: "#fff", weight: 3, fillColor: "#2576eb", fillOpacity: 1 }}><Tooltip>{name}</Tooltip></CircleMarker>
    <Follow latitude={latitude} longitude={longitude} />
  </MapContainer>;
}
