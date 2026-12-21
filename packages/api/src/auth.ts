import { authStorage, hasPersistentAuthStorage, supabase } from './client';
import type { Profile, UserRole } from './database.types';

export interface UpdateUserProfileInput {
  full_name?: string | null;
  phone_number?: string | null;
  avatar_url?: string | null;
}

export type PhoneOtpChannel = 'sms' | 'whatsapp' | 'call';

export interface PhoneCountryCode {
  iso: string;
  dialCode: string;
  label: string;
  minDigits: number;
  maxDigits: number;
  placeholder: string;
}

export const PHONE_COUNTRY_CODES: readonly PhoneCountryCode[] = [
  { iso: 'IN', dialCode: '+91', label: 'India', minDigits: 10, maxDigits: 10, placeholder: '98765 43210' },
  { iso: 'AE', dialCode: '+971', label: 'UAE', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { iso: 'US', dialCode: '+1', label: 'United States', minDigits: 10, maxDigits: 10, placeholder: '415 555 0199' },
  { iso: 'GB', dialCode: '+44', label: 'United Kingdom', minDigits: 10, maxDigits: 10, placeholder: '7700 900077' },
  { iso: 'SG', dialCode: '+65', label: 'Singapore', minDigits: 8, maxDigits: 8, placeholder: '9123 4567' },
  { iso: 'AU', dialCode: '+61', label: 'Australia', minDigits: 9, maxDigits: 9, placeholder: '412 345 678' },
  { iso: 'DE', dialCode: '+49', label: 'Germany', minDigits: 10, maxDigits: 11, placeholder: '1512 3456789' },
  { iso: 'FR', dialCode: '+33', label: 'France', minDigits: 9, maxDigits: 9, placeholder: '6 12 34 56 78' },
  { iso: 'JP', dialCode: '+81', label: 'Japan', minDigits: 10, maxDigits: 10, placeholder: '90 1234 5678' },
  { iso: 'KR', dialCode: '+82', label: 'South Korea', minDigits: 9, maxDigits: 10, placeholder: '10 1234 5678' },
  { iso: 'CN', dialCode: '+86', label: 'China', minDigits: 11, maxDigits: 11, placeholder: '138 0013 8000' },
  { iso: 'SA', dialCode: '+966', label: 'Saudi Arabia', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { iso: 'QA', dialCode: '+974', label: 'Qatar', minDigits: 8, maxDigits: 8, placeholder: '3312 3456' },
  { iso: 'OM', dialCode: '+968', label: 'Oman', minDigits: 8, maxDigits: 8, placeholder: '9212 3456' },
  { iso: 'KW', dialCode: '+965', label: 'Kuwait', minDigits: 8, maxDigits: 8, placeholder: '5001 2345' },
  { iso: 'BH', dialCode: '+973', label: 'Bahrain', minDigits: 8, maxDigits: 8, placeholder: '3600 1234' },
  { iso: 'MY', dialCode: '+60', label: 'Malaysia', minDigits: 9, maxDigits: 10, placeholder: '12 345 6789' },
  { iso: 'NP', dialCode: '+977', label: 'Nepal', minDigits: 10, maxDigits: 10, placeholder: '984 1234567' },
  { iso: 'BD', dialCode: '+880', label: 'Bangladesh', minDigits: 10, maxDigits: 10, placeholder: '1712 345678' },
  { iso: 'LK', dialCode: '+94', label: 'Sri Lanka', minDigits: 9, maxDigits: 9, placeholder: '71 234 5678' },
  { iso: 'IT', dialCode: '+39', label: 'Italy', minDigits: 9, maxDigits: 10, placeholder: '312 345 6789' },
  { iso: 'ES', dialCode: '+34', label: 'Spain', minDigits: 9, maxDigits: 9, placeholder: '612 34 56 78' },
  { iso: 'NL', dialCode: '+31', label: 'Netherlands', minDigits: 9, maxDigits: 9, placeholder: '6 12345678' },
  { iso: 'CH', dialCode: '+41', label: 'Switzerland', minDigits: 9, maxDigits: 9, placeholder: '78 123 45 67' },
  { iso: 'SE', dialCode: '+46', label: 'Sweden', minDigits: 9, maxDigits: 9, placeholder: '70 123 45 67' },
  { iso: 'NZ', dialCode: '+64', label: 'New Zealand', minDigits: 8, maxDigits: 9, placeholder: '21 123 4567' },
  { iso: 'ID', dialCode: '+62', label: 'Indonesia', minDigits: 9, maxDigits: 12, placeholder: '812 3456 7890' },
  { iso: 'PH', dialCode: '+63', label: 'Philippines', minDigits: 10, maxDigits: 10, placeholder: '917 123 4567' },
  { iso: 'TH', dialCode: '+66', label: 'Thailand', minDigits: 9, maxDigits: 9, placeholder: '81 234 5678' },
  { iso: 'VN', dialCode: '+84', label: 'Vietnam', minDigits: 9, maxDigits: 10, placeholder: '91 234 56 78' },
  { iso: 'ZA', dialCode: '+27', label: 'South Africa', minDigits: 9, maxDigits: 9, placeholder: '82 123 4567' },
  { iso: 'NG', dialCode: '+234', label: 'Nigeria', minDigits: 10, maxDigits: 10, placeholder: '802 123 4567' },
  { iso: 'BR', dialCode: '+55', label: 'Brazil', minDigits: 10, maxDigits: 11, placeholder: '11 91234 5678' },
  { iso: 'MX', dialCode: '+52', label: 'Mexico', minDigits: 10, maxDigits: 10, placeholder: '55 1234 5678' },
  { iso: 'RU', dialCode: '+7', label: 'Russia', minDigits: 10, maxDigits: 10, placeholder: '912 345 6789' },
] as const;

export const normalizePhoneDigits = (raw: string): string =>
  String(raw || '').replace(/\D/g, '');

export const buildE164Phone = (dialCode: string, localDigits: string): string => {
  const cleanDial = dialCode.startsWith('+') ? dialCode : `+${dialCode.replace(/\D/g, '')}`;
  const cleanDigits = normalizePhoneDigits(localDigits).replace(/^0+/, '');
  return `${cleanDial}${cleanDigits}`;
};

export const formatPhoneInputDisplay = (dialCode: string, rawDigits: string): string => {
  const digits = normalizePhoneDigits(rawDigits);
  if (dialCode === '+91') {
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)} ${digits.slice(5, 10)}`;
  }
  if (dialCode === '+1' || dialCode === '+44') {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
  }
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)} ${digits.slice(4)}`;
};

export const maskPhoneForDisplay = (dialCode: string, rawDigits: string): string => {
  const digits = normalizePhoneDigits(rawDigits);
  if (digits.length <= 4) return `${dialCode} ${digits}`;
  const tail = digits.slice(-4);
  return `${dialCode} ••••• ${tail}`;
};

export interface ParsedPhoneInput {
  country: PhoneCountryCode;
  localDigits: string;
  didSwitchCountry: boolean;
  hasDetectedDialCode: boolean;
}

const DIAL_CODE_CANDIDATES = [...PHONE_COUNTRY_CODES]
  .map((country) => ({
    country,
    dialDigits: normalizePhoneDigits(country.dialCode),
  }))
  .sort((a, b) => b.dialDigits.length - a.dialDigits.length);

/**
 * Looks up an exact matching country by typed dial digits (e.g. `'91'` -> India).
 */
export const findCountryByDialDigits = (dialDigits: string): PhoneCountryCode | null => {
  const clean = normalizePhoneDigits(dialDigits);
  if (!clean) return null;
  const hit = DIAL_CODE_CANDIDATES.find((c) => c.dialDigits === clean);
  return hit ? hit.country : null;
};

/**
 * True if any supported country dial code begins with the currently typed digits
 * (prevents premature "Invalid country code" errors while typing `"9"` -> `"91"`).
 */
export const hasDialCodePrefixMatch = (dialDigits: string): boolean => {
  const clean = normalizePhoneDigits(dialDigits);
  if (!clean) return false;
  return DIAL_CODE_CANDIDATES.some((c) => c.dialDigits.startsWith(clean));
};

/**
 * True when an exact country matches AND no longer supported dial code starts with `dialDigits`.
 */
export const isUnambiguousDialCode = (dialDigits: string): boolean => {
  const clean = normalizePhoneDigits(dialDigits);
  if (!clean) return false;
  const exact = findCountryByDialDigits(clean);
  if (!exact) return false;
  return !DIAL_CODE_CANDIDATES.some(
    (c) => c.dialDigits.length > clean.length && c.dialDigits.startsWith(clean)
  );
};

function parseDetectedPhoneInputInternal(
  rawInput: string,
  currentCountry: PhoneCountryCode | null,
  depth: number
): ParsedPhoneInput {
  const activeCountry = currentCountry ?? PHONE_COUNTRY_CODES[0];
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return {
      country: activeCountry,
      localDigits: '',
      didSwitchCountry: false,
      hasDetectedDialCode: false,
    };
  }

  const hasPlusPrefix = trimmed.startsWith('+');
  const digits = normalizePhoneDigits(trimmed);
  if (!digits) {
    return {
      country: activeCountry,
      localDigits: '',
      didSwitchCountry: false,
      hasDetectedDialCode: false,
    };
  }

  // 1. Explicit international `+` or `00` prefix: match against supported dial codes
  if (hasPlusPrefix || digits.startsWith('00')) {
    const intlDigits = hasPlusPrefix ? digits : digits.slice(2);
    for (const candidate of DIAL_CODE_CANDIDATES) {
      if (!intlDigits.startsWith(candidate.dialDigits)) continue;
      const remainder = intlDigits.slice(candidate.dialDigits.length).replace(/^0+/, '');

      // Handle double-prefixed autofill artifacts like `+44 917004574629` where remainder
      // still exceeds target country's maxDigits and contains a valid prefixed national number
      if (remainder.length > candidate.country.maxDigits && depth < 2) {
        const nested = parseDetectedPhoneInputInternal(remainder, candidate.country, depth + 1);
        if (nested.hasDetectedDialCode) {
          return {
            country: nested.country,
            localDigits: nested.localDigits,
            didSwitchCountry: currentCountry
              ? nested.country.iso !== currentCountry.iso
              : true,
            hasDetectedDialCode: true,
          };
        }
        return {
          country: candidate.country,
          localDigits: remainder.slice(-candidate.country.maxDigits),
          didSwitchCountry: currentCountry
            ? candidate.country.iso !== currentCountry.iso
            : true,
          hasDetectedDialCode: true,
        };
      }

      if (
        hasPlusPrefix ||
        (remainder.length >= candidate.country.minDigits &&
          remainder.length <= candidate.country.maxDigits)
      ) {
        return {
          country: candidate.country,
          localDigits: remainder.slice(0, candidate.country.maxDigits),
          didSwitchCountry: currentCountry
            ? candidate.country.iso !== currentCountry.iso
            : true,
          hasDetectedDialCode: true,
        };
      }
    }

    const fallbackSlice = intlDigits.replace(/^0+/, '');
    return {
      country: activeCountry,
      localDigits:
        fallbackSlice.length > activeCountry.maxDigits
          ? fallbackSlice.slice(-activeCountry.maxDigits)
          : fallbackSlice,
      didSwitchCountry: false,
      hasDetectedDialCode: false,
    };
  }

  // Normalize optional leading trunk `0` before unprefixed length matching (e.g. `0917004574629`)
  const digitsNoLeadingZero = digits.replace(/^0+/, '');

  // 2. Unprefixed number starting with the active country's dial digits
  //    (only strip when total length exceeds local maxDigits, e.g. `917004574629` for +91).
  const activeDialDigits = normalizePhoneDigits(activeCountry.dialCode);
  if (
    digitsNoLeadingZero.startsWith(activeDialDigits) &&
    digitsNoLeadingZero.length > activeCountry.maxDigits
  ) {
    const remainder = digitsNoLeadingZero.slice(activeDialDigits.length).replace(/^0+/, '');
    if (remainder.length > 0 && remainder.length <= activeCountry.maxDigits) {
      return {
        country: activeCountry,
        localDigits: remainder,
        didSwitchCountry: currentCountry ? false : true,
        hasDetectedDialCode: true,
      };
    }
    if (remainder.length > activeCountry.maxDigits && depth < 2) {
      const nested = parseDetectedPhoneInputInternal(remainder, activeCountry, depth + 1);
      if (nested.hasDetectedDialCode) {
        return {
          country: nested.country,
          localDigits: nested.localDigits,
          didSwitchCountry: currentCountry
            ? nested.country.iso !== currentCountry.iso
            : true,
          hasDetectedDialCode: true,
        };
      }
    }
  }

  // 3. Unprefixed full international number for any supported country
  if (digitsNoLeadingZero.length > activeCountry.maxDigits) {
    for (const candidate of DIAL_CODE_CANDIDATES) {
      if (!digitsNoLeadingZero.startsWith(candidate.dialDigits)) continue;
      const remainder = digitsNoLeadingZero.slice(candidate.dialDigits.length).replace(/^0+/, '');
      if (
        remainder.length >= candidate.country.minDigits &&
        remainder.length <= candidate.country.maxDigits
      ) {
        return {
          country: candidate.country,
          localDigits: remainder,
          didSwitchCountry: currentCountry
            ? candidate.country.iso !== currentCountry.iso
            : true,
          hasDetectedDialCode: true,
        };
      }
      if (remainder.length > candidate.country.maxDigits && depth < 2) {
        const nested = parseDetectedPhoneInputInternal(remainder, candidate.country, depth + 1);
        if (nested.hasDetectedDialCode) {
          return {
            country: nested.country,
            localDigits: nested.localDigits,
            didSwitchCountry: currentCountry
              ? nested.country.iso !== currentCountry.iso
              : true,
            hasDetectedDialCode: true,
          };
        }
      }
    }
  }

  // 4. Local national number or fallback tail-slice for unparsed overlong pastes
  const localDigits =
    digitsNoLeadingZero.length > activeCountry.maxDigits
      ? digitsNoLeadingZero.slice(-activeCountry.maxDigits)
      : digitsNoLeadingZero;

  return {
    country: activeCountry,
    localDigits,
    didSwitchCountry: false,
    hasDetectedDialCode: false,
  };
}

