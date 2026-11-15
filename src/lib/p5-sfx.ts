import { useEffect, useState } from "react";

const STORAGE_KEY = "p5_sfx_muted";
const EVENT_NAME = "p5:sfx-mute-change";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (isMuted()) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: muted }));
  } catch {
    // ignore storage errors
  }
}

export function toggleMuted(): boolean {
  const next = !isMuted();
  setMuted(next);
  if (!next) playSelect();
  return next;
}

export function useP5Audio() {
  const [muted, setMutedState] = useState<boolean>(false);

  useEffect(() => {
    setMutedState(isMuted());
    const handler = () => setMutedState(isMuted());
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  return {
    muted,
    toggle: () => setMutedState(toggleMuted()),
  };
}

/**
 * Crisp Persona 5 menu cursor tick/clack (high-passed dual-oscillator blip).
 */
export function playHover(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(1950, now + 0.032);

  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.038);
}

/**
 * Signature Persona 5 confirm slash + metallic bell harmonic.
 */
export function playSelect(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const freqs = [587.33, 880, 1174.66]; // D5, A5, D6 power fifth chord
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(f * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.04);

    gain.gain.setValueAtTime(0.055 / (idx + 1), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  });
}

/**
 * Downward cancel/back blip.
 */
export function playCancel(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);

  gain.gain.setValueAtTime(0.05, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

/**
 * Diagonal guillotine slash swoosh for route transitions.
 */
export function playSlash(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const bufferSize = Math.floor(ctx.sampleRate * 0.16);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.6);
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2400, now);
  filter.frequency.exponentialRampToValueAtTime(550, now + 0.15);
  filter.Q.value = 2.2;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

/**
 * Heavy stamp slam ("TAKE YOUR HEART" / "DEAL SEALED!") when adding to cart or placing an order.
 */
export function playStamp(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Low sub-impact thud
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = "sine";
  sub.frequency.setValueAtTime(160, now);
  sub.frequency.exponentialRampToValueAtTime(38, now + 0.22);
  subGain.gain.setValueAtTime(0.18, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  sub.connect(subGain);
  subGain.connect(ctx.destination);
  sub.start(now);
  sub.stop(now + 0.25);

  // Brassy rebellion chord
  [440, 554.37, 659.25, 880].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, now + 0.02);
    g.gain.setValueAtTime(0.045 / (i + 1), now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.34);
  });
}

/**
 * Global delegation so hovering/clicking links & buttons automatically plays crisp P5 UI audio.
 */
export function initP5AudioDelegation(): () => void {
  if (typeof window === "undefined") return () => {};
  let lastHoverEl: Element | null = null;
  let lastHoverTime = 0;

  const onPointerOver = (e: MouseEvent) => {
    const target = (e.target as Element | null)?.closest?.("a, button, [role='button'], select");
    if (!target || target === lastHoverEl) return;
    lastHoverEl = target;
    const now = performance.now();
    if (now - lastHoverTime < 45) return;
    lastHoverTime = now;
    playHover();
  };

  const onClick = (e: MouseEvent) => {
    const target = (e.target as Element | null)?.closest?.("a, button, [role='button']");
    if (!target) return;
    playSelect();
  };

  window.addEventListener("mouseover", onPointerOver, { passive: true });
  window.addEventListener("click", onClick, { passive: true });

  return () => {
    window.removeEventListener("mouseover", onPointerOver);
    window.removeEventListener("click", onClick);
  };
}
