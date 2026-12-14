"""
Draws the landing page's hero video and the README GIF from the app's own replay of the recorded movie
night (components/proof/Replay.tsx, via the dev page /dev/replay). No model call and no ffmpeg:

1. Playwright shows each frame of the replay still and screenshots it (2x).
2. Pillow writes the GIF (crossfades between frames) and the poster (the last frame).
3. Chromium's own MediaRecorder plays the frames on a canvas with the same crossfades and records the video.

    npm run dev -- -p 3017     # then, with Playwright and Pillow installed:
    python scripts/capture-demo.py --url http://localhost:3017/dev/replay --chrome "<path to Chrome for Testing>"

Writes public/demo/movie-night.{webm,mp4 when the browser can record it,jpg} and docs/screenshots/movie-night.gif.
"""
import argparse, base64, io, json, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--url", default="http://localhost:3017/dev/replay")
ap.add_argument("--chrome", default=None)
ap.add_argument("--hold", type=int, default=3200, help="ms the finished cart stays before the loop starts again")
args = ap.parse_args()

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(root, "public", "demo"), exist_ok=True)
FADE = 280  # ms, the same as the replay's own transition

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chrome) if args.chrome else pw.chromium.launch()
    page = browser.new_page(viewport={"width": 800, "height": 900}, device_scale_factor=2)
    page.goto(args.url, wait_until="load", timeout=120000)
    page.wait_for_function("() => !!(window.__replay && window.__setFrame)", timeout=120000)
    info = page.evaluate("window.__replay")
    box = page.locator("#capture")
    frames = []
    for n in range(info["frames"]):
        page.evaluate(f"window.__setFrame({n})")
        page.wait_for_timeout(250)
        frames.append(Image.open(io.BytesIO(box.screenshot())).convert("RGB"))
    holds = list(info["delays"])
    holds[-1] = args.hold
    w, h = frames[0].size
    print(f"{len(frames)} frames, {w}x{h}, loop {sum(holds) / 1000:.1f} s")

    # Poster: the finished cart.
    poster = frames[-1].resize((w // 2, h // 2), Image.LANCZOS)
    poster.save(os.path.join(root, "public", "demo", "movie-night.jpg"), quality=82, optimize=True)

    # GIF: 640 px wide, each frame held, with two blended steps into the next.
    gw = 640
    small = [f.resize((gw, round(h * gw / w)), Image.LANCZOS) for f in frames]
    seq, durs = [], []
    for i, f in enumerate(small):
        seq.append(f); durs.append(max(60, holds[i] - FADE))
        nxt = small[(i + 1) % len(small)]
        for a in (0.33, 0.66):
            seq.append(Image.blend(f, nxt, a)); durs.append(FADE // 2)
    pal = [im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for im in seq]
    gif = os.path.join(root, "docs", "screenshots", "movie-night.gif")
    pal[0].save(gif, save_all=True, append_images=pal[1:], duration=durs, loop=0, optimize=True, disposal=1)
    print(f"GIF {os.path.getsize(gif) / 1e6:.2f} MB")

    # Video: the frames on a canvas, recorded by the browser.
    vw = 1200
    vh = round(h * vw / w) // 2 * 2
    urls = []
    for f in frames:
        b = io.BytesIO(); f.resize((vw, vh), Image.LANCZOS).save(b, "JPEG", quality=90)
        urls.append("data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode())
    page2 = browser.new_page()
    page2.goto("about:blank")
    for mime, ext in (("video/mp4;codecs=avc1.42E01F", "mp4"), ("video/webm;codecs=vp9", "webm")):
        ok = page2.evaluate(f"MediaRecorder.isTypeSupported('{mime}')")
        print(mime, "supported" if ok else "not supported")
        if not ok:
            continue
        data = page2.evaluate(
            """async ([urls, holds, fade, w, h, mime]) => {
              const imgs = await Promise.all(urls.map(u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u; })));
              const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.append(c);
              const g = c.getContext('2d');
              g.drawImage(imgs[0], 0, 0);
              const stream = c.captureStream(30);
              const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1_200_000 });
              const chunks = []; rec.ondataavailable = e => chunks.push(e.data);
              const done = new Promise(r => rec.onstop = r);
              const starts = []; let t = 0; for (const d of holds) { starts.push(t); t += d; }
              const total = t;
              rec.start(250);
              const t0 = performance.now();
              await new Promise(resolve => {
                const tick = () => {
                  const now = performance.now() - t0;
                  if (now >= total) return resolve();
                  let i = starts.findLastIndex(s => s <= now);
                  const into = now - starts[i], left = holds[i] - into;
                  g.globalAlpha = 1; g.drawImage(imgs[i], 0, 0);
                  if (left < fade) { g.globalAlpha = 1 - left / fade; g.drawImage(imgs[(i + 1) % imgs.length], 0, 0); }
                  requestAnimationFrame(tick);
                };
                tick();
              });
              rec.stop(); await done;
              const blob = new Blob(chunks, { type: mime });
              const buf = new Uint8Array(await blob.arrayBuffer());
              let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
              return btoa(s);
            }""",
            [urls, holds, FADE, vw, vh, mime],
        )
        out = os.path.join(root, "public", "demo", f"movie-night.{ext}")
        open(out, "wb").write(base64.b64decode(data))
        print(f"{ext} {os.path.getsize(out) / 1e6:.2f} MB")
    browser.close()
