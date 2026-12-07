import React, { useRef, useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  TouchableOpacity,
  BackHandler,
  Platform,
  StatusBar,
} from 'react-native';
import Svg, { Path, Polygon, Line, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  ScreenPoint,
  simplifyFreehandPolygon,
  isValidFreehandStroke,
} from '../utils/mapGeometry';
import { triggerSelectionHaptic } from '../utils/haptics';

const ZILLOW_BLUE = '#006AFF';
const STROKE_BLUE = '#1D4ED8';
const FILL_BLUE = 'rgba(37, 99, 235, 0.20)';
const ACTIVE_FILL_BLUE = 'rgba(37, 99, 235, 0.14)';
const DISABLED_TEXT = '#94A3B8';

interface MobileTouchDrawOverlayProps {
  isDrawing: boolean;
  onApplyDraw: (screenPoints: ScreenPoint[]) => void;
  onCancelDraw: () => void;
  /** Legacy prop alias kept for backwards compatibility */
  onFinishDraw?: (screenPoints: ScreenPoint[]) => void;
}

export const MobileTouchDrawOverlay: React.FC<MobileTouchDrawOverlayProps> = ({
  isDrawing,
  onApplyDraw,
  onCancelDraw,
  onFinishDraw,
}) => {
  const insets = useSafeAreaInsets();
  const [livePoints, setLivePoints] = useState<ScreenPoint[]>([]);
  const [draftPolygon, setDraftPolygon] = useState<ScreenPoint[]>([]);
  const [isTracing, setIsTracing] = useState(false);

  const livePointsRef = useRef<ScreenPoint[]>([]);
  const onCancelRef = useRef(onCancelDraw);
  onCancelRef.current = onCancelDraw;

  // Reset local drawing state whenever Draw mode opens or closes
  useEffect(() => {
    if (!isDrawing) {
      livePointsRef.current = [];
      setLivePoints([]);
      setDraftPolygon([]);
      setIsTracing(false);
    }
  }, [isDrawing]);

  // Intercept Android hardware back button while in Draw mode
  useEffect(() => {
    if (!isDrawing || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCancelRef.current();
      return true;
    });
    return () => sub.remove();
  }, [isDrawing]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const startPoint = { x: locationX, y: locationY };
        livePointsRef.current = [startPoint];
        setDraftPolygon([]);
        setIsTracing(true);
        setLivePoints([startPoint]);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const nextPoint = { x: locationX, y: locationY };
        const pts = livePointsRef.current;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(last.x - nextPoint.x, last.y - nextPoint.y) >= 4) {
          pts.push(nextPoint);
          setLivePoints([...pts]);
        }
      },
      onPanResponderRelease: () => {
        const raw = livePointsRef.current;
        livePointsRef.current = [];
        setIsTracing(false);
        setLivePoints([]);

        if (isValidFreehandStroke(raw, 28)) {
          const simplified = simplifyFreehandPolygon(raw, 5.5, 40);
          if (simplified.length >= 3) {
            setDraftPolygon(simplified);
            triggerSelectionHaptic();
          }
        }
      },
      onPanResponderTerminate: () => {
        livePointsRef.current = [];
        setIsTracing(false);
        setLivePoints([]);
      },
    })
  ).current;

  const hasDraft = draftPolygon.length >= 3;

  const handleClear = useCallback(() => {
    if (!hasDraft && livePoints.length === 0) return;
    triggerSelectionHaptic();
    livePointsRef.current = [];
    setLivePoints([]);
    setDraftPolygon([]);
    setIsTracing(false);
  }, [hasDraft, livePoints.length]);

  const handleApply = useCallback(() => {
    if (!hasDraft) return;
    triggerSelectionHaptic();
    const pointsToApply = draftPolygon;
    if (onApplyDraw) {
      onApplyDraw(pointsToApply);
    } else if (onFinishDraw) {
      onFinishDraw(pointsToApply);
    }
  }, [hasDraft, draftPolygon, onApplyDraw, onFinishDraw]);

  const handleBack = useCallback(() => {
    triggerSelectionHaptic();
    onCancelDraw();
  }, [onCancelDraw]);

  const livePathData = useMemo(() => {
    if (livePoints.length < 2) return '';
    return (
      `M ${livePoints[0].x.toFixed(1)} ${livePoints[0].y.toFixed(1)} ` +
      livePoints
        .slice(1)
        .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ')
    );
  }, [livePoints]);

  const draftPolygonString = useMemo(() => {
    if (draftPolygon.length < 3) return '';
    return draftPolygon.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }, [draftPolygon]);

  if (!isDrawing) return null;

  const topPadding =
    Platform.OS === 'android'
      ? Math.max(insets.top, StatusBar.currentHeight || 24)
      : insets.top;

  return (
    <View style={styles.overlayContainer} pointerEvents="box-none">
      {/* Full-screen gesture capture surface (exact 1:1 origin with underlying Mapbox WebView) */}
      <View style={styles.drawingSurface} {...panResponder.panHandlers}>
        {(isTracing && livePoints.length > 0) || hasDraft ? (
          <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
            {/* Live stroke while finger is moving */}
            {isTracing && livePoints.length >= 2 && (
              <>
                <Path
                  d={livePathData}
                  stroke={STROKE_BLUE}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill={livePoints.length >= 3 ? ACTIVE_FILL_BLUE : 'none'}
                />
                {livePoints.length >= 3 && (
                  <Line
                    x1={livePoints[livePoints.length - 1].x}
                    y1={livePoints[livePoints.length - 1].y}
                    x2={livePoints[0].x}
                    y2={livePoints[0].y}
                    stroke={STROKE_BLUE}
                    strokeWidth={1.8}
                    strokeDasharray="6,6"
                    strokeOpacity={0.75}
                  />
                )}
                <Circle
                  cx={livePoints[0].x}
                  cy={livePoints[0].y}
                  r={4.5}
                  fill="#ffffff"
                  stroke={STROKE_BLUE}
                  strokeWidth={2}
                />
                <Circle
                  cx={livePoints[livePoints.length - 1].x}
                  cy={livePoints[livePoints.length - 1].y}
                  r={5}
                  fill={ZILLOW_BLUE}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </>
            )}

            {/* Simplified auto-closed Zillow polygon preview awaiting Clear or Apply */}
            {!isTracing && hasDraft && (
              <Polygon
                points={draftPolygonString}
                fill={FILL_BLUE}
                stroke={STROKE_BLUE}
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
            )}
          </Svg>
        ) : null}
      </View>

      {/* Clean Zillow Top Bar ONLY: [ <- Draw ]        [ Clear ]  [ Apply ] */}
      <View style={[styles.topBar, { paddingTop: topPadding }]}>
        <View style={styles.topBarRow}>
          <TouchableOpacity
            onPress={handleBack}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 12 }}
            style={styles.backTitleGroup}
            accessibilityRole="button"
            accessibilityLabel="Exit draw mode"
          >
            <Ionicons name="arrow-back" size={23} color={ZILLOW_BLUE} />
            <Text style={styles.drawTitle}>Draw</Text>
          </TouchableOpacity>

          <View style={styles.actionsGroup}>
            <TouchableOpacity
              onPress={handleClear}
              disabled={!hasDraft}
              activeOpacity={0.65}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel="Clear drawn boundary"
              accessibilityState={{ disabled: !hasDraft }}
            >
              <Text style={[styles.actionText, hasDraft ? styles.actionTextActive : styles.actionTextDisabled]}>
                Clear
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleApply}
              disabled={!hasDraft}
              activeOpacity={0.65}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel="Apply drawn boundary"
              accessibilityState={{ disabled: !hasDraft }}
            >
              <Text style={[styles.actionText, hasDraft ? styles.actionTextActive : styles.actionTextDisabled]}>
                Apply
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayContainer: {
    ...StyleSheet.absoluteFill,
    zIndex: 120,
  },
  drawingSurface: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 130,
    backgroundColor: '#ffffff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 5,
  },
  topBarRow: {
    height: 54,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  drawTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: ZILLOW_BLUE,
    letterSpacing: -0.3,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  actionButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  actionTextActive: {
    color: ZILLOW_BLUE,
  },
  actionTextDisabled: {
    color: DISABLED_TEXT,
  },
});

export default MobileTouchDrawOverlay;