/**
 * Parses a typed, pasted, or autofill-suggested phone number into a matching country + clean local digits.
 * Handles E.164 (`+91 70045 74629`), 12-digit (`917004574629`), and nested artifacts (`+44 917004574629`).
 */
export const parseDetectedPhoneInput = (
  rawInput: string,
  currentCountry: PhoneCountryCode | null = PHONE_COUNTRY_CODES[0]
): ParsedPhoneInput => parseDetectedPhoneInputInternal(rawInput, currentCountry, 0);

export type PhoneAuthErrorCode =
  | 'invalid_phone'
  | 'phone_exists'
  | 'invalid_otp'
  | 'otp_expired'
  | 'rate_limited'
  | 'provider_not_configured'
  | 'whatsapp_provider_unsupported'
  | 'whatsapp_test_recipient_blocked'
  | 'whatsapp_auth_failed'
  | 'whatsapp_template_error'
  | 'whatsapp_send_failed'
  | 'voice_provider_unsupported'
  | 'sms_send_failed'
  | 'signup_disabled'
  | 'network_error'
  | 'unknown_error';

function extractAuthErrorDetails(error: unknown): {
  code: string;
  message: string;
  status: number | undefined;
  name: string;
} {
  if (!error) {
    return { code: '', message: '', status: undefined, name: '' };
  }
  if (typeof error === 'string') {
    return { code: '', message: error, status: undefined, name: '' };
  }
  if (typeof error === 'object') {
    const errObj = error as Record<string, unknown>;
    const nestedError =
      errObj.error && typeof errObj.error === 'object'
        ? (errObj.error as Record<string, unknown>)
        : undefined;
    const code = String(errObj.code ?? nestedError?.code ?? '').trim();
    const message = String(
      errObj.message ??
        errObj.msg ??
        errObj.error_description ??
        nestedError?.message ??
        ''
    ).trim();
    const rawStatus = errObj.status ?? errObj.statusCode ?? nestedError?.http_code;
    const status = typeof rawStatus === 'number' ? rawStatus : undefined;
    const name = String(errObj.name ?? '').trim();
    return { code, message, status, name };
  }
  return { code: '', message: String(error), status: undefined, name: '' };
}

