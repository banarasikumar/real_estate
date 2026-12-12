import * as Speech from 'expo-speech';
import type { AuthLanguage } from '@repo/api';

export interface LoginVoiceCallbacks {
  onStart?: () => void;
  onDone?: () => void;
  onError?: () => void;
}

export interface LoginVoiceSegment {
  lang: AuthLanguage;
  text: string;
}

let activeSpeechToken = 0;
let pendingSequenceTimer: ReturnType<typeof setTimeout> | null = null;
let cachedVoicesPromise: Promise<Speech.Voice[]> | null = null;
const cachedBestVoiceByLang: Partial<Record<AuthLanguage, string | undefined>> = {};

function clearSequenceTimer(): void {
  if (pendingSequenceTimer) {
    clearTimeout(pendingSequenceTimer);
    pendingSequenceTimer = null;
  }
}

async function getCachedAvailableVoices(): Promise<Speech.Voice[]> {
  if (!cachedVoicesPromise) {
    const fetchWithTimeout = Promise.race<Speech.Voice[]>([
      Speech.getAvailableVoicesAsync().catch(() => []),
      new Promise<Speech.Voice[]>((resolve) => {
        setTimeout(() => resolve([]), 350);
      }),
    ]);
    cachedVoicesPromise = fetchWithTimeout;
  }
  try {
    return await cachedVoicesPromise;
  } catch {
    return [];
  }
}

function scoreVoiceCandidate(voice: Speech.Voice, targetLang: AuthLanguage): number {
  const voiceLang = String(voice.language || '').toLowerCase();
  const idAndName = `${voice.identifier || ''} ${voice.name || ''}`.toLowerCase();

  let score = 0;
  if (targetLang === 'hi') {
    if (!voiceLang.startsWith('hi')) return -1;
    score += voiceLang === 'hi-in' ? 40 : 20;
    if (
      idAndName.includes('hia') ||
      idAndName.includes('hie') ||
      idAndName.includes('lekha') ||
      idAndName.includes('neerja')
    ) {
      score += 22;
    }
  } else {
    if (!voiceLang.startsWith('en')) return -1;
    if (voiceLang === 'en-in') score += 40;
    else if (voiceLang === 'en-gb') score += 28;
    else if (voiceLang === 'en-us') score += 22;
    else score += 10;

    if (
      idAndName.includes('ena') ||
      idAndName.includes('end') ||
      idAndName.includes('isha') ||
      idAndName.includes('rishi') ||
      idAndName.includes('samantha') ||
      idAndName.includes('karen') ||
      idAndName.includes('neural') ||
      idAndName.includes('natural')
    ) {
      score += 22;
    }
  }

  if (voice.quality === Speech.VoiceQuality.Enhanced) {
    score += 55;
  }

  // Prefer locally cached/fast voices over slow network voices that stall initial greeting
  if (idAndName.includes('local')) {
    score += 12;
  }

  return score;
}

async function resolveBestVoiceIdentifier(lang: AuthLanguage): Promise<string | undefined> {
  if (lang in cachedBestVoiceByLang) {
    return cachedBestVoiceByLang[lang];
  }

  const voices = await getCachedAvailableVoices();
  let bestVoiceId: string | undefined;
  let bestScore = -1;

  for (const candidate of voices) {
    if (!candidate?.identifier) continue;
    const score = scoreVoiceCandidate(candidate, lang);
    if (score > bestScore) {
      bestScore = score;
      bestVoiceId = candidate.identifier;
    }
  }

  cachedBestVoiceByLang[lang] = bestVoiceId;
  return bestVoiceId;
}

