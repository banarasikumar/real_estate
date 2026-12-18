import React from 'react';
import Svg, { Path, Rect, Circle, Line } from 'react-native-svg';
import type { AmenityFilterKey } from '../../utils/propertyFilters';

interface IconProps {
  size?: number;
  color: string;
}

/**
 * Clean ~1.5px optical stroke icons matching the Adriatic Atelier icon system.
 * All icons are memoized so unrelated filter state updates never rebuild SVG trees.
 */
export const FilterAnyTypeIcon: React.FC<IconProps> = React.memo(({ size = 22, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3.5" y="9" width="7.5" height="11.5" rx="1.4" stroke={color} strokeWidth={1.55} />
    <Path
      d="M11 20.5V5.5C11 4.4 11.9 3.5 13 3.5H18.5C19.6 3.5 20.5 4.4 20.5 5.5V20.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="2.2" y1="20.5" x2="21.8" y2="20.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Line x1="14.5" y1="8" x2="17" y2="8" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Line x1="14.5" y1="11.5" x2="17" y2="11.5" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Line x1="14.5" y1="15" x2="17" y2="15" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
  </Svg>
));
FilterAnyTypeIcon.displayName = 'FilterAnyTypeIcon';

export const FilterApartmentIcon: React.FC<IconProps> = React.memo(({ size = 22, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.5 20.5V5C6.5 3.9 7.4 3 8.5 3H15.5C16.6 3 17.5 3.9 17.5 5V20.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="3.5" y1="20.5" x2="20.5" y2="20.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Line x1="10" y1="7" x2="14" y2="7" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Line x1="10" y1="10.5" x2="14" y2="10.5" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Line x1="10" y1="14" x2="14" y2="14" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Path d="M10.5 20.5V17.5H13.5V20.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
));
FilterApartmentIcon.displayName = 'FilterApartmentIcon';

export const FilterVillaIcon: React.FC<IconProps> = React.memo(({ size = 22, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 10.5L12 3.8L21 10.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M5.5 9V19.5C5.5 20.05 5.95 20.5 6.5 20.5H17.5C18.05 20.5 18.5 20.05 18.5 19.5V9"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9.5 20.5V14.5C9.5 13.95 9.95 13.5 10.5 13.5H13.5C14.05 13.5 14.5 13.95 14.5 14.5V20.5"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="9.5" r="1.1" stroke={color} strokeWidth={1.4} />
  </Svg>
));
FilterVillaIcon.displayName = 'FilterVillaIcon';

export const FilterHouseIcon: React.FC<IconProps> = React.memo(({ size = 22, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 11L12 4.2L20.5 11V19.5C20.5 20.05 20.05 20.5 19.5 20.5H4.5C3.95 20.5 3.5 20.05 3.5 19.5V11Z"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M9.8 20.5V14.2H14.2V20.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
));
FilterHouseIcon.displayName = 'FilterHouseIcon';

export const FilterPenthouseIcon: React.FC<IconProps> = React.memo(({ size = 22, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 20.5V10.5H19.5V20.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M7.5 10.5V5.8C7.5 5.25 7.95 4.8 8.5 4.8H15.5C16.05 4.8 16.5 5.25 16.5 5.8V10.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="2.5" y1="20.5" x2="21.5" y2="20.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Path d="M12 2.5V4.8" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    <Line x1="8" y1="14.5" x2="16" y2="14.5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
  </Svg>
));
FilterPenthouseIcon.displayName = 'FilterPenthouseIcon';

export const FilterCommercialIcon: React.FC<IconProps> = React.memo(({ size = 22, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 20.5V6.5L12 3.5V20.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 9.5H19C19.55 9.5 20 9.95 20 10.5V20.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="2.5" y1="20.5" x2="21.5" y2="20.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Line x1="7" y1="9" x2="9" y2="9" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Line x1="7" y1="13" x2="9" y2="13" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
    <Line x1="15" y1="13.5" x2="17" y2="13.5" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
  </Svg>
));
FilterCommercialIcon.displayName = 'FilterCommercialIcon';

export const FilterEntireHomeIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 11.2L12 4.2L20.5 11.2"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M5.5 9.8V19.2C5.5 19.75 5.95 20.2 6.5 20.2H17.5C18.05 20.2 18.5 19.75 18.5 19.2V9.8"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M10 15.2L11.5 16.7L14.5 13.4" stroke={color} strokeWidth={1.55} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
));
FilterEntireHomeIcon.displayName = 'FilterEntireHomeIcon';

export const FilterPrivateRoomIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.5 20.5V4.8C6.5 4.25 6.95 3.8 7.5 3.8H16.5C17.05 3.8 17.5 4.25 17.5 4.8V20.5"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="4" y1="20.5" x2="20" y2="20.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Circle cx="14.2" cy="12.2" r="1" fill={color} />
  </Svg>
));
FilterPrivateRoomIcon.displayName = 'FilterPrivateRoomIcon';

export const FilterFurnishedIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 12V8.2C5 7.1 5.9 6.2 7 6.2H17C18.1 6.2 19 7.1 19 8.2V12"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M3.5 13.2C3.5 12.1 4.4 11.2 5.5 11.2H6.5C7.6 11.2 8.5 12.1 8.5 13.2V14.5H15.5V13.2C15.5 12.1 16.4 11.2 17.5 11.2H18.5C19.6 11.2 20.5 12.1 20.5 13.2V17.2C20.5 17.75 20.05 18.2 19.5 18.2H4.5C3.95 18.2 3.5 17.75 3.5 17.2V13.2Z"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1="6" y1="18.2" x2="6" y2="20.2" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Line x1="18" y1="18.2" x2="18" y2="20.2" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
  </Svg>
));
FilterFurnishedIcon.displayName = 'FilterFurnishedIcon';

