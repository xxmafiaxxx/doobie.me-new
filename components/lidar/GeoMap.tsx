"use client";
import { Fragment, useEffect } from "react";
import { MapContainer, TileLayer, Rectangle, CircleMarker, Polyline, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { sectors } from "./data";
function Focus({ selected }: { selected: number }) {
  const map = useMap();
  useEffect(() => { const s = sectors[selected]; map.flyTo([s.lat, s.lng], 15, { animate: false }); }, [map, selected]);
  return null;
}
export default function GeoMap({ selected, onSelect, coverage, points, tracks }: { selected: number; onSelect: (i: number) => void; coverage: boolean; points: boolean; tracks: boolean }) {
  return <MapContainer center={[40.704, -73.989]} zoom={14} style={{ height: "100%", width: "100%", background: "#14232e" }}>
    <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>' />
    {sectors.map((s, i) => <Fragment key={s.id}>
      {coverage && <Rectangle bounds={[[s.bounds[0][0], s.bounds[0][1]], [s.bounds[1][0], s.bounds[1][1]]]} pathOptions={{ color: i === selected ? "#62e7e3" : "#557f94", weight: 1, fillOpacity: i === selected ? .13 : .04, dashArray: "5 5" }} eventHandlers={{ click: () => onSelect(i) }} />}
      {tracks && <Polyline positions={[[s.lat - .002, s.lng - .004], [s.lat - .002, s.lng + .004], [s.lat, s.lng + .004], [s.lat, s.lng - .004], [s.lat + .002, s.lng - .004], [s.lat + .002, s.lng + .002]]} pathOptions={{ color: "#edbd67", weight: 2, opacity: .75 }} />}
      {points && Array.from({ length: 144 }, (_, n) => <CircleMarker key={n} center={[s.lat - .0025 + Math.floor(n / 12) * .00045, s.lng - .0035 + (n % 12) * .0006]} radius={1.5 + n % 2} pathOptions={{ color: n % 4 === 0 ? "#a5eb83" : "#53cfd8", stroke: false, fillOpacity: .8 }} interactive={false} />)}
      <CircleMarker center={[s.lat, s.lng]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#edbd67", fillOpacity: 1 }} eventHandlers={{ click: () => onSelect(i) }}><Tooltip direction="top" permanent>{s.id} · DEMO</Tooltip></CircleMarker>
    </Fragment>)}
    <Focus selected={selected} />
  </MapContainer>;
}
