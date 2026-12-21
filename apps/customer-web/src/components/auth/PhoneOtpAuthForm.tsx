"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  PHONE_COUNTRY_CODES,
  buildE164Phone,
  createWhatsappVerificationPoller,
  getAuthCopy,
  getLocalizedPhoneAuthError,
  getUserProfile,
  normalizePhoneDigits,
  signInWithPhoneOtp,
  startWhatsappVerification,
  updateUserProfile,
  verifyPhoneOtp,
  type PhoneCountryCode,
  type PhoneOtpChannel,
  type WhatsappReverseChallenge,
} from "@repo/api";

interface PhoneOtpAuthFormProps {
  mode?: "login" | "signup";
}

type Step = "phone" | "otp" | "name";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SEC = 30;

export function PhoneOtpAuthForm({ mode = "login" }: PhoneOtpAuthFormProps) {
  const router = useRouter();

  const [step, setStep] = useState<Step>("phone");
  const [selectedIso, setSelectedIso] = useState<string>(PHONE_COUNTRY_CODES[0].iso);
  const [phoneDigits, setPhoneDigits] = useState("");
  const [channel, setChannel] = useState<Extract<PhoneOtpChannel, "sms" | "whatsapp">>("sms");
  const [otpCode, setOtpCode] = useState("");
  const [fullName, setFullName] = useState("");

  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [verifiedE164, setVerifiedE164] = useState("");

  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [waChallenge, setWaChallenge] = useState<WhatsappReverseChallenge | null>(null);
  const [waQrDataUrl, setWaQrDataUrl] = useState<string | null>(null);
  const [smsDispatchNonce, setSmsDispatchNonce] = useState(0);
  const lastAutoSubmittedOtpRef = useRef("");

  const authCopy = useMemo(() => getAuthCopy("en"), []);

  const selectedCountry: PhoneCountryCode = useMemo(
    () => PHONE_COUNTRY_CODES.find((c) => c.iso === selectedIso) ?? PHONE_COUNTRY_CODES[0],
    [selectedIso]
  );

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendSeconds]);

  const cleanDigits = normalizePhoneDigits(phoneDigits);
  const isPhoneValid =
    cleanDigits.length >= selectedCountry.minDigits &&
    cleanDigits.length <= selectedCountry.maxDigits;

  const completeAuthenticatedUser = useCallback(
    async (authUser: { id: string; user_metadata?: Record<string, any> }, e164: string) => {
      const profile = await getUserProfile(authUser.id);
      const existingName =
        profile?.full_name?.trim() ||
        (typeof authUser.user_metadata?.full_name === "string"
          ? authUser.user_metadata.full_name.trim()
          : "");

      if (existingName) {
        if (!profile?.phone_number) {
          void updateUserProfile(authUser.id, { phone_number: e164 });
        }
        router.push("/");
        router.refresh();
        return;
      }

      setVerifiedUserId(authUser.id);
      setVerifiedE164(e164);
      setStep("name");
    },
    [router]
  );

  useEffect(() => {
    if (step !== "otp" || channel !== "whatsapp" || !waChallenge) {
      return;
    }

    const expectedE164 = buildE164Phone(selectedCountry.dialCode, cleanDigits);
    const poller = createWhatsappVerificationPoller({
      challengeId: waChallenge.challengeId,
      pollSecret: waChallenge.pollSecret,
      onResult: (res) => {
        if (res.status === "verified" && res.user) {
          setVerifying(true);
          void completeAuthenticatedUser(res.user, res.verifiedPhone || expectedE164).finally(() => {
            setVerifying(false);
          });
          return;
        }
        if (res.status === "mismatch") {
          setError(authCopy.whatsappReverse.mismatchError);
          setWaChallenge(null);
          return;
        }
        if (res.status === "expired") {
          setError(authCopy.whatsappReverse.expiredError);
          setWaChallenge(null);
        }
      },
      onError: (err) => {
        setError(getLocalizedPhoneAuthError(err, "whatsapp", "en").message);
      },
    });

    const onResume = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        void poller.checkNow();
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onResume);
    }
    if (typeof window !== "undefined") {
      window.addEventListener("focus", onResume);
    }

    return () => {
      poller.stop();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onResume);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", onResume);
      }
    };
  }, [step, channel, waChallenge, selectedCountry.dialCode, cleanDigits, completeAuthenticatedUser, authCopy]);

  const dispatchOtp = async (targetChannel: "sms" | "whatsapp") => {
    if (!isPhoneValid) {
      setError(
        `Please enter a valid ${selectedCountry.minDigits}-digit mobile number for ${selectedCountry.label}.`
      );
      return;
    }

    setSending(true);
    setError(null);
    const e164 = buildE164Phone(selectedCountry.dialCode, cleanDigits);

    try {
      if (targetChannel === "whatsapp") {
        const challenge = await startWhatsappVerification({
          mode: "signin",
          expectedPhoneE164: e164,
        });
        let qrUrl: string | null = null;
        try {
          qrUrl = await QRCode.toDataURL(challenge.whatsappUrl, { width: 176, margin: 1 });
        } catch {
          qrUrl = null;
        }
        setWaChallenge(challenge);
        setWaQrDataUrl(qrUrl);
        setChannel("whatsapp");
        setOtpCode("");
        setResendSeconds(RESEND_COOLDOWN_SEC);
        setStep("otp");
      } else {
        const { error: otpErr } = await signInWithPhoneOtp(e164, "sms");
        if (otpErr) throw otpErr;
        setWaChallenge(null);
        setWaQrDataUrl(null);
        setChannel("sms");
        setOtpCode("");
        lastAutoSubmittedOtpRef.current = "";
        setResendSeconds(RESEND_COOLDOWN_SEC);
        setSmsDispatchNonce((n) => n + 1);
        setStep("otp");
      }
    } catch (err: unknown) {
      setError(getLocalizedPhoneAuthError(err, targetChannel, "en").message);
    } finally {
      setSending(false);
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await dispatchOtp(channel);
  };

  const verifySubmittedOtp = useCallback(
    async (rawCode: string) => {
      const token = normalizePhoneDigits(rawCode);
      if (token.length !== OTP_LENGTH) {
        setError("Please enter the 6-digit verification code.");
        return;
      }

      setVerifying(true);
      setError(null);
      const e164 = buildE164Phone(selectedCountry.dialCode, cleanDigits);

      try {
        const { data, error: verifyErr } = await verifyPhoneOtp(e164, token);
        if (verifyErr || !data?.user) {
          throw verifyErr || new Error("Invalid or expired verification code.");
        }

        await completeAuthenticatedUser(data.user, e164);
      } catch (err: unknown) {
        lastAutoSubmittedOtpRef.current = "";
        setError(getLocalizedPhoneAuthError(err, channel, "en").message);
      } finally {
        setVerifying(false);
      }
    },
    [selectedCountry.dialCode, cleanDigits, completeAuthenticatedUser, channel]
  );

  const verifySubmittedOtpRef = useRef(verifySubmittedOtp);
  verifySubmittedOtpRef.current = verifySubmittedOtp;

  useEffect(() => {
    if (step !== "otp" || channel !== "sms") {
      return;
    }
    if (
      typeof window === "undefined" ||
      !("OTPCredential" in window) ||
      !navigator.credentials?.get
    ) {
      return;
    }

    const controller = new AbortController();
    void (
      navigator.credentials.get({
        otp: { transport: ["sms"] },
        signal: controller.signal,
      } as CredentialRequestOptions)
    )
      .then((credential) => {
        const rawCode = (credential as { code?: unknown } | null)?.code;
        if (typeof rawCode !== "string") return;
        const digits = normalizePhoneDigits(rawCode).slice(0, OTP_LENGTH);
        if (!digits) return;
        setOtpCode(digits);
        if (digits.length === OTP_LENGTH && lastAutoSubmittedOtpRef.current !== digits) {
          lastAutoSubmittedOtpRef.current = digits;
          void verifySubmittedOtpRef.current(digits);
        }
      })
      .catch(() => {
        // Silently ignore unsupported browser, timeout, or navigation abort
      });

    return () => {
      controller.abort();
    };
  }, [step, channel, smsDispatchNonce]);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifySubmittedOtp(otpCode);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedUserId) return;
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }

    setSavingName(true);
    setError(null);
    try {
      const res = await updateUserProfile(verifiedUserId, {
        full_name: trimmed,
        ...(verifiedE164 ? { phone_number: verifiedE164 } : {}),
      });
      if (!res.success) {
        throw new Error(res.error?.message || "Could not save your name.");
      }
      router.push("/");
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Could not complete profile setup.");
    } finally {
      setSavingName(false);
    }
  };

  if (step === "name") {
    return (
      <form
        onSubmit={handleSaveName}
        className="space-y-3 rounded-xl border border-[#B5DCE0] dark:border-[#1F4E56] bg-[#E7F4F5]/60 dark:bg-[#112D32]/60 p-4"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#0D6E7A] dark:text-[#38BAC8]">
            Mobile Verified ({verifiedE164})
          </p>
          <p className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7] mt-0.5">
            Add your name to finish setup
          </p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-2.5 rounded-lg text-xs font-medium">
            {error}
          </div>
        )}

        <input
          type="text"
          required
          minLength={2}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Aarav Sharma"
          className="w-full px-3.5 py-2.5 bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/25 dark:focus:ring-[#38BAC8]/25 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8]"
        />

        <button
          type="submit"
          disabled={savingName}
          className="w-full bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-2.5 px-4 rounded-xl text-sm transition-colors disabled:opacity-70 cursor-pointer"
        >
          {savingName ? "Saving..." : "Continue to AbodeMe"}
        </button>
      </form>
    );
  }

  if (step === "otp" && channel === "whatsapp") {
    const targetE164 = buildE164Phone(selectedCountry.dialCode, cleanDigits);
    return (
      <div className="space-y-3 rounded-xl border border-[#B7E4C7] dark:border-[#1E4D35] bg-[#F2FBF5] dark:bg-[#12261C] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#128C4A] dark:text-[#25D366]">
              {authCopy.whatsappReverse.title}
            </p>
            <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] mt-0.5">
              For <span className="font-semibold text-[#161A1B] dark:text-[#F2F6F7]">{targetE164}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setWaChallenge(null);
              setWaQrDataUrl(null);
              setStep("phone");
              setError(null);
            }}
            className="text-xs font-semibold text-[#0D6E7A] dark:text-[#38BAC8] hover:underline cursor-pointer"
          >
            Change
          </button>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-2.5 rounded-lg text-xs font-medium">
            {error}
          </div>
        )}

        {waChallenge ? (
          <>
            <p className="text-xs text-[#3E484B] dark:text-[#C5D1D5] leading-relaxed">
              {authCopy.whatsappReverse.waitingHint}
            </p>

            {waQrDataUrl && (
              <div className="flex flex-col items-center justify-center rounded-xl bg-white p-3 border border-[#E4DDD2]">
                <img
                  src={waQrDataUrl}
                  alt="Scan to send WhatsApp verification code"
                  className="w-36 h-36"
                />
                <span className="mt-1.5 text-[11px] font-medium text-[#5E6668]">
                  {authCopy.whatsappReverse.scanQrHint}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg bg-white/80 dark:bg-[#151E22] px-3 py-2 border border-[#D7EBDD] dark:border-[#243B2E]">
              <span className="text-[11px] font-semibold text-[#5E6668] dark:text-[#97A8AE]">
                {authCopy.whatsappReverse.codeLabel}
              </span>
              <span className="font-mono text-xs font-bold tracking-wider text-[#161A1B] dark:text-[#F2F6F7]">
                {waChallenge.verificationCode}
              </span>
            </div>

            <a
              href={waChallenge.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center bg-[#128C4A] hover:bg-[#0F733D] dark:bg-[#25D366] dark:hover:bg-[#1FB857] text-white dark:text-[#0B1618] font-bold py-2.5 px-4 rounded-xl text-sm transition-colors"
            >
              {authCopy.whatsappReverse.openWhatsappCta}
            </a>

            <div className="flex items-center justify-center gap-2 text-xs text-[#128C4A] dark:text-[#25D366] font-medium">
              <span className="inline-block w-2 h-2 rounded-full bg-[#25D366] animate-pulse" />
              <span>
                {verifying ? authCopy.whatsappReverse.verifiedStatus : authCopy.whatsappReverse.waitingStatus}
              </span>
            </div>
          </>
        ) : (
          <button
            type="button"
            disabled={sending}
            onClick={() => void dispatchOtp("whatsapp")}
            className="w-full bg-[#128C4A] hover:bg-[#0F733D] dark:bg-[#25D366] dark:hover:bg-[#1FB857] text-white dark:text-[#0B1618] font-bold py-2.5 px-4 rounded-xl text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {sending ? "Generating link..." : authCopy.whatsappReverse.openWhatsappCta}
          </button>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {resendSeconds > 0 ? (
            <span className="text-xs text-[#5E6668] dark:text-[#97A8AE]">
              New link in {resendSeconds}s
            </span>
          ) : (
            <button
              type="button"
              disabled={sending}
              onClick={() => void dispatchOtp("whatsapp")}
              className="text-xs font-semibold text-[#128C4A] dark:text-[#25D366] hover:underline cursor-pointer disabled:opacity-60"
            >
              {sending ? "Generating..." : "Refresh link"}
            </button>
          )}

          <button
            type="button"
            disabled={sending}
            onClick={() => void dispatchOtp("sms")}
            className="text-xs font-semibold text-[#0D6E7A] dark:text-[#38BAC8] hover:underline cursor-pointer disabled:opacity-60"
          >
            {authCopy.whatsappReverse.useSmsFallback}
          </button>
        </div>
      </div>
    );
  }

  if (step === "otp") {
    const targetE164 = buildE164Phone(selectedCountry.dialCode, cleanDigits);
    const altChannel: "sms" | "whatsapp" = channel === "whatsapp" ? "sms" : "whatsapp";
    return (
      <form
        onSubmit={handleVerifyOtp}
        className="space-y-3 rounded-xl border border-[#E4DDD2] dark:border-[#2A393F] bg-[#FAF7F2] dark:bg-[#1D292E] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0D6E7A] dark:text-[#38BAC8]">
              {channel === "whatsapp" ? "WhatsApp Verification Code" : "SMS Verification Code"}
            </p>
            <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] mt-0.5">
              Sent to <span className="font-semibold text-[#161A1B] dark:text-[#F2F6F7]">{targetE164}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep("phone");
              setOtpCode("");
              setError(null);
            }}
            className="text-xs font-semibold text-[#0D6E7A] dark:text-[#38BAC8] hover:underline cursor-pointer"
          >
            Change
          </button>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-2.5 rounded-lg text-xs font-medium">
            {error}
          </div>
        )}

        <input
          id="otp-code"
          name="otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={OTP_LENGTH}
          required
          value={otpCode}
          onChange={(e) => {
            const digits = normalizePhoneDigits(e.target.value).slice(0, OTP_LENGTH);
            setOtpCode(digits);
            if (error) setError(null);
            if (digits.length === OTP_LENGTH && lastAutoSubmittedOtpRef.current !== digits) {
              lastAutoSubmittedOtpRef.current = digits;
              void verifySubmittedOtp(digits);
            }
          }}
          placeholder="Enter 6-digit OTP"
          className="w-full px-3.5 py-2.5 text-center tracking-[0.35em] font-mono text-base font-bold bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/25 dark:focus:ring-[#38BAC8]/25 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8]"
        />

        <button
          type="submit"
          disabled={verifying || otpCode.length !== OTP_LENGTH}
          className="w-full bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-2.5 px-4 rounded-xl text-sm transition-colors disabled:opacity-60 cursor-pointer"
        >
          {verifying ? "Verifying..." : "Verify & Continue"}
        </button>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {resendSeconds > 0 ? (
            <span className="text-xs text-[#5E6668] dark:text-[#97A8AE]">
              Resend in {resendSeconds}s
            </span>
          ) : (
            <button
              type="button"
              disabled={sending}
              onClick={() => void dispatchOtp(channel)}
              className="text-xs font-semibold text-[#0D6E7A] dark:text-[#38BAC8] hover:underline cursor-pointer disabled:opacity-60"
            >
              {sending ? "Sending..." : channel === "whatsapp" ? "Resend WhatsApp" : "Resend SMS"}
            </button>
          )}

          <button
            type="button"
            disabled={sending}
            onClick={() => void dispatchOtp(altChannel)}
            className="text-xs font-semibold text-[#128C4A] dark:text-[#25D366] hover:underline cursor-pointer disabled:opacity-60"
          >
            {altChannel === "whatsapp" ? "Try WhatsApp instead" : "Try SMS instead"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSendOtp} className="space-y-3">
      {error && (
        <div className="bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-3 rounded-xl text-xs font-medium">
          {error}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="phone-otp-number"
            className="block text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7]"
          >
            Mobile Number
          </label>

          <div
            className="inline-flex rounded-lg bg-[#F1ECE4] dark:bg-[#1D292E] p-0.5 border border-[#E4DDD2] dark:border-[#2A393F]"
            role="group"
            aria-label="OTP Delivery Channel"
          >
            <button
              type="button"
              onClick={() => {
                setChannel("sms");
                if (error) setError(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                channel === "sms"
                  ? "bg-white dark:bg-[#151E22] text-[#0D6E7A] dark:text-[#38BAC8] shadow-xs"
                  : "text-[#5E6668] dark:text-[#97A8AE]"
              }`}
            >
              SMS
            </button>
            <button
              type="button"
              onClick={() => {
                setChannel("whatsapp");
                if (error) setError(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                channel === "whatsapp"
                  ? "bg-white dark:bg-[#151E22] text-[#128C4A] dark:text-[#25D366] shadow-xs"
                  : "text-[#5E6668] dark:text-[#97A8AE]"
              }`}
            >
              WhatsApp
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <select
            aria-label="Country dial code"
            value={selectedIso}
            onChange={(e) => {
              setSelectedIso(e.target.value);
              setPhoneDigits("");
              if (error) setError(null);
            }}
            className="px-2.5 py-2.5 bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/25 dark:focus:ring-[#38BAC8]/25 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8]"
          >
            {PHONE_COUNTRY_CODES.map((c) => (
              <option key={c.iso} value={c.iso}>
                {c.iso} {c.dialCode}
              </option>
            ))}
          </select>
          <input
            id="phone-otp-number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={phoneDigits}
            onChange={(e) => {
              setPhoneDigits(normalizePhoneDigits(e.target.value).slice(0, selectedCountry.maxDigits));
              if (error) setError(null);
            }}
            placeholder={selectedCountry.placeholder}
            className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/25 dark:focus:ring-[#38BAC8]/25 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={sending || !isPhoneValid}
        className={`w-full font-bold py-2.5 px-4 rounded-xl text-sm transition-colors disabled:opacity-60 shadow-sm cursor-pointer ${
          channel === "whatsapp"
            ? "bg-[#128C4A] hover:bg-[#0F733D] dark:bg-[#25D366] dark:hover:bg-[#1FB857] text-white dark:text-[#0B1618]"
            : "bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618]"
        }`}
      >
        {sending
          ? channel === "whatsapp"
            ? "Preparing WhatsApp link..."
            : "Sending SMS OTP..."
          : mode === "signup"
            ? channel === "whatsapp"
              ? "Sign Up via WhatsApp"
              : "Sign Up with SMS OTP"
            : channel === "whatsapp"
              ? "Continue with WhatsApp"
              : "Continue with SMS OTP"}
      </button>
    </form>
  );
}
