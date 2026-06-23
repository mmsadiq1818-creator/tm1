"use client";

/**
 * Sound effects system using Web Audio API.
 * No audio files needed — all sounds are synthesized programmatically.
 */

type SoundType =
  | "notification"
  | "achievement"
  | "message"
  | "join"
  | "success"
  | "error"
  | "warning"
  | "click"
  | "coin"
  | "levelup";

let audioContext: AudioContext | null = null;
let soundEnabled = true;

// Load preference from localStorage
if (typeof window !== "undefined") {
  try {
    const stored = localStorage.getItem("tournamenthub-sound-enabled");
    if (stored !== null) soundEnabled = stored === "true";
  } catch {
    // ignore
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      return null;
    }
  }
  return audioContext;
}

/** Play a single tone with given frequency, duration, and type */
function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  volume: number = 0.15,
  startOffset: number = 0,
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  // Envelope: attack → sustain → release
  gainNode.gain.setValueAtTime(0, ctx.currentTime + startOffset);
  gainNode.gain.linearRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);

  oscillator.start(ctx.currentTime + startOffset);
  oscillator.stop(ctx.currentTime + startOffset + duration);
}

/** Play a sequence of tones */
function playSequence(
  tones: { freq: number; duration: number; type?: OscillatorType; volume?: number }[],
) {
  let offset = 0;
  tones.forEach((tone) => {
    playTone(tone.freq, tone.duration, tone.type, tone.volume, offset);
    offset += tone.duration * 0.8; // slight overlap
  });
}

const SOUND_PATTERNS: Record<SoundType, () => void> = {
  // Gentle two-tone ding
  notification: () => playSequence([
    { freq: 880, duration: 0.15, type: "sine", volume: 0.12 },
    { freq: 1100, duration: 0.2, type: "sine", volume: 0.10 },
  ]),

  // Triumphant ascending fanfare
  achievement: () => playSequence([
    { freq: 523, duration: 0.1, type: "triangle", volume: 0.15 }, // C
    { freq: 659, duration: 0.1, type: "triangle", volume: 0.15 }, // E
    { freq: 784, duration: 0.1, type: "triangle", volume: 0.15 }, // G
    { freq: 1047, duration: 0.3, type: "triangle", volume: 0.18 }, // C (octave)
  ]),

  // Quick bubble pop
  message: () => playSequence([
    { freq: 600, duration: 0.08, type: "sine", volume: 0.08 },
    { freq: 800, duration: 0.06, type: "sine", volume: 0.06 },
  ]),

  // Short click
  click: () => playTone(1000, 0.03, "square", 0.05),

  // Coin collect (two quick high tones)
  coin: () => playSequence([
    { freq: 988, duration: 0.05, type: "square", volume: 0.08 }, // B
    { freq: 1319, duration: 0.1, type: "square", volume: 0.10 }, // E
  ]),

  // Success chime (major chord)
  success: () => playSequence([
    { freq: 523, duration: 0.1, type: "sine", volume: 0.12 }, // C
    { freq: 659, duration: 0.1, type: "sine", volume: 0.12 }, // E
    { freq: 784, duration: 0.15, type: "sine", volume: 0.12 }, // G
  ]),

  // Error buzzer (low descending)
  error: () => playSequence([
    { freq: 400, duration: 0.15, type: "sawtooth", volume: 0.12 },
    { freq: 300, duration: 0.2, type: "sawtooth", volume: 0.12 },
  ]),

  // Warning alarm (two-tone)
  warning: () => playSequence([
    { freq: 660, duration: 0.12, type: "triangle", volume: 0.12 },
    { freq: 440, duration: 0.12, type: "triangle", volume: 0.12 },
    { freq: 660, duration: 0.12, type: "triangle", volume: 0.12 },
  ]),

  // Level up (ascending arpeggio)
  levelup: () => playSequence([
    { freq: 523, duration: 0.08, type: "triangle", volume: 0.12 }, // C
    { freq: 587, duration: 0.08, type: "triangle", volume: 0.12 }, // D
    { freq: 659, duration: 0.08, type: "triangle", volume: 0.12 }, // E
    { freq: 698, duration: 0.08, type: "triangle", volume: 0.12 }, // F
    { freq: 784, duration: 0.08, type: "triangle", volume: 0.12 }, // G
    { freq: 880, duration: 0.08, type: "triangle", volume: 0.12 }, // A
    { freq: 988, duration: 0.08, type: "triangle", volume: 0.12 }, // B
    { freq: 1047, duration: 0.2, type: "triangle", volume: 0.15 }, // C
  ]),

  // Join sound (quick upward swoop)
  join: () => playSequence([
    { freq: 400, duration: 0.05, type: "sine", volume: 0.10 },
    { freq: 600, duration: 0.05, type: "sine", volume: 0.10 },
    { freq: 800, duration: 0.08, type: "sine", volume: 0.12 },
  ]),
};

/** Play a sound effect. No-op if sounds are disabled or audio context fails. */
export function playSound(type: SoundType) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    // Resume context if suspended (browser autoplay policy)
    if (ctx.state === "suspended") ctx.resume();
    SOUND_PATTERNS[type]();
  } catch {
    // Silently ignore audio errors
  }
}

/** Check if sound effects are enabled */
export function isSoundEnabled(): boolean {
  return soundEnabled;
}

/** Toggle sound effects on/off. Returns new state. */
export function toggleSound(): boolean {
  soundEnabled = !soundEnabled;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("tournamenthub-sound-enabled", soundEnabled.toString());
    } catch {
      // ignore
    }
  }
  if (soundEnabled) {
    playSound("click");
  }
  return soundEnabled;
}

/** Enable/disable sound effects programmatically */
export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("tournamenthub-sound-enabled", enabled.toString());
    } catch {
      // ignore
    }
  }
}
