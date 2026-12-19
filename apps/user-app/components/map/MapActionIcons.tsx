import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon } from 'react-native-svg';

export interface MapIconProps {
  size?: number;
  color?: string;
}

/**
 * Clean, airy spherical Globe (`standard` mode) swapping to 3-panel Folded Map (`satellite` mode).
 */
export const MapLayersIcon: React.FC<MapIconProps & { mode?: 'standard' | 'satellite' }> =
  React.memo(({ mode = 'standard', size = 25, color = '#161A1B' }) => {
    if (mode === 'satellite') {
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M 3.6 6.4 L 9.0 4.4 L 15.0 6.6 L 20.4 4.6 V 17.6 L 15.0 19.6 L 9.0 17.4 L 3.6 19.4 Z"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line
            x1={9.0}
            y1={4.4}
            x2={9.0}
            y2={17.4}
            stroke={color}
            strokeWidth={1.35}
            strokeLinecap="round"
          />
          <Line
            x1={15.0}
            y1={6.6}
            x2={15.0}
            y2={19.6}
            stroke={color}
            strokeWidth={1.35}
            strokeLinecap="round"
          />
        </Svg>
      );
    }

    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={8.6} stroke={color} strokeWidth={1.5} />
        <Ellipse cx={12} cy={12} rx={4.0} ry={8.6} stroke={color} strokeWidth={1.35} />
        <Line x1={12} y1={3.4} x2={12} y2={20.6} stroke={color} strokeWidth={1.35} />
        <Path
          d="M 4.05 8.8 Q 12 10.2 19.95 8.8"
          stroke={color}
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <Path
          d="M 4.05 15.2 Q 12 13.8 19.95 15.2"
          stroke={color}
          strokeWidth={1.35}
          strokeLinecap="round"
        />
      </Svg>
    );
  });
MapLayersIcon.displayName = 'MapLayersIcon';

/**
 * Clean, airy pointing hand silhouette with crisp swipe/draw motion arc.
 */
export const DrawLassoIcon: React.FC<MapIconProps & { active?: boolean }> = React.memo(
  ({ size = 25, color = '#161A1B' }) => {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M 9.0 13.2 V 5.9 C 9.0 4.85 9.8 4.1 10.75 4.1 C 11.7 4.1 12.5 4.85 12.5 5.9 V 10.3 L 16.5 11.1 C 17.65 11.35 18.4 12.4 18.25 13.55 L 17.75 17.3 C 17.5 18.85 16.2 19.7 14.65 19.7 H 10.6 C 9.35 19.7 8.2 19.05 7.45 17.95 L 4.75 14.4 C 4.15 13.6 4.25 12.45 5.0 11.85 C 5.75 11.25 6.85 11.35 7.55 12.0 L 9.0 13.2 Z"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M 14.7 4.3 C 17.4 4.85 19.45 6.85 19.95 9.55"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
);
DrawLassoIcon.displayName = 'DrawLassoIcon';

/**
 * Balanced, refined GPS Bullseye / Crosshair.
 */
export const LocateCrosshairIcon: React.FC<MapIconProps & { filled?: boolean }> = React.memo(
  ({ size = 25, color = '#161A1B' }) => {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={6.4} stroke={color} strokeWidth={1.55} />
        <Circle cx={12} cy={12} r={3.2} fill={color} />
        <Line
          x1={12}
          y1={2.8}
          x2={12}
          y2={5.4}
          stroke={color}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
        <Line
          x1={12}
          y1={18.6}
          x2={12}
          y2={21.2}
          stroke={color}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
        <Line
          x1={2.8}
          y1={12}
          x2={5.4}
          y2={12}
          stroke={color}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
        <Line
          x1={18.6}
          y1={12}
          x2={21.2}
          y2={12}
          stroke={color}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
);
LocateCrosshairIcon.displayName = 'LocateCrosshairIcon';

/**
 * Google Maps-style two-tone diamond compass needle (North = terracotta-crimson, South = slate).
 */
export const MapCompassIcon: React.FC<
  MapIconProps & { northColor?: string; southColor?: string; pivotColor?: string }
> = React.memo(
  ({
    size = 24,
    northColor = '#D93829',
    southColor = '#9AA6AB',
    pivotColor = '#FFFFFF',
  }) => {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Polygon points="12,2.5 16.1,12 12,11.1 7.9,12" fill={northColor} />
        <Polygon points="12,21.5 16.1,12 12,12.9 7.9,12" fill={southColor} />
        <Circle cx={12} cy={12} r={1.45} fill={pivotColor} />
      </Svg>
    );
  }
);
MapCompassIcon.displayName = 'MapCompassIcon';

/**
 * Bespoke Search Lens (Magnifying Glass) with a centered Heart inside.
 * Outlined heart when unsaved; solid coral-red heart when saved.
 */
export const SaveSearchBookmarkIcon: React.FC<
  MapIconProps & { saved?: boolean; heartColor?: string }
> = React.memo(({ saved = false, size = 20, color = '#FFFFFF', heartColor }) => {
  const activeHeartColor = heartColor || '#E86A54';

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={10.5} cy={10.5} r={7.5} stroke={color} strokeWidth={1.7} />
      <Line
        x1={15.9}
        y1={15.9}
        x2={20.6}
        y2={20.6}
        stroke={color}
        strokeWidth={1.85}
        strokeLinecap="round"
      />
      <Path
        d="M 10.5 13.8 C 10.5 13.8 7.0 11.6 7.0 9.45 C 7.0 8.25 7.9 7.45 8.95 7.45 C 9.65 7.45 10.22 7.82 10.5 8.35 C 10.78 7.82 11.35 7.45 12.05 7.45 C 13.1 7.45 14.0 8.25 14.0 9.45 C 14.0 11.6 10.5 13.8 10.5 13.8 Z"
        fill={saved ? activeHeartColor : 'none'}
        stroke={saved ? activeHeartColor : color}
        strokeWidth={saved ? 1.1 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});
SaveSearchBookmarkIcon.displayName = 'SaveSearchBookmarkIcon';

export const SaveSearchHeartLensIcon = SaveSearchBookmarkIcon;

/**
 * Crisp search bar magnifying glass (~1.8px optical stroke at 21px).
 */
export const SearchBarMagnifierIcon: React.FC<MapIconProps> = React.memo(
  ({ size = 21, color = '#3E484B' }) => {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={10.5} cy={10.5} r={7.2} stroke={color} strokeWidth={2.05} />
        <Line
          x1={15.8}
          y1={15.8}
          x2={20.5}
          y2={20.5}
          stroke={color}
          strokeWidth={2.15}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
);
SearchBarMagnifierIcon.displayName = 'SearchBarMagnifierIcon';

export interface SearchClearCircleIconProps {
  size?: number;
  backgroundColor: string;
  iconColor: string;
}

/**
 * Soft iOS-style translucent circular clear (×) button for search bars.
 */
export const SearchClearCircleIcon: React.FC<SearchClearCircleIconProps> = React.memo(
  ({ size = 20, backgroundColor, iconColor }) => {
    const glyphSize = Math.round(size * 0.55);
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg width={glyphSize} height={glyphSize} viewBox="0 0 12 12" fill="none">
          <Line
            x1={3}
            y1={3}
            x2={9}
            y2={9}
            stroke={iconColor}
            strokeWidth={1.65}
            strokeLinecap="round"
          />
          <Line
            x1={9}
            y1={3}
            x2={3}
            y2={9}
            stroke={iconColor}
            strokeWidth={1.65}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    );
  }
);
SearchClearCircleIcon.displayName = 'SearchClearCircleIcon';
