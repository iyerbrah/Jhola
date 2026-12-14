"use client";

/**
 * The hero's moving demo: a silent loop of the recorded movie night, drawn from the Replay below it
 * (scripts/capture-demo.py). Muted, looping and inline; it plays only while on screen, and never with
 * prefers-reduced-motion, where the poster (the finished cart) stays still.
 */
import { useEffect, useRef } from "react";

export const HERO_VIDEO = { poster: "/demo/movie-night.jpg", webm: "/demo/movie-night.webm", mp4: "/demo/movie-night.mp4" };

export function HeroVideo({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduce.matches) void v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    const onChange = () => {
      if (reduce.matches) v.pause();
    };
    reduce.addEventListener("change", onChange);
    return () => {
      io.disconnect();
      reduce.removeEventListener("change", onChange);
    };
  }, []);
  return (
    <video
      ref={ref}
      className={`block h-auto w-full ${className}`}
      poster={HERO_VIDEO.poster}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label="A recorded run, replayed: 'movie night for 10, ₹2000' becomes a cart of Coca-Cola, Thums Up, chips, dip, ice, cups and plates under ₹2,000, every line checked by code."
    >
      <source src={HERO_VIDEO.mp4} type="video/mp4" />
      <source src={HERO_VIDEO.webm} type="video/webm" />
    </video>
  );
}
