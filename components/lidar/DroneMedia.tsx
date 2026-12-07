import Image from "next/image";
import { ArrowUpRight, Play } from "lucide-react";
import styles from "./media.module.css";
export default function DroneMedia() {
  return <section className={styles.section} id="footage" aria-labelledby="drone-media-title">
    <div className={styles.heading}><div><p>THE VIEW THAT STARTS IT ALL</p><h2 id="drone-media-title">Brooklyn.<br /><em>From a different altitude.</em></h2></div><span>A familiar city. An entirely new layer of possibility. Watch the aerial perspective behind our mapping ambition.</span></div>
    <div className={styles.grid}>
      <figure className={styles.film}><div className={styles.filmLabel}><Play size={13} fill="currentColor" /><span>BROOKLYN HEIGHTS / AERIAL REFERENCE</span><span>NYC</span></div><iframe src="https://www.youtube-nocookie.com/embed/kEEY8UiKHaM" title="Drone Brooklyn Heights, NYC — independent aerial reference footage" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /><figcaption><a href="https://www.youtube.com/watch?v=kEEY8UiKHaM" target="_blank" rel="noreferrer">Watch on YouTube <ArrowUpRight size={13} /></a><span>Third-party aerial reference footage. Not a Doobie flight or live LiDAR feed.</span></figcaption></figure>
      <div className={styles.photos}><figure className={styles.photo}><Image src="https://images.unsplash.com/photo-1495811853829-7f743aca3770?auto=format&fit=crop&w=1000&q=85" alt="Drone aircraft illustrating the tools used for aerial surveying" fill sizes="(max-width: 760px) 100vw, 30vw" /><figcaption><span>THE AIRCRAFT</span><strong>A different point of view.</strong></figcaption></figure><div className={styles.photoText}><span>SENSING / POSITIONING / PROCESSING</span><p>Every useful dataset begins with a carefully planned capture.</p><a href="#back">Help equip the mission <ArrowUpRight size={15} /></a><small>Stock aircraft imagery via Unsplash. Illustrative equipment, not our deployed fleet.</small></div></div>
    </div>
  </section>;
}
