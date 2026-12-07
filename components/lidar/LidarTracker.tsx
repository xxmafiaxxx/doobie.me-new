"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Crosshair, Layers, Plane, Search, Download, Radio, MapPin } from "lucide-react";
import { sectors } from "./data";
import styles from "./tracker.module.css";
const GeoMap = dynamic(() => import("./GeoMap"), { ssr: false, loading: () => <div className={styles.loading}>Loading geographic map…</div> });
export default function LidarTracker() {
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState("");
  const [coverage, setCoverage] = useState(true);
  const [points, setPoints] = useState(true);
  const [tracks, setTracks] = useState(true);
  const sector = sectors[selected];
  const results = sectors.map((s, i) => ({ ...s, index: i })).filter(s => `${s.name} ${s.id} ${s.area}`.toLowerCase().includes(query.toLowerCase()));
  function download() {
    const blob = new Blob([JSON.stringify({ type: "FeatureCollection", demo: true, description: "Synthetic coverage footprints. Not surveyed LiDAR or navigation data.", features: sectors.map(s => ({ type: "Feature", properties: { id: s.id, name: s.name, synthetic: true }, geometry: { type: "Polygon", coordinates: [[[s.bounds[0][1], s.bounds[0][0]], [s.bounds[1][1], s.bounds[0][0]], [s.bounds[1][1], s.bounds[1][0]], [s.bounds[0][1], s.bounds[1][0]], [s.bounds[0][1], s.bounds[0][0]]]] } })) }, null, 2)], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "doobie-demo-coverage.geojson"; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className={styles.shell}>
    <header className={styles.header}><Link href="/" className={styles.brand}><Plane size={25} /> doobie<span>/ spatial</span></Link><nav aria-label="LiDAR navigation"><Link href="/lidar">The project</Link><Link href="/lidar/map" aria-current="page" className={styles.active}>City map</Link></nav><Link className={styles.fund} href="/lidar">Fund the next scan <ArrowUpRight size={16} /></Link></header>
    <div className={styles.status}><span><Radio size={14} /> BROOKLYN NYC / MAPPING NETWORK</span><span className={styles.demo}>DEMO MODE · No live feed connected</span><span>NEW YORK CITY / WGS 84</span></div>
    <div className={styles.workspace}>
      <aside className={styles.sidebar}><div className={styles.intro}><p className={styles.eyebrow}>THE CITY, IN A NEW DIMENSION</p><h1>Mapping the<br />world robots see.</h1><p>Explore survey sectors, flight paths and spatial data across New York City.</p></div>
        <label className={styles.search}><Search size={17} /><input aria-label="Search survey sectors" placeholder="Search area or survey ID" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <div className={styles.listHead}><span>SURVEY SECTORS</span><span>{results.length} results</span></div>
        <div className={styles.sectors}>{results.map(s => <button key={s.id} onClick={() => setSelected(s.index)} aria-pressed={selected === s.index} className={selected === s.index ? styles.selected : ""}><div><span className={styles.sectorId}>{s.id}</span><span className={styles.sample}>SAMPLE</span></div><h2>{s.name}</h2><p><MapPin size={12} />{s.area}</p><div className={styles.row}><span>{s.points} illustrative points</span><ArrowUpRight size={16} /></div></button>)}{!results.length && <p className={styles.empty}>No sectors match. Try Brooklyn or NYC-01.</p>}</div>
        <div className={styles.sideBottom}><Crosshair size={21} /><div><strong>Help map another block.</strong><p>Back the drones. Build the dataset.</p><Link href="/lidar">Explore the campaign →</Link></div></div>
      </aside>
      <section className={styles.mapArea} aria-label="Interactive geographic LiDAR demonstration map"><GeoMap selected={selected} onSelect={setSelected} coverage={coverage} points={points} tracks={tracks} />
        <div className={styles.mapTitle}><strong>NYC / Spatial explorer</strong><span>Illustrative scan coverage · Pan and zoom to explore</span></div>
        <fieldset className={styles.layers}><legend><Layers size={14} /> Map layers</legend><label><input type="checkbox" checked={points} onChange={e => setPoints(e.target.checked)} /> Synthetic point cloud</label><label><input type="checkbox" checked={coverage} onChange={e => setCoverage(e.target.checked)} /> Survey footprints</label><label><input type="checkbox" checked={tracks} onChange={e => setTracks(e.target.checked)} /> Sample flight paths</label></fieldset>
        <div className={styles.legend}><i /> Low elevation <span /> High elevation <b>Illustrative colors</b></div>
      </section>
      <aside className={styles.details}><p className={styles.eyebrow}>SELECTED SURVEY / DEMONSTRATION</p><h2>{sector.name}</h2><p className={styles.coords}>{sector.lat.toFixed(4)}° N / {Math.abs(sector.lng).toFixed(4)}° W</p><div className={styles.preview} aria-label="Illustrative point cloud elevation preview"><div /> <span>POINT CLOUD / SYNTHETIC PREVIEW</span></div><div className={styles.metrics}><div><span>ILLUSTRATIVE COUNT</span><strong>{sector.points}</strong></div><div><span>FLIGHT ALTITUDE</span><strong>{sector.altitude}<small> m</small></strong></div><div><span>COORDINATE SYSTEM</span><strong>WGS 84</strong></div><div><span>CAPTURE STATUS</span><strong>Simulated</strong></div></div><p className={styles.note}>All sectors, points and flight paths are synthetic examples. No drone is transmitting here. These previews are unsuitable for navigation or robot deployment.</p><button className={styles.download} onClick={download}><Download size={16} /> Download demo GeoJSON</button><div className={styles.license}><h3>Spatial intelligence for your fleet.</h3><p>Need point clouds for localization, simulation or route planning? Tell us your area and requirements.</p><a href={`mailto:hello@doobie.me?subject=${encodeURIComponent(`LiDAR data inquiry: ${sector.name}`)}&body=${encodeURIComponent("Area of interest:\nIntended robotics use:\nRequired format and accuracy:\nRefresh frequency:")}`}>Request a data license <ArrowUpRight size={16} /></a><span>LAS / LAZ and derived maps planned. Availability, accuracy and licensing confirmed per survey.</span></div></aside>
    </div><footer className={styles.footer}><span><i /> PRELAUNCH · ILLUSTRATIVE DATA</span><span>Built in Brooklyn. Spatial data for the robotics economy.</span><Link href="/lidar">Support the mapping network ↗</Link></footer>
  </div>;
}
