import React from 'react';
import Svg, { Circle, Line } from 'react-native-svg';
import { DrawLassoIcon } from './map/MapActionIcons';

interface IconProps {
  size?: number;
  color?: string;
}

/**
 * Legacy export kept for backwards compatibility; delegates to the redesigned DrawLassoIcon.
 */
export const ZillowDrawIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#0f172a',
}) => {
  return <DrawLassoIcon size={size} color={color} />;
};

/**
 * Zillow Filter Icon: 3 vertical equalizer slider tracks with offset adjustment knobs.
 * (Matching Zillow screenshot 1 & 2)
 */
export const ZillowFilterIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#0f172a',
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Track 1 (Left): Knob near top (y=8) */}
      <Line
        x1={6}
        y1={3.5}
        x2={6}
        y2={20.5}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle
        cx={6}
        cy={8.5}
        r={2.8}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2}
      />

      {/* Track 2 (Center): Knob near bottom (y=15.5) */}
      <Line
        x1={12}
        y1={3.5}
        x2={12}
        y2={20.5}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle
        cx={12}
        cy={15.5}
        r={2.8}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2}
      />

      {/* Track 3 (Right): Knob near middle-top (y=11) */}
      <Line
        x1={18}
        y1={3.5}
        x2={18}
        y2={20.5}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle
        cx={18}
        cy={11}
        r={2.8}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2}
      />
    </Svg>
  );
};
