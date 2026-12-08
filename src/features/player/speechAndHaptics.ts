import type { Locale } from '@/types/domain';

const ARABIC_COUNT_WORDS: readonly string[] = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
];

const ENGLISH_COUNT_WORDS: readonly string[] = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
];

export interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
      if (sharedAudioContext.state === 'suspended') {
        void sharedAudioContext.resume().catch(() => undefined);
      }
      return sharedAudioContext;
    }
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioContext = new AudioCtx();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

export type SoftTickKind = 'tick' | 'rep_done' | 'phase';

export function playSoftTick(kind: SoftTickKind = 'tick', enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'rep_done') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    if (kind === 'phase') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    // Soft wooden tick for hold counting
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // Never throw in restricted browsers or headless environments
  }
}

export function getHoldCountSpokenWord(count: number, locale: Locale): string {
  const index = Math.max(1, Math.round(count));
  if (locale === 'ar') {
    return ARABIC_COUNT_WORDS[index] ?? String(index);
  }
  return ENGLISH_COUNT_WORDS[index] ?? String(index);
}

export function speakText(
  text: string,
  locale: Locale,
  options: { voiceEnabled: boolean; soundEnabled: boolean; fallbackTick?: SoftTickKind },
): boolean {
  if (options.voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const synth = window.speechSynthesis;
      if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = locale === 'ar' ? 'ar-SA' : 'en-US';
        utterance.rate = 0.92;
        utterance.pitch = 1.0;
        utterance.volume = 0.85;

        const voices = synth.getVoices();
        const matchingVoice = voices.find((v) =>
          v.lang.toLowerCase().startsWith(locale === 'ar' ? 'ar' : 'en'),
        );
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }
        synth.speak(utterance);
        return true;
      }
    } catch {
      // Fall back to soft wooden tick
    }
  }

  if (options.soundEnabled) {
    playSoftTick(options.fallbackTick ?? 'tick', true);
  }
  return false;
}

export function speakHoldCount(
  count: number,
  locale: Locale,
  options: { voiceEnabled: boolean; soundEnabled: boolean },
): void {
  const word = getHoldCountSpokenWord(count, locale);
  speakText(word, locale, { ...options, fallbackTick: 'tick' });
}

export function cancelSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech cancel errors
  }
}

export function triggerRepHaptic(enabled = true): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(45);
    }
  } catch {
    // Ignore vibration errors on unsupported browsers (iOS Safari, desktop, headless)
  }
}

export async function acquireWakeLock(): Promise<WakeLockSentinelLike | null> {
  if (typeof navigator === 'undefined') return null;
  try {
    const nav = navigator as unknown as {
      wakeLock?: { request?: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return null;
    }
    return await nav.wakeLock.request('screen');
  } catch {
    return null;
  }
}

export async function releaseWakeLock(sentinel: WakeLockSentinelLike | null): Promise<void> {
  if (!sentinel) return;
  try {
    if (!sentinel.released) {
      await sentinel.release();
    }
  } catch {
    // Ignore wake lock release failures
  }
}
