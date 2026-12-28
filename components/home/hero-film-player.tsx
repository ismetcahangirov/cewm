"use client";

import { useEffect } from "react";

import { dissolve, filmSettle } from "@/lib/motion/film-steps";
import { downloadedPlan, filmWindow, nearestFrame } from "@/lib/motion/film-window";
import { frameBudget } from "@/lib/motion/frame-budget";
import {
  clamp,
  documentTop,
  measure,
  readScroll,
  reducedMotion,
  subscribe,
  whenNear,
} from "@/lib/motion/loop";
import { smoothScroller } from "@/lib/motion/smooth-scroll";
import type { HeroFilmTierFrames } from "@/lib/public/home";

export type HeroChapter = {
  key: string;
  label: string;
  text: string;
  from: number;
  to: number;
  placement: "top" | "bottom";
};

type Size = { width: number; height: number };

type Step = [number, number, number];

type Motion = { steps: Step[]; pace: number[] | null; blend: number[] | null };

type Frame = { bitmap: ImageBitmap; generation: number };

type Similarity = { scale: number; x: number; y: number };

type FrameMessage =
  | {
      type: "frame";
      index: number;
      generation: number;
      decodeMs: number;
      bitmap: ImageBitmap;
    }
  | { type: "progress"; index: number; loaded: number; bytes: number; total: number }
  | { type: "unsupported" };

type TraceEntry = {
  at: number;
  target: number;
  drawn: number;
  frame: number | null;
  alpha: number;
};

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

const memoryBudget = { wide: 192e6, desktop: 192e6, mobile: 96e6, lowMemory: 64e6 };
const minFrames = 12;
const maxFrames = 48;

const headlineFade = 0.18;
const ctaFade = 0.12;
const underPanel = 0.35;
const maxPixelRatio = 2;
const wideThreshold = 1.08;
const maxWarp = 3;
const settled = 0.002;
const velocityTau = 120;
const identity: Similarity = { scale: 1, x: 0, y: 0 };

function constrained() {
  const nav = navigator as Navigator & { connection?: NetworkInformation; deviceMemory?: number };
  const connection = nav.connection;
  if (connection?.saveData) return true;
  if (connection?.effectiveType && ["slow-2g", "2g", "3g"].includes(connection.effectiveType)) {
    return true;
  }
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) return true;
  return typeof Worker === "undefined" || typeof createImageBitmap === "undefined";
}

function frameUrls(tier: HeroFilmTierFrames) {
  return Array.from({ length: tier.count }, (_, index) =>
    tier.frames.replace("{frame}", String(index + 1).padStart(4, "0")),
  );
}

function afterLoad(start: () => void) {
  let idle = 0;
  let timer = 0;
  const run = () => {
    if (typeof window.requestIdleCallback === "function") {
      idle = window.requestIdleCallback(start, { timeout: 2000 });
    } else {
      timer = window.setTimeout(start, 200);
    }
  };
  if (document.readyState === "complete") run();
  else addEventListener("load", run, { once: true });
  return () => {
    removeEventListener("load", run);
    if (idle) window.cancelIdleCallback(idle);
    window.clearTimeout(timer);
  };
}

function isStep(value: unknown): value is Step {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part))
  );
}

function isBlend(value: unknown, count: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === count - 1 &&
    value.every((part) => typeof part === "number" && part >= 0 && part <= 1)
  );
}

async function loadMotion(url: string, count: number, portrait: boolean): Promise<Motion | null> {
  const response = await fetch(url, { priority: "low" } as RequestInit);
  if (!response.ok) return null;
  const data = (await response.json()) as {
    motion?: unknown;
    pace?: unknown;
    blend?: unknown;
    mobileMotion?: unknown;
    mobileBlend?: unknown;
  };
  const ownSteps = portrait && Array.isArray(data.mobileMotion);
  const steps = ownSteps ? data.mobileMotion : data.motion;
  if (!Array.isArray(steps) || steps.length !== count - 1 || !steps.every(isStep)) return null;
  const ownBlend = portrait ? data.mobileBlend : data.blend;
  const blend = isBlend(ownBlend, count) ? ownBlend : null;
  const pace =
    Array.isArray(data.pace) &&
    data.pace.length === count &&
    data.pace.every(
      (value, index, list) =>
        typeof value === "number" && (index === 0 || value >= (list[index - 1] as number)),
    )
      ? (data.pace as number[])
      : null;
  return { steps, pace, blend };
}