/**
 * Maps Supabase GoTrue / Send SMS Hook / network errors onto stable `PhoneAuthErrorCode`
 * values so UI layers can display localized guidance and fallback hints.
 */
export const classifyPhoneAuthError = (
  error: unknown,
  channel: PhoneOtpChannel = 'sms'
): PhoneAuthErrorCode => {
  const { code, message, status, name } = extractAuthErrorDetails(error);
  const normalizedCode = code.toLowerCase();
  const normalizedMsg = message.toLowerCase();

  // Unsupported or unconfigured phone / WhatsApp provider
  if (
    normalizedCode === 'phone_provider_disabled' ||
    normalizedCode === 'provider_not_configured' ||
    normalizedCode === 'sms_provider_unconfigured' ||
    normalizedCode === 'msg91_not_configured' ||
    normalizedCode === 'startmessaging_not_configured' ||
    normalizedCode === 'hook_secret_missing' ||
    normalizedCode === 'whatsapp_provider_unconfigured' ||
    normalizedCode === 'whatsapp_provider_unsupported' ||
    normalizedCode === 'voice_provider_unconfigured' ||
    normalizedCode === 'voice_provider_unsupported' ||
    normalizedMsg.includes('unsupported phone provider') ||
    normalizedMsg.includes('send_sms_hook_secret') ||
    (normalizedMsg.includes('phone provider') &&
      (normalizedMsg.includes('disabled') ||
        normalizedMsg.includes('not configured') ||
        normalizedMsg.includes('not enabled') ||
        normalizedMsg.includes('unsupported'))) ||
    (normalizedMsg.includes('otp provider') && normalizedMsg.includes('not configured'))
  ) {
    if (
      channel === 'call' ||
      normalizedCode === 'voice_provider_unconfigured' ||
      normalizedCode === 'voice_provider_unsupported' ||
      normalizedMsg.includes('voice')
    ) {
      return 'voice_provider_unsupported';
    }
    if (
      channel === 'whatsapp' ||
      normalizedCode === 'whatsapp_provider_unconfigured' ||
      normalizedCode === 'whatsapp_provider_unsupported' ||
      normalizedMsg.includes('whatsapp')
    ) {
      return 'whatsapp_provider_unsupported';
    }
    return 'provider_not_configured';
  }

  if (
    normalizedMsg.includes('voice') &&
    (normalizedMsg.includes('unsupported') ||
      normalizedMsg.includes('not configured') ||
      normalizedMsg.includes('disabled') ||
      normalizedMsg.includes('not enabled'))
  ) {
    return 'voice_provider_unsupported';
  }

  if (
    normalizedMsg.includes('whatsapp') &&
    (normalizedMsg.includes('unsupported') ||
      normalizedMsg.includes('not configured') ||
      normalizedMsg.includes('disabled') ||
      normalizedMsg.includes('not enabled'))
  ) {
    return 'whatsapp_provider_unsupported';
  }

  // Rate limits
  if (
    status === 429 ||
    normalizedCode === 'over_sms_send_rate_limit' ||
    normalizedCode === 'over_request_rate_limit' ||
    normalizedMsg.includes('rate limit') ||
    normalizedMsg.includes('too many requests') ||
    normalizedMsg.includes('can only request this after') ||
    normalizedMsg.includes('max_frequency')
  ) {
    return 'rate_limited';
  }

  // Signup disabled
  if (
    normalizedCode === 'signup_disabled' ||
    normalizedCode === 'phone_signup_disabled' ||
    normalizedMsg.includes('signups not allowed') ||
    normalizedMsg.includes('signup is disabled') ||
    normalizedMsg.includes('signups are disabled')
  ) {
    return 'signup_disabled';
  }

  // OTP invalid / expired
  if (
    normalizedCode === 'otp_expired' ||
    (normalizedMsg.includes('expired') && !normalizedMsg.includes('or is invalid'))
  ) {
    return 'otp_expired';
  }

  if (
    normalizedCode === 'invalid_otp' ||
    normalizedMsg.includes('token has expired or is invalid') ||
    normalizedMsg.includes('invalid otp') ||
    normalizedMsg.includes('invalid token') ||
    normalizedMsg.includes('invalid verification code') ||
    (normalizedMsg.includes('otp') &&
      (normalizedMsg.includes('invalid') ||
        normalizedMsg.includes('incorrect') ||
        normalizedMsg.includes('wrong')))
  ) {
    return 'invalid_otp';
  }

  // Invalid phone number
  if (
    normalizedCode === 'invalid_phone' ||
    normalizedMsg.includes('invalid phone') ||
    normalizedMsg.includes('unable to validate phone') ||
    (normalizedMsg.includes('phone') &&
      (normalizedMsg.includes('invalid') ||
        normalizedMsg.includes('e.164') ||
        normalizedMsg.includes('e164') ||
        normalizedMsg.includes('format')))
  ) {
    return 'invalid_phone';
  }

  // Phone already linked to another account
  if (
    normalizedCode === 'phone_exists' ||
    normalizedMsg.includes('already been registered') ||
    normalizedMsg.includes('already registered') ||
    normalizedMsg.includes('already exists') ||
    (normalizedMsg.includes('phone') && normalizedMsg.includes('already'))
  ) {
    return 'phone_exists';
  }

  // Meta WhatsApp Cloud API specific errors
  if (
    normalizedCode === 'whatsapp_test_recipient_blocked' ||
    normalizedMsg.includes('131030') ||
    normalizedMsg.includes('allowed test list')
  ) {
    return 'whatsapp_test_recipient_blocked';
  }

  if (normalizedCode === 'whatsapp_auth_failed') {
    return 'whatsapp_auth_failed';
  }

  if (normalizedCode === 'whatsapp_template_error') {
    return 'whatsapp_template_error';
  }

  if (
    normalizedCode === 'whatsapp_send_failed' ||
    normalizedMsg.includes('meta whatsapp')
  ) {
    return 'whatsapp_send_failed';
  }

  // Upstream SMS / Hook dispatch failure
  if (
    normalizedCode === 'sms_send_failed' ||
    normalizedCode === 'msg91_send_failed' ||
    normalizedCode === 'msg91_auth_failed' ||
    normalizedCode === 'startmessaging_send_failed' ||
    normalizedCode === 'startmessaging_auth_failed' ||
    normalizedCode === 'hook_timeout' ||
    normalizedCode === 'hook_payload_invalid_content_type' ||
    normalizedMsg.includes('error sending') ||
    normalizedMsg.includes('failed to send') ||
    normalizedMsg.includes('startmessaging') ||
    normalizedMsg.includes('twilio') ||
    normalizedMsg.includes('msg91') ||
    normalizedMsg.includes('fast2sms') ||
    normalizedMsg.includes('send_sms')
  ) {
    return 'sms_send_failed';
  }

  // Network / connectivity errors
  if (
    name === 'AuthRetryableFetchError' ||
    status === 0 ||
    normalizedMsg.includes('network request failed') ||
    normalizedMsg.includes('failed to fetch') ||
    normalizedMsg.includes('network error') ||
    normalizedMsg.includes('fetch failed') ||
    normalizedMsg.includes('timed out') ||
    normalizedMsg.includes('timeout') ||
    normalizedMsg.includes('econnrefused') ||
    normalizedMsg.includes('offline')
  ) {
    return 'network_error';
  }

  return 'unknown_error';
};

