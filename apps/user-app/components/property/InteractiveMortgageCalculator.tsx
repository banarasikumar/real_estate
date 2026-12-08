import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, G } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { EnrichedPropertyDetails } from '../../types/propertyDetails';
import {
  DisplayCurrency,
  estimateIndianClosingCosts,
  estimateMonthlyPayment,
  formatPriceInCurrency,
} from '../../utils/currency';
import { triggerSelectionHaptic } from '../../utils/haptics';
import { useAppTheme } from '../../theme/ThemeProvider';

export type LoanTermType = '20-Year Fixed' | '15-Year Fixed' | '30-Year Fixed';

export interface InteractiveMortgageCalculatorProps {
  property?: Partial<EnrichedPropertyDetails> & {
    price?: number;
    list_type?: 'SALE' | 'RENT';
    hoaMonthly?: number;
    annualTaxRate?: number;
    annualInsurance?: number;
    parkingSpaces?: number;
  };
  currency?: DisplayCurrency;
  containerStyle?: StyleProp<ViewStyle>;
  defaultExpanded?: boolean;
}

interface CostItem {
  id: string;
  label: string;
  amount: number;
  color: string;
  percentage: number;
}

export function formatCurrency(amount: number, currency: DisplayCurrency = 'INR'): string {
  if (currency === 'INR') {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
  return formatPriceInCurrency(amount, currency, undefined, false);
}

// ---------------------------------------------------------------------------
// 60fps UI-Thread Reanimated Touch Slider (never blocks vertical scrolling)
// ---------------------------------------------------------------------------
interface IOSSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  prefix?: string;
  color?: string;
  badge?: string;
  onChange: (val: number) => void;
  formatDisplay?: (val: number) => string;
}

const THUMB_SIZE = 22;

