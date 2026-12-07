export interface FormattedTextSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strikethrough?: boolean;
  monospace?: boolean;
  codeBlock?: boolean;
  isMarker?: boolean;
}

export interface ParseWhatsAppFormattingOptions {
  /**
   * When true, preserves formatting delimiters (`*`, `_`, `~`, `` ` ``, ```` ``` ````)
   * as `isMarker: true` segments so concatenated segment text matches `input` 1:1.
   */
  preserveMarkers?: boolean;
}

interface InlineStyleFlags {
  bold?: boolean;
  italic?: boolean;
  strikethrough?: boolean;
}

const DELIMITER_TO_STYLE: Record<string, keyof InlineStyleFlags> = {
  '*': 'bold',
  _: 'italic',
  '~': 'strikethrough',
};

function isAlphaNumeric(ch: string | undefined): boolean {
  return Boolean(ch && /[A-Za-z0-9]/.test(ch));
}

function isWhitespace(ch: string | undefined): boolean {
  return Boolean(ch && /\s/.test(ch));
}

function sameSegmentStyle(a: FormattedTextSegment, b: FormattedTextSegment): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.strikethrough) === Boolean(b.strikethrough) &&
    Boolean(a.monospace) === Boolean(b.monospace) &&
    Boolean(a.codeBlock) === Boolean(b.codeBlock) &&
    Boolean(a.isMarker) === Boolean(b.isMarker)
  );
}

function coalesceSegments(segments: FormattedTextSegment[]): FormattedTextSegment[] {
  const out: FormattedTextSegment[] = [];
  for (const seg of segments) {
    if (!seg.text) continue;
    const prev = out[out.length - 1];
    if (prev && sameSegmentStyle(prev, seg)) {
      prev.text += seg.text;
    } else {
      out.push({ ...seg });
    }
  }
  return out;
}

function makeStyledSegment(
  text: string,
  styles: InlineStyleFlags,
  isMarker = false
): FormattedTextSegment {
  const seg: FormattedTextSegment = { text };
  if (styles.bold) seg.bold = true;
  if (styles.italic) seg.italic = true;
  if (styles.strikethrough) seg.strikethrough = true;
  if (isMarker) seg.isMarker = true;
  return seg;
}

function findInlineClosingDelimiter(str: string, openIdx: number, delim: string): number {
  const newlineIdx = str.indexOf('\n', openIdx + 1);
  const limit = newlineIdx === -1 ? str.length : newlineIdx;

  for (let j = openIdx + 1; j < limit; j += 1) {
    if (str[j] !== delim) continue;
    const prev = str[j - 1];
    const next = j + 1 < str.length ? str[j + 1] : undefined;
    if (!isWhitespace(prev) && !isAlphaNumeric(next) && j > openIdx + 1) {
      return j;
    }
  }
  return -1;
}

function parseInlineStyled(
  str: string,
  activeStyles: InlineStyleFlags,
  preserveMarkers: boolean
): FormattedTextSegment[] {
  if (!str) return [];

  const out: FormattedTextSegment[] = [];
  let plainStart = 0;
  let i = 0;

  while (i < str.length) {
    const ch = str[i];
    const styleKey = DELIMITER_TO_STYLE[ch];

    if (styleKey && !activeStyles[styleKey]) {
      const prev = i > 0 ? str[i - 1] : undefined;
      const next = i + 1 < str.length ? str[i + 1] : undefined;

      if (!isAlphaNumeric(prev) && !isWhitespace(next) && next !== ch) {
        const closeIdx = findInlineClosingDelimiter(str, i, ch);
        if (closeIdx !== -1) {
          if (i > plainStart) {
            out.push(makeStyledSegment(str.slice(plainStart, i), activeStyles));
          }
          if (preserveMarkers) {
            out.push(makeStyledSegment(ch, activeStyles, true));
          }
          const inner = str.slice(i + 1, closeIdx);
          out.push(
            ...parseInlineStyled(
              inner,
              { ...activeStyles, [styleKey]: true },
              preserveMarkers
            )
          );
          if (preserveMarkers) {
            out.push(makeStyledSegment(ch, activeStyles, true));
          }
          i = closeIdx + 1;
          plainStart = i;
          continue;
        }
      }
    }

    i += 1;
  }

  if (plainStart < str.length) {
    out.push(makeStyledSegment(str.slice(plainStart), activeStyles));
  }

  return out;
}

