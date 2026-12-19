import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';

type MotionSubscription = ReturnType<typeof DeviceMotion.addListener>;

export interface UserLocationSnapshot {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  heading: number | null;
  headingAccuracy?: number | null;
}

export type LocationAccessStatus = 'undetermined' | 'granted' | 'denied' | 'blocked';

export type LocateRequestResult =
  | { status: 'granted'; location: UserLocationSnapshot }
  | { status: 'denied' }
  | { status: 'blocked' }
  | { status: 'services_disabled' }
  | { status: 'unavailable' };

export interface UseUserLocationHeadingOptions {
  /** Pause GPS and compass sensors when the map is hidden or occluded. */
  enabled?: boolean;
  /** Imperative heading stream (0-360 deg + compass calibration tier) — avoids React re-renders. */
  onHeadingChange?: (heading: number | null, headingAccuracy?: number | null) => void;
}

const GYRO_UPDATE_INTERVAL_MS = 16;
const COMPASS_ANCHOR_EMA = 0.35;
const COMPLEMENTARY_DRIFT_RATE = 2.4; // per-second pull toward true/magnetic North anchor
const GYRO_NOISE_FLOOR_DEG = 0.08;
const GYRO_GIMBAL_JUMP_GUARD_DEG = 35;
const HEADING_BRIDGE_DEADBAND_DEG = 0.35;
const LOCATION_FIX_TIMEOUT_MS = 8000;

export function normalizeDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

/**
 * Pure complementary filter step combining a fast relative yaw delta with a slow absolute compass anchor.
 */
export function stepComplementaryHeading(
  currentHeading: number | null,
  gyroDeltaDeg: number,
  compassAnchorDeg: number | null,
  dtSeconds: number
): number | null {
  if (currentHeading === null) {
    return compassAnchorDeg !== null ? normalizeDegrees(compassAnchorDeg) : null;
  }

  const clampedDelta =
    Math.abs(gyroDeltaDeg) < GYRO_NOISE_FLOOR_DEG ||
    Math.abs(gyroDeltaDeg) > GYRO_GIMBAL_JUMP_GUARD_DEG
      ? 0
      : gyroDeltaDeg;

  let next = normalizeDegrees(currentHeading + clampedDelta);

  if (compassAnchorDeg !== null && dtSeconds > 0) {
    const safeDt = Math.min(Math.max(dtSeconds, 0.001), 0.15);
    const driftGain = 1 - Math.exp(-safeDt * COMPLEMENTARY_DRIFT_RATE);
    const err = shortestAngleDelta(next, compassAnchorDeg);
    next = normalizeDegrees(next + err * driftGain);
  }

  return next;
}

function mapPermissionStatus(resp: Location.LocationPermissionResponse): LocationAccessStatus {
  if (resp.status === Location.PermissionStatus.GRANTED) {
    return 'granted';
  }
  if (resp.status === Location.PermissionStatus.DENIED && !resp.canAskAgain) {
    return 'blocked';
  }
  if (resp.status === Location.PermissionStatus.DENIED) {
    return 'denied';
  }
  return 'undetermined';
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, ms);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      });
  });
}

/**
 * Tracks foreground GPS position and 60Hz gyro-fused compass heading without prompting
 * on launch unless permission was already granted or the user requests locate.
 */
