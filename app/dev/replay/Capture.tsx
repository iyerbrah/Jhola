"use client";

import { useEffect, useState } from "react";
import { Replay, timeline } from "@/components/proof/Replay";

declare global {
  interface Window {
    /** Shows this frame of the replay. */
    __setFrame?: (n: number) => void;
    /** How long each frame stays on screen in the live replay, in ms, and how many frames there are. */
    __replay?: { frames: number; delays: number[] };
  }
}

export function Capture() {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const t = timeline();
    window.__setFrame = setFrame;
    window.__replay = { frames: t.frames, delays: Array.from({ length: t.frames }, (_, i) => t.delay(i)) };
  }, []);
  return (
    <div id="capture" className="bg-paper p-3" style={{ width: 760 }}>
      <Replay still={frame} />
    </div>
  );
}
