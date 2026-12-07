import Image from "next/image";
import styles from "./media.module.css";
export default function DroneMedia() {
  return <section className={styles.section} aria-labelledby="drone-media-title">
    <div className={styles.heading}><div><p>BROOKLYN, FROM ABOVE</p><h2 id="drone-media-title">Real city. Bigger perspective.</h2></div><span>The aerial perspective behind our mapping ambition.</span></div>
    <div className={styles.grid}><figure className={styles.photo}><Image src="https://images.unsplash.com/photo-1473968512647-3e447244af8f?auto=format&fit=crop&w=1200&q=85" alt="Quadcopter drone in flight, illustrating the aircraft behind aerial mapping" fill sizes="(max-width: 760px) 100vw, 40vw" /><figcaption>Drone aircraft / reference image · <a href="https://images.unsplash.com/photo-1473968512647-3e447244af8f">Unsplash</a><br />Illustrative equipment, not our deployed fleet.</figcaption></figure>
      <figure className={styles.film}><iframe src="https://www.youtube-nocookie.com/embed/kEEY8UiKHaM" title="Drone Brooklyn Heights, NYC — independent aerial reference footage" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /><figcaption><a href="https://www.youtube.com/watch?v=kEEY8UiKHaM" target="_blank" rel="noreferrer">Watch: Drone Brooklyn Heights, NYC ↗</a><span>Third-party aerial reference footage. Not a Doobie flight or live LiDAR feed.</span></figcaption></figure></div>
  </section>;
}
