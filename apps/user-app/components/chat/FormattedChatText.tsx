import React, { useMemo } from 'react';
import { Platform, Text, type StyleProp, type TextStyle } from 'react-native';
import {
  parseWhatsAppFormatting,
  type FormattedTextSegment,
} from '@repo/api';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export interface FormattedChatTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  isOutgoing?: boolean;
  isDark?: boolean;
  numberOfLines?: number;
}

function getSegmentStyle(
  seg: FormattedTextSegment,
  codeBg: string,
  codeTextColor?: string
): TextStyle | undefined {
  if (
    !seg.bold &&
    !seg.italic &&
    !seg.strikethrough &&
    !seg.monospace &&
    !seg.codeBlock
  ) {
    return undefined;
  }

  return {
    ...(seg.bold ? { fontWeight: '700' as const } : null),
    ...(seg.italic ? { fontStyle: 'italic' as const } : null),
    ...(seg.strikethrough ? { textDecorationLine: 'line-through' as const } : null),
    ...(seg.monospace || seg.codeBlock
      ? {
          fontFamily: MONO_FONT,
          backgroundColor: codeBg,
          ...(codeTextColor ? { color: codeTextColor } : null),
        }
      : null),
  };
}

export const FormattedChatText: React.FC<FormattedChatTextProps> = React.memo(
  function FormattedChatText({
    text,
    style,
    isOutgoing = false,
    isDark = false,
    numberOfLines,
  }) {
    const segments = useMemo(
      () => parseWhatsAppFormatting(text, { preserveMarkers: false }),
      [text]
    );

    const codeBg = isOutgoing
      ? 'rgba(255, 255, 255, 0.18)'
      : isDark
        ? 'rgba(255, 255, 255, 0.10)'
        : 'rgba(15, 23, 42, 0.07)';

    if (segments.length === 0) {
      return (
        <Text style={style} numberOfLines={numberOfLines}>
          {text}
        </Text>
      );
    }

    if (
      segments.length === 1 &&
      !segments[0].bold &&
      !segments[0].italic &&
      !segments[0].strikethrough &&
      !segments[0].monospace &&
      !segments[0].codeBlock
    ) {
      return (
        <Text style={style} numberOfLines={numberOfLines}>
          {segments[0].text}
        </Text>
      );
    }

    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {segments.map((seg, idx) => {
          const segStyle = getSegmentStyle(seg, codeBg);
          return segStyle ? (
            <Text key={idx} style={segStyle}>
              {seg.text}
            </Text>
          ) : (
            seg.text
          );
        })}
      </Text>
    );
  }
);

/**
 * Renders live inline WhatsApp formatting inside a `<TextInput>` while keeping
 * raw markers visible in a muted tint so character indices remain 1:1.
 */
export function renderFormattedInputChildren(
  text: string,
  isDark = false
): React.ReactNode {
  if (!text) return null;
  const segments = parseWhatsAppFormatting(text, { preserveMarkers: true });
  const markerColor = isDark
    ? 'rgba(148, 163, 184, 0.55)'
    : 'rgba(100, 116, 139, 0.55)';
  const codeColor = isDark ? '#e2e8f0' : '#334155';

  return (
    <Text>
      {segments.map((seg, idx) => {
        const hasStyle =
          seg.isMarker ||
          seg.bold ||
          seg.italic ||
          seg.strikethrough ||
          seg.monospace ||
          seg.codeBlock;

        if (!hasStyle) {
          return seg.text;
        }

        const segStyle: TextStyle = {
          ...(seg.isMarker ? { color: markerColor } : null),
          ...(seg.bold ? { fontWeight: '700' as const } : null),
          ...(seg.italic ? { fontStyle: 'italic' as const } : null),
          ...(seg.strikethrough ? { textDecorationLine: 'line-through' as const } : null),
          ...(seg.monospace || seg.codeBlock
            ? {
                fontFamily: MONO_FONT,
                ...(!seg.isMarker ? { color: codeColor } : null),
              }
            : null),
        };

        return (
          <Text key={idx} style={segStyle}>
            {seg.text}
          </Text>
        );
      })}
    </Text>
  );
}