const IOSSlider: React.FC<IOSSliderProps> = React.memo(
  ({
    label,
    value,
    min,
    max,
    step,
    unit = '',
    prefix = '',
    color,
    badge,
    onChange,
    formatDisplay,
  }) => {
    const { colors } = useAppTheme();
    const activeColor = color ?? colors.brandPrimary;
    const [trackWidth, setTrackWidth] = useState(240);

    const trackWidthShared = useSharedValue(240);
    const thumbScale = useSharedValue(1);
    const progressShared = useSharedValue(
      max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0
    );
    const lastSnappedShared = useSharedValue(value);

    // Sync shared progress when value changes externally (e.g. presets or stepper buttons)
    useEffect(() => {
      const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
      progressShared.value = ratio;
      lastSnappedShared.value = value;
    }, [value, min, max, progressShared, lastSnappedShared]);

    const handleLayout = useCallback(
      (e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) {
          trackWidthShared.value = w;
          setTrackWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
        }
      },
      [trackWidthShared]
    );

    const emitValueChange = useCallback(
      (nextVal: number, withHaptic: boolean) => {
        if (withHaptic) {
          triggerSelectionHaptic();
        }
        onChange(nextVal);
      },
      [onChange]
    );

    const panGesture = useMemo(
      () =>
        Gesture.Pan()
          .activeOffsetX([-6, 6])
          .failOffsetY([-12, 12])
          .onBegin(() => {
            'worklet';
            thumbScale.value = withSpring(1.18, {
              damping: 16,
              stiffness: 320,
              energyThreshold: 2e-5,
            });
          })
          .onUpdate((e) => {
            'worklet';
            const w = trackWidthShared.value;
            if (w <= 0) return;
            const ratio = Math.max(0, Math.min(1, e.x / w));
            progressShared.value = ratio;
            const rawVal = min + ratio * (max - min);
            const precision = step < 1 ? Math.round(1 / step) : 1;
            const snapped = Math.round(rawVal / step) * step;
            const clamped = Math.max(
              min,
              Math.min(max, Math.round(snapped * precision) / precision)
            );
            if (clamped !== lastSnappedShared.value) {
              lastSnappedShared.value = clamped;
              runOnJS(emitValueChange)(clamped, true);
            }
          })
          .onFinalize(() => {
            'worklet';
            thumbScale.value = withSpring(1, {
              damping: 16,
              stiffness: 320,
              energyThreshold: 2e-5,
            });
          }),
      [
        trackWidthShared,
        thumbScale,
        progressShared,
        lastSnappedShared,
        min,
        max,
        step,
        emitValueChange,
      ]
    );

    const tapGesture = useMemo(
      () =>
        Gesture.Tap()
          .maxDistance(10)
          .onEnd((e, success) => {
            'worklet';
            if (!success) return;
            const w = trackWidthShared.value;
            if (w <= 0) return;
            const ratio = Math.max(0, Math.min(1, e.x / w));
            progressShared.value = ratio;
            const rawVal = min + ratio * (max - min);
            const precision = step < 1 ? Math.round(1 / step) : 1;
            const snapped = Math.round(rawVal / step) * step;
            const clamped = Math.max(
              min,
              Math.min(max, Math.round(snapped * precision) / precision)
            );
            lastSnappedShared.value = clamped;
            runOnJS(emitValueChange)(clamped, true);
          }),
      [trackWidthShared, progressShared, lastSnappedShared, min, max, step, emitValueChange]
    );

    const composedGesture = useMemo(
      () => Gesture.Race(panGesture, tapGesture),
      [panGesture, tapGesture]
    );

    const activeFillStyle = useAnimatedStyle(() => {
      const w = trackWidthShared.value;
      return {
        width: progressShared.value * w,
      };
    });

    const thumbAnimatedStyle = useAnimatedStyle(() => {
      const w = trackWidthShared.value;
      const maxX = Math.max(0, w - THUMB_SIZE);
      const rawX = progressShared.value * w - THUMB_SIZE / 2;
      const clampedX = Math.max(0, Math.min(maxX, rawX));
      return {
        transform: [{ translateX: clampedX }, { scale: thumbScale.value }],
      };
    });

    const handleStepMinus = () => {
      const next = Math.max(min, Math.round((value - step) * 100) / 100);
      emitValueChange(next, true);
    };

    const handleStepPlus = () => {
      const next = Math.min(max, Math.round((value + step) * 100) / 100);
      emitValueChange(next, true);
    };

    const displayText = formatDisplay
      ? formatDisplay(value)
      : `${prefix}${step < 1 ? value.toFixed(1) : value.toLocaleString('en-IN')}${unit}`;

    return (
      <View style={sliderStyles.container}>
        <View style={sliderStyles.headerRow}>
          <View style={sliderStyles.labelGroup}>
            <Text style={[sliderStyles.label, { color: colors.inkPrimary }]} numberOfLines={1}>
              {label}
            </Text>
            {badge ? (
              <Text
                style={[
                  sliderStyles.badge,
                  {
                    color: colors.inkSecondary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
                numberOfLines={1}
              >
                {badge}
              </Text>
            ) : null}
          </View>

          <View style={sliderStyles.valueGroup}>
            <TouchableOpacity
              style={[sliderStyles.stepButton, { backgroundColor: colors.surfaceSubtle }]}
              onPress={handleStepMinus}
              disabled={value <= min}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name="remove"
                size={15}
                color={value <= min ? colors.inkMuted : colors.inkPrimary}
              />
            </TouchableOpacity>

            <View
              style={[
                sliderStyles.valueDisplayBadge,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <Text
                style={[sliderStyles.valueText, { color: colors.inkPrimary }]}
                numberOfLines={1}
              >
                {displayText}
              </Text>
            </View>

            <TouchableOpacity
              style={[sliderStyles.stepButton, { backgroundColor: colors.surfaceSubtle }]}
              onPress={handleStepPlus}
              disabled={value >= max}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name="add"
                size={15}
                color={value >= max ? colors.inkMuted : colors.inkPrimary}
              />
            </TouchableOpacity>
          </View>
        </View>

        <GestureDetector gesture={composedGesture}>
          <View
            style={[sliderStyles.trackTouchableArea, { minWidth: trackWidth > 0 ? undefined : 200 }]}
            onLayout={handleLayout}
          >
            <View
              style={[
                sliderStyles.trackBackground,
                { backgroundColor: colors.borderHairline },
              ]}
            >
              <Animated.View
                style={[
                  sliderStyles.trackActive,
                  { backgroundColor: activeColor },
                  activeFillStyle,
                ]}
              />
            </View>

            <Animated.View
              pointerEvents="none"
              style={[
                sliderStyles.thumbKnob,
                {
                  borderColor: activeColor,
                  backgroundColor: colors.surface,
                  shadowColor: colors.inkPrimary,
                },
                thumbAnimatedStyle,
              ]}
            >
              <View style={[sliderStyles.thumbInnerDot, { backgroundColor: activeColor }]} />
            </Animated.View>
          </View>
        </GestureDetector>
      </View>
    );
  }
);

IOSSlider.displayName = 'IOSSlider';

const sliderStyles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    flexWrap: 'wrap',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  valueGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valueDisplayBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 64,
    alignItems: 'center',
    borderWidth: 1,
  },
  valueText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackTouchableArea: {
    height: 32,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBackground: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    width: '100%',
  },
  trackActive: {
    height: '100%',
    borderRadius: 3,
  },
  thumbKnob: {
    position: 'absolute',
    top: 5,
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 3,
    elevation: 3,
  },
  thumbInnerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

// ---------------------------------------------------------------------------
// Circular SVG Donut Chart Visualizer (Compact currency inside ring)
// ---------------------------------------------------------------------------
interface SegmentedDonutVisualizerProps {
  items: CostItem[];
  totalMonthly: number;
  currency: DisplayCurrency;
}

const SegmentedDonutVisualizer: React.FC<SegmentedDonutVisualizerProps> = React.memo(
  ({ items, totalMonthly, currency }) => {
    const { colors, tonalRamp } = useAppTheme();
    const size = 108;
    const strokeWidth = 13;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    let accumulatedPercent = 0;
    const segments = items.map((item) => {
      const strokeDashoffset = -circumference * (accumulatedPercent / 100);
      const strokeDasharray = `${(circumference * item.percentage) / 100} ${circumference}`;
      accumulatedPercent += item.percentage;
      return {
        id: item.id,
        color: item.color,
        strokeDasharray,
        strokeDashoffset,
      };
    });

    return (
      <View style={donutStyles.wrapper}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={tonalRamp.track}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {totalMonthly > 0 &&
              segments.map((seg) => (
                <Circle
                  key={seg.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={seg.strokeDasharray}
                  strokeDashoffset={seg.strokeDashoffset}
                  strokeLinecap="butt"
                  fill="none"
                />
              ))}
          </G>
        </Svg>
        <View style={donutStyles.centerContent}>
          <Text style={[donutStyles.centerLabel, { color: colors.inkSecondary }]}>Per Mo</Text>
          <Text
            style={[donutStyles.centerAmount, { color: colors.inkPrimary }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {formatPriceInCurrency(totalMonthly, currency, undefined, true)}
          </Text>
        </View>
      </View>
    );
  }
);

SegmentedDonutVisualizer.displayName = 'SegmentedDonutVisualizer';

const donutStyles = StyleSheet.create({
  wrapper: {
    width: 108,
    height: 108,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerContent: {
    position: 'absolute',
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  centerLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  centerAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
});

// ---------------------------------------------------------------------------
// Segmented Cost Progress Bar Visualizer
// ---------------------------------------------------------------------------
const SegmentedCostBar: React.FC<{ items: CostItem[] }> = React.memo(({ items }) => {
  const { tonalRamp } = useAppTheme();
  return (
    <View style={[barStyles.barTrack, { backgroundColor: tonalRamp.track }]}>
      {items.map((item, index) => {
        if (item.percentage <= 0) return null;
        return (
          <View
            key={item.id}
            style={[
              barStyles.barSegment,
              {
                width: `${item.percentage}%`,
                backgroundColor: item.color,
                borderTopLeftRadius: index === 0 ? 5 : 0,
                borderBottomLeftRadius: index === 0 ? 5 : 0,
                borderTopRightRadius: index === items.length - 1 ? 5 : 0,
                borderBottomRightRadius: index === items.length - 1 ? 5 : 0,
              },
            ]}
          />
        );
      })}
    </View>
  );
});

SegmentedCostBar.displayName = 'SegmentedCostBar';

const barStyles = StyleSheet.create({
  barTrack: {
    height: 9,
    borderRadius: 4.5,
    flexDirection: 'row',
    overflow: 'hidden',
    marginVertical: 14,
  },
  barSegment: {
    height: '100%',
  },
});

// ---------------------------------------------------------------------------
// Main Interactive Mortgage & Rental Calculator Component
// ---------------------------------------------------------------------------
export const InteractiveMortgageCalculator: React.FC<InteractiveMortgageCalculatorProps> = ({
  property,
  currency = 'INR',
  containerStyle,
  defaultExpanded = false,
}) => {
  const { colors, shadows, tonalRamp } = useAppTheme();

  const initialMode = property?.list_type === 'RENT' ? 'RENT' : 'SALE';
  const [activeMode, setActiveMode] = useState<'SALE' | 'RENT'>(initialMode);
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [isFemaleBuyer, setIsFemaleBuyer] = useState<boolean>(false);

  // Sync mode if property.list_type resolves asynchronously
  useEffect(() => {
    if (property?.list_type === 'RENT' || property?.list_type === 'SALE') {
      setActiveMode(property.list_type);
    }
  }, [property?.list_type]);

  const modeThumbX = useSharedValue(initialMode === 'RENT' ? 1 : 0);
  const chevronProgress = useSharedValue(defaultExpanded ? 1 : 0);

  useEffect(() => {
    modeThumbX.value = withSpring(activeMode === 'RENT' ? 1 : 0, {
      damping: 20,
      stiffness: 320,
      mass: 0.45,
      energyThreshold: 2e-5,
    });
  }, [activeMode, modeThumbX]);

  const homePrice = useMemo(() => {
    if (typeof property?.price === 'number' && property.price > 0) {
      return property.price;
    }
    return activeMode === 'RENT' ? 185000 : 42500000;
  }, [property?.price, activeMode]);

  // SALE MODE STATE (Indian home loan tenures)
  const [downPaymentPercent, setDownPaymentPercent] = useState<number>(20);
  const [interestRate, setInterestRate] = useState<number>(8.5);
  const [loanTerm, setLoanTerm] = useState<LoanTermType>('20-Year Fixed');

  const downPaymentPresets = [10, 20, 25, 30, 40];

  const handleLoanTermChange = (term: LoanTermType) => {
    triggerSelectionHaptic();
    setLoanTerm(term);
    if (term === '20-Year Fixed') setInterestRate(8.5);
    else if (term === '15-Year Fixed') setInterestRate(8.2);
    else if (term === '30-Year Fixed') setInterestRate(8.75);
  };

  // RENT MODE STATE
  const defaultUtilities = useMemo(() => {
    const beds = property?.bedrooms || 2;
    return Math.round(4000 + beds * 1000);
  }, [property?.bedrooms]);

  const [rentUtilities, setRentUtilities] = useState<number>(defaultUtilities);
  const [rentersInsurance, setRentersInsurance] = useState<number>(1000);
  const [rentParkingFee, setRentParkingFee] = useState<number>(
    property?.parkingSpaces && property.parkingSpaces > 0 ? 5000 : 0
  );

  // SALE CALCULATIONS (aligned with shared estimateMonthlyPayment & Imperial Emerald tonal ramp)
  const saleCalculations = useMemo(() => {
    const downPaymentDollar = Math.round(homePrice * (downPaymentPercent / 100));
    const principal = Math.max(0, homePrice - downPaymentDollar);

    const tenureYears =
      loanTerm === '15-Year Fixed' ? 15 : loanTerm === '30-Year Fixed' ? 30 : 20;
    const months = tenureYears * 12;
    const r = interestRate / 100 / 12;

    let monthlyPI = 0;
    if (principal > 0) {
      if (r > 0) {
        const factor = Math.pow(1 + r, months);
        monthlyPI = (principal * (r * factor)) / (factor - 1);
      } else {
        monthlyPI = principal / months;
      }
    }

    const taxRate = property?.annualTaxRate ?? 0.004;
    const monthlyTax = Math.round((homePrice * taxRate) / 12);

    const annualInsurance = property?.annualInsurance ?? Math.round(homePrice * 0.001);
    const monthlyInsurance = Math.round(annualInsurance / 12);

    const monthlyHOA =
      property?.hoaMonthly ??
      Math.min(45000, Math.max(6000, Math.round(homePrice * 0.00035)));

    const totalMonthly = estimateMonthlyPayment(homePrice, 'SALE', {
      downPaymentPercent,
      annualInterestRate: interestRate,
      tenureYears,
      hoaMonthly: monthlyHOA,
      annualTaxRate: taxRate,
      annualInsurance,
    });

    const piRounded = Math.round(monthlyPI);

    const items: CostItem[] = [
      {
        id: 'pi',
        label: 'Principal & Interest',
        amount: piRounded,
        color: colors.brandPrimary,
        percentage: totalMonthly > 0 ? (piRounded / totalMonthly) * 100 : 0,
      },
      {
        id: 'tax',
        label: 'Property Tax',
        amount: monthlyTax,
        color: tonalRamp.mid,
        percentage: totalMonthly > 0 ? (monthlyTax / totalMonthly) * 100 : 0,
      },
      {
        id: 'ins',
        label: 'Home Insurance',
        amount: monthlyInsurance,
        color: colors.luxuryAccent,
        percentage: totalMonthly > 0 ? (monthlyInsurance / totalMonthly) * 100 : 0,
      },
      {
        id: 'hoa',
        label: 'Society Maintenance',
        amount: monthlyHOA,
        color: tonalRamp.low,
        percentage: totalMonthly > 0 ? (monthlyHOA / totalMonthly) * 100 : 0,
      },
    ];

    return {
      downPaymentDollar,
      principal,
      tenureYears,
      totalMonthly,
      items,
    };
  }, [homePrice, downPaymentPercent, interestRate, loanTerm, property, colors, tonalRamp]);

  // Indian State Stamp Duty & Registration Estimator
  const closingCosts = useMemo(
    () =>
      estimateIndianClosingCosts(
        homePrice,
        property?.state || property?.city,
        isFemaleBuyer
      ),
    [homePrice, property?.state, property?.city, isFemaleBuyer]
  );

  // RENT CALCULATIONS
  const rentCalculations = useMemo(() => {
    const baseRent = homePrice;
    const totalMonthly = Math.round(
      baseRent + rentUtilities + rentersInsurance + rentParkingFee
    );

    const securityDeposit = baseRent * 2;
    const applicationFee = 5000;
    const totalMoveIn = baseRent + securityDeposit + applicationFee;

    const items: CostItem[] = [
      {
        id: 'rent',
        label: 'Monthly Rent',
        amount: baseRent,
        color: colors.brandPrimary,
        percentage: totalMonthly > 0 ? (baseRent / totalMonthly) * 100 : 0,
      },
      {
        id: 'utilities',
        label: 'Estimated Utilities',
        amount: rentUtilities,
        color: tonalRamp.mid,
        percentage: totalMonthly > 0 ? (rentUtilities / totalMonthly) * 100 : 0,
      },
      {
        id: 'renters_ins',
        label: "Renter's Insurance",
        amount: rentersInsurance,
        color: colors.luxuryAccent,
        percentage: totalMonthly > 0 ? (rentersInsurance / totalMonthly) * 100 : 0,
      },
      {
        id: 'parking',
        label: 'Parking & Society Fee',
        amount: rentParkingFee,
        color: tonalRamp.low,
        percentage: totalMonthly > 0 ? (rentParkingFee / totalMonthly) * 100 : 0,
      },
    ];

    return {
      baseRent,
      totalMonthly,
      securityDeposit,
      applicationFee,
      totalMoveIn,
      items,
    };
  }, [homePrice, rentUtilities, rentersInsurance, rentParkingFee, colors, tonalRamp]);

  const activeData = activeMode === 'SALE' ? saleCalculations : rentCalculations;

  const handleToggleMode = (mode: 'SALE' | 'RENT') => {
    if (mode === activeMode) return;
    triggerSelectionHaptic();
    setActiveMode(mode);
  };

  const handleToggleExpand = () => {
    triggerSelectionHaptic();
    const next = !isExpanded;
    setIsExpanded(next);
    chevronProgress.value = withTiming(next ? 1 : 0, { duration: 180 });
  };

  const modeThumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: modeThumbX.value * 48 }],
  }));

  const chevronAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevronProgress.value * 180}deg` }],
  }));

  const drawerSummaryPreview =
    activeMode === 'SALE'
      ? `${downPaymentPercent}% down · ${interestRate.toFixed(1)}% · ${saleCalculations.tenureYears} yr · ${closingCosts.stateLabel} stamp duty`
      : `Move-in: ${formatPriceInCurrency(rentCalculations.totalMoveIn, currency, undefined, true)}`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.borderHairline,
        },
        shadows.card,
        containerStyle,
      ]}
    >
      {/* Header Bar with Title & Dual Mode Switcher */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <View style={[styles.iconCircle, { backgroundColor: colors.brandSoft }]}>
            <Ionicons
              name={activeMode === 'SALE' ? 'calculator-outline' : 'receipt-outline'}
              size={18}
              color={colors.brandPrimary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.inkPrimary }]} numberOfLines={1}>
              {activeMode === 'SALE' ? 'EMI & Ownership Cost' : 'Monthly Rental Budget'}
            </Text>
            <Text
              style={[styles.headerSubtitle, { color: colors.inkSecondary }]}
              numberOfLines={1}
            >
              {activeMode === 'SALE'
                ? 'Interactive Home Loan & Stamp Duty Estimator'
                : 'Rent, utilities & zero-brokerage move-in'}
            </Text>
          </View>
        </View>

        {/* Dual Mode Switcher Pill */}
        <View style={[styles.modeSwitcher, { backgroundColor: colors.surfaceSubtle }]}>
          <Animated.View
            style={[
              styles.modeSwitcherThumb,
              {
                backgroundColor: colors.surface,
                shadowColor: colors.inkPrimary,
              },
              modeThumbAnimatedStyle,
            ]}
          />
          <TouchableOpacity
            style={styles.modeButton}
            onPress={() => handleToggleMode('SALE')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.modeButtonText,
                { color: activeMode === 'SALE' ? colors.inkPrimary : colors.inkSecondary },
                activeMode === 'SALE' && styles.modeButtonTextActive,
              ]}
            >
              Buy
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.modeButton}
            onPress={() => handleToggleMode('RENT')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.modeButtonText,
                { color: activeMode === 'RENT' ? colors.inkPrimary : colors.inkSecondary },
                activeMode === 'RENT' && styles.modeButtonTextActive,
              ]}
            >
              Rent
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Payment Highlight Banner */}
      <View style={styles.heroSection}>
        <SegmentedDonutVisualizer
          items={activeData.items}
          totalMonthly={activeData.totalMonthly}
          currency={currency}
        />

        <View style={styles.heroRightContent}>
          <Text style={[styles.heroSubLabel, { color: colors.inkSecondary }]}>
            Estimated Total Monthly
          </Text>
          <View style={styles.heroNumberRow}>
            <Text
              style={[styles.heroAmount, { color: colors.inkPrimary }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
            >
              {formatPriceInCurrency(activeData.totalMonthly, currency, 'RENT', false)}
            </Text>
          </View>
          <Text style={[styles.propertyPriceContext, { color: colors.inkSecondary }]} numberOfLines={1}>
            Based on {formatPriceInCurrency(homePrice, currency, undefined, true)}{' '}
            {activeMode === 'SALE' ? 'listing price' : 'base rent'}
          </Text>
        </View>
      </View>

      {/* Segmented Tonal Bar Visualizer */}
      <SegmentedCostBar items={activeData.items} />

      {/* Itemized Legend Rows */}
      <View style={styles.legendContainer}>
        {activeData.items.map((item) => (
          <View key={item.id} style={styles.legendRow}>
            <View style={styles.legendLeft}>
              <View style={[styles.legendDot, { backgroundColor: item.color }]} />
              <Text style={[styles.legendLabel, { color: colors.inkPrimary }]}>{item.label}</Text>
              <Text style={[styles.legendPercent, { color: colors.inkMuted }]}>
                ({item.percentage.toFixed(0)}%)
              </Text>
            </View>
            <Text style={[styles.legendAmount, { color: colors.inkPrimary }]}>
              {formatCurrency(item.amount, currency)}/mo
            </Text>
          </View>
        ))}
      </View>

      {/* Expandable Customize Drawer Trigger */}
      <TouchableOpacity
        style={[
          styles.customizeToggleRow,
          { borderTopColor: colors.borderHairline },
        ]}
        onPress={handleToggleExpand}
        activeOpacity={0.82}
      >
        <View style={styles.customizeToggleLeft}>
          <Ionicons name="options-outline" size={16} color={colors.inkPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.customizeToggleTitle, { color: colors.inkPrimary }]}>
              {activeMode === 'SALE'
                ? 'Customize loan, down payment & stamp duty'
                : 'Adjust utilities & move-in costs'}
            </Text>
            <Text
              style={[styles.customizeToggleSub, { color: colors.inkSecondary }]}
              numberOfLines={1}
            >
              {drawerSummaryPreview}
            </Text>
          </View>
        </View>
        <Animated.View style={chevronAnimatedStyle}>
          <Ionicons name="chevron-down" size={18} color={colors.inkSecondary} />
        </Animated.View>
      </TouchableOpacity>

      {/* Expandable Controls Drawer */}
      {isExpanded && (
        <View style={[styles.expandedDrawer, { borderTopColor: colors.borderHairline }]}>
          {activeMode === 'SALE' ? (
            <View style={styles.controlsSection}>
              <View style={styles.termSelectorContainer}>
                <Text style={[styles.controlLabel, { color: colors.inkPrimary }]}>
                  Loan Tenure
                </Text>
                <View style={[styles.termPillsGroup, { backgroundColor: colors.surfaceSubtle }]}>
                  {(['20-Year Fixed', '15-Year Fixed', '30-Year Fixed'] as LoanTermType[]).map(
                    (term) => {
                      const isSelected = loanTerm === term;
                      return (
                        <TouchableOpacity
                          key={term}
                          style={[
                            styles.termPill,
                            isSelected && [
                              styles.termPillActive,
                              {
                                backgroundColor: colors.surface,
                                shadowColor: colors.inkPrimary,
                              },
                            ],
                          ]}
                          onPress={() => handleLoanTermChange(term)}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.termPillText,
                              {
                                color: isSelected ? colors.inkPrimary : colors.inkSecondary,
                              },
                              isSelected && styles.termPillTextActive,
                            ]}
                          >
                            {term.replace('-Year Fixed', ' Yr')}
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                </View>
              </View>

              <IOSSlider
                label="Down Payment"
                value={downPaymentPercent}
                min={0}
                max={50}
                step={1}
                unit="%"
                color={colors.brandPrimary}
                badge={formatPriceInCurrency(
                  saleCalculations.downPaymentDollar,
                  currency,
                  undefined,
                  true
                )}
                onChange={setDownPaymentPercent}
                formatDisplay={(val) => `${val}%`}
              />

              <View style={styles.presetsRow}>
                <Text style={[styles.presetsLabel, { color: colors.inkSecondary }]}>
                  Presets:
                </Text>
                <View style={styles.presetsChipsGroup}>
                  {downPaymentPresets.map((pct) => {
                    const isSelected = downPaymentPercent === pct;
                    return (
                      <TouchableOpacity
                        key={pct}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: isSelected ? colors.brandSoft : colors.surfaceSubtle,
                            borderColor: isSelected ? colors.brandPrimary : colors.borderHairline,
                          },
                        ]}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setDownPaymentPercent(pct);
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            {
                              color: isSelected ? colors.brandPrimary : colors.inkSecondary,
                            },
                            isSelected && styles.presetChipTextActive,
                          ]}
                        >
                          {pct}%
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <IOSSlider
                label="Interest Rate"
                value={interestRate}
                min={6.5}
                max={12.0}
                step={0.1}
                unit="%"
                color={colors.brandPrimary}
                onChange={setInterestRate}
                formatDisplay={(val) => `${val.toFixed(1)}%`}
              />

              <View
                style={[
                  styles.loanSummaryBox,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <Ionicons name="information-circle-outline" size={16} color={colors.inkSecondary} />
                <Text style={[styles.loanSummaryText, { color: colors.inkSecondary }]}>
                  Loan Principal:{' '}
                  <Text style={[styles.loanSummaryBold, { color: colors.inkPrimary }]}>
                    {formatPriceInCurrency(saleCalculations.principal, currency, undefined, true)}
                  </Text>{' '}
                  ({100 - downPaymentPercent}% financed)
                </Text>
              </View>

              {/* Indian State Stamp Duty & Registration Estimator */}
              <View
                style={[
                  styles.moveInCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <View style={styles.moveInHeaderSplit}>
                  <View style={styles.moveInHeaderLeft}>
                    <Ionicons
                      name="document-text-outline"
                      size={16}
                      color={colors.inkPrimary}
                    />
                    <Text style={[styles.moveInTitle, { color: colors.inkPrimary }]}>
                      {closingCosts.stateLabel} Closing Costs
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.rebatePill,
                      {
                        backgroundColor: isFemaleBuyer ? colors.brandSoft : colors.surface,
                        borderColor: isFemaleBuyer ? colors.brandBorder : colors.borderHairline,
                      },
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setIsFemaleBuyer((prev) => !prev);
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isFemaleBuyer ? 'checkmark-circle' : 'person-outline'}
                      size={13}
                      color={isFemaleBuyer ? colors.brandPrimary : colors.inkSecondary}
                    />
                    <Text
                      style={[
                        styles.rebatePillText,
                        { color: isFemaleBuyer ? colors.brandPrimary : colors.inkSecondary },
                      ]}
                    >
                      Female Buyer Rebate
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.moveInRow}>
                  <Text style={[styles.moveInLabel, { color: colors.inkSecondary }]}>
                    Stamp Duty ({closingCosts.stampDutyRatePct.toFixed(1)}%)
                  </Text>
                  <Text style={[styles.moveInValue, { color: colors.inkPrimary }]}>
                    {formatPriceInCurrency(closingCosts.stampDutyAmount, currency, undefined, false)}
                  </Text>
                </View>

                <View style={styles.moveInRow}>
                  <Text style={[styles.moveInLabel, { color: colors.inkSecondary }]}>
                    Registration Fee ({closingCosts.registrationRatePct.toFixed(1)}%)
                  </Text>
                  <Text style={[styles.moveInValue, { color: colors.inkPrimary }]}>
                    {formatPriceInCurrency(closingCosts.registrationFee, currency, undefined, false)}
                  </Text>
                </View>

                <View style={[styles.moveInDivider, { backgroundColor: colors.borderHairline }]} />

                <View style={styles.moveInTotalRow}>
                  <Text style={[styles.moveInTotalLabel, { color: colors.inkPrimary }]}>
                    Est. Total Cash to Register
                  </Text>
                  <Text style={[styles.moveInTotalValue, { color: colors.brandPrimary }]}>
                    {formatPriceInCurrency(closingCosts.totalClosingCost, currency, undefined, false)}
                  </Text>
                </View>

                <Text style={[styles.legalNote, { color: colors.inkMuted }]}>
                  {closingCosts.legalAndGstNote}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.controlsSection}>
              <IOSSlider
                label="Estimated Utilities"
                value={rentUtilities}
                min={1000}
                max={25000}
                step={500}
                prefix="₹"
                color={tonalRamp.mid}
                badge="Power & Water"
                onChange={setRentUtilities}
                formatDisplay={(val) => `${formatCurrency(val, currency)}/mo`}
              />

              <IOSSlider
                label="Renter's Insurance"
                value={rentersInsurance}
                min={200}
                max={5000}
                step={100}
                prefix="₹"
                color={colors.luxuryAccent}
                onChange={setRentersInsurance}
                formatDisplay={(val) => `${formatCurrency(val, currency)}/mo`}
              />

              <IOSSlider
                label="Parking & Society Fee"
                value={rentParkingFee}
                min={0}
                max={20000}
                step={1000}
                prefix="₹"
                color={tonalRamp.low}
                badge={rentParkingFee === 0 ? 'Included' : 'Reserved'}
                onChange={setRentParkingFee}
                formatDisplay={(val) => (val === 0 ? 'Free' : `${formatCurrency(val, currency)}/mo`)}
              />

              <View
                style={[
                  styles.moveInCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <View style={styles.moveInHeaderSplit}>
                  <View style={styles.moveInHeaderLeft}>
                    <Ionicons name="key-outline" size={16} color={colors.inkPrimary} />
                    <Text style={[styles.moveInTitle, { color: colors.inkPrimary }]}>
                      Estimated Move-In Costs
                    </Text>
                  </View>

                  {property?.zeroBrokerage !== false && (
                    <View
                      style={[
                        styles.zeroBrokerageBadge,
                        {
                          backgroundColor: colors.brandSoft,
                          borderColor: colors.brandBorder,
                        },
                      ]}
                    >
                      <Text style={[styles.zeroBrokerageText, { color: colors.brandPrimary }]}>
                        Zero Brokerage · ₹0
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.moveInRow}>
                  <Text style={[styles.moveInLabel, { color: colors.inkSecondary }]}>
                    First Month&apos;s Rent
                  </Text>
                  <Text style={[styles.moveInValue, { color: colors.inkPrimary }]}>
                    {formatCurrency(rentCalculations.baseRent, currency)}
                  </Text>
                </View>

                <View style={styles.moveInRow}>
                  <Text style={[styles.moveInLabel, { color: colors.inkSecondary }]}>
                    Security Deposit (2 Months)
                  </Text>
                  <Text style={[styles.moveInValue, { color: colors.inkPrimary }]}>
                    {formatCurrency(rentCalculations.securityDeposit, currency)}
                  </Text>
                </View>

                <View style={styles.moveInRow}>
                  <Text style={[styles.moveInLabel, { color: colors.inkSecondary }]}>
                    Agreement & Society Move-In Fee
                  </Text>
                  <Text style={[styles.moveInValue, { color: colors.inkPrimary }]}>
                    {formatCurrency(rentCalculations.applicationFee, currency)}
                  </Text>
                </View>

                <View style={[styles.moveInDivider, { backgroundColor: colors.borderHairline }]} />

                <View style={styles.moveInTotalRow}>
                  <Text style={[styles.moveInTotalLabel, { color: colors.inkPrimary }]}>
                    Total Due at Signing
                  </Text>
                  <Text style={[styles.moveInTotalValue, { color: colors.brandPrimary }]}>
                    {formatCurrency(rentCalculations.totalMoveIn, currency)}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

export default InteractiveMortgageCalculator;

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  modeSwitcher: {
    position: 'relative',
    flexDirection: 'row',
    borderRadius: 11,
    padding: 3,
    width: 102,
  },
  modeSwitcherThumb: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    width: 48,
    borderRadius: 8,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  modeButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modeButtonTextActive: {
    fontWeight: '700',
  },
  heroSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  heroRightContent: {
    flex: 1,
    marginLeft: 14,
  },
  heroSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 3,
  },
  heroAmount: {
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  propertyPriceContext: {
    fontSize: 12,
    fontWeight: '500',
  },
  legendContainer: {
    gap: 8,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginRight: 8,
  },
  legendLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  legendPercent: {
    fontSize: 11.5,
    marginLeft: 5,
  },
  legendAmount: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  customizeToggleRow: {
    marginTop: 14,
    paddingTop: 12,
    paddingBottom: 2,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  customizeToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  customizeToggleTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  customizeToggleSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  expandedDrawer: {
    marginTop: 12,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  controlsSection: {
    gap: 10,
  },
  controlLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  termSelectorContainer: {
    marginBottom: 4,
  },
  termPillsGroup: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  termPill: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8,
  },
  termPillActive: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  termPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  termPillTextActive: {
    fontWeight: '700',
  },
  presetsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -2,
    marginBottom: 4,
  },
  presetsLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginRight: 8,
  },
  presetsChipsGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  presetChipTextActive: {
    fontWeight: '700',
  },
  loanSummaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    marginTop: 2,
    gap: 6,
    borderWidth: 1,
  },
  loanSummaryText: {
    fontSize: 12,
    flex: 1,
  },
  loanSummaryBold: {
    fontWeight: '700',
  },
  moveInCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginTop: 4,
    gap: 8,
  },
  moveInHeaderSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  moveInHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  moveInTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  rebatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  rebatePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  zeroBrokerageBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  zeroBrokerageText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  moveInRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  moveInLabel: {
    fontSize: 12,
    flex: 1,
  },
  moveInValue: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  moveInDivider: {
    height: 1,
    marginVertical: 2,
  },
  moveInTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  moveInTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  moveInTotalValue: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  legalNote: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
});