export const FilterSemiFurnishedIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M4.5 16.5H19.5V12.5C19.5 11.4 18.6 10.5 17.5 10.5H6.5C5.4 10.5 4.5 11.4 4.5 12.5V16.5Z" stroke={color} strokeWidth={1.55} strokeLinejoin="round" />
    <Line x1="6" y1="16.5" x2="6" y2="19.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Line x1="18" y1="16.5" x2="18" y2="19.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    <Path d="M9.5 10.5V7.5H14.5V10.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
));
FilterSemiFurnishedIcon.displayName = 'FilterSemiFurnishedIcon';

export const FilterUnfurnishedIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 8.5L12 4.5L19.5 8.5V16L12 20L4.5 16V8.5Z"
      stroke={color}
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M4.5 8.5L12 12.5L19.5 8.5" stroke={color} strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="12" y1="12.5" x2="12" y2="20" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
  </Svg>
));
FilterUnfurnishedIcon.displayName = 'FilterUnfurnishedIcon';

export const FilterPetAllowedIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="7.2" cy="9.2" r="1.5" stroke={color} strokeWidth={1.45} />
    <Circle cx="10.4" cy="6.6" r="1.5" stroke={color} strokeWidth={1.45} />
    <Circle cx="14.2" cy="6.6" r="1.5" stroke={color} strokeWidth={1.45} />
    <Circle cx="17.2" cy="9.4" r="1.5" stroke={color} strokeWidth={1.45} />
    <Path
      d="M8.4 14.5C9.4 12.4 14.6 12.4 15.6 14.5C16.5 16.4 15.8 18.8 13.7 18.8C12.8 18.8 12.5 18.3 12 18.3C11.5 18.3 11.2 18.8 10.3 18.8C8.2 18.8 7.5 16.4 8.4 14.5Z"
      stroke={color}
      strokeWidth={1.55}
      strokeLinejoin="round"
    />
  </Svg>
));
FilterPetAllowedIcon.displayName = 'FilterPetAllowedIcon';

