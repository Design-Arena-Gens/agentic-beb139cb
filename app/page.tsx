"use client";

import "./globals.css";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

const Scene = dynamic(() => import("../components/MiniValleyScene"), {
  ssr: false,
});

export default function Page() {
  const [subtitle, setSubtitle] = useState<null | { speaker: string; text: string }>(null);
  const [playing, setPlaying] = useState(true);
  const startedRef = useRef<number | null>(null);

  const subtitles = useMemo(
    () => [
      { t: 0.9, speaker: "JAX", text: "Come on, Nino! If you're slow, we won?t make it!" },
      { t: 4.2, speaker: "NINO", text: "Wait! This bag is too heavy!" }
    ],
    []
  );

  useEffect(() => {
    if (!playing) return;
    startedRef.current = performance.now();
    let subtitleIndex = 0;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (startedRef.current == null) return;
      const elapsed = (performance.now() - startedRef.current) / 1000;
      if (subtitleIndex < subtitles.length && elapsed >= subtitles[subtitleIndex].t) {
        setSubtitle(subtitles[subtitleIndex]);
        subtitleIndex += 1;
      }
      if (elapsed > 2.8 && subtitle?.speaker === "JAX") {
        setSubtitle(null);
      }
      if (elapsed > 6.7 && subtitle?.speaker === "NINO") {
        setSubtitle(null);
      }
      if (elapsed >= 8.0) {
        cancelAnimationFrame(raf);
        setPlaying(false);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main>
      <header className="header">
        <span className="title">Miniature Valley Chase ? JAX & NINO</span>
      </header>
      <div className="stage">
        <Scene playing={playing} />
        <div className="controls">
          <button className="btn" onClick={() => setPlaying((p) => !p)}>
            {playing ? "Pause" : "Play"}
          </button>
          {!playing && (
            <button
              className="btn"
              onClick={() => {
                setSubtitle(null);
                setPlaying(true);
              }}
            >
              Replay
            </button>
          )}
        </div>
        <div className="overlay">
          {subtitle && (
            <div className="subtitle">
              <span className="speaker">{subtitle.speaker}:</span>
              <span>{subtitle.text}</span>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