export function useUserLocationHeading(options: UseUserLocationHeadingOptions = {}) {
  const { enabled = true, onHeadingChange } = options;

  const [permissionStatus, setPermissionStatus] = useState<LocationAccessStatus>('undetermined');
  const [userLocation, setUserLocation] = useState<UserLocationSnapshot | null>(null);
  const [isAppActive, setIsAppActive] = useState<boolean>(
    AppState.currentState === 'active' || AppState.currentState === 'unknown'
  );

  const isMountedRef = useRef(true);
  const watchSessionRef = useRef(0);
  const positionSubRef = useRef<Location.LocationSubscription | null>(null);
  const headingSubRef = useRef<Location.LocationSubscription | null>(null);
  const motionSubRef = useRef<MotionSubscription | null>(null);
  const isDeviceMotionActiveRef = useRef(false);

  const onHeadingChangeRef = useRef(onHeadingChange);
  onHeadingChangeRef.current = onHeadingChange;

  const coordsRef = useRef<{
    latitude: number;
    longitude: number;
    accuracy: number | null;
  } | null>(null);
  const compassAnchorRef = useRef<number | null>(null);
  const headingAccuracyRef = useRef<number | null>(null);
  const fusedHeadingRef = useRef<number | null>(null);
  const prevAlphaDegRef = useRef<number | null>(null);
  const lastGyroTsRef = useRef<number | null>(null);
  const lastSentHeadingRef = useRef<number | null>(null);
  const lastSentAccuracyRef = useRef<number | null>(null);
  const committedHasHeadingRef = useRef(false);

  const stopWatchers = useCallback(() => {
    watchSessionRef.current += 1;
    if (positionSubRef.current) {
      positionSubRef.current.remove();
      positionSubRef.current = null;
    }
    if (headingSubRef.current) {
      headingSubRef.current.remove();
      headingSubRef.current = null;
    }
    if (motionSubRef.current) {
      motionSubRef.current.remove();
      motionSubRef.current = null;
    }
    isDeviceMotionActiveRef.current = false;
    prevAlphaDegRef.current = null;
    lastGyroTsRef.current = null;
  }, []);

  const emitLiveHeading = useCallback((nextHeading: number | null) => {
    if (!isMountedRef.current || !coordsRef.current) return;
    const acc = headingAccuracyRef.current;

    if (nextHeading !== null && !committedHasHeadingRef.current) {
      committedHasHeadingRef.current = true;
      const latestCoords = coordsRef.current;
      setUserLocation({
        latitude: latestCoords.latitude,
        longitude: latestCoords.longitude,
        accuracy: latestCoords.accuracy,
        heading: nextHeading,
        headingAccuracy: acc,
      });
    }

    if (nextHeading === null) {
      if (lastSentHeadingRef.current !== null) {
        lastSentHeadingRef.current = null;
        lastSentAccuracyRef.current = null;
        onHeadingChangeRef.current?.(null, null);
      }
      return;
    }

    const prevSent = lastSentHeadingRef.current;
    const accChanged = acc !== lastSentAccuracyRef.current;
    if (
      prevSent === null ||
      accChanged ||
      Math.abs(shortestAngleDelta(prevSent, nextHeading)) >= HEADING_BRIDGE_DEADBAND_DEG
    ) {
      lastSentHeadingRef.current = nextHeading;
      lastSentAccuracyRef.current = acc;
      onHeadingChangeRef.current?.(nextHeading, acc);
    }
  }, []);

  const commitPosition = useCallback((loc: Location.LocationObject | null) => {
    if (!isMountedRef.current || !loc?.coords) return;
    const { latitude, longitude, accuracy } = loc.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const cleanAccuracy =
      typeof accuracy === 'number' && Number.isFinite(accuracy) ? accuracy : null;
    coordsRef.current = {
      latitude,
      longitude,
      accuracy: cleanAccuracy,
    };

    const currentHeading = fusedHeadingRef.current;
    if (currentHeading !== null) {
      committedHasHeadingRef.current = true;
    }

    setUserLocation({
      latitude,
      longitude,
      accuracy: cleanAccuracy,
      heading: currentHeading,
      headingAccuracy: headingAccuracyRef.current,
    });
  }, []);

  const commitCompassAnchor = useCallback(
    (headingObj: Location.LocationHeadingObject) => {
      if (!isMountedRef.current) return;
      const raw =
        typeof headingObj.trueHeading === 'number' && headingObj.trueHeading >= 0
          ? headingObj.trueHeading
          : headingObj.magHeading;

      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
        return;
      }

      const rawAcc =
        typeof headingObj.accuracy === 'number' && Number.isFinite(headingObj.accuracy)
          ? headingObj.accuracy
          : null;
      const prevAcc = headingAccuracyRef.current;
      headingAccuracyRef.current = rawAcc;

      const target = normalizeDegrees(raw);
      const nextAnchor =
        compassAnchorRef.current === null
          ? target
          : normalizeDegrees(
              compassAnchorRef.current +
                shortestAngleDelta(compassAnchorRef.current, target) * COMPASS_ANCHOR_EMA
            );
      compassAnchorRef.current = nextAnchor;

      // Seed immediately on first anchor, fall back when DeviceMotion isn't running, or propagate accuracy tier change
      if (fusedHeadingRef.current === null || !isDeviceMotionActiveRef.current) {
        fusedHeadingRef.current = nextAnchor;
        emitLiveHeading(nextAnchor);
      } else if (rawAcc !== prevAcc) {
        emitLiveHeading(fusedHeadingRef.current);
      }
    },
    [emitLiveHeading]
  );

  const commitGyroSample = useCallback(
    (alphaRad: number) => {
      if (!isMountedRef.current || !Number.isFinite(alphaRad)) return;
      const alphaDeg = normalizeDegrees((alphaRad * 180) / Math.PI);
      const now = Date.now();

      if (prevAlphaDegRef.current === null || lastGyroTsRef.current === null) {
        prevAlphaDegRef.current = alphaDeg;
        lastGyroTsRef.current = now;
        return;
      }

      const dtSeconds = (now - lastGyroTsRef.current) / 1000;
      // Turning clockwise decreases rotation.alpha on both iOS (CMMotionManager) and Android (RotationVector)
      const dHeading = -shortestAngleDelta(prevAlphaDegRef.current, alphaDeg);
      prevAlphaDegRef.current = alphaDeg;
      lastGyroTsRef.current = now;

      const next = stepComplementaryHeading(
        fusedHeadingRef.current,
        dHeading,
        compassAnchorRef.current,
        dtSeconds
      );
      if (next === null) return;

      fusedHeadingRef.current = next;
      emitLiveHeading(next);
    },
    [emitLiveHeading]
  );

  const startWatchers = useCallback(async () => {
    stopWatchers();
    const sessionId = watchSessionRef.current;

    try {
      const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 120000 });
      if (isMountedRef.current && sessionId === watchSessionRef.current && lastKnown) {
        commitPosition(lastKnown);
      }
    } catch {
      // Last-known position unavailable; fall back to live position watcher
    }

    try {
      const posSub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 2000,
          distanceInterval: 3,
        },
        (loc) => {
          if (sessionId === watchSessionRef.current) {
            commitPosition(loc);
          }
        },
        () => {
          // Ignore transient GPS provider errors while watching
        }
      );

      if (!isMountedRef.current || sessionId !== watchSessionRef.current) {
        posSub.remove();
        return;
      }
      positionSubRef.current = posSub;
    } catch {
      // Location provider disabled or unavailable
    }

    if (Platform.OS !== 'web') {
      try {
        const hSub = await Location.watchHeadingAsync(
          (headingObj) => {
            if (sessionId === watchSessionRef.current) {
              commitCompassAnchor(headingObj);
            }
          },
          () => {
            // Device lacks compass sensor or heading momentarily unavailable
          }
        );

        if (!isMountedRef.current || sessionId !== watchSessionRef.current) {
          hSub.remove();
          return;
        }
        headingSubRef.current = hSub;
      } catch {
        // Heading unavailable on this device/simulator; gracefully keep dot without cone
      }

      try {
        const available = await DeviceMotion.isAvailableAsync();
        if (!isMountedRef.current || sessionId !== watchSessionRef.current || !available) {
          return;
        }
        DeviceMotion.setUpdateInterval(GYRO_UPDATE_INTERVAL_MS);
        const mSub = DeviceMotion.addListener((measurement) => {
          if (sessionId !== watchSessionRef.current) return;
          const alpha = measurement?.rotation?.alpha;
          if (typeof alpha === 'number') {
            commitGyroSample(alpha);
          }
        });

        if (!isMountedRef.current || sessionId !== watchSessionRef.current) {
          mSub.remove();
          return;
        }
        motionSubRef.current = mSub;
        isDeviceMotionActiveRef.current = true;
      } catch {
        // Gracefully fall back to watchHeadingAsync when DeviceMotion is unavailable
        isDeviceMotionActiveRef.current = false;
      }
    }
  }, [stopWatchers, commitPosition, commitCompassAnchor, commitGyroSample]);

  // Monitor foreground/background transitions to save battery
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      setIsAppActive(nextState === 'active');
    };
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      sub.remove();
    };
  }, []);

  // Silent permission check on mount (never prompts user automatically)
  useEffect(() => {
    isMountedRef.current = true;
    let active = true;

    Location.getForegroundPermissionsAsync()
      .then((resp) => {
        if (!active || !isMountedRef.current) return;
        setPermissionStatus(mapPermissionStatus(resp));
      })
      .catch(() => {
        // Ignore if permissions API unavailable
      });

    return () => {
      active = false;
      isMountedRef.current = false;
      stopWatchers();
    };
  }, [stopWatchers]);

  // Refresh permission status when returning from OS Settings
  useEffect(() => {
    if (!isAppActive) return;
    Location.getForegroundPermissionsAsync()
      .then((resp) => {
        if (isMountedRef.current) {
          setPermissionStatus(mapPermissionStatus(resp));
        }
      })
      .catch(() => {});
  }, [isAppActive]);

  // Manage live watchers strictly while granted + active + enabled
  useEffect(() => {
    if (permissionStatus === 'granted' && enabled && isAppActive) {
      void startWatchers();
      return () => {
        stopWatchers();
      };
    }
    stopWatchers();
    return undefined;
  }, [permissionStatus, enabled, isAppActive, startWatchers, stopWatchers]);

  const requestAndLocate = useCallback(async (): Promise<LocateRequestResult> => {
    try {
      const currentPerm = await Location.getForegroundPermissionsAsync();
      const wasAlreadyGranted = currentPerm.status === Location.PermissionStatus.GRANTED;
      let mapped = mapPermissionStatus(currentPerm);

      if (mapped !== 'granted') {
        if (mapped === 'blocked') {
          if (isMountedRef.current) setPermissionStatus('blocked');
          return { status: 'blocked' };
        }
        const asked = await Location.requestForegroundPermissionsAsync();
        mapped = mapPermissionStatus(asked);
        if (isMountedRef.current) setPermissionStatus(mapped);
        if (mapped !== 'granted') {
          return { status: mapped === 'blocked' ? 'blocked' : 'denied' };
        }
      } else if (isMountedRef.current) {
        setPermissionStatus('granted');
      }

      if (wasAlreadyGranted && enabled && isAppActive && !positionSubRef.current) {
        void startWatchers();
      }

      if (coordsRef.current) {
        return {
          status: 'granted',
          location: {
            latitude: coordsRef.current.latitude,
            longitude: coordsRef.current.longitude,
            accuracy: coordsRef.current.accuracy,
            heading: fusedHeadingRef.current,
          },
        };
      }

      const lastKnown = await withTimeout(
        Location.getLastKnownPositionAsync({ maxAge: 60000 }),
        1500
      );
      if (lastKnown?.coords) {
        commitPosition(lastKnown);
        return {
          status: 'granted',
          location: {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
            accuracy:
              typeof lastKnown.coords.accuracy === 'number' ? lastKnown.coords.accuracy : null,
            heading: fusedHeadingRef.current,
          },
        };
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
      const fresh = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        LOCATION_FIX_TIMEOUT_MS
      );

      if (fresh?.coords) {
        commitPosition(fresh);
        return {
          status: 'granted',
          location: {
            latitude: fresh.coords.latitude,
            longitude: fresh.coords.longitude,
            accuracy: typeof fresh.coords.accuracy === 'number' ? fresh.coords.accuracy : null,
            heading: fusedHeadingRef.current,
          },
        };
      }

      return { status: servicesEnabled ? 'unavailable' : 'services_disabled' };
    } catch {
      return { status: 'unavailable' };
    }
  }, [enabled, isAppActive, startWatchers, commitPosition]);

  return {
    permissionStatus,
    userLocation,
    latestHeadingRef: fusedHeadingRef,
    requestAndLocate,
  };
}
