import React, {
  useRef,
  useEffect,
  useMemo,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { formatCompactPinPrice } from '../utils/mapGeometry';
import { useAppTheme } from '../theme/ThemeProvider';

const WEBVIEW_ORIGIN_WHITELIST = ['*'];

interface MemoizedMapWebViewProps {
  html: string;
  onMessage: (event: any) => void;
  onLoadStart?: () => void;
}

const MemoizedMapWebView = React.memo(
  forwardRef<WebView<{}>, MemoizedMapWebViewProps>(({ html, onMessage, onLoadStart }, ref) => {
    const source = useMemo(() => ({ html }), [html]);
    return (
      <WebView<{}>
        ref={ref}
        originWhitelist={WEBVIEW_ORIGIN_WHITELIST}
        source={source}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        onMessage={onMessage}
        onLoadStart={onLoadStart}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        androidLayerType="hardware"
        style={styles.webView}
      />
    );
  })
);
MemoizedMapWebView.displayName = 'MemoizedMapWebView';

export interface MobileMapProperty {
  id: string;
  title?: string;
  price?: number;
  latitude?: number | null;
  longitude?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  area_sqft?: number | null;
  address?: string | null;
  isVerified?: boolean;
  isNew?: boolean;
  unitsCount?: number;
  startingPrice?: number;
  startingPriceFormatted?: string;
  showThumbnail?: boolean;
  thumbnailUrl?: string;
  [key: string]: any;
}

export interface MapCameraPayload {
  bounds: { north: number; south: number; east: number; west: number };
  zoom: number;
  isUserGesture: boolean;
}

export interface MobileMapboxViewRef {
  recenter: () => void;
  resetNorth: () => void;
  flyToUserLocation: (
    lng: number,
    lat: number,
    options?: { zoom?: number; bearing?: number; pitch?: number }
  ) => void;
  updateHeading: (heading: number | null, headingAccuracy?: number | null) => void;
  convertPointsToCoords: (points: Array<{ x: number; y: number }>) => void;
  flyToRegion: (center: [number, number], zoom: number) => void;
  fitPolygon: (coords: Array<{ latitude: number; longitude: number }>, bottomPadding?: number) => void;
  zoomInStep: (delta?: number) => void;
  zoomOutStep: (delta?: number) => void;
  easeToPin: (lng: number, lat: number) => void;
}

export interface MobileUserLocationPayload {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  heading?: number | null;
  headingAccuracy?: number | null;
}

export interface MobileMapboxViewProps {
  markers?: any[]; // ClusteredMarker[] (SingleUnitMarker | MultiUnitBuildingMarker)
  selectedId?: string | null;
  viewedIds?: Set<string>;
  mapType: 'standard' | 'satellite';
  is3D: boolean;
  listType?: 'SALE' | 'RENT' | string;
  drawnPolygon?: Array<{ latitude: number; longitude: number }> | null;
  regionBoundary?: Array<[number, number]> | null;
  userLocation?: MobileUserLocationPayload | null;
  /** Hide all pins & boundaries cleanly (e.g. during Draw mode or when zoomed out past search threshold). */
  hideMarkers?: boolean;
  /** Hide existing boundaries while drawing a fresh custom area. */
  hideBoundaries?: boolean;
  /** Disable map drag/zoom interactions (e.g. while drawing). */
  interactive?: boolean;
  onSelectMarker?: (marker: any | null) => void;
  onRegionChange?: (bounds: { north: number; south: number; east: number; west: number }, zoom?: number, isUserGesture?: boolean) => void;
  onCameraMoveStart?: () => void;
  onZoomChange?: (zoom: number) => void;
  onBearingChange?: (bearing: number) => void;
  onPolygonCreated?: (coords: Array<{ latitude: number; longitude: number }>) => void;
  onMapTouch?: () => void;
  /** When true (e.g. bottom sheet covers 100% of screen in FULL mode), pauses camera motion & defers marker JS injections until visible again. */
  isOccluded?: boolean;
  // Legacy aliases for backward compatibility
  properties?: any[];
  selectedPropertyId?: string | null;
  viewedPropertyIds?: Set<string>;
  onSelectProperty?: (property: any | null) => void;
}

/**
 * Formats compact price for map pins using crisp uppercase K / L / Cr notation
 * (e.g. ₹1.4K, ₹2.4K, ₹85K, ₹1.4L, ₹2.4Cr).
 */
export function formatRawPrice(price: number): string {
  return formatCompactPinPrice(price);
}

export function formatPricePill(price: number): string {
  return formatCompactPinPrice(price);
}

const MobileMapboxViewComponent = forwardRef<MobileMapboxViewRef, MobileMapboxViewProps>(
  (
    {
      markers,
      selectedId,
      viewedIds,
      mapType,
      is3D,
      listType = 'SALE',
      drawnPolygon,
      regionBoundary,
      userLocation = null,
      hideMarkers = false,
      hideBoundaries = false,
      interactive = true,
      onSelectMarker,
      onRegionChange,
      onCameraMoveStart,
      onZoomChange,
      onBearingChange,
      onPolygonCreated,
      onMapTouch,
      isOccluded = false,
      // Legacy props
      properties,
      selectedPropertyId,
      viewedPropertyIds,
      onSelectProperty,
    },
    ref
  ) => {
    const webViewRef = useRef<WebView<{}>>(null);
    const isMapReadyRef = useRef(false);
    const { colors, isDark } = useAppTheme();

    const effectiveMarkers = markers || properties || [];
    const effectiveSelectedId = selectedId !== undefined ? selectedId : (selectedPropertyId || null);
    const effectiveViewedIds = viewedIds || viewedPropertyIds || new Set<string>();
    const effectiveListType = listType || 'SALE';

    const effectiveMarkersRef = useRef(effectiveMarkers);
    effectiveMarkersRef.current = effectiveMarkers;

    const inject = useCallback((script: string) => {
      if (webViewRef.current) {
        webViewRef.current.injectJavaScript(`${script}\ntrue;`);
      }
    }, []);

    useImperativeHandle(ref, () => ({
      recenter: () => {
        inject(`if (window.recenter) { window.recenter(); }`);
      },
      resetNorth: () => {
        inject(`if (window.resetNorth) { window.resetNorth(); }`);
      },
      flyToUserLocation: (
        lng: number,
        lat: number,
        options?: { zoom?: number; bearing?: number; pitch?: number }
      ) => {
        inject(
          `if (window.flyToUserLocation) { window.flyToUserLocation(${lng}, ${lat}, ${JSON.stringify(options || {})}); }`
        );
      },
      updateHeading: (heading: number | null, headingAccuracy?: number | null) => {
        if (!isMapReadyRef.current) return;
        const headingArg =
          typeof heading === 'number' && Number.isFinite(heading) ? heading.toFixed(2) : 'null';
        const accArg =
          typeof headingAccuracy === 'number' && Number.isFinite(headingAccuracy)
            ? headingAccuracy
            : 'null';
        inject(`if (window.updateUserHeading) { window.updateUserHeading(${headingArg}, ${accArg}); }`);
      },
      convertPointsToCoords: (points: Array<{ x: number; y: number }>) => {
        inject(
          `if (window.convertPointsToCoords) { window.convertPointsToCoords(${JSON.stringify(points)}); }`
        );
      },
      flyToRegion: (center: [number, number], zoom: number) => {
        inject(
          `if (window.flyToRegion) { window.flyToRegion(${JSON.stringify(center)}, ${zoom}); }`
        );
      },
      fitPolygon: (coords: Array<{ latitude: number; longitude: number }>, bottomPadding = 120) => {
        inject(
          `if (window.fitPolygon) { window.fitPolygon(${JSON.stringify(coords)}, ${bottomPadding}); }`
        );
      },
      zoomInStep: (delta = 2.4) => {
        inject(`if (window.zoomInStep) { window.zoomInStep(${delta}); }`);
      },
      zoomOutStep: (delta = 1.8) => {
        inject(`if (window.zoomOutStep) { window.zoomOutStep(${delta}); }`);
      },
      easeToPin: (lng: number, lat: number) => {
        inject(`if (window.easeToPin) { window.easeToPin(${lng}, ${lat}); }`);
      },
    }));

    const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';

    // Capture initial center, listType, mapType & theme once so htmlContent NEVER reloads the WebView
    const initialConfigRef = useRef<{
      lng: number;
      lat: number;
      listType: string;
      mapType: 'standard' | 'satellite';
      isDark: boolean;
    } | null>(null);
    if (!initialConfigRef.current) {
      const firstMarker = effectiveMarkers.find(
        (m: any) => typeof m.latitude === 'number' && typeof m.longitude === 'number'
      );
      initialConfigRef.current = {
        lng: firstMarker ? firstMarker.longitude : 72.8777,
        lat: firstMarker ? firstMarker.latitude : 19.076,
        listType: effectiveListType,
        mapType,
        isDark,
      };
    }

    // Compact markers payload serialized for WebGL GeoJSON source injection
    const markersPayload = useMemo(() => {
      if (hideMarkers) return [];
      return effectiveMarkers
        .map((m: any) => ({
          m,
          lat: Number(m?.latitude),
          lng: Number(m?.longitude),
        }))
        .filter(({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng))
        .map(({ m, lat, lng }) => {
          const isMulti = Boolean(
            (typeof m.unitsCount === 'number' && m.unitsCount > 1) ||
              (typeof m.units_count === 'number' && m.units_count > 1) ||
              (typeof m.total_units === 'number' && m.total_units > 1) ||
              m.isMultiUnit === true ||
              m.is_complex === true ||
              m.type === 'multi' ||
              m.type === 'multi_unit' ||
              m.type === 'building' ||
              (Array.isArray(m.units) && m.units.length > 1)
          );
          const unitsCount =
            m.unitsCount ||
            m.units_count ||
            m.total_units ||
            (Array.isArray(m.units) && m.units.length > 1 ? m.units.length : isMulti ? 2 : 1);
          const rawPrice = m.startingPrice ?? m.minPrice ?? m.price ?? 0;
          const compactPrice = formatCompactPinPrice(rawPrice);
          const isNew = Boolean(m.isNew || m.is_new || m.isNewListing);
          const isVerified = Boolean(m.isVerified || m.is_verified);

          return {
            id: String(m.id),
            latitude: lat,
            longitude: lng,
            isMultiUnit: isMulti,
            unitsCount,
            priceFormatted: compactPrice,
            isNew,
            isVerified,
            isViewed: effectiveViewedIds.has(String(m.id)),
            isSelected: String(m.id) === effectiveSelectedId,
          };
        });
    }, [effectiveMarkers, effectiveSelectedId, effectiveViewedIds, hideMarkers]);

    const latestStateRef = useRef({
      markersPayload,
      effectiveListType,
      isDark,
      mapType,
      is3D,
      drawnPolygon,
      regionBoundary,
      userLocation,
      hideBoundaries,
      interactive,
    });
    latestStateRef.current = {
      markersPayload,
      effectiveListType,
      isDark,
      mapType,
      is3D,
      drawnPolygon,
      regionBoundary,
      userLocation,
      hideBoundaries,
      interactive,
    };

    const lastSentMarkersPayloadRef = useRef<typeof markersPayload | null>(null);
    const prevOccludedRef = useRef(isOccluded);
    const prevSelectedIdRef = useRef<string | null>(effectiveSelectedId);

    const flushAllStateToWebView = useCallback(() => {
      const s = latestStateRef.current;
      lastSentMarkersPayloadRef.current = s.markersPayload;
      inject(`
        if (window.setThemeMode) window.setThemeMode(${Boolean(s.isDark)});
        if (window.setListType) window.setListType(${JSON.stringify(s.effectiveListType)});
        if (window.setInteractive) window.setInteractive(${Boolean(s.interactive)});
        if (window.updateMarkers) window.updateMarkers(${JSON.stringify(s.markersPayload)});
        if (window.updatePolygon) window.updatePolygon(${JSON.stringify(s.hideBoundaries ? null : (s.drawnPolygon || null))});
        if (window.updateRegionBoundary) window.updateRegionBoundary(${JSON.stringify(s.hideBoundaries ? null : (s.regionBoundary || null))});
        if (window.updateUserLocation) window.updateUserLocation(${JSON.stringify(s.userLocation || null)});
        if (window.toggle3D) window.toggle3D(${Boolean(s.is3D)});
      `);
    }, [inject]);

    // Handle messages sent from WebGL Mapbox to React Native
    const handleMessage = useCallback(
      (event: any) => {
        try {
          const data = JSON.parse(event.nativeEvent.data);
          if (data.type === 'MAP_READY') {
            isMapReadyRef.current = true;
            flushAllStateToWebView();
            if (data.bounds) {
              onRegionChange?.(data.bounds, data.zoom, false);
            }
          } else if (data.type === 'SELECT_MARKER' || data.type === 'SELECT_PROPERTY') {
            const markerId = data.markerId !== undefined ? data.markerId : data.propertyId;
            const list = effectiveMarkersRef.current || [];
            const found = markerId ? list.find((m: any) => String(m.id) === String(markerId)) || null : null;
            if (onSelectMarker) {
              onSelectMarker(found);
            }
            if (onSelectProperty) {
              onSelectProperty(found);
            }
          } else if (data.type === 'REGION_CHANGE') {
            onRegionChange?.(data.bounds, data.zoom, Boolean(data.isUserGesture));
          } else if (data.type === 'CAMERA_MOVE_START') {
            onCameraMoveStart?.();
          } else if (data.type === 'ZOOM_CHANGE') {
            if (typeof data.zoom === 'number') {
              onZoomChange?.(data.zoom);
            }
          } else if (data.type === 'BEARING_CHANGE') {
            if (typeof data.bearing === 'number') {
              onBearingChange?.(data.bearing);
            }
          } else if (data.type === 'POLYGON_CREATED') {
            onPolygonCreated?.(data.coordinates);
          } else if (data.type === 'MAP_TOUCH') {
            onMapTouch?.();
          } else if (data.type === 'MAP_ERROR' && __DEV__) {
            console.warn('[MobileMapboxView]', data.message);
          }
        } catch {
          // ignore JSON parse errors
        }
      },
      [
        flushAllStateToWebView,
        onSelectMarker,
        onSelectProperty,
        onRegionChange,
        onCameraMoveStart,
        onZoomChange,
        onBearingChange,
        onPolygonCreated,
        onMapTouch,
      ]
    );

    const handleMessageRef = useRef(handleMessage);
    handleMessageRef.current = handleMessage;
    const stableOnMessage = useCallback((event: any) => {
      handleMessageRef.current(event);
    }, []);
    const handleWebViewLoadStart = useCallback(() => {
      isMapReadyRef.current = false;
      lastSentMarkersPayloadRef.current = null;
    }, []);

    // Adaptive theme (Light vs Dark) update without reloading the WebView
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      inject(`if (window.setThemeMode) { window.setThemeMode(${Boolean(isDark)}); }`);
    }, [isDark, inject]);

    // Adaptive listType (RENT vs SALE) update without reloading the WebView
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      inject(`if (window.setListType) { window.setListType(${JSON.stringify(effectiveListType)}); }`);
    }, [effectiveListType, inject]);

    // Interactive map lock toggle (disabled while drawing custom boundary)
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      inject(`if (window.setInteractive) { window.setInteractive(${Boolean(interactive)}); }`);
    }, [interactive, inject]);

    // Pause active camera animations when occluded by FULL sheet, and sync WebGL GeoJSON source
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      const wasOccluded = prevOccludedRef.current;
      prevOccludedRef.current = isOccluded;

      if (isOccluded) {
        if (!wasOccluded) {
          inject(`if (window.pauseMapMotion) { window.pauseMapMotion(); }`);
        }
        return;
      }

      if (lastSentMarkersPayloadRef.current === markersPayload) {
        return;
      }
      lastSentMarkersPayloadRef.current = markersPayload;
      inject(`if (window.updateMarkers) { window.updateMarkers(${JSON.stringify(markersPayload)}); }`);
    }, [markersPayload, isOccluded, inject]);

    // 3D tilt toggle
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      inject(`if (window.toggle3D) { window.toggle3D(${Boolean(is3D)}); }`);
    }, [is3D, inject]);

    // Map Style (Standard / Satellite)
    const prevMapTypeRef = useRef(mapType);
    useEffect(() => {
      if (!isMapReadyRef.current || prevMapTypeRef.current === mapType) return;
      prevMapTypeRef.current = mapType;
      inject(`if (window.setMapStyle) { window.setMapStyle(${JSON.stringify(mapType)}); }`);
    }, [mapType, inject]);

    // Gently center on a newly tapped pin ONLY when selectedId changes (never re-fires on pan/marker refresh)
    useEffect(() => {
      const prev = prevSelectedIdRef.current;
      prevSelectedIdRef.current = effectiveSelectedId;
      if (!isMapReadyRef.current || !effectiveSelectedId || effectiveSelectedId === prev) return;
      const target = effectiveMarkersRef.current.find(
        (m: any) => String(m.id) === String(effectiveSelectedId)
      );
      if (target && typeof target.latitude === 'number' && typeof target.longitude === 'number') {
        inject(`if (window.easeToPin) { window.easeToPin(${target.longitude}, ${target.latitude}); }`);
      }
    }, [effectiveSelectedId, inject]);

    // Drawn Custom Boundary Polygon
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      const poly = hideBoundaries ? null : drawnPolygon || null;
      inject(`if (window.updatePolygon) { window.updatePolygon(${JSON.stringify(poly)}); }`);
    }, [drawnPolygon, hideBoundaries, inject]);

    // Region Boundary Focus Mask
    useEffect(() => {
      if (!isMapReadyRef.current) return;
      const boundary = hideBoundaries ? null : regionBoundary || null;
      inject(`if (window.updateRegionBoundary) { window.updateRegionBoundary(${JSON.stringify(boundary)}); }`);
    }, [regionBoundary, hideBoundaries, inject]);

    // Live Google Maps-Style User Location & Heading Marker
    useEffect(() => {
      if (!isMapReadyRef.current || isOccluded) return;
      inject(`if (window.updateUserLocation) { window.updateUserLocation(${JSON.stringify(userLocation || null)}); }`);
    }, [userLocation, isOccluded, inject]);

    // Static HTML document memoized ONLY on [token] so WebView NEVER reloads on filter/mode/theme changes
    const htmlContent = useMemo(() => {
      const {
        lng: initLng,
        lat: initLat,
        listType: initListType,
        mapType: initMapType,
        isDark: initIsDark,
      } = initialConfigRef.current!;
      const initCanvasBg = initIsDark ? '#0E1417' : '#FAF7F2';
      return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <script src="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js"></script>
  <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${initCanvasBg};
      touch-action: none;
      -webkit-user-select: none;
      user-select: none;
    }
    .mapboxgl-ctrl-logo,
    .mapboxgl-ctrl-bottom-left,
    .mapboxgl-ctrl-attrib {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }
    .user-location-marker {
      position: relative;
      width: 128px;
      height: 128px;
      pointer-events: none;
      will-change: transform;
    }
    .gmap-fov-canvas {
      position: absolute;
      inset: 0;
      width: 128px;
      height: 128px;
      display: block;
      pointer-events: none;
    }
    .gmap-dot-shell {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 16px;
      height: 16px;
      margin-left: -8px;
      margin-top: -8px;
      border-radius: 50%;
      background: #FFFFFF;
      box-shadow: 0 1.5px 5px rgba(0, 24, 72, 0.38);
      pointer-events: none;
    }
    .gmap-dot-core {
      position: absolute;
      inset: 1.5px;
      border-radius: 50%;
      pointer-events: none;
      will-change: transform;
      animation: gmapCoreBreathe 2.4s ease-in-out infinite;
    }
    .user-location-marker.paused .gmap-dot-core {
      animation-play-state: paused;
    }
    @keyframes gmapCoreBreathe {
      0%, 100% {
        transform: scale(1);
      }
      50% {
        transform: scale(0.88);
      }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    (function() {
      mapboxgl.accessToken = ${JSON.stringify(token)};

      var CLOSE_ZOOM = 12.2;
      var DPR = Math.min(window.devicePixelRatio || 2, 3);
      var FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

      var PALETTES = {
        light: {
          pillBg: '#CA452E',
          pillText: '#FFFFFF',
          pillSubText: 'rgba(255, 255, 255, 0.92)',
          pillBorder: '#FFFFFF',
          dotPrimary: '#CA452E',
          dotText: '#FFFFFF',
          dotBorder: '#FFFFFF',
          selectedBg: '#0D6E7A',
          selectedText: '#FFFFFF',
          selectedSubText: 'rgba(255, 255, 255, 0.92)',
          selectedBorder: '#FFFFFF',
          viewedBg: '#855A50',
          viewedText: '#FFFFFF',
          viewedSubText: 'rgba(255, 255, 255, 0.86)',
          viewedBorder: '#FFFFFF',
          polyFill: '#CA452E',
          polyStroke: '#9E3320'
        },
        dark: {
          pillBg: '#38BAC8',
          pillText: '#0B1618',
          pillSubText: '#14292D',
          pillBorder: '#FFFFFF',
          dotPrimary: '#38BAC8',
          dotText: '#0B1618',
          dotBorder: '#FFFFFF',
          selectedBg: '#0D6E7A',
          selectedText: '#FFFFFF',
          selectedSubText: 'rgba(255, 255, 255, 0.92)',
          selectedBorder: '#FFFFFF',
          viewedBg: '#184950',
          viewedText: '#CFE8EB',
          viewedSubText: '#98C4C9',
          viewedBorder: 'rgba(255, 255, 255, 0.38)',
          polyFill: '#38BAC8',
          polyStroke: '#73D6E0'
        }
      };

      window.__listType = ${JSON.stringify(initListType)};
      window.__mapStyleType = ${JSON.stringify(initMapType)};
      window.__isDark = ${JSON.stringify(initIsDark)};
      window.__markersData = [];
      window.__userLocationData = null;
      window.__userTargetHeading = null;
      window.__userDisplayHeading = null;
      window.__userHeadingAccuracy = null;
      window.__userHeadingRaf = null;
      window.__userHeadingLastTs = 0;
      window.__userMarker = null;
      window.__userMarkerEl = null;
      window.__userFovCanvas = null;
      window.__userCoreDotEl = null;
      window.__userMarkerVisualKey = null;
      window.__targetPitch = 0;
      window.__pendingPolygon = null;
      window.__pendingRegionBoundary = null;
      window.__lastBounds = null;
      window.__hasFitted = false;
      window.__isUserGesture = false;
      window.__isReady = false;
      window.__styleReady = false;
      window.__hasEmittedReady = false;

      var registeredSprites = new Set();
      var offscreenCanvas = document.createElement('canvas');
      var offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });

      function getPinThemeKey() {
        return window.__mapStyleType === 'satellite'
          ? 'light'
          : (window.__isDark ? 'dark' : 'light');
      }

      function getPalette() {
        return getPinThemeKey() === 'dark' ? PALETTES.dark : PALETTES.light;
      }

      function postRN(obj) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(obj));
        }
      }

      function drawRoundRect(ctx, x, y, w, h, r) {
        var radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + w - radius, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
        ctx.lineTo(x + w, y + h - radius);
        ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        ctx.lineTo(x + radius, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
      }

      function drawPillWithCaret(ctx, x, y, w, h, r, caretW, caretH) {
        var radius = Math.min(r, w / 2, h / 2);
        var cx = x + w / 2;
        var halfCaret = caretW / 2;
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + w - radius, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
        ctx.lineTo(x + w, y + h - radius);
        ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        ctx.lineTo(cx + halfCaret, y + h);
        ctx.lineTo(cx, y + h + caretH);
        ctx.lineTo(cx - halfCaret, y + h);
        ctx.lineTo(x + radius, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
      }

      // Crisp apartment/multi-unit building vector glyph (matches Zillow multi-unit badge)
      function drawBuildingGlyph(ctx, cx, cy, size, color) {
        ctx.save();
        ctx.translate(cx - size / 2, cy - size / 2);
        var s = size / 14;

        // Main tower body
        ctx.fillStyle = color;
        drawRoundRect(ctx, 2.2 * s, 1.2 * s, 9.6 * s, 11.6 * s, 1.2 * s);
        ctx.fill();

        // Cut-out windows (2 columns x 3 rows) + center door
        ctx.globalCompositeOperation = 'destination-out';
        var winW = 2.0 * s;
        var winH = 1.7 * s;
        for (var row = 0; row < 3; row++) {
          var wy = (2.6 + row * 2.7) * s;
          ctx.fillRect(4.0 * s, wy, winW, winH);
          ctx.fillRect(8.0 * s, wy, winW, winH);
        }
        // Entrance door
        ctx.fillRect(5.9 * s, 10.6 * s, 2.2 * s, 2.3 * s);
        ctx.restore();
      }

      // Building outline glyph drawn directly on colored pill backgrounds without punching hole through pill
      function drawBuildingOnFill(ctx, x, y, size, fgColor, bgColor) {
        ctx.save();
        ctx.translate(x, y);
        var s = size / 14;
        ctx.fillStyle = fgColor;
        drawRoundRect(ctx, 2.2 * s, 1.2 * s, 9.6 * s, 11.6 * s, 1.2 * s);
        ctx.fill();

        ctx.fillStyle = bgColor;
        var winW = 2.0 * s;
        var winH = 1.7 * s;
        for (var row = 0; row < 3; row++) {
          var wy = (2.6 + row * 2.7) * s;
          ctx.fillRect(4.0 * s, wy, winW, winH);
          ctx.fillRect(8.0 * s, wy, winW, winH);
        }
        ctx.fillRect(5.9 * s, 10.6 * s, 2.2 * s, 2.3 * s);
        ctx.restore();
      }

      function registerCanvasImage(key, logicalW, logicalH, drawFn) {
        if (registeredSprites.has(key) && map.hasImage(key)) return key;
        var pw = Math.max(1, Math.ceil(logicalW * DPR));
        var ph = Math.max(1, Math.ceil(logicalH * DPR));
        offscreenCanvas.width = pw;
        offscreenCanvas.height = ph;
        var ctx = offscreenCtx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, pw, ph);
        ctx.scale(DPR, DPR);
        drawFn(ctx, logicalW, logicalH);

        var imgData = ctx.getImageData(0, 0, pw, ph);
        try {
          if (map.hasImage(key)) {
            map.removeImage(key);
          }
          map.addImage(key, imgData, { pixelRatio: DPR });
          registeredSprites.add(key);
        } catch (err) {
          try {
            map.addImage(
              key,
              { width: pw, height: ph, data: new Uint8Array(imgData.data.buffer) },
              { pixelRatio: DPR }
            );
            registeredSprites.add(key);
          } catch (err2) {
            postRN({ type: 'MAP_ERROR', message: 'addImage(' + key + '): ' + (err2 && err2.message ? err2.message : String(err2)) });
          }
        }
        return key;
      }

      function resolveStateColors(state, variant) {
        var pal = getPalette();
        if (state === 'selected') {
          return {
            bg: pal.selectedBg,
            text: pal.selectedText,
            subText: pal.selectedSubText,
            border: pal.selectedBorder,
            isSelected: true,
            isViewed: false
          };
        }
        if (state === 'viewed') {
          return {
            bg: pal.viewedBg,
            text: pal.viewedText,
            subText: pal.viewedSubText,
            border: pal.viewedBorder,
            isSelected: false,
            isViewed: true
          };
        }
        if (variant === 'dot') {
          return {
            bg: pal.dotPrimary,
            text: pal.dotText,
            subText: pal.dotText,
            border: pal.dotBorder,
            isSelected: false,
            isViewed: false
          };
        }
        return {
          bg: pal.pillBg,
          text: pal.pillText,
          subText: pal.pillSubText,
          border: pal.pillBorder,
          isSelected: false,
          isViewed: false
        };
      }

      // 1. Single-unit circular dot (Far zoom + Close zoom fallback)
      function ensureDotSprite(state) {
        var theme = getPinThemeKey();
        var key = 'dot:' + theme + ':' + state;
        var c = resolveStateColors(state, 'dot');
        var diameter = c.isSelected ? 18 : 13;
        var pad = 5;
        var size = diameter + pad * 2;
        return registerCanvasImage(key, size, size, function(ctx) {
          var cx = size / 2;
          var cy = size / 2;
          var r = diameter / 2;
          ctx.save();
          ctx.shadowColor = c.isSelected ? 'rgba(22, 26, 27, 0.44)' : 'rgba(22, 26, 27, 0.34)';
          ctx.shadowBlur = c.isSelected ? 6 : 4;
          ctx.shadowOffsetY = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = c.bg;
          ctx.fill();
          ctx.restore();

          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.lineWidth = c.isSelected ? 2.4 : 2.2;
          ctx.strokeStyle = c.border;
          ctx.stroke();
        });
      }

      // 2. Multi-unit circular building badge (Far zoom)
      function ensureMultiFarSprite(state) {
        var theme = getPinThemeKey();
        var key = 'bldg-far:' + theme + ':' + state;
        var c = resolveStateColors(state, 'dot');
        var diameter = c.isSelected ? 30 : 25;
        var pad = 5;
        var size = diameter + pad * 2;
        return registerCanvasImage(key, size, size, function(ctx) {
          var cx = size / 2;
          var cy = size / 2;
          var r = diameter / 2;

          ctx.save();
          ctx.shadowColor = c.isSelected ? 'rgba(22, 26, 27, 0.44)' : 'rgba(22, 26, 27, 0.34)';
          ctx.shadowBlur = c.isSelected ? 6 : 4.5;
          ctx.shadowOffsetY = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = c.bg;
          ctx.fill();
          ctx.restore();

          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.lineWidth = c.isSelected ? 2.4 : 2.0;
          ctx.strokeStyle = c.border;
          ctx.stroke();

          var glyphSize = c.isSelected ? 14.5 : 12.5;
          drawBuildingOnFill(
            ctx,
            cx - glyphSize / 2,
            cy - glyphSize / 2,
            glyphSize,
            c.text,
            c.bg
          );
        });
      }

      // 3. Single-unit Close Price Pill (e.g. ₹1.4K, ₹28K, ₹1.4L, ₹2.4Cr)
      function ensureSinglePillSprite(label, state) {
        var theme = getPinThemeKey();
        var safeLabel = String(label || '₹--');
        var key = 'pill:' + theme + ':' + state + ':' + safeLabel;
        if (registeredSprites.has(key) && map.hasImage(key)) return key;

        var c = resolveStateColors(state, 'pill');
        var fontSize = c.isSelected ? 12.5 : 11.5;
        var fontStr = '800 ' + fontSize + 'px ' + FONT_FAMILY;
        offscreenCtx.font = fontStr;
        var textW = Math.ceil(offscreenCtx.measureText(safeLabel).width);

        var padX = c.isSelected ? 10 : 8.5;
        var pillW = Math.max(38, textW + padX * 2);
        var pillH = c.isSelected ? 26 : 23;
        var caretW = 8;
        var caretH = 4.5;
        var margin = 5;
        var totalW = pillW + margin * 2;
        var totalH = pillH + caretH + margin * 2;

        return registerCanvasImage(key, totalW, totalH, function(ctx) {
          var x = margin;
          var y = margin;

          ctx.save();
          ctx.shadowColor = c.isSelected ? 'rgba(22, 26, 27, 0.44)' : 'rgba(22, 26, 27, 0.34)';
          ctx.shadowBlur = c.isSelected ? 8 : 6;
          ctx.shadowOffsetY = 2;
          drawPillWithCaret(ctx, x, y, pillW, pillH, pillH / 2, caretW, caretH);
          ctx.fillStyle = c.bg;
          ctx.fill();
          ctx.restore();

          drawPillWithCaret(ctx, x, y, pillW, pillH, pillH / 2, caretW, caretH);
          ctx.lineWidth = c.isSelected ? 2.4 : 2.0;
          ctx.strokeStyle = c.border;
          ctx.stroke();

          ctx.font = fontStr;
          ctx.fillStyle = c.text;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(safeLabel, x + pillW / 2, y + pillH / 2 + 0.5);
        });
      }

      // 4. Multi-unit Close Two-Tier Capsule ("3 units" + [building] ₹85K+)
      function ensureMultiCloseSprite(unitsCount, priceLabel, state) {
        var theme = getPinThemeKey();
        var u = Math.max(2, Number(unitsCount) || 2);
        var p = String(priceLabel || '₹--');
        var topText = u + ' units';
        var bottomText = p + '+';
        var key = 'bldg-close:' + theme + ':' + state + ':' + u + ':' + p;
        if (registeredSprites.has(key) && map.hasImage(key)) return key;

        var c = resolveStateColors(state, 'pill');
        var topFont = '700 ' + (c.isSelected ? '10px ' : '9.5px ') + FONT_FAMILY;
        var botFont = '800 ' + (c.isSelected ? '12px ' : '11px ') + FONT_FAMILY;
        var iconSize = c.isSelected ? 12 : 11;
        var iconGap = 3.5;

        offscreenCtx.font = topFont;
        var topW = Math.ceil(offscreenCtx.measureText(topText).width);
        offscreenCtx.font = botFont;
        var botTextW = Math.ceil(offscreenCtx.measureText(bottomText).width);
        var botRowW = iconSize + iconGap + botTextW;

        var padX = c.isSelected ? 10 : 8.5;
        var pillW = Math.max(60, Math.max(topW, botRowW) + padX * 2);
        var pillH = c.isSelected ? 36 : 33;
        var caretW = 9;
        var caretH = 5;
        var margin = 5;
        var totalW = pillW + margin * 2;
        var totalH = pillH + caretH + margin * 2;

        return registerCanvasImage(key, totalW, totalH, function(ctx) {
          var x = margin;
          var y = margin;

          ctx.save();
          ctx.shadowColor = c.isSelected ? 'rgba(22, 26, 27, 0.44)' : 'rgba(22, 26, 27, 0.34)';
          ctx.shadowBlur = c.isSelected ? 8 : 6;
          ctx.shadowOffsetY = 2;
          drawPillWithCaret(ctx, x, y, pillW, pillH, 11, caretW, caretH);
          ctx.fillStyle = c.bg;
          ctx.fill();
          ctx.restore();

          drawPillWithCaret(ctx, x, y, pillW, pillH, 11, caretW, caretH);
          ctx.lineWidth = c.isSelected ? 2.4 : 2.0;
          ctx.strokeStyle = c.border;
          ctx.stroke();

          // Top row: "{N} units"
          ctx.font = topFont;
          ctx.fillStyle = c.subText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(topText, x + pillW / 2, y + 10.5);

          // Bottom row: [building icon] ₹85K+
          var rowStartX = x + (pillW - botRowW) / 2;
          var rowMidY = y + pillH - 10.5;
          drawBuildingOnFill(ctx, rowStartX, rowMidY - iconSize / 2, iconSize, c.text, c.bg);

          ctx.font = botFont;
          ctx.fillStyle = c.text;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(bottomText, rowStartX + iconSize + iconGap, rowMidY + 0.5);
        });
      }

      // 5. Extreme Electric Google Blue Palette + Dynamic Compass-Accuracy 2D-Feathered FOV Beam
      function getUserLocationColors() {
        var useDarkAzure = Boolean(window.__isDark && window.__mapStyleType !== 'satellite');
        return useDarkAzure
          ? {
              core: '#3D8BFF',
              rgb: [61, 139, 255],
              maxAlpha: 0.62,
              acc: '#3D8BFF'
            }
          : {
              core: '#0066FF',
              rgb: [0, 102, 255],
              maxAlpha: 0.58,
              acc: '#0066FF'
            };
      }

      function resolveBeamTier(acc) {
        if (typeof acc !== 'number' || !Number.isFinite(acc)) return 'medium';
        if (acc >= 3) return 'narrow';
        if (acc <= 1) return 'wide';
        return 'medium';
      }

      function drawUserFovCanvas(canvas, tier, cols, hasHeading) {
        var size = 256;
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        if (!hasHeading) {
          ctx.clearRect(0, 0, size, size);
          return;
        }

        // Google-Maps-style wide FOV (~84deg narrow, ~96deg medium, ~112deg wide incl. soft 4deg feather),
        // compact 38px forward reach (slightly smaller than Google Maps' ~43px) with apex behind dot center
        // so flanks wrap smoothly around the 16px white border.
        var outerHalfDeg = tier === 'narrow' ? 46 : (tier === 'wide' ? 60 : 52);
        var outerHalfRad = (outerHalfDeg * Math.PI) / 180;
        var scale = 2;
        var apexOffsetCss = 11.5;
        var minDistCss = 15.0;
        var maxDistCss = 49.5; // 38px forward reach from dot center
        var distSpanCss = maxDistCss - minDistCss;

        var imgData = ctx.createImageData(size, size);
        var data = imgData.data;
        var rC = cols.rgb[0];
        var gC = cols.rgb[1];
        var bC = cols.rgb[2];
        var maxAlpha = cols.maxAlpha;

        for (var py = 0; py < size; py++) {
          var yCss = (py + 0.5) / scale - 64;
          var vy = -(yCss - apexOffsetCss);
          if (vy <= 0) continue;

          // Taper glow behind the back rim of the 16px white dot so no tail protrudes behind 6 o'clock
          var backMask = 1;
          if (yCss > 1.0) {
            if (yCss >= 6.0) continue;
            var bt = (yCss - 1.0) / 5.0;
            backMask = 1 - bt * bt * (3 - 2 * bt);
          }

          var rowOffset = py * size * 4;
          for (var px = 0; px < size; px++) {
            var xCss = (px + 0.5) / scale - 64;
            var theta = Math.atan2(Math.abs(xCss), vy);
            if (theta >= outerHalfRad) continue;

            var distCss = Math.sqrt(xCss * xCss + vy * vy);
            if (distCss >= maxDistCss) continue;

            var rVis = distCss <= minDistCss ? 0 : (distCss - minDistCss) / distSpanCss;
            var radAlpha = Math.pow(1 - rVis, 1.45);

            var u = theta / outerHalfRad;
            var angAlpha;
            if (u <= 0.72) {
              var uc = u / 0.72;
              angAlpha = 1 - 0.16 * uc * uc;
            } else {
              var ue = (u - 0.72) / 0.28;
              angAlpha = 0.84 * (1 - ue * ue * (3 - 2 * ue));
            }

            var alpha = maxAlpha * radAlpha * angAlpha * backMask;
            if (alpha <= 0.002) continue;

            var idx = rowOffset + px * 4;
            data[idx] = rC;
            data[idx + 1] = gC;
            data[idx + 2] = bC;
            data[idx + 3] = Math.min(255, Math.round(alpha * 255));
          }
        }

        ctx.putImageData(imgData, 0, 0);
      }

      var map = new mapboxgl.Map({
        container: 'map',
        style: 'mapbox://styles/mapbox/standard',
        center: [${initLng}, ${initLat}],
        zoom: 11,
        pitch: 0,
        attributionControl: false,
        dragRotate: true,
        touchPitch: false,
        pitchWithRotate: false
      });

      // Ensure 1:1 touch projection accuracy whenever the container resizes (e.g. tab bar hiding in Draw mode)
      if (typeof ResizeObserver !== 'undefined') {
        var ro = new ResizeObserver(function() {
          if (map && map.resize) {
            map.resize();
          }
        });
        ro.observe(document.getElementById('map'));
      }

      function safeAddLayer(layerDef, beforeId) {
        if (map.getLayer(layerDef.id)) return;
        var resolvedBefore = beforeId && map.getLayer(beforeId) ? beforeId : undefined;
        try {
          if (resolvedBefore) {
            map.addLayer(layerDef, resolvedBefore);
          } else {
            map.addLayer(layerDef);
          }
        } catch (err) {
          if (layerDef.slot) {
            var fallbackDef = Object.assign({}, layerDef);
            delete fallbackDef.slot;
            try {
              if (resolvedBefore) {
                map.addLayer(fallbackDef, resolvedBefore);
              } else {
                map.addLayer(fallbackDef);
              }
            } catch (err2) {
              postRN({ type: 'MAP_ERROR', message: 'addLayer(' + layerDef.id + '): ' + (err2 && err2.message ? err2.message : String(err2)) });
            }
          } else {
            postRN({ type: 'MAP_ERROR', message: 'addLayer(' + layerDef.id + '): ' + (err && err.message ? err.message : String(err)) });
          }
        }
      }

      function buildGeoJSON(items) {
        var features = [];
        for (var i = 0; i < items.length; i++) {
          var m = items[i];
          var state = m.isSelected ? 'selected' : (m.isViewed ? 'viewed' : 'default');
          var farIcon = m.isMultiUnit
            ? ensureMultiFarSprite(state)
            : ensureDotSprite(state);
          var fallbackIcon = m.isMultiUnit
            ? ensureMultiFarSprite(state)
            : ensureDotSprite(state);
          var closeIcon = m.isMultiUnit
            ? ensureMultiCloseSprite(m.unitsCount, m.priceFormatted, state)
            : ensureSinglePillSprite(m.priceFormatted, state);

          // Lower sortKey = higher priority in Mapbox symbol collision layout
          var sortKey = m.isSelected
            ? 0
            : m.isMultiUnit
              ? (m.isVerified ? 10 : 20)
              : (m.isVerified ? 30 : (m.isNew ? 35 : 40));

          features.push({
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [m.longitude, m.latitude]
            },
            properties: {
              id: m.id,
              isMultiUnit: m.isMultiUnit ? 1 : 0,
              isSelected: m.isSelected ? 1 : 0,
              farIcon: farIcon,
              fallbackIcon: fallbackIcon,
              closeIcon: closeIcon,
              sortKey: sortKey
            }
          });
        }
        return {
          type: 'FeatureCollection',
          features: features
        };
      }

      var INTERACTIVE_LAYERS = [
        'props-selected-close',
        'props-selected-far',
        'props-close-pills',
        'props-far-multi',
        'props-close-fallback-dots',
        'props-far-single'
      ];

      function ensurePropertyLayers() {
        if (!window.__styleReady) return;

        if (!map.getSource('properties-source')) {
          map.addSource('properties-source', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
        }

        // 1. Far zoom single-unit dots (< CLOSE_ZOOM)
        safeAddLayer({
          id: 'props-far-single',
          type: 'symbol',
          source: 'properties-source',
          slot: 'top',
          maxzoom: CLOSE_ZOOM,
          filter: ['all', ['==', ['get', 'isMultiUnit'], 0], ['==', ['get', 'isSelected'], 0]],
          layout: {
            'icon-image': ['get', 'farIcon'],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });

        // 2. Far zoom multi-unit circular building icons (< CLOSE_ZOOM) — exact match to Zillow SS 2
        safeAddLayer({
          id: 'props-far-multi',
          type: 'symbol',
          source: 'properties-source',
          slot: 'top',
          maxzoom: CLOSE_ZOOM,
          filter: ['all', ['==', ['get', 'isMultiUnit'], 1], ['==', ['get', 'isSelected'], 0]],
          layout: {
            'icon-image': ['get', 'farIcon'],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            'symbol-sort-key': ['get', 'sortKey']
          }
        });

        // 3. Close zoom fallback dots/circles underneath pills (>= CLOSE_ZOOM)
        safeAddLayer({
          id: 'props-close-fallback-dots',
          type: 'symbol',
          source: 'properties-source',
          slot: 'top',
          minzoom: CLOSE_ZOOM,
          filter: ['==', ['get', 'isSelected'], 0],
          layout: {
            'icon-image': ['get', 'fallbackIcon'],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });

        // 4. Close zoom price pills & multi-unit capsules with WebGL collision decluttering (>= CLOSE_ZOOM)
        safeAddLayer({
          id: 'props-close-pills',
          type: 'symbol',
          source: 'properties-source',
          slot: 'top',
          minzoom: CLOSE_ZOOM,
          filter: ['==', ['get', 'isSelected'], 0],
          layout: {
            'icon-image': ['get', 'closeIcon'],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': false,
            'icon-padding': 2,
            'symbol-sort-key': ['get', 'sortKey']
          }
        });

        // 5a. Selected marker (Far zoom) — always rendered on top
        safeAddLayer({
          id: 'props-selected-far',
          type: 'symbol',
          source: 'properties-source',
          slot: 'top',
          maxzoom: CLOSE_ZOOM,
          filter: ['==', ['get', 'isSelected'], 1],
          layout: {
            'icon-image': ['get', 'farIcon'],
            'icon-anchor': 'center',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });

        // 5b. Selected marker (Close zoom) — always rendered on top
        safeAddLayer({
          id: 'props-selected-close',
          type: 'symbol',
          source: 'properties-source',
          slot: 'top',
          minzoom: CLOSE_ZOOM,
          filter: ['==', ['get', 'isSelected'], 1],
          layout: {
            'icon-image': ['get', 'closeIcon'],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true
          }
        });
      }

      function buildAccuracyRingGeoJSON(lng, lat, accuracyMeters) {
        var acc = typeof accuracyMeters === 'number' && Number.isFinite(accuracyMeters) && accuracyMeters > 35
          ? Math.min(accuracyMeters, 250)
          : 0;
        if (acc <= 0) {
          return { type: 'FeatureCollection', features: [] };
        }
        var steps = 32;
        var ring = [];
        var latRad = (lat * Math.PI) / 180;
        var dLat = acc / 111320;
        var dLng = acc / (111320 * Math.max(0.2, Math.cos(latRad)));
        for (var i = 0; i <= steps; i++) {
          var theta = (i / steps) * Math.PI * 2;
          ring.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)]);
        }
        return {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [ring]
          }
        };
      }

      function ensureUserLocationLayers() {
        if (!window.__styleReady) return;
        var beforeLayer = map.getLayer('props-far-single') ? 'props-far-single' : undefined;
        var cols = getUserLocationColors();

        if (!map.getSource('user-location-accuracy-source')) {
          map.addSource('user-location-accuracy-source', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
          });
        }
        safeAddLayer({
          id: 'user-location-accuracy-fill',
          type: 'fill',
          source: 'user-location-accuracy-source',
          slot: 'top',
          paint: {
            'fill-color': cols.acc,
            'fill-opacity': 0.06
          }
        }, beforeLayer);
      }

      function cancelUserHeadingRaf() {
        if (window.__userHeadingRaf !== null) {
          cancelAnimationFrame(window.__userHeadingRaf);
          window.__userHeadingRaf = null;
        }
        window.__userHeadingLastTs = 0;
      }

      function stepUserHeadingRaf(now) {
        window.__userHeadingRaf = null;
        if (!window.__userMarker || window.__userTargetHeading === null) {
          window.__userHeadingLastTs = 0;
          return;
        }

        var target = window.__userTargetHeading;
        var current = window.__userDisplayHeading;
        if (current === null) {
          window.__userDisplayHeading = target;
          window.__userMarker.setRotation(target);
          window.__userHeadingLastTs = 0;
          return;
        }

        var delta = ((target - current + 540) % 360) - 180;
        if (Math.abs(delta) < 0.08) {
          window.__userDisplayHeading = target;
          window.__userMarker.setRotation(target);
          window.__userHeadingLastTs = 0;
          return;
        }

        var dt = window.__userHeadingLastTs > 0
          ? Math.min((now - window.__userHeadingLastTs) / 1000, 0.05)
          : 0.016;
        window.__userHeadingLastTs = now;

        var alpha = 1 - Math.exp(-dt * 18);
        var next = (current + delta * alpha + 360) % 360;
        window.__userDisplayHeading = next;
        window.__userMarker.setRotation(next);

        window.__userHeadingRaf = requestAnimationFrame(stepUserHeadingRaf);
      }

      function ensureUserHeadingRaf() {
        if (window.__userHeadingRaf === null && window.__userMarker && window.__userTargetHeading !== null) {
          window.__userHeadingLastTs = 0;
          window.__userHeadingRaf = requestAnimationFrame(stepUserHeadingRaf);
        }
      }

      function syncUserLocationAppearance(hasHeading) {
        if (!window.__userMarkerEl) return;
        var cols = getUserLocationColors();
        var tier = hasHeading ? resolveBeamTier(window.__userHeadingAccuracy) : 'dot';
        var isDarkPalette = Boolean(window.__isDark && window.__mapStyleType !== 'satellite');
        var visualKey = (isDarkPalette ? 'dark' : 'light') + ':' + tier;

        if (window.__userCoreDotEl) {
          window.__userCoreDotEl.style.background = cols.core;
        }

        if (window.__userMarkerVisualKey !== visualKey && window.__userFovCanvas) {
          window.__userMarkerVisualKey = visualKey;
          drawUserFovCanvas(window.__userFovCanvas, tier, cols, hasHeading);
        }

        if (window.__styleReady && map.getLayer('user-location-accuracy-fill')) {
          try {
            map.setPaintProperty('user-location-accuracy-fill', 'fill-color', cols.acc);
          } catch (e) {}
        }
      }

      function ensureUserMarkerMounted(lng, lat, hasHeading) {
        if (!window.__userMarkerEl) {
          var el = document.createElement('div');
          el.className = 'user-location-marker';

          var canvas = document.createElement('canvas');
          canvas.className = 'gmap-fov-canvas';
          canvas.width = 256;
          canvas.height = 256;

          var shell = document.createElement('div');
          shell.className = 'gmap-dot-shell';

          var core = document.createElement('div');
          core.className = 'gmap-dot-core';
          shell.appendChild(core);

          el.appendChild(canvas);
          el.appendChild(shell);

          window.__userMarkerEl = el;
          window.__userFovCanvas = canvas;
          window.__userCoreDotEl = core;
        }

        window.__userMarkerEl.classList.remove('paused');
        syncUserLocationAppearance(hasHeading);

        if (!window.__userMarker) {
          window.__userMarker = new mapboxgl.Marker({
            element: window.__userMarkerEl,
            anchor: 'center',
            rotationAlignment: 'map',
            pitchAlignment: 'map'
          })
            .setLngLat([lng, lat])
            .addTo(map);
        } else {
          window.__userMarker.setLngLat([lng, lat]);
        }
      }

      function syncUserLocationToSource() {
        if (!window.__styleReady) return;
        try {
          ensureUserLocationLayers();
          var accSrc = map.getSource('user-location-accuracy-source');
          var loc = window.__userLocationData;
          if (!accSrc) return;

          if (!loc || !Number.isFinite(Number(loc.latitude)) || !Number.isFinite(Number(loc.longitude))) {
            accSrc.setData({ type: 'FeatureCollection', features: [] });
            cancelUserHeadingRaf();
            if (window.__userMarker) {
              window.__userMarker.remove();
              window.__userMarker = null;
              window.__userMarkerVisualKey = null;
            }
            return;
          }

          var lat = Number(loc.latitude);
          var lng = Number(loc.longitude);
          if (window.__userTargetHeading === null && typeof loc.heading === 'number' && Number.isFinite(loc.heading)) {
            window.__userTargetHeading = ((loc.heading % 360) + 360) % 360;
          }
          if (window.__userHeadingAccuracy === null && typeof loc.headingAccuracy === 'number' && Number.isFinite(loc.headingAccuracy)) {
            window.__userHeadingAccuracy = loc.headingAccuracy;
          }

          var hasHeading = typeof window.__userTargetHeading === 'number' && Number.isFinite(window.__userTargetHeading);
          accSrc.setData(buildAccuracyRingGeoJSON(lng, lat, loc.accuracy));
          ensureUserMarkerMounted(lng, lat, hasHeading);

          if (hasHeading) {
            if (window.__userDisplayHeading === null) {
              window.__userDisplayHeading = window.__userTargetHeading;
              window.__userMarker.setRotation(window.__userDisplayHeading);
            } else {
              window.__userMarker.setRotation(window.__userDisplayHeading);
              ensureUserHeadingRaf();
            }
          } else {
            cancelUserHeadingRaf();
            window.__userDisplayHeading = null;
            window.__userMarker.setRotation(0);
          }
        } catch (err) {
          postRN({ type: 'MAP_ERROR', message: 'syncUserLocationToSource: ' + (err && err.message ? err.message : String(err)) });
        }
      }

      function syncMarkersToSource() {
        if (!window.__styleReady) return;
        try {
          ensureUserLocationLayers();
          ensurePropertyLayers();
          var src = map.getSource('properties-source');
          if (!src) return;
          var fc = buildGeoJSON(window.__markersData || []);
          src.setData(fc);
        } catch (err) {
          postRN({ type: 'MAP_ERROR', message: 'syncMarkersToSource: ' + (err && err.message ? err.message : String(err)) });
        }
      }

      function emitReadyIfNeeded() {
        if (window.__hasEmittedReady) return;
        window.__hasEmittedReady = true;
        window.__isReady = true;
        var b = map.getBounds();
        var validBounds = b && Math.abs(b.getNorth() - b.getSouth()) > 0.0005 && Math.abs(b.getEast() - b.getWest()) > 0.0005;
        postRN({
          type: 'MAP_READY',
          zoom: map.getZoom(),
          bounds: validBounds ? {
            north: b.getNorth(),
            south: b.getSouth(),
            east: b.getEast(),
            west: b.getWest()
          } : null
        });
      }

      map.on('style.load', function() {
        window.__styleReady = true;
        registeredSprites.clear();
        if (map.setConfigProperty) {
          try {
            map.setConfigProperty('basemap', 'lightPreset', window.__isDark ? 'night' : 'day');
            map.setConfigProperty('basemap', 'show3dObjects', true);
          } catch (e) {}
        }
        ensureUserLocationLayers();
        ensurePropertyLayers();
        if (window.__pendingRegionBoundary !== null) {
          window.updateRegionBoundary(window.__pendingRegionBoundary);
        }
        if (window.__pendingPolygon !== null) {
          window.updatePolygon(window.__pendingPolygon);
        }
        syncMarkersToSource();
        syncUserLocationToSource();
        emitReadyIfNeeded();
      });

      window.setThemeMode = function(isDark) {
        var next = Boolean(isDark);
        window.__isDark = next;
        try {
          document.body.style.background = next ? '#0E1417' : '#FAF7F2';
          var mapEl = document.getElementById('map');
          if (mapEl) mapEl.style.background = next ? '#0E1417' : '#FAF7F2';
        } catch (e) {}
        if (!window.__styleReady) return;
        if (map.setConfigProperty) {
          try {
            map.setConfigProperty('basemap', 'lightPreset', next ? 'night' : 'day');
          } catch (e) {}
        }
        var pal = getPalette();
        try {
          if (map.getLayer('drawn-polygon-fill')) {
            map.setPaintProperty('drawn-polygon-fill', 'fill-color', pal.polyFill);
          }
          if (map.getLayer('drawn-polygon-stroke')) {
            map.setPaintProperty('drawn-polygon-stroke', 'line-color', pal.polyStroke);
          }
          if (map.getLayer('region-boundary-stroke')) {
            map.setPaintProperty('region-boundary-stroke', 'line-color', pal.polyStroke);
          }
        } catch (e) {}
        syncMarkersToSource();
        syncUserLocationAppearance(typeof window.__userTargetHeading === 'number' && Number.isFinite(window.__userTargetHeading));
      };

      window.pauseMapMotion = function() {
        cancelUserHeadingRaf();
        if (window.__userMarkerEl) {
          window.__userMarkerEl.classList.add('paused');
        }
        if (window.__userTargetHeading !== null && window.__userMarker) {
          window.__userDisplayHeading = window.__userTargetHeading;
          window.__userMarker.setRotation(window.__userDisplayHeading);
        }
        if (map && map.stop) {
          map.stop();
        }
      };

      window.setInteractive = function(enabled) {
        var on = Boolean(enabled);
        var handlers = ['dragPan', 'scrollZoom', 'boxZoom', 'doubleClickZoom', 'touchZoomRotate', 'dragRotate', 'keyboard'];
        for (var i = 0; i < handlers.length; i++) {
          var h = map[handlers[i]];
          if (h) {
            if (on) h.enable();
            else h.disable();
          }
        }
      };

      window.updateUserLocation = function(loc) {
        window.__userLocationData = loc || null;
        syncUserLocationToSource();
      };

      window.updateUserHeading = function(heading, headingAccuracy) {
        if (typeof headingAccuracy === 'number' && Number.isFinite(headingAccuracy)) {
          window.__userHeadingAccuracy = headingAccuracy;
        }
        if (typeof heading !== 'number' || !Number.isFinite(heading)) {
          cancelUserHeadingRaf();
          window.__userTargetHeading = null;
          window.__userDisplayHeading = null;
          if (window.__userLocationData && window.__userMarker) {
            ensureUserMarkerMounted(
              Number(window.__userLocationData.longitude),
              Number(window.__userLocationData.latitude),
              false
            );
            window.__userMarker.setRotation(0);
          }
          return;
        }

        var normalized = ((heading % 360) + 360) % 360;
        window.__userTargetHeading = normalized;

        if (!window.__styleReady || !window.__userLocationData) {
          return;
        }

        var lat = Number(window.__userLocationData.latitude);
        var lng = Number(window.__userLocationData.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        ensureUserMarkerMounted(lng, lat, true);
        if (window.__userDisplayHeading === null) {
          window.__userDisplayHeading = normalized;
          window.__userMarker.setRotation(normalized);
        } else {
          ensureUserHeadingRaf();
        }
      };

      window.resetNorth = function() {
        window.__isUserGesture = false;
        map.easeTo({ bearing: 0, pitch: window.__targetPitch, duration: 420, essential: true });
      };

      window.flyToUserLocation = function(lng, lat, opts) {
        if (!Number.isFinite(Number(lng)) || !Number.isFinite(Number(lat))) return;
        var o = opts || {};
        var targetZoom = typeof o.zoom === 'number' ? o.zoom : Math.max(map.getZoom(), 15);
        var flyParams = {
          center: [Number(lng), Number(lat)],
          zoom: targetZoom,
          pitch: typeof o.pitch === 'number' ? o.pitch : window.__targetPitch,
          duration: 650,
          essential: true
        };
        if (typeof o.bearing === 'number' && Number.isFinite(o.bearing)) {
          flyParams.bearing = o.bearing;
        }
        window.__isUserGesture = false;
        map.flyTo(flyParams);
      };

      window.setListType = function(type) {
        if (window.__listType === type) return;
        window.__listType = type;
        syncMarkersToSource();
      };

      window.updateMarkers = function(items) {
        window.__markersData = Array.isArray(items) ? items : [];

        if (window.__markersData.length > 0) {
          var bounds = new mapboxgl.LngLatBounds();
          for (var i = 0; i < window.__markersData.length; i++) {
            bounds.extend([window.__markersData[i].longitude, window.__markersData[i].latitude]);
          }
          window.__lastBounds = bounds;

          if (!window.__hasFitted) {
            window.__hasFitted = true;
            map.fitBounds(bounds, { padding: { top: 90, bottom: 260, left: 48, right: 48 }, maxZoom: 13.5, duration: 0 });
          }
        }

        syncMarkersToSource();
      };

      window.updateProperties = window.updateMarkers;

      window.toggle3D = function(is3d) {
        window.__targetPitch = is3d ? 50 : 0;
        map.easeTo({ pitch: window.__targetPitch, duration: 500 });
      };

      window.setMapStyle = function(type) {
        window.__mapStyleType = type === 'satellite' ? 'satellite' : 'standard';
        var styleUrl = type === 'satellite'
          ? 'mapbox://styles/mapbox/standard-satellite'
          : 'mapbox://styles/mapbox/standard';
        window.__styleReady = false;
        map.setStyle(styleUrl);
      };

      window.easeToPin = function(lng, lat) {
        var targetZoom = Math.max(map.getZoom(), 13.5);
        map.easeTo({
          center: [lng, lat],
          zoom: targetZoom,
          offset: [0, -140],
          duration: 420,
          essential: true
        });
      };

      window.flyToCoords = window.easeToPin;

      window.flyToRegion = function(center, zoom) {
        if (!center || center.length < 2) return;
        window.__isUserGesture = false;
        map.flyTo({
          center: center,
          zoom: typeof zoom === 'number' ? zoom : 11.5,
          duration: 750,
          essential: true
        });
      };

      window.fitPolygon = function(coords, bottomPadding) {
        if (!coords || coords.length < 3) return;
        var b = new mapboxgl.LngLatBounds();
        for (var i = 0; i < coords.length; i++) {
          b.extend([coords[i].longitude, coords[i].latitude]);
        }
        window.__isUserGesture = false;
        map.fitBounds(b, {
          padding: { top: 100, bottom: typeof bottomPadding === 'number' ? bottomPadding : 140, left: 32, right: 32 },
          maxZoom: 15,
          duration: 500
        });
      };

      window.zoomInStep = function(delta) {
        var nextZoom = Math.min(16, map.getZoom() + (typeof delta === 'number' ? delta : 2.4));
        window.__isUserGesture = true;
        map.easeTo({ zoom: nextZoom, duration: 450, essential: true });
      };

      window.zoomOutStep = function(delta) {
        var currentZoom = map.getZoom();
        var nextZoom = Math.max(9.0, currentZoom - (typeof delta === 'number' ? delta : 1.8));
        window.__isUserGesture = true;
        if (Math.abs(nextZoom - currentZoom) < 0.05) {
          var b = map.getBounds();
          if (b) {
            postRN({
              type: 'REGION_CHANGE',
              isUserGesture: true,
              zoom: currentZoom,
              bounds: {
                north: b.getNorth(),
                south: b.getSouth(),
                east: b.getEast(),
                west: b.getWest()
              }
            });
          }
          return;
        }
        map.easeTo({ zoom: nextZoom, duration: 480, essential: true });
      };

      window.recenter = function() {
        if (window.__pendingPolygon && window.__pendingPolygon.length >= 3) {
          window.fitPolygon(window.__pendingPolygon, 150);
          return;
        }
        if (window.__lastBounds && !window.__lastBounds.isEmpty()) {
          window.__isUserGesture = false;
          map.fitBounds(window.__lastBounds, {
            padding: { top: 90, bottom: 220, left: 48, right: 48 },
            maxZoom: 13.8,
            duration: 650
          });
        }
      };

      window.convertPointsToCoords = function(points) {
        try {
          var coords = points.map(function(pt) {
            var ll = map.unproject([pt.x, pt.y]);
            return { latitude: ll.lat, longitude: ll.lng };
          });
          postRN({
            type: 'POLYGON_CREATED',
            coordinates: coords
          });
        } catch (err) {
          // ignore unproject errors
        }
      };

      // Zillow-style Custom Drawn Boundary (crisp blue outline + translucent blue fill — matches SS 2)
      window.updatePolygon = function(coords) {
        window.__pendingPolygon = coords;
        if (!window.__styleReady) return;

        var ring = [];
        if (coords && coords.length >= 3) {
          ring = coords.map(function(c) { return [c.longitude, c.latitude]; });
          var first = ring[0];
          var last = ring[ring.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) {
            ring.push([first[0], first[1]]);
          }
        }

        var sourceData = ring.length >= 4
          ? {
              type: 'Feature',
              geometry: {
                type: 'Polygon',
                coordinates: [ring]
              }
            }
          : { type: 'FeatureCollection', features: [] };

        if (map.getSource('drawn-polygon')) {
          map.getSource('drawn-polygon').setData(sourceData);
        } else if (ring.length >= 4) {
          map.addSource('drawn-polygon', {
            type: 'geojson',
            data: sourceData
          });
          var pal = getPalette();
          safeAddLayer({
            id: 'drawn-polygon-fill',
            type: 'fill',
            source: 'drawn-polygon',
            slot: 'middle',
            paint: {
              'fill-color': pal.polyFill,
              'fill-opacity': 0.18
            }
          });
          safeAddLayer({
            id: 'drawn-polygon-stroke',
            type: 'line',
            source: 'drawn-polygon',
            slot: 'middle',
            layout: {
              'line-join': 'round',
              'line-cap': 'round'
            },
            paint: {
              'line-color': pal.polyStroke,
              'line-width': 2.4
            }
          });
        }
      };

      window.updateRegionBoundary = function(coords) {
        window.__pendingRegionBoundary = coords;
        if (!window.__styleReady) return;

        var innerRing = [];
        if (coords && coords.length >= 3) {
          innerRing = coords.slice();
          var first = innerRing[0];
          var last = innerRing[innerRing.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) {
            innerRing.push([first[0], first[1]]);
          }
        }

        var worldRing = [
          [-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]
        ];

        var maskData = innerRing.length >= 4
          ? {
              type: 'Feature',
              geometry: {
                type: 'Polygon',
                coordinates: [worldRing, innerRing]
              }
            }
          : { type: 'FeatureCollection', features: [] };

        var strokeData = innerRing.length >= 4
          ? {
              type: 'Feature',
              geometry: {
                type: 'Polygon',
                coordinates: [innerRing]
              }
            }
          : { type: 'FeatureCollection', features: [] };

        if (map.getSource('region-boundary-mask')) {
          map.getSource('region-boundary-mask').setData(maskData);
        } else if (innerRing.length >= 4) {
          map.addSource('region-boundary-mask', {
            type: 'geojson',
            data: maskData
          });
          safeAddLayer({
            id: 'region-boundary-mask-fill',
            type: 'fill',
            source: 'region-boundary-mask',
            slot: 'middle',
            paint: {
              'fill-color': '#161A1B',
              'fill-opacity': 0.18
            }
          });
        }

        if (map.getSource('region-boundary')) {
          map.getSource('region-boundary').setData(strokeData);
        } else if (innerRing.length >= 4) {
          map.addSource('region-boundary', {
            type: 'geojson',
            data: strokeData
          });
          var regionPal = getPalette();
          safeAddLayer({
            id: 'region-boundary-stroke',
            type: 'line',
            source: 'region-boundary',
            slot: 'middle',
            layout: {
              'line-join': 'round',
              'line-cap': 'round'
            },
            paint: {
              'line-color': regionPal.polyStroke,
              'line-width': 2.2
            }
          });
        }
      };

      // Camera gesture tracking for Zillow spinner & viewport search
      map.on('movestart', function(e) {
        if (e && e.originalEvent) {
          window.__isUserGesture = true;
          postRN({ type: 'CAMERA_MOVE_START' });
        }
      });

      var lastNotifiedZoomBucket = null;
      map.on('zoom', function() {
        var z = map.getZoom();
        var bucket = Math.round(z * 2) / 2;
        if (bucket !== lastNotifiedZoomBucket) {
          lastNotifiedZoomBucket = bucket;
          postRN({ type: 'ZOOM_CHANGE', zoom: z });
        }
      });

      var lastNotifiedBearing = 0;
      function emitBearingIfNeeded(forceExact) {
        var raw = map.getBearing();
        if (!Number.isFinite(raw)) raw = 0;
        var normalized = ((raw + 180) % 360 + 360) % 360 - 180;
        if (forceExact && Math.abs(normalized) < 0.8) {
          normalized = 0;
        }
        if (forceExact || Math.abs(normalized - lastNotifiedBearing) >= 0.4) {
          lastNotifiedBearing = normalized;
          postRN({ type: 'BEARING_CHANGE', bearing: normalized });
        }
      }

      map.on('rotate', function() {
        emitBearingIfNeeded(false);
      });

      map.on('rotateend', function() {
        emitBearingIfNeeded(true);
      });

      map.on('moveend', function() {
        emitBearingIfNeeded(true);
        var b = map.getBounds();
        var wasUser = window.__isUserGesture;
        window.__isUserGesture = false;
        if (!b || Math.abs(b.getNorth() - b.getSouth()) < 0.0005 || Math.abs(b.getEast() - b.getWest()) < 0.0005) {
          return;
        }
        postRN({
          type: 'REGION_CHANGE',
          isUserGesture: wasUser,
          zoom: map.getZoom(),
          bounds: {
            north: b.getNorth(),
            south: b.getSouth(),
            east: b.getEast(),
            west: b.getWest()
          }
        });
      });

      function notifyMapTouch() {
        postRN({ type: 'MAP_TOUCH' });
      }
      map.on('dragstart', notifyMapTouch);

      // Crisp hit-testing over WebGL symbol layers with comfortable 12px touch tolerance
      map.on('click', function(e) {
        var activeLayers = INTERACTIVE_LAYERS.filter(function(id) { return Boolean(map.getLayer(id)); });
        if (activeLayers.length > 0) {
          var bbox = [
            [e.point.x - 12, e.point.y - 12],
            [e.point.x + 12, e.point.y + 12]
          ];
          var hits = map.queryRenderedFeatures(bbox, { layers: activeLayers });
          if (hits && hits.length > 0) {
            // Prefer exact layer precedence & closest projected point to finger tap
            var best = hits[0];
            var bestScore = Infinity;
            for (var i = 0; i < hits.length; i++) {
              var h = hits[i];
              var layerRank = activeLayers.indexOf(h.layer.id);
              var coords = h.geometry && h.geometry.coordinates;
              var dist = 0;
              if (coords && coords.length >= 2) {
                var projected = map.project(coords);
                dist = Math.hypot(projected.x - e.point.x, projected.y - e.point.y);
              }
              var score = layerRank * 18 + dist;
              if (score < bestScore) {
                bestScore = score;
                best = h;
              }
            }
            if (best && best.properties && best.properties.id) {
              postRN({
                type: 'SELECT_MARKER',
                markerId: best.properties.id
              });
              return;
            }
          }
        }
        postRN({
          type: 'SELECT_MARKER',
          markerId: null
        });
      });

      map.on('load', function() {
        window.__styleReady = true;
        ensureUserLocationLayers();
        ensurePropertyLayers();
        syncMarkersToSource();
        syncUserLocationToSource();
        emitReadyIfNeeded();
      });

      map.on('error', function(e) {
        if (e && e.error && e.error.message) {
          postRN({ type: 'MAP_ERROR', message: e.error.message });
        }
      });
    })();
  </script>
</body>
</html>`;
    }, [token]);

    return (
      <View style={[styles.container, { backgroundColor: colors.canvas }]}>
        <MemoizedMapWebView
          ref={webViewRef}
          html={htmlContent}
          onMessage={stableOnMessage}
          onLoadStart={handleWebViewLoadStart}
        />
      </View>
    );
  }
);

MobileMapboxViewComponent.displayName = 'MobileMapboxView';

export const MobileMapboxView = React.memo(MobileMapboxViewComponent);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  webView: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  },
});

export default MobileMapboxView;
