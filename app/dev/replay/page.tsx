import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Capture } from "./Capture";

export const metadata: Metadata = { title: "Replay capture", robots: { index: false } };

/**
 * Dev only: the landing page's Replay, one still frame at a time, for scripts/capture-demo.py to screenshot
 * into the hero video and the README GIF. No model call: the replay is a recorded run.
 */
export default function ReplayCapturePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Capture />;
}