function parseInlineBackticks(
  chunk: string,
  preserveMarkers: boolean
): FormattedTextSegment[] {
  if (!chunk) return [];

  const out: FormattedTextSegment[] = [];
  let cursor = 0;

  while (cursor < chunk.length) {
    const openIdx = chunk.indexOf('`', cursor);
    if (openIdx === -1) {
      out.push(...parseInlineStyled(chunk.slice(cursor), {}, preserveMarkers));
      break;
    }

    // Avoid treating partial unclosed triple backticks as inline single backticks
    if (chunk.slice(openIdx, openIdx + 3) === '```') {
      const nextAfterTriple = openIdx + 3;
      out.push(...parseInlineStyled(chunk.slice(cursor, nextAfterTriple), {}, preserveMarkers));
      cursor = nextAfterTriple;
      continue;
    }

    const nlIdx = chunk.indexOf('\n', openIdx + 1);
    const closeIdx = chunk.indexOf('`', openIdx + 1);
    const validClose =
      closeIdx !== -1 &&
      (nlIdx === -1 || closeIdx < nlIdx) &&
      closeIdx > openIdx + 1 &&
      chunk.slice(openIdx + 1, closeIdx).trim().length > 0;

    if (!validClose) {
      out.push(...parseInlineStyled(chunk.slice(cursor, openIdx + 1), {}, preserveMarkers));
      cursor = openIdx + 1;
      continue;
    }

    if (openIdx > cursor) {
      out.push(...parseInlineStyled(chunk.slice(cursor, openIdx), {}, preserveMarkers));
    }

    const inner = chunk.slice(openIdx + 1, closeIdx);
    if (preserveMarkers) {
      out.push({ text: '`', monospace: true, isMarker: true });
      out.push({ text: inner, monospace: true });
      out.push({ text: '`', monospace: true, isMarker: true });
    } else {
      out.push({ text: inner, monospace: true });
    }

    cursor = closeIdx + 1;
  }

  return out;
}

/**
 * Parses WhatsApp-style inline & block formatting (`*bold*`, `_italic_`,
 * `~strikethrough~`, `` `monospace` ``, ```` ```code block``` ````, and nested styles).
 */
export function parseWhatsAppFormatting(
  input: string | null | undefined,
  options?: ParseWhatsAppFormattingOptions
): FormattedTextSegment[] {
  if (!input) return [];
  const preserveMarkers = Boolean(options?.preserveMarkers);
  const out: FormattedTextSegment[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    const openIdx = input.indexOf('```', cursor);
    if (openIdx === -1) {
      out.push(...parseInlineBackticks(input.slice(cursor), preserveMarkers));
      break;
    }

    const closeIdx = input.indexOf('```', openIdx + 3);
    if (closeIdx === -1 || input.slice(openIdx + 3, closeIdx).trim().length === 0) {
      out.push(...parseInlineBackticks(input.slice(cursor, openIdx + 3), preserveMarkers));
      cursor = openIdx + 3;
      continue;
    }

    if (openIdx > cursor) {
      out.push(...parseInlineBackticks(input.slice(cursor, openIdx), preserveMarkers));
    }

    const inner = input.slice(openIdx + 3, closeIdx);
    if (preserveMarkers) {
      out.push({ text: '```', codeBlock: true, isMarker: true });
      out.push({ text: inner, codeBlock: true });
      out.push({ text: '```', codeBlock: true, isMarker: true });
    } else {
      const cleaned = inner.replace(/^\n+|\n+$/g, '') || inner;
      out.push({ text: cleaned, codeBlock: true });
    }

    cursor = closeIdx + 3;
  }

  return coalesceSegments(out);
}

/**
 * Strips valid WhatsApp formatting delimiters while preserving plain text
 * (for clean inbox conversation previews and template matching).
 */
export function stripWhatsAppFormatting(input: string | null | undefined): string {
  if (!input) return '';
  return parseWhatsAppFormatting(input, { preserveMarkers: false })
    .map((seg) => seg.text)
    .join('');
}
