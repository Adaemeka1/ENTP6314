"use client";

// The self-playing app tour at /demo: a clock, five scenes, captions and the
// recording controls. Everything shown is derived from the clock, so jumping to a
// scene or pausing is always consistent. Nothing here touches the database.

import { useCallback, useEffect, useRef, useState } from "react";
import { SceneHome, ScenePathA, ScenePathB } from "@/components/demo/StorefrontScenes";
import { SceneOnTheWay, SceneRepair } from "@/components/demo/SplitScenes";
import { PACES, SCENES, SCENE_STARTS, TOTAL_SECONDS } from "@/components/demo/script";
import { sampleIssuePhoto } from "@/lib/samplePhoto";
import "./demo.css";

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;
const CONTROLS_HEIGHT = 76;

const clockText = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");

export function DemoTour() {
  const [time, setTime] = useState(0); // seconds of the script
  const [, setBeat] = useState(0); // redraws even when paused, so timers on screen hold still
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [clean, setClean] = useState(false);
  const [paceId, setPaceId] = useState(PACES[0].id);
  const [run, setRun] = useState(0); // bumps to restart the current scene from scratch
  const [scale, setScale] = useState(0);
  const [photoUrl, setPhotoUrl] = useState("");

  const stretch = PACES.find((p) => p.id === paceId)?.stretch ?? 1;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const stretchRef = useRef(stretch);
  stretchRef.current = stretch;

  useEffect(() => {
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const passed = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (playingRef.current) setTime((t) => Math.min(TOTAL_SECONDS, t + passed / stretchRef.current));
      setBeat((b) => b + 1);
    }, 100);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (time >= TOTAL_SECONDS) setPlaying(false);
  }, [time]);

  // Fit the 16:9 stage to the window.
  useEffect(() => {
    const fit = () => {
      const height = window.innerHeight - (clean ? 0 : CONTROLS_HEIGHT);
      setScale(Math.min(window.innerWidth / STAGE_WIDTH, height / STAGE_HEIGHT));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [clean]);

  useEffect(() => {
    let url = "";
    sampleIssuePhoto()
      .then((file) => {
        url = URL.createObjectURL(file);
        setPhotoUrl(url);
      })
      .catch(() => {});
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, []);


  const restart = useCallback(() => {
    setTime(0);
    setRun((r) => r + 1);
    setPlaying(false);
  }, []);

  const jump = useCallback((index: number) => {
    setTime(SCENE_STARTS[index]);
    setRun((r) => r + 1);
  }, []);

  const toggle = useCallback(() => {
    if (time >= TOTAL_SECONDS) {
      setTime(0);
      setRun((r) => r + 1);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  }, [time]);

  // Keyboard: Space play/pause, R restart, 1 to 5 scenes, C captions, Esc show controls.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape") {
        setPlaying(false);
        setClean(false);
      } else if (e.key.toLowerCase() === "r") restart();
      else if (e.key.toLowerCase() === "c") setCaptions((c) => !c);
      else if (/^[1-5]$/.test(e.key)) jump(Number(e.key) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, restart, jump]);

  let index = 0;
  for (let i = 0; i < SCENES.length; i++) if (time >= SCENE_STARTS[i]) index = i;
  const scene = SCENES[index];
  const t = time - SCENE_STARTS[index];
  const caption = [...scene.captions].reverse().find(([at]) => t >= at)?.[1] ?? "";
  const key = index + "-" + run;
  // Clean recording: once playing (or finished), nothing but the stage is on screen.
  const hidden = clean && (playing || time >= TOTAL_SECONDS);

  return (
    <div className={"demo-root" + (hidden ? " demo-clean" : "")}>
      <div className="demo-fit" style={{ bottom: clean ? 0 : CONTROLS_HEIGHT }}>
        {/* Nothing inside the stage can be clicked or submitted by a person. */}
        <div
          className="demo-stage"
          style={{ transform: `translate(-50%, -50%) scale(${scale})`, opacity: scale ? 1 : 0 }}
          onSubmitCapture={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClickCapture={(e) => {
            if (e.nativeEvent.isTrusted) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <header className="demo-head">
            <p>
              <span>{index + 1}</span> {scene.title}
            </p>
            <small>Simulated walkthrough · sample data</small>
          </header>
          <div className="demo-body" key={key}>
            {index === 0 && <SceneHome t={t} />}
            {index === 1 && <ScenePathA t={t} />}
            {index === 2 && <ScenePathB t={t} />}
            {index === 3 && <SceneOnTheWay t={t} photoUrl={photoUrl} />}
            {index === 4 && <SceneRepair t={t} run={run} />}
          </div>
          <div className="demo-caption">{captions && <p>{caption}</p>}</div>
        </div>
      </div>

      {!hidden && (
        <div className="demo-controls" role="toolbar" aria-label="Tour controls">
          <button type="button" className="demo-primary" onClick={toggle}>
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" onClick={restart}>
            Restart
          </button>
          <span className="demo-jumps">
            {SCENES.map((s, i) => (
              <button key={s.title} type="button" aria-pressed={i === index} title={s.title} onClick={() => jump(i)}>
                {i + 1}
              </button>
            ))}
          </span>
          <span className="demo-time">
            {clockText(time * stretch)} / {clockText(TOTAL_SECONDS * stretch)}
          </span>
          <select value={paceId} onChange={(e) => setPaceId(e.target.value)} aria-label="Pace">
            {PACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button type="button" aria-pressed={captions} onClick={() => setCaptions((c) => !c)}>
            Captions {captions ? "on" : "off"}
          </button>
          <button type="button" aria-pressed={clean} onClick={() => setClean((c) => !c)}>
            Clean Recording Mode {clean ? "on" : "off"}
          </button>
          {clean && <small>Press Play to hide this bar. Esc brings it back.</small>}
        </div>
      )}
    </div>
  );
}