function speakSingleUtterance(
  segment: LoginVoiceSegment,
  token: number,
  voiceId: string | undefined,
  events: {
    onStart?: () => void;
    onComplete?: () => void;
    onStopped?: () => void;
    onError?: () => void;
  }
): void {
  if (token !== activeSpeechToken) {
    return;
  }

  const locale = segment.lang === 'hi' ? 'hi-IN' : 'en-IN';
  const rate = segment.lang === 'hi' ? 0.94 : 0.96;
  const pitch = 1.04;

  try {
    const maybePromise: unknown = Speech.speak(segment.text, {
      language: locale,
      ...(voiceId ? { voice: voiceId } : {}),
      rate,
      pitch,
      onStart: () => {
        if (token === activeSpeechToken) {
          events.onStart?.();
        }
      },
      onDone: () => {
        if (token === activeSpeechToken) {
          events.onComplete?.();
        }
      },
      onStopped: () => {
        if (token === activeSpeechToken) {
          events.onStopped?.();
        }
      },
      onError: () => {
        if (token === activeSpeechToken) {
          events.onError?.();
        }
      },
    });

    if (maybePromise && typeof (maybePromise as Promise<unknown>).catch === 'function') {
      (maybePromise as Promise<unknown>).catch(() => {
        if (token === activeSpeechToken) {
          events.onError?.();
        }
      });
    }
  } catch {
    if (token === activeSpeechToken) {
      events.onError?.();
    }
  }
}

/**
 * Immediately halts any active or queued login voice prompt across single or bilingual playback.
 */
export async function stopLoginVoice(): Promise<void> {
  activeSpeechToken += 1;
  clearSequenceTimer();
  try {
    await Speech.stop();
  } catch {
    // Safe no-op on devices without TTS support
  }
}

/**
 * Speaks a login onboarding prompt in Indian English (`en-IN`) or Hindi (`hi-IN`),
 * selecting the clearest available enhanced OS voice and always halting prior audio first.
 */
export async function speakLoginWelcome(
  lang: AuthLanguage,
  text: string,
  callbacks?: LoginVoiceCallbacks
): Promise<void> {
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    callbacks?.onDone?.();
    return;
  }
  await speakSequentialPrompts([{ lang, text: trimmed }], callbacks);
}

/**
 * Plays one or more language segments sequentially (e.g. English followed smoothly by Hindi
 * on Welcome Screen), while cancelling cleanly at any point if `stopLoginVoice()` is called.
 */
export async function speakSequentialPrompts(
  segments: ReadonlyArray<LoginVoiceSegment>,
  callbacks?: LoginVoiceCallbacks
): Promise<void> {
  const cleanSegments = segments
    .map((item) => ({ lang: item.lang, text: String(item.text || '').trim() }))
    .filter((item) => item.text.length > 0);

  const token = ++activeSpeechToken;
  clearSequenceTimer();

  try {
    await Speech.stop();
  } catch {
    // Safe no-op on devices without TTS support
  }

  if (token !== activeSpeechToken || cleanSegments.length === 0) {
    callbacks?.onDone?.();
    return;
  }

  // Pre-resolve best voice identifiers in parallel so handoff between EN -> HI has zero lookup delay
  const voiceIds = await Promise.all(
    cleanSegments.map((item) => resolveBestVoiceIdentifier(item.lang))
  );

  if (token !== activeSpeechToken) {
    return;
  }

  let started = false;

  const playAt = (index: number) => {
    if (token !== activeSpeechToken) return;
    if (index >= cleanSegments.length) {
      callbacks?.onDone?.();
      return;
    }

    const segment = cleanSegments[index];
    speakSingleUtterance(segment, token, voiceIds[index], {
      onStart: () => {
        if (!started) {
          started = true;
          callbacks?.onStart?.();
        }
      },
      onComplete: () => {
        if (token !== activeSpeechToken) return;
        const nextIndex = index + 1;
        if (nextIndex >= cleanSegments.length) {
          callbacks?.onDone?.();
          return;
        }
        pendingSequenceTimer = setTimeout(() => {
          pendingSequenceTimer = null;
          playAt(nextIndex);
        }, 220);
      },
      onStopped: () => {
        clearSequenceTimer();
        callbacks?.onDone?.();
      },
      onError: () => {
        // If one segment fails (e.g., offline Hindi TTS voice missing), try continuing or finish gracefully
        const nextIndex = index + 1;
        if (nextIndex < cleanSegments.length && token === activeSpeechToken) {
          pendingSequenceTimer = setTimeout(() => {
            pendingSequenceTimer = null;
            playAt(nextIndex);
          }, 120);
        } else {
          callbacks?.onError?.();
        }
      },
    });
  };

  playAt(0);
}
