import {
  clearPreloadedSource,
  createAudioPlayer,
  preload,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import type { AuthLanguage } from '@repo/api';

export type LoginVoiceStep = 'welcome' | 'phone' | 'otp' | 'name';

export interface LoginVoiceCallbacks {
  onStart?: () => void;
  onDone?: () => void;
  onError?: () => void;
}

const LOGIN_VOICE_ASSETS = {
  welcomeBilingual: require('../assets/audio/login/01_welcome_bilingual.mp3') as number,
  phone: {
    en: require('../assets/audio/login/02_phone_en.mp3') as number,
    hi: require('../assets/audio/login/03_phone_hi.mp3') as number,
  },
  otp: {
    en: require('../assets/audio/login/04_otp_en.mp3') as number,
    hi: require('../assets/audio/login/05_otp_hi.mp3') as number,
  },
  name: {
    en: require('../assets/audio/login/06_name_en.mp3') as number,
    hi: require('../assets/audio/login/07_name_hi.mp3') as number,
  },
} as const;

const ALL_LOGIN_VOICE_ASSETS: readonly number[] = [
  LOGIN_VOICE_ASSETS.welcomeBilingual,
  LOGIN_VOICE_ASSETS.phone.en,
  LOGIN_VOICE_ASSETS.phone.hi,
  LOGIN_VOICE_ASSETS.otp.en,
  LOGIN_VOICE_ASSETS.otp.hi,
  LOGIN_VOICE_ASSETS.name.en,
  LOGIN_VOICE_ASSETS.name.hi,
];

let activePlaybackToken = 0;
let activePlayer: AudioPlayer | null = null;
let activeStatusSub: { remove: () => void } | null = null;

function resolveLoginVoiceAsset(step: LoginVoiceStep, lang: AuthLanguage): number {
  if (step === 'welcome') {
    return LOGIN_VOICE_ASSETS.welcomeBilingual;
  }
  return LOGIN_VOICE_ASSETS[step][lang];
}

function teardownActivePlayer(): void {
  if (activeStatusSub) {
    try {
      activeStatusSub.remove();
    } catch {
      // Safe no-op during teardown
    }
    activeStatusSub = null;
  }

  if (activePlayer) {
    const player = activePlayer;
    activePlayer = null;
    try {
      player.pause();
    } catch {
      // Ignore if player already released
    }
    try {
      player.remove();
    } catch {
      // Ignore if native shared object already disposed
    }
  }
}

/**
 * Preloads the bundled login voice clips so initial and step-transition playback starts promptly.
 */
export async function preloadLoginVoices(): Promise<void> {
  await Promise.allSettled(
    ALL_LOGIN_VOICE_ASSETS.map((asset) => Promise.resolve(preload(asset)).catch(() => undefined))
  );
}

/**
 * Releases preloaded login voice clips from the audio preload cache when leaving the login flow.
 */
export async function clearPreloadedLoginVoices(): Promise<void> {
  await Promise.allSettled(
    ALL_LOGIN_VOICE_ASSETS.map((asset) =>
      Promise.resolve(clearPreloadedSource(asset)).catch(() => undefined)
    )
  );
}

/**
 * Immediately halts and disposes any active login voice playback.
 */
export async function stopLoginVoice(): Promise<void> {
  activePlaybackToken += 1;
  teardownActivePlayer();
}

/**
 * Plays the bundled high-quality voice guide for a login step (`welcome` uses the bilingual EN+HI
 * clip; `phone`, `otp`, and `name` use the clip matching the selected `AuthLanguage`).
 */
export async function playLoginStepVoice(
  step: LoginVoiceStep,
  lang: AuthLanguage,
  callbacks?: LoginVoiceCallbacks
): Promise<void> {
  const token = ++activePlaybackToken;
  teardownActivePlayer();

  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
    });
  } catch {
    // Non-fatal on platforms without full audio mode support
  }

  if (token !== activePlaybackToken) {
    return;
  }

  const assetSource = resolveLoginVoiceAsset(step, lang);
  let didNotifyStart = false;
  let didNotifyEnd = false;

  const finish = (kind: 'done' | 'error') => {
    if (didNotifyEnd || token !== activePlaybackToken) {
      return;
    }
    didNotifyEnd = true;
    teardownActivePlayer();
    if (kind === 'error') {
      callbacks?.onError?.();
    } else {
      callbacks?.onDone?.();
    }
  };

  try {
    const player = createAudioPlayer(assetSource, {
      updateInterval: 100,
      keepAudioSessionActive: false,
    });
    activePlayer = player;

    activeStatusSub = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      if (token !== activePlaybackToken || didNotifyEnd) {
        return;
      }

      if (status.error) {
        finish('error');
        return;
      }

      if (status.playing && !didNotifyStart) {
        didNotifyStart = true;
        callbacks?.onStart?.();
      }

      const reachedTrackEnd =
        status.duration > 0 &&
        status.currentTime >= status.duration - 0.12 &&
        !status.playing &&
        !status.isBuffering;

      if (status.didJustFinish || (didNotifyStart && reachedTrackEnd)) {
        finish('done');
      }
    });

    player.play();
  } catch {
    finish('error');
  }
}
