import * as Speech from 'expo-speech';
import { getAuthCopy, type AuthLanguage } from '@repo/api';

export interface SpeakLoginWelcomeOptions {
  /** Optional custom script override; defaults to the language's welcome script. */
  text?: string;
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: () => void;
}

/** Monotonic generation counter to ignore stale stop/done callbacks across rapid toggles. */
let speechGenerationId = 0;

/**
 * Resolves the Indian English / Hindi BCP-47 locale expected by expo-speech.
 */
export function getLoginVoiceLocale(lang: AuthLanguage): 'hi-IN' | 'en-IN' {
  return lang === 'hi' ? 'hi-IN' : 'en-IN';
}

/**
 * Immediately interrupts any active login voice guidance and clears queued utterances.
 */
export async function stopLoginVoice(): Promise<void> {
  speechGenerationId += 1;
  try {
    await Speech.stop();
  } catch {
    // Ignore native TTS teardown errors (e.g. engine uninitialized or unavailable)
  }
}

/**
 * Stops any current utterance and speaks the localized login guidance in en-IN or hi-IN.
 * Returns true if Speech.speak was dispatched, or false if interrupted/unavailable.
 */
export async function speakLoginWelcome(
  lang: AuthLanguage,
  options?: SpeakLoginWelcomeOptions
): Promise<boolean> {
  const requestId = ++speechGenerationId;
  const copy = getAuthCopy(lang);
  const script = (options?.text ?? copy.voiceWelcomeScript).trim();

  if (!script) {
    return false;
  }

  try {
    await Speech.stop();
  } catch {
    // Continue even if stop() throws when no utterance is active
  }

  if (requestId !== speechGenerationId) {
    return false;
  }

  const locale = getLoginVoiceLocale(lang);

  try {
    Speech.speak(script, {
      language: locale,
      rate: 0.94,
      pitch: 1.0,
      onStart: () => {
        if (requestId !== speechGenerationId) return;
        options?.onStart?.();
      },
      onDone: () => {
        if (requestId !== speechGenerationId) return;
        options?.onDone?.();
      },
      onStopped: () => {
        if (requestId !== speechGenerationId) return;
        options?.onStopped?.();
      },
      onError: () => {
        if (requestId !== speechGenerationId) return;
        options?.onError?.();
      },
    });
    return true;
  } catch {
    if (requestId === speechGenerationId) {
      options?.onError?.();
    }
    return false;
  }
}