function sameSize(first: Size | null, second: Size | null) {
  if (!first || !second) return first === second;
  return first.width === second.width && first.height === second.height;
}

function compose(first: Similarity, second: Similarity): Similarity {
  return {
    scale: first.scale * second.scale,
    x: second.scale * first.x + second.x,
    y: second.scale * first.y + second.y,
  };
}

function invert(value: Similarity): Similarity {
  return { scale: 1 / value.scale, x: -value.x / value.scale, y: -value.y / value.scale };
}

function runFilm(
  section: HTMLElement,
  tiers: {
    desktop: HeroFilmTierFrames;
    mobile: HeroFilmTierFrames | null;
    wide: HeroFilmTierFrames | null;
  },
  motionUrl: string | null,
) {
  const stage = section.querySelector<HTMLElement>(".hero-stage");
  const spacer = section.querySelector<HTMLElement>(".hero-spacer");
  const slot = section.querySelector<HTMLElement>("[data-hero-canvas]");
  const poster = section.querySelector<HTMLElement>("[data-hero-poster]");
  const groupA = section.querySelector<HTMLElement>("[data-hero-a]");
  const groupB = section.querySelector<HTMLElement>("[data-hero-b]");
  const cta = section.querySelector<HTMLElement>("[data-hero-cta]");
  const scrimTop = section.querySelector<HTMLElement>(".hero-scrim-top");
  const scrimBottom = section.querySelector<HTMLElement>(".hero-scrim-bottom");
  const chapters = [...section.querySelectorAll<HTMLElement>("[data-chapter]")].map((element) => ({
    element,
    from: Number(element.dataset.from),
    to: Number(element.dataset.to),
    top: element.classList.contains("is-top"),
    active: null as boolean | null,
  }));
  if (!stage || !spacer || !slot) return () => undefined;

  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowMemory = nav.deviceMemory !== undefined && nav.deviceMemory <= 4;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  const coverWidth = (frames: HeroFilmTierFrames) =>
    Math.max(slot.clientWidth, (slot.clientHeight * frames.width) / frames.height);
  const tier = (() => {
    if (window.innerWidth < 1024 || lowMemory) return tiers.mobile ?? tiers.desktop;
    const wide = tiers.wide;
    if (wide && coverWidth(tiers.desktop) * pixelRatio > tiers.desktop.width * wideThreshold) {
      return wide;
    }
    return tiers.desktop;
  })();
  const tierName = tier === tiers.wide ? "wide" : tier === tiers.mobile ? "mobile" : "desktop";
  const budgetBytes = lowMemory ? memoryBudget.lowMemory : memoryBudget[tierName];
  const count = tier.count;

  const box = { top: 0, height: 0, filmEnd: 1, shift: 0 };
  let canvas: HTMLCanvasElement | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let canvasSize: Size = { width: 0, height: 0 };
  let decodeSize: Size | null = null;
  let capacity = minFrames;
  let generation = 0;
  const frames = new Map<number, Frame>();
  let worker: Worker | null = null;
  let motion: Motion | null = null;
  let current = 0;
  let drawnAt = Number.NaN;
  let drawnFrame: number | null = null;
  let dirty = true;
  let direction = 1;
  let velocity = 0;
  let lastLinear = Number.NaN;
  let planKey = "";
  let plan: number[] = [];
  let planSpan = { from: 0, to: 0 };
  let stride = 1;
  let received = 0;
  const downloaded = new Uint8Array(count);
  let downloadedVersion = 0;
  let posterHidden = false;
  let pinActive = false;
  const written = { a: Number.NaN, cta: Number.NaN, top: Number.NaN, bottom: Number.NaN };
  const stats = { drawMs: [] as number[], decodeMs: [] as number[] };
  const smoothness = frameBudget();
  const settle = filmSettle({ count });
  let trace: TraceEntry[] | null = null;
  let drawnAlpha = 0;

  const tau = smoothScroller() ? 60 : 100;

  function measureBox() {
    box.top = documentTop(section);
    box.height = section.offsetHeight;
    const viewport = window.innerHeight;
    const range = Math.max(box.height - viewport, 1);
    const spacerHeight = spacer?.offsetHeight ?? 0;
    box.filmEnd = clamp((spacerHeight + underPanel * viewport) / range, 0.05, 1);
    box.shift = window.innerWidth * 0.08;
  }

  function sizes() {
    const ratio = Math.min(pixelRatio, tier.width / coverWidth(tier));
    const width = Math.round(slot!.clientWidth * ratio);
    const height = Math.round(slot!.clientHeight * ratio);
    const scale = Math.min(Math.max(width / tier.width, height / tier.height), 1);
    const bitmap = {
      width: Math.round(tier.width * scale),
      height: Math.round(tier.height * scale),
    };
    const native = bitmap.width === tier.width && bitmap.height === tier.height;
    return {
      canvas: { width, height },
      decode: native ? null : bitmap,
      capacity: clamp(
        Math.floor(budgetBytes / (bitmap.width * bitmap.height * 4)),
        minFrames,
        maxFrames,
      ),
    };
  }

  function frameAt(film: number) {
    const linear = film * (count - 1);
    const pace = motion?.pace;
    if (!pace) return linear;
    let low = 0;
    let high = pace.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if ((pace[middle] as number) <= linear) low = middle;
      else high = middle;
    }
    const from = pace[low] as number;
    const to = pace[high] as number;
    return low + (to > from ? clamp((linear - from) / (to - from)) : 0);
  }

  function travel(from: number, to: number): Similarity {
    const steps = motion?.steps;
    if (!steps || from === to) return identity;
    if (to < from) return invert(travel(to, from));
    let result = identity;
    let at = from;
    while (at < to - 1e-6) {
      const index = Math.floor(at + 1e-6);
      const step = steps[index];
      const end = Math.min(index + 1, to);
      const fraction = end - at;
      if (step) {
        result = compose(result, {
          scale: step[0] ** fraction,
          x: step[1] * fraction,
          y: step[2] * fraction,
        });
      }
      at = end;
    }
    return result;
  }

  function evict() {
    if (frames.size <= capacity) return;
    const keep = new Set(plan);
    const cost = (index: number) => {
      const offset = (index - current) * direction;
      return offset < 0 ? -offset * 3 : offset;
    };
    const spare = [...frames.keys()]
      .filter((index) => !keep.has(index) && index !== drawnFrame)
      .sort((a, b) => cost(b) - cost(a));
    for (const index of spare) {
      if (frames.size <= capacity) break;
      frames.get(index)?.bitmap.close();
      frames.delete(index);
    }
  }

  function request(force: boolean) {
    if (!worker) return;
    const next = filmWindow({
      position: current,
      velocity,
      direction,
      count,
      capacity,
      previousStride: stride,
      held: (index) => frames.get(index)?.generation === generation,
    });
    const resting = velocity === 0;
    const key = `${next.order[0]}:${next.stride}:${direction}:${resting}:${generation}:${downloadedVersion}`;
    if (!force && key === planKey) return;
    planKey = key;
    planSpan = { from: Math.min(...next.order) - 8, to: Math.max(...next.order) + 8 };
    plan = downloadedPlan(next.order, (index) => downloaded[index] === 1, current);
    stride = next.stride;
    evict();
    worker.postMessage({
      type: "want",
      frames: plan.filter((index) => frames.get(index)?.generation !== generation),
      position: next.order[0] ?? Math.round(current),
      direction,
      velocity,
      span: next.order.length * stride,
      received,
    });
  }

  function track(linear: number, dt: number) {
    if (Number.isNaN(lastLinear)) lastLinear = linear;
    const moved = linear - lastLinear;
    lastLinear = linear;
    const instant = dt > 0 ? (moved / dt) * 1000 : 0;
    velocity += (instant - velocity) * (1 - Math.exp(-dt / velocityTau));
    if (Math.abs(velocity) < 0.5) velocity = 0;
    if (Math.abs(moved) > 1e-4) direction = moved > 0 ? 1 : -1;
  }

  function place(bitmap: ImageBitmap, warp: Similarity, cover: boolean) {
    const fit = Math.max(canvasSize.width / bitmap.width, canvasSize.height / bitmap.height);
    const base = { width: bitmap.width * fit, height: bitmap.height * fit };
    let scale = warp.scale;
    if (cover) {
      scale = Math.max(scale, canvasSize.width / base.width, canvasSize.height / base.height);
    }
    const width = base.width * scale;
    const height = base.height * scale;
    const left = Math.round((canvasSize.width - base.width) / 2);
    const top = Math.round((canvasSize.height - base.height) / 2);
    let x = left + (base.width - width) / 2 + warp.x * base.height;
    let y = top + (base.height - height) / 2 + warp.y * base.height;
    if (cover) {
      x = clamp(x, canvasSize.width - width, 0);
      y = clamp(y, canvasSize.height - height, 0);
    }
    return { x, y, width, height };
  }

  function covers(rect: { x: number; y: number; width: number; height: number }) {
    return (
      rect.x <= 0.5 &&
      rect.y <= 0.5 &&
      rect.x + rect.width >= canvasSize.width - 0.5 &&
      rect.y + rect.height >= canvasSize.height - 0.5
    );
  }

  function paint(bitmap: ImageBitmap, warp: Similarity, alpha: number) {
    if (!context) return;
    const rect = place(bitmap, warp, alpha === 1);
    context.globalAlpha = alpha;
    context.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);
  }

  function step(near: ImageBitmap, next: ImageBitmap, base: number, position: number) {
    if (!context) return 0;
    let alpha = dissolve(motion?.blend?.[base] ?? 1, position - base);
    if (!smoothness.rich) alpha = alpha < 0.5 ? 0 : 1;
    const front = alpha < 0.5 ? near : next;
    const back = alpha < 0.5 ? next : near;
    const frontRect = place(front, travel(alpha < 0.5 ? base : base + 1, position), false);
    const backRect = place(back, travel(alpha < 0.5 ? base + 1 : base, position), false);
    const backAlpha = alpha < 0.5 ? alpha : 1 - alpha;
    context.globalAlpha = 1;
    if (!covers(frontRect)) {
      context.drawImage(back, backRect.x, backRect.y, backRect.width, backRect.height);
    }
    context.drawImage(front, frontRect.x, frontRect.y, frontRect.width, frontRect.height);
    if (backAlpha >= 1 / 255) {
      context.globalAlpha = backAlpha;
      context.drawImage(back, backRect.x, backRect.y, backRect.width, backRect.height);
    }
    return alpha;
  }

  function render(position: number) {
    if (!context || !canvas) return;
    if (!dirty && Math.abs(position - drawnAt) < settled) return;
    const base = Math.floor(position);
    const fraction = position - base;
    const near = frames.get(base)?.bitmap;
    const next = frames.get(base + 1)?.bitmap;
    const started = performance.now();
    let alpha = fraction;
    let shown = fraction < 0.5 ? base : base + 1;
    if (near && fraction < settled) {
      paint(near, identity, 1);
      alpha = 0;
    } else if (next && fraction > 1 - settled) {
      paint(next, identity, 1);
      alpha = 1;
    } else if (near && next) {
      alpha = step(near, next, base, position);
      shown = alpha < 0.5 ? base : base + 1;
    } else {
      const index = nearestFrame(frames.keys(), position, drawnFrame);
      const bitmap = index === null ? undefined : frames.get(index)?.bitmap;
      if (index === null || !bitmap) return;
      shown = index;
      const reach = clamp(position, index - maxWarp, index + maxWarp);
      paint(bitmap, travel(index, reach), 1);
    }
    context.globalAlpha = 1;
    drawnAlpha = alpha;
    stats.drawMs.push(performance.now() - started);
    if (stats.drawMs.length > 2000) stats.drawMs.splice(0, 1000);
    drawnAt = position;
    drawnFrame = shown;
    dirty = false;
    if (!posterHidden) {
      posterHidden = true;
      poster?.setAttribute("data-hidden", "");
    }
  }

  function writeOpacity(element: HTMLElement | null, key: "top" | "bottom", value: number) {
    if (!element || value === written[key]) return;
    written[key] = value;
    element.style.opacity = String(value);
  }

  function choreograph(film: number) {
    const fade = Math.round(clamp(film / headlineFade) * 1000) / 1000;
    if (fade !== written.a) {
      written.a = fade;
      if (groupA) {
        groupA.style.transform = `translate3d(${-box.shift * fade}px, 0, 0)`;
        groupA.style.opacity = String(1 - fade);
      }
      if (groupB) {
        groupB.style.transform = `translate3d(${box.shift * fade}px, 0, 0)`;
        groupB.style.opacity = String(1 - fade);
      }
    }
    const ctaOpacity = Math.round((1 - clamp(film / ctaFade)) * 1000) / 1000;
    if (ctaOpacity !== written.cta && cta) {
      written.cta = ctaOpacity;
      cta.style.opacity = String(ctaOpacity);
      cta.style.visibility = ctaOpacity < 0.02 ? "hidden" : "";
    }
    let topText = false;
    let bottomText = false;
    for (const chapter of chapters) {
      const active = film >= chapter.from && film < chapter.to;
      if (active) {
        if (chapter.top) topText = true;
        else bottomText = true;
      }
      if (active === chapter.active) continue;
      chapter.active = active;
      chapter.element.toggleAttribute("data-active", active);
    }
    writeOpacity(scrimTop, "top", topText ? 1 : 1 - fade);
    writeOpacity(scrimBottom, "bottom", bottomText ? 1 : 1 - fade);
  }

  function tick(_time: number, dt: number) {
    const { y, viewportHeight } = readScroll();
    const progress = clamp((y - box.top) / Math.max(box.height - viewportHeight, 1));
    const film = clamp(progress / box.filmEnd);
    const pinned = progress > 0 && progress < 1;
    if (pinned !== pinActive) {
      pinActive = pinned;
      document.documentElement.toggleAttribute("data-pin-active", pinned);
    }
    choreograph(film);
    const linear = frameAt(film);
    track(linear, dt);
    const target = settle.goal(linear, performance.now());
    current += (target - current) * (1 - Math.exp(-dt / tau));
    if (Math.abs(target - current) < settled) current = target;
    if (pinned && Math.abs(current - drawnAt) >= settled) smoothness.record(dt);
    request(false);
    render(current);
    trace?.push({
      at: performance.now(),
      target: linear,
      drawn: drawnAt,
      frame: drawnFrame,
      alpha: drawnAlpha,
    });
  }

  function prepareContext() {
    if (!context) return;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
  }

  function createCanvas() {
    const next = sizes();
    canvasSize = next.canvas;
    decodeSize = next.decode;
    capacity = next.capacity;
    canvas = document.createElement("canvas");
    canvas.width = canvasSize.width;
    canvas.height = canvasSize.height;
    canvas.setAttribute("aria-hidden", "true");
    context = canvas.getContext("2d", { alpha: false });
    prepareContext();
    slot!.append(canvas);
  }

  function startWorker() {
    createCanvas();
    if (motionUrl) {
      void loadMotion(motionUrl, count, tierName === "mobile")
        .then((loaded) => {
          if (!loaded) return;
          motion = loaded;
          dirty = true;
        })
        .catch(() => undefined);
    }
    worker = new Worker(new URL("./hero-film.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<FrameMessage>) => {
      const message = event.data;
      if (message.type === "progress") {
        downloaded[message.index] = 1;
        if (message.index >= planSpan.from && message.index <= planSpan.to) downloadedVersion += 1;
        section.dataset.filmLoaded = String(message.loaded);
        section.dataset.filmBytes = String(message.bytes);
        section.dataset.filmTotal = String(message.total);
        return;
      }
      if (message.type === "unsupported") {
        stop();
        section.setAttribute("data-hero-static", "");
        return;
      }
      received += 1;
      if (message.generation !== generation) {
        message.bitmap.close();
        return;
      }
      stats.decodeMs.push(message.decodeMs);
      if (stats.decodeMs.length > 2000) stats.decodeMs.splice(0, 1000);
      frames.get(message.index)?.bitmap.close();
      frames.set(message.index, { bitmap: message.bitmap, generation });
      evict();
      if (!frames.has(message.index)) return;
      const shown = drawnFrame === null ? Number.POSITIVE_INFINITY : Math.abs(drawnFrame - current);
      if (Math.abs(message.index - current) < Math.max(shown, 1)) dirty = true;
    };
    worker.postMessage({ type: "init", frames: frameUrls(tier), decode: decodeSize });
    request(true);
  }

  let resizeTimer = 0;
  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!canvas || !worker) return;
      const next = sizes();
      if (next.canvas.width === canvasSize.width && next.canvas.height === canvasSize.height)
        return;
      canvasSize = next.canvas;
      canvas.width = canvasSize.width;
      canvas.height = canvasSize.height;
      prepareContext();
      dirty = true;
      if (!sameSize(next.decode, decodeSize)) {
        decodeSize = next.decode;
        capacity = next.capacity;
        generation += 1;
        worker.postMessage({ type: "resize", decode: decodeSize, generation });
        request(true);
      }
      render(current);
    }, 200);
  }

  const onVisibility = () => worker?.postMessage({ type: "visibility", hidden: document.hidden });

  const stopMeasure = measure(section, measureBox);
  measureBox();
  let stopTick: (() => void) | null = null;
  const stopNear = whenNear(section, (near) => {
    stopTick?.();
    stopTick = near ? subscribe(tick) : null;
  });
  let stopLoad: (() => void) | null = null;
  const stopVisible = whenNear(stage, (near) => {
    if (!near || worker || stopLoad) return;
    stopLoad = afterLoad(startWorker);
  });
  addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  (window as Window & { __heroFilm?: unknown }).__heroFilm = {
    stats,
    smoothness,
    tier: tierName,
    position: () => ({ current, drawn: drawnAt, frame: drawnFrame, resting: settle.resting }),
    trace: (on: boolean) => {
      const recorded = trace;
      trace = on ? [] : null;
      return recorded;
    },
    frames: () => ({
      window: frames.size,
      capacity,
      stride,
      velocity: Math.round(velocity),
      decode: decodeSize,
      canvas: canvasSize,
      motion: Boolean(motion),
      pace: Boolean(motion?.pace),
    }),
  };

  function stop() {
    stopMeasure();
    stopNear();
    stopVisible();
    stopLoad?.();
    stopTick?.();
    removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    worker?.terminate();
    worker = null;
    for (const frame of frames.values()) frame.bitmap.close();
    frames.clear();
    canvas?.remove();
    poster?.removeAttribute("data-hidden");
    scrimTop?.style.removeProperty("opacity");
    scrimBottom?.style.removeProperty("opacity");
    for (const chapter of chapters) chapter.element.removeAttribute("data-active");
    for (const group of [groupA, groupB]) {
      group?.style.removeProperty("transform");
      group?.style.removeProperty("opacity");
    }
    cta?.style.removeProperty("opacity");
    cta?.style.removeProperty("visibility");
    document.documentElement.removeAttribute("data-pin-active");
  }

  return stop;
}

export function HeroFilmPlayer({
  desktop,
  mobile,
  wide,
  motion,
}: {
  desktop: HeroFilmTierFrames;
  mobile: HeroFilmTierFrames | null;
  wide: HeroFilmTierFrames | null;
  motion: string | null;
}) {
  useEffect(() => {
    const section = document.querySelector<HTMLElement>("[data-hero-film]");
    if (!section || reducedMotion()) return;
    if (constrained() || window.innerHeight < 500) {
      section.setAttribute("data-hero-static", "");
      return () => section.removeAttribute("data-hero-static");
    }
    return runFilm(section, { desktop, mobile, wide }, motion);
  }, [desktop, mobile, wide, motion]);

  return null;
}