/**
 * Sends a 6-digit OTP via SMS, WhatsApp, or Voice Call (`otp_channel` hook hint) using Supabase Phone Auth.
 */
export const signInWithPhoneOtp = async (
  phoneE164: string,
  channel: PhoneOtpChannel = 'sms'
) => {
  const supabaseChannel: 'sms' | 'whatsapp' = channel === 'whatsapp' ? 'whatsapp' : 'sms';
  return await supabase.auth.signInWithOtp({
    phone: phoneE164,
    options: {
      channel: supabaseChannel,
      shouldCreateUser: true,
      data: {
        otp_channel: channel,
      },
    },
  });
};

/**
 * Verifies a 6-digit SMS or WhatsApp OTP code and creates/restores the Supabase session.
 */
export const verifyPhoneOtp = async (phoneE164: string, token: string) => {
  return await supabase.auth.verifyOtp({
    phone: phoneE164,
    token: normalizePhoneDigits(token),
    type: 'sms',
  });
};

/**
 * Initiates or resends a phone-change OTP for the currently signed-in user.
 * Passes `otp_channel` in user metadata so the `send-sms-otp` hook can route
 * SMS, WhatsApp, or Voice Call verification codes to `user.new_phone`.
 */
export const requestPhoneChangeOtp = async (
  phoneE164: string,
  channel: PhoneOtpChannel = 'sms'
) => {
  return await supabase.auth.updateUser({
    phone: phoneE164,
    data: {
      otp_channel: channel,
    },
  });
};