export const FilterNoPetsIcon: React.FC<IconProps> = React.memo(({ size = 21, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="8" cy="8.5" r="1.35" stroke={color} strokeWidth={1.4} />
    <Circle cx="12" cy="6.5" r="1.35" stroke={color} strokeWidth={1.4} />
    <Circle cx="16" cy="8.5" r="1.35" stroke={color} strokeWidth={1.4} />
    <Path
      d="M9 14.5C9.8 12.8 14.2 12.8 15 14.5C15.7 16 15.2 18 13.5 18H10.5C8.8 18 8.3 16 9 14.5Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
    <Line x1="4.5" y1="19.5" x2="19.5" y2="4.5" stroke={color} strokeWidth={1.65} strokeLinecap="round" />
  </Svg>
));
FilterNoPetsIcon.displayName = 'FilterNoPetsIcon';

export const FilterAmenityIcon: React.FC<IconProps & { amenity: AmenityFilterKey }> = React.memo(
  ({ amenity, size = 20, color }) => {
    switch (amenity) {
      case 'AC':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Line x1="12" y1="3.5" x2="12" y2="20.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="4.6" y1="7.8" x2="19.4" y2="16.2" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="19.4" y1="7.8" x2="4.6" y2="16.2" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Path d="M10 5L12 6.8L14 5" stroke={color} strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M10 19L12 17.2L14 19" stroke={color} strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        );
      case 'PARKING':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect x="4" y="4" width="16" height="16" rx="4" stroke={color} strokeWidth={1.55} />
            <Path
              d="M9.5 16.5V7.8H13.2C14.7 7.8 15.8 8.8 15.8 10.3C15.8 11.8 14.7 12.8 13.2 12.8H9.5"
              stroke={color}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'POWER_BACKUP':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M13.2 3.5L6.5 13H12L10.8 20.5L17.5 11H12L13.2 3.5Z"
              stroke={color}
              strokeWidth={1.55}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'POOL':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path d="M8.5 12V6.5C8.5 5.4 9.4 4.5 10.5 4.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Path d="M14.5 12V6.5C14.5 5.4 15.4 4.5 16.5 4.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="8.5" y1="9" x2="14.5" y2="9" stroke={color} strokeWidth={1.45} strokeLinecap="round" />
            <Path
              d="M3.5 15.5C4.8 14.4 6.2 14.4 7.5 15.5C8.8 16.6 10.2 16.6 11.5 15.5C12.8 14.4 14.2 14.4 15.5 15.5C16.8 16.6 18.2 16.6 20.5 15.5"
              stroke={color}
              strokeWidth={1.55}
              strokeLinecap="round"
            />
            <Path
              d="M3.5 19.2C4.8 18.1 6.2 18.1 7.5 19.2C8.8 20.3 10.2 20.3 11.5 19.2C12.8 18.1 14.2 18.1 15.5 19.2C16.8 20.3 18.2 20.3 20.5 19.2"
              stroke={color}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          </Svg>
        );
      case 'GYM':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Line x1="7.5" y1="12" x2="16.5" y2="12" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
            <Rect x="5.2" y="8" width="2.6" height="8" rx="1" stroke={color} strokeWidth={1.5} />
            <Rect x="16.2" y="8" width="2.6" height="8" rx="1" stroke={color} strokeWidth={1.5} />
            <Line x1="3.2" y1="9.8" x2="3.2" y2="14.2" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
            <Line x1="20.8" y1="9.8" x2="20.8" y2="14.2" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
          </Svg>
        );
      case 'SECURITY':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 3.5L5.5 6.2V11.5C5.5 15.8 8.3 19.4 12 20.8C15.7 19.4 18.5 15.8 18.5 11.5V6.2L12 3.5Z"
              stroke={color}
              strokeWidth={1.55}
              strokeLinejoin="round"
            />
            <Path d="M9.4 12.1L11.2 13.9L14.8 10.1" stroke={color} strokeWidth={1.55} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        );
      case 'LIFT':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect x="4.5" y="4" width="15" height="16" rx="2.5" stroke={color} strokeWidth={1.55} />
            <Line x1="12" y1="4" x2="12" y2="20" stroke={color} strokeWidth={1.35} />
            <Path d="M7.2 10.5L8.6 8.8L10 10.5" stroke={color} strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M14 13.5L15.4 15.2L16.8 13.5" stroke={color} strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        );
      case 'CLUBHOUSE':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Path d="M4 10L12 4.5L20 10" stroke={color} strokeWidth={1.55} strokeLinecap="round" strokeLinejoin="round" />
            <Line x1="6.5" y1="10" x2="6.5" y2="19.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="12" y1="10" x2="12" y2="19.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="17.5" y1="10" x2="17.5" y2="19.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="3.5" y1="19.5" x2="20.5" y2="19.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
          </Svg>
        );
      case 'EV_CHARGING':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect x="5.5" y="4.5" width="9.5" height="15" rx="2" stroke={color} strokeWidth={1.55} />
            <Path d="M10.8 8.5L8.6 12H11L9.8 15.5L12 12H9.8" stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M15 8.5H17.5C18.3 8.5 19 9.2 19 10V16.5C19 17.3 18.3 18 17.5 18H15" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
          </Svg>
        );
      case 'LAUNDRY':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect x="4.5" y="3.5" width="15" height="17" rx="2.5" stroke={color} strokeWidth={1.55} />
            <Line x1="4.5" y1="7.8" x2="19.5" y2="7.8" stroke={color} strokeWidth={1.35} />
            <Circle cx="12" cy="14" r="3.6" stroke={color} strokeWidth={1.5} />
            <Circle cx="8" cy="5.6" r="0.8" fill={color} />
          </Svg>
        );
      case 'DECK':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="9.5" r="3.5" stroke={color} strokeWidth={1.5} />
            <Path d="M3.5 15.5H20.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
            <Path d="M5.5 19.5H18.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
            <Line x1="7" y1="15.5" x2="7" y2="19.5" stroke={color} strokeWidth={1.4} />
            <Line x1="12" y1="15.5" x2="12" y2="19.5" stroke={color} strokeWidth={1.4} />
            <Line x1="17.5" y1="15.5" x2="17" y2="19.5" stroke={color} strokeWidth={1.4} />
          </Svg>
        );
      case 'VAASTU':
      default:
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={1.55} />
            <Path d="M14.8 9.2L13 13L9.2 14.8L11 11L14.8 9.2Z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
          </Svg>
        );
    }
  }
);
FilterAmenityIcon.displayName = 'FilterAmenityIcon';