/**
 * Verifies a 6-digit `phone_change` OTP code for the currently signed-in user.
 */
export const verifyPhoneChangeOtp = async (phoneE164: string, token: string) => {
  return await supabase.auth.verifyOtp({
    phone: phoneE164,
    token: normalizePhoneDigits(token),
    type: 'phone_change',
  });
};

export interface WhatsappReverseChallenge {
  challengeId: string;
  pollSecret: string;
  verificationCode: string;
  whatsappUrl: string;
  businessPhone: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface WhatsappReversePollResult {
  status: 'pending' | 'verified' | 'consumed' | 'mismatch' | 'expired';
  mode?: 'signin' | 'phone_change';
  verifiedPhone?: string | null;
  isNewUser?: boolean;
  user?: any;
  session?: { access_token: string; refresh_token: string } | null;
}

export const INTERNAL_PHONE_BRIDGE_EMAIL_DOMAIN = 'phone.abodeme.internal';

/**
 * Returns true if an auth email is an internal phone-bridge identifier created for
 * passwordless/WhatsApp sign-in on phone-only accounts.
 */
export const isInternalPhoneBridgeEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${INTERNAL_PHONE_BRIDGE_EMAIL_DOMAIN}`);
};

async function parseEdgeFunctionError(error: any, fallbackMessage: string): Promise<Error> {
  if (error?.context && typeof error.context.json === 'function') {
    try {
      const payload = await error.context.json();
      const code = payload?.error || payload?.message;
      if (typeof code === 'string' && code.trim()) {
        return new Error(code.trim());
      }
    } catch {
      // Ignore response parse error
    }
  }
  const msg = typeof error?.message === 'string' && error.message.trim() ? error.message.trim() : fallbackMessage;
  return new Error(msg);
}

/**
 * Starts a reverse WhatsApp verification challenge: returns a pre-filled `wa.me` link
 * and a polling secret for verifying ownership via inbound WhatsApp webhook.
 */
export const startWhatsappVerification = async (params?: {
  mode?: 'signin' | 'phone_change';
  expectedPhoneE164?: string | null;
}): Promise<WhatsappReverseChallenge> => {
  const { data, error } = await supabase.functions.invoke('whatsapp-auth', {
    body: {
      action: 'start',
      mode: params?.mode ?? 'signin',
      expectedPhoneE164: params?.expectedPhoneE164 ?? null,
    },
  });

  if (error) {
    throw await parseEdgeFunctionError(error, 'whatsapp_challenge_start_failed');
  }

  if (!data?.challengeId || !data?.whatsappUrl) {
    throw new Error('whatsapp_challenge_invalid_response');
  }

  return data as WhatsappReverseChallenge;
};

/**
 * Polls a reverse WhatsApp verification challenge. When verified for `signin`,
 * automatically applies the minted Supabase session (`supabase.auth.setSession`).
 */
export const pollWhatsappVerification = async (params: {
  challengeId: string;
  pollSecret: string;
}): Promise<WhatsappReversePollResult> => {
  const { data, error } = await supabase.functions.invoke('whatsapp-auth', {
    body: {
      action: 'complete',
      challengeId: params.challengeId,
      pollSecret: params.pollSecret,
    },
  });

  if (error) {
    throw await parseEdgeFunctionError(error, 'whatsapp_challenge_poll_failed');
  }

  const result = data as WhatsappReversePollResult;
  if (
    result.status === 'verified' &&
    result.session?.access_token &&
    result.session?.refresh_token
  ) {
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token,
    });
    if (sessionError) {
      throw sessionError;
    }
  }

  return result;
};

/**
 * Shared polling controller for Reverse WhatsApp Verification across React Native
 * (`AppState` resume) and Web (`visibilitychange` resume). Stops automatically once
 * the challenge reaches a terminal state (`verified`, `mismatch`, `expired`, `consumed`).
 */
export const createWhatsappVerificationPoller = (options: {
  challengeId: string;
  pollSecret: string;
  intervalMs?: number;
  onResult: (result: WhatsappReversePollResult) => void;
  onError?: (error: unknown) => void;
}) => {
  let stopped = false;
  let inFlight = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stop = () => {
    stopped = true;
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const checkNow = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const result = await pollWhatsappVerification({
        challengeId: options.challengeId,
        pollSecret: options.pollSecret,
      });
      if (stopped) return;
      if (result.status !== 'pending') {
        stop();
      }
      options.onResult(result);
    } catch (err) {
      if (!stopped && options.onError) {
        options.onError(err);
      }
    } finally {
      inFlight = false;
    }
  };

  timer = setInterval(() => {
    void checkNow();
  }, options.intervalMs ?? 2000);

  return { checkNow, stop };
};

/**
 * Splits an existing E.164 phone string (with or without leading `+`) into the
 * closest matching country + clean local digits.
 */
export const parseE164ToCountryAndLocal = (
  phoneE164?: string | null,
  fallbackCountry: PhoneCountryCode = PHONE_COUNTRY_CODES[0]
): { country: PhoneCountryCode; localDigits: string } => {
  const trimmed = String(phoneE164 || '').trim();
  if (!trimmed) {
    return { country: fallbackCountry, localDigits: '' };
  }

  const digits = normalizePhoneDigits(trimmed);
  const hasExplicitIntl = trimmed.startsWith('+') || digits.startsWith('00');
  const candidateInput = hasExplicitIntl ? trimmed : digits ? `+${digits}` : trimmed;
  const parsed = parseDetectedPhoneInput(candidateInput, fallbackCountry);

  if (
    !hasExplicitIntl &&
    parsed.hasDetectedDialCode &&
    (parsed.localDigits.length < parsed.country.minDigits ||
      parsed.localDigits.length > parsed.country.maxDigits)
  ) {
    const fallbackParsed = parseDetectedPhoneInput(trimmed, fallbackCountry);
    return {
      country: fallbackParsed.country,
      localDigits: fallbackParsed.localDigits,
    };
  }

  return {
    country: parsed.country,
    localDigits: parsed.localDigits,
  };
};

let authOnboardingPending = false;

/**
 * Holds automatic auth-gate redirect while a newly verified OTP user finishes
 * the post-OTP first-time profile name step.
 */
export const setAuthOnboardingPending = (pending: boolean): void => {
  authOnboardingPending = pending;
};

export const isAuthOnboardingPending = (): boolean => authOnboardingPending;

const DEV_UI_TEST_BYPASS_STORAGE_KEY = 'agy_dev_ui_test_bypass_v1';
let devUiTestBypass: boolean | null = null;

function readPersistedDevUiTestBypass(): boolean | null {
  if (!hasPersistentAuthStorage()) {
    return null;
  }
  try {
    const raw = authStorage.getItem(DEV_UI_TEST_BYPASS_STORAGE_KEY);
    if (raw === null) return false;
    if (typeof raw === 'string') {
      return raw === '1' || raw === 'true';
    }
  } catch {
    // Ignore storage read failures
  }
  return null;
}

export const resetDevUiTestBypassCache = (): void => {
  devUiTestBypass = null;
};

/**
 * Re-reads persisted dev bypass state from storage asynchronously after
 * native fallback storage hydration finishes.
 */
export const hydrateDevUiTestBypassAsync = async (): Promise<boolean> => {
  if (!hasPersistentAuthStorage()) {
    return false;
  }
  try {
    const raw = await Promise.resolve(authStorage.getItem(DEV_UI_TEST_BYPASS_STORAGE_KEY));
    const active = raw === '1' || raw === 'true';
    devUiTestBypass = active;
    return active;
  } catch {
    return devUiTestBypass ?? false;
  }
};

/**
 * Allows local UI testing across OTP/Name/Tabs in `__DEV__` builds when
 * Supabase Phone Auth SMS providers are not configured yet on the server.
 * Persists across app restarts until explicitly cleared on sign-out.
 */
export const setDevUiTestBypass = (enabled: boolean): void => {
  const next = Boolean(enabled);
  devUiTestBypass = next;
  try {
    if (next) {
      authStorage.setItem(DEV_UI_TEST_BYPASS_STORAGE_KEY, '1');
    } else {
      authStorage.removeItem(DEV_UI_TEST_BYPASS_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write failures
  }
};

export const isDevUiTestBypassActive = (): boolean => {
  if (devUiTestBypass !== null) {
    return devUiTestBypass;
  }
  const persisted = readPersistedDevUiTestBypass();
  if (persisted !== null) {
    devUiTestBypass = persisted;
    return persisted;
  }
  return false;
};

export const signInWithEmail = async (email: string, password?: string) => {
  return await supabase.auth.signInWithPassword({ email, password: password || '' });
};

export const signUpWithEmail = async (email: string, password?: string) => {
  return await supabase.auth.signUp({ email, password: password || '' });
};

export const signOut = async () => {
  setDevUiTestBypass(false);
  return await supabase.auth.signOut();
};

export const getSession = async () => {
  return await supabase.auth.getSession();
};

/**
 * Fetches a user's public profile record from `public.profiles`.
 */
export const getUserProfile = async (userId: string): Promise<Profile | null> => {
  if (!userId) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error(`Error fetching profile (${userId}):`, error);
      return null;
    }
    return (data as Profile) || null;
  } catch (err) {
    console.error(`Unexpected error fetching profile (${userId}):`, err);
    return null;
  }
};

/**
 * Updates editable identity fields on `public.profiles` and best-effort syncs auth user metadata.
 */
export const updateUserProfile = async (
  userId: string,
  updates: UpdateUserProfileInput
): Promise<{ success: boolean; data?: Profile | null; error?: any }> => {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  try {
    const payload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    const authMeta: Record<string, any> = {};

    if (updates.full_name !== undefined) {
      const normalizedName = updates.full_name === null ? null : updates.full_name.trim() || null;
      payload.full_name = normalizedName;
      authMeta.full_name = normalizedName;
    }
    if (updates.phone_number !== undefined) {
      payload.phone_number =
        updates.phone_number === null ? null : updates.phone_number.trim() || null;
    }
    if (updates.avatar_url !== undefined) {
      payload.avatar_url = updates.avatar_url;
      authMeta.avatar_url = updates.avatar_url;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('*')
      .maybeSingle();

    if (error) {
      console.error(`Error updating profile (${userId}):`, error);
      return { success: false, error };
    }

    let resolvedProfile = (data as Profile | null) || null;

    if (!resolvedProfile) {
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .insert({ id: userId, ...payload })
        .select('*')
        .maybeSingle();

      if (insertError) {
        console.error(`Error inserting missing profile (${userId}):`, insertError);
        return { success: false, error: insertError };
      }

      if (!inserted) {
        return {
          success: false,
          error: {
            code: 'profile_not_found',
            message: 'Profile record could not be created or updated.',
          },
        };
      }

      resolvedProfile = inserted as Profile;
    }

    if (Object.keys(authMeta).length > 0) {
      try {
        await supabase.auth.updateUser({ data: authMeta });
      } catch {
        // Non-fatal: public.profiles already holds the canonical record
      }
    }

    return { success: true, data: resolvedProfile };
  } catch (err) {
    console.error(`Unexpected error updating profile (${userId}):`, err);
    return { success: false, error: err };
  }
};

/**
 * Sends a password reset email via Supabase Auth.
 */
export const requestPasswordReset = async (
  email: string
): Promise<{ success: boolean; error?: any }> => {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return { success: false, error: 'A valid email address is required.' };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
    if (error) {
      return { success: false, error };
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err };
  }
};

export const getAllProfiles = async () => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching profiles:', error);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error('Unexpected error fetching profiles:', err);
    return [];
  }
};

export const updateUserRole = async (userId: string, newRole: UserRole) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error(`Error updating role for user (${userId}):`, error);
      return { success: false, error };
    }
    return { success: true, data };
  } catch (err) {
    console.error(`Unexpected error updating role for user (${userId}):`, err);
    return { success: false, error: err };
  }
};
