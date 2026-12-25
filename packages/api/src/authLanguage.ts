import type { AuthStorageAdapter } from './client';
import {
  classifyPhoneAuthError,
  type PhoneAuthErrorCode,
  type PhoneOtpChannel,
} from './auth';

export type AuthLanguage = 'en' | 'hi';

export const AUTH_LANGUAGE_STORAGE_KEY = 'agy_auth_language_v1';

export interface AuthLanguageOption {
  code: AuthLanguage;
  label: 'English' | 'हिन्दी';
  sublabel: string;
}

export const AUTH_LANGUAGE_OPTIONS: readonly AuthLanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    sublabel: 'English',
  },
  {
    code: 'hi',
    label: 'हिन्दी',
    sublabel: 'Hindi',
  },
] as const;

export interface AuthCopy {
  brandName: 'AbodeMe';
  brandTagline: string;
  ownerPortalBadge: string;
  languageLabel: string;
  languagePickerTitle: string;
  languagePickerSubtitle: string;
  languageOptions: Record<AuthLanguage, AuthLanguageOption>;
  voiceLocale: 'en-IN' | 'hi-IN';
  voiceWelcomeScript: string;
  voiceOtpScript: string;
  voiceNameScript: string;
  voicePlayLabel: string;
  voiceReplayLabel: string;
  voiceStopLabel: string;
  voiceSpeakingLabel: string;
  liquidStart: {
    headline: string;
    subheadline: string;
    continueCta: string;
    combinedVoiceScript: string;
    legalLead: string;
    privacyPolicy: string;
    legalAnd: string;
    termsOfService: string;
    legalEnd: string;
  };
  welcomeStep: {
    title: string;
    legalLead: string;
    privacyPolicy: string;
    legalMiddle: string;
    termsOfService: string;
    legalEnd: string;
    agreeAndContinue: string;
    continueLabel: string;
    voiceScript: string;
  };
  phoneEntry: {
    title: string;
    subtitle: string;
    subtitlePrefix: string;
    whatsMyNumber: string;
    phonePlaceholder: string;
    chooseCountry: string;
    invalidCountryCode: string;
    nextButton: string;
    backToWelcomeLabel: string;
    voiceScript: string;
    whatsMyNumberInfoTitle: string;
    whatsMyNumberInfoBody: string;
  };
  otpFallback: {
    verifyingTitle: string;
    wrongNumber: string;
    didntReceiveCode: string;
    sheetTitle: string;
    sheetSubtitle: string;
    recommendedBadge: string;
    tryAgainIn: string;
    continueButton: string;
    resendSmsTitle: string;
    resendSmsDesc: string;
    whatsappTitle: string;
    whatsappDesc: string;
    voiceCallTitle: string;
    voiceCallDesc: string;
    callChannelBadge: string;
    subheadlineCall: string;
  };
  legalModal: {
    privacyTitle: string;
    privacyBody: string;
    termsTitle: string;
    termsBody: string;
    closeLabel: string;
  };
  phoneStep: {
    headline: string;
    subheadline: string;
    ownerHeadline: string;
    ownerSubheadline: string;
    mobileNumberLabel: string;
    selectCountryTitle: string;
    useDetectedNumberLabel: string;
    clearNumberLabel: string;
    continueWithSms: string;
    orDivider: string;
    continueWithWhatsapp: string;
    sendingCode: string;
  };
  otpStep: {
    headline: string;
    subheadlineSms: string;
    subheadlineWhatsapp: string;
    smsChannelBadge: string;
    whatsappChannelBadge: string;
    changeNumber: string;
    codeInputLabel: string;
    verifyAndContinue: string;
    verifyingCode: string;
    resendAvailableIn: string;
    secondsSuffix: string;
    resendSms: string;
    resendWhatsapp: string;
    tryWhatsappInstead: string;
    trySmsInstead: string;
  };
  whatsappReverse: {
    title: string;
    subtitle: string;
    openWhatsappCta: string;
    reopenWhatsappCta: string;
    openingInLabel: string;
    openingPortalCue: string;
    waitingStatus: string;
    waitingHint: string;
    codeLabel: string;
    scanQrHint: string;
    useSmsFallback: string;
    tryAnotherWay: string;
    mismatchError: string;
    expiredError: string;
    verifiedStatus: string;
  };
  nameStep: {
    headline: string;
    subheadline: string;
    ownerHeadline: string;
    ownerSubheadline: string;
    fullNameLabel: string;
    ownerNameLabel: string;
    fullNamePlaceholder: string;
    ownerNamePlaceholder: string;
    completeCta: string;
    ownerCompleteCta: string;
    savingProfile: string;
  };
  legal: {
    termsPrefix: string;
    termsOfService: string;
    andWord: string;
    privacyPolicy: string;
    termsSuffix: string;
    fullNotice: string;
    securityFooter: string;
  };
  validation: {
    invalidPhoneLength: string;
    incompleteOtp: string;
    shortFullName: string;
  };
  errors: Record<PhoneAuthErrorCode, string>;
}

export const AUTH_COPY: Record<AuthLanguage, AuthCopy> = {
  en: {
    brandName: 'AbodeMe',
    brandTagline: 'Verified Homes & Properties',
    ownerPortalBadge: 'Partner Portal',
    languageLabel: 'Language',
    languagePickerTitle: 'Choose your language',
    languagePickerSubtitle: 'Select English or Hindi for sign-in and voice guidance',
    languageOptions: {
      en: {
        code: 'en',
        label: 'English',
        sublabel: 'Continue in English',
      },
      hi: {
        code: 'hi',
        label: 'हिन्दी',
        sublabel: 'Hindi',
      },
    },
    voiceLocale: 'en-IN',
    voiceWelcomeScript:
      'Welcome to AbodeMe. Enter your mobile number and tap Continue with Mobile Number for an SMS code, or tap Continue with WhatsApp to receive your verification code on WhatsApp.',
    voiceOtpScript:
      'Enter the 6-digit verification code sent to your mobile number to continue.',
    voiceNameScript:
      'Please enter your full name to finish setting up your AbodeMe account.',
    voicePlayLabel: 'Listen',
    voiceReplayLabel: 'Replay voice guide',
    voiceStopLabel: 'Mute voice',
    voiceSpeakingLabel: 'Speaking...',
    liquidStart: {
      headline: 'Sign in to AbodeMe',
      subheadline: 'Select your language and enter your mobile number to continue.',
      continueCta: 'Continue',
      combinedVoiceScript:
        'Welcome to AbodeMe. Please select your language and enter your mobile number to continue.',
      legalLead: 'By continuing, you accept our ',
      privacyPolicy: 'Privacy Policy',
      legalAnd: ' and ',
      termsOfService: 'Terms of Service',
      legalEnd: '.',
    },
    welcomeStep: {
      title: 'Welcome to AbodeMe',
      legalLead: 'Read our ',
      privacyPolicy: 'Privacy Policy',
      legalMiddle: '. Tap "Agree and continue" to accept the ',
      termsOfService: 'Terms of Service',
      legalEnd: '.',
      agreeAndContinue: 'Agree and continue',
      continueLabel: 'Continue',
      voiceScript:
        'Welcome to AbodeMe. Please choose your language and tap Continue to proceed.',
    },
    phoneEntry: {
      title: 'Enter your phone number',
      subtitle: 'AbodeMe will send an SMS message to verify your phone number.',
      subtitlePrefix: 'AbodeMe will need to verify your phone number.',
      whatsMyNumber: "What's my number?",
      phonePlaceholder: 'Phone number',
      chooseCountry: 'Choose a country',
      invalidCountryCode: 'Invalid country code',
      nextButton: 'Next',
      backToWelcomeLabel: 'Back to welcome',
      voiceScript:
        'Enter your mobile number and tap Next to receive your verification code.',
      whatsMyNumberInfoTitle: 'Phone number suggestion',
      whatsMyNumberInfoBody:
        'Tap inside the phone number field and pick your saved number from the keyboard suggestion bar, or enter your 10-digit mobile number. Native SIM popups are available on Android Development and Release builds.',
    },
    otpFallback: {
      verifyingTitle: 'Verifying your number',
      wrongNumber: 'Wrong number?',
      didntReceiveCode: "Didn't receive code?",
      sheetTitle: 'Choose how to verify',
      sheetSubtitle: 'Choose how you would like to verify your mobile number.',
      recommendedBadge: 'Recommended',
      tryAgainIn: 'Try again in',
      continueButton: 'Continue',
      resendSmsTitle: 'Receive SMS',
      resendSmsDesc: 'Send a new 6-digit text message to your mobile number.',
      whatsappTitle: 'Verify with WhatsApp',
      whatsappDesc: 'Opens WhatsApp with a pre-filled message — just tap Send.',
      voiceCallTitle: 'Voice call',
      voiceCallDesc: 'Receive an automated phone call reading your verification code.',
      callChannelBadge: 'Voice Call Code',
      subheadlineCall: 'Enter the 6-digit code read during the phone call to',
    },
    legalModal: {
      privacyTitle: 'Privacy Policy',
      privacyBody:
        'AbodeMe uses your verified mobile number solely to secure your account, sync your saved homes, and connect you with verified advisors and property owners. Your number is encrypted in transit and never sold to third parties.',
      termsTitle: 'Terms of Service',
      termsBody:
        'By using AbodeMe, you agree to provide accurate contact information, communicate respectfully with property owners and advisors, and follow RERA transparency standards across the platform.',
      closeLabel: 'Got it',
    },
    phoneStep: {
      headline: 'Sign in to\nAbodeMe',
      subheadline: 'Verify your mobile number via SMS or WhatsApp to get started.',
      ownerHeadline: 'Partner Sign In',
      ownerSubheadline:
        'Manage your AbodeMe listings, media tours, and verified buyer enquiries.',
      mobileNumberLabel: 'Mobile Number',
      selectCountryTitle: 'Select Country Code',
      useDetectedNumberLabel: 'Use phone number from SIM',
      clearNumberLabel: 'Clear phone number',
      continueWithSms: 'Continue with Mobile Number',
      orDivider: 'OR',
      continueWithWhatsapp: 'Continue with WhatsApp',
      sendingCode: 'Sending code...',
    },
    otpStep: {
      headline: 'Verify your\nmobile number',
      subheadlineSms: 'Enter the 6-digit SMS code sent to',
      subheadlineWhatsapp: 'Tap Send in WhatsApp to verify',
      smsChannelBadge: 'SMS Code',
      whatsappChannelBadge: 'WhatsApp Verify',
      changeNumber: 'Change number',
      codeInputLabel: '6-digit verification code',
      verifyAndContinue: 'Verify & Continue',
      verifyingCode: 'Verifying...',
      resendAvailableIn: 'Resend available in',
      secondsSuffix: 's',
      resendSms: 'Resend SMS',
      resendWhatsapp: 'Resend WhatsApp',
      tryWhatsappInstead: 'Try WhatsApp instead',
      trySmsInstead: 'Try SMS instead',
    },
    whatsappReverse: {
      title: 'Verify via WhatsApp',
      subtitle: 'Tap below to send the pre-filled verification message to AbodeMe on WhatsApp.',
      openWhatsappCta: 'Open WhatsApp & Send',
      reopenWhatsappCta: 'Open WhatsApp again',
      openingInLabel: 'Opening WhatsApp in',
      openingPortalCue: 'Opening WhatsApp… Just tap Send',
      waitingStatus: 'Waiting for your WhatsApp message...',
      waitingHint: 'Send the pre-filled message in WhatsApp and return here — we verify automatically.',
      codeLabel: 'Verification token',
      scanQrHint: 'Or scan this QR code with your phone camera',
      useSmsFallback: 'Use SMS code instead',
      tryAnotherWay: 'Try another way',
      mismatchError:
        'That message came from a different WhatsApp number. Please send the code from your selected mobile number.',
      expiredError: 'Verification request expired. Tap below to start a new one.',
      verifiedStatus: 'WhatsApp verified!',
    },
    nameStep: {
      headline: 'Almost ready\nto explore',
      subheadline: 'Add your name so verified owners and advisors know how to greet you.',
      ownerHeadline: 'Your Partner\nIdentity',
      ownerSubheadline:
        'Add your name or agency name so verified buyers know who they are connecting with.',
      fullNameLabel: 'Full Name',
      ownerNameLabel: 'Partner / Full Name',
      fullNamePlaceholder: 'e.g. Aarav Sharma',
      ownerNamePlaceholder: 'e.g. Vikramaditya Oberoi',
      completeCta: 'Continue to AbodeMe',
      ownerCompleteCta: 'Enter Partner Portal',
      savingProfile: 'Saving...',
    },
    legal: {
      termsPrefix: 'By continuing, you agree to AbodeMe’s',
      termsOfService: 'Terms of Service',
      andWord: 'and',
      privacyPolicy: 'Privacy Policy',
      termsSuffix: '.',
      fullNotice:
        'By continuing, you agree to AbodeMe’s Terms of Service and Privacy Policy.',
      securityFooter: 'Verified mobile sign-in · Encrypted OTP authentication',
    },
    validation: {
      invalidPhoneLength: 'Please enter a valid mobile number for the selected country.',
      incompleteOtp: 'Enter the 6-digit verification code.',
      shortFullName: 'Please enter your full name (at least 2 characters).',
    },
    errors: {
      invalid_phone:
        'Please enter a valid mobile number with the right number of digits for your country.',
      phone_exists:
        'This mobile number is already linked to another AbodeMe account.',
      invalid_otp:
        'The 6-digit verification code is incorrect. Please check and try again.',
      otp_expired:
        'This verification code has expired. Please request a fresh code.',
      rate_limited:
        'Too many attempts in a short time. Please wait a few seconds before trying again.',
      provider_not_configured:
        'SMS OTP login is currently unavailable because the SMS provider is not configured on the server.',
      whatsapp_provider_unsupported:
        'WhatsApp verification is not configured right now. Please tap Continue with Mobile Number (SMS) instead.',
      whatsapp_test_recipient_blocked:
        'This number is not added to the Meta WhatsApp test allowlist yet. Please try SMS OTP instead.',
      whatsapp_auth_failed:
        'WhatsApp service authentication failed on the server. Please try SMS OTP instead.',
      whatsapp_template_error:
        'WhatsApp OTP template is pending approval or misconfigured. Please try SMS OTP instead.',
      whatsapp_send_failed:
        'Could not deliver your verification code on WhatsApp right now. Please try SMS OTP instead.',
      voice_provider_unsupported:
        'Automated voice call verification is not configured on the server yet. Please choose Resend SMS or Send code on WhatsApp instead.',
      sms_send_failed:
        'Could not deliver your verification code right now. Please check your number or try the other channel.',
      signup_disabled:
        'New phone sign-ups are currently disabled. Please contact support.',
      network_error:
        'Unable to connect right now. Please check your internet connection and try again.',
      unknown_error:
        'Something went wrong while signing in. Please try again.',
    },
  },
  hi: {
    brandName: 'AbodeMe',
    brandTagline: 'सत्यापित घर और प्रॉपर्टी',
    ownerPortalBadge: 'पार्टनर पोर्टल',
    languageLabel: 'भाषा',
    languagePickerTitle: 'अपनी भाषा चुनें',
    languagePickerSubtitle: 'साइन इन और आवाज़ मार्गदर्शन के लिए अंग्रेज़ी या हिन्दी चुनें',
    languageOptions: {
      en: {
        code: 'en',
        label: 'English',
        sublabel: 'अंग्रेज़ी में जारी रखें',
      },
      hi: {
        code: 'hi',
        label: 'हिन्दी',
        sublabel: 'हिन्दी में जारी रखें',
      },
    },
    voiceLocale: 'hi-IN',
    voiceWelcomeScript:
      'अबोडमी में आपका स्वागत है। लॉग इन करने के लिए अपना मोबाइल नंबर दर्ज करें और एसएमएस कोड के लिए मोबाइल नंबर से जारी रखें पर टैप करें, या व्हाट्सऐप पर कोड पाने के लिए व्हाट्सऐप से जारी रखें चुनें।',
    voiceOtpScript:
      'आगे बढ़ने के लिए कृपया अपने मोबाइल नंबर पर भेजा गया 6 अंकों का सत्यापन कोड दर्ज करें।',
    voiceNameScript:
      'अपना अबोडमी खाता पूरा करने के लिए कृपया अपना पूरा नाम दर्ज करें।',
    voicePlayLabel: 'सुनें',
    voiceReplayLabel: 'फिर से सुनें',
    voiceStopLabel: 'आवाज़ बंद करें',
    voiceSpeakingLabel: 'बोल रहा है...',
    liquidStart: {
      headline: 'AbodeMe में साइन इन करें',
      subheadline: 'आगे बढ़ने के लिए अपनी भाषा चुनें और अपना मोबाइल नंबर दर्ज करें।',
      continueCta: 'आगे बढ़ें',
      combinedVoiceScript:
        'अबोडमी में आपका स्वागत है। आगे बढ़ने के लिए कृपया अपनी भाषा चुनें और अपना मोबाइल नंबर दर्ज करें।',
      legalLead: 'आगे बढ़कर, आप हमारी ',
      privacyPolicy: 'गोपनीयता नीति',
      legalAnd: ' और ',
      termsOfService: 'सेवा की शर्तें',
      legalEnd: ' स्वीकार करते हैं।',
    },
    welcomeStep: {
      title: 'AbodeMe में आपका स्वागत है',
      legalLead: 'हमारी ',
      privacyPolicy: 'गोपनीयता नीति',
      legalMiddle: ' पढ़ें। स्वीकार करने के लिए "सहमति दें और आगे बढ़ें" पर टैप करें: ',
      termsOfService: 'सेवा की शर्तें',
      legalEnd: '।',
      agreeAndContinue: 'सहमति दें और आगे बढ़ें',
      continueLabel: 'आगे बढ़ें',
      voiceScript:
        'अबोडमी में आपका स्वागत है। आगे बढ़ने के लिए कृपया अपनी भाषा चुनें और आगे बढ़ें पर टैप करें।',
    },
    phoneEntry: {
      title: 'अपना फ़ोन नंबर दर्ज करें',
      subtitle: 'AbodeMe आपका फ़ोन नंबर सत्यापित करने के लिए एक एसएमएस भेजेगा।',
      subtitlePrefix: 'AbodeMe को आपका फ़ोन नंबर सत्यापित करना होगा।',
      whatsMyNumber: 'मेरा नंबर क्या है?',
      phonePlaceholder: 'फ़ोन नंबर',
      chooseCountry: 'देश चुनें',
      invalidCountryCode: 'अमान्य देश कोड',
      nextButton: 'आगे बढ़ें',
      backToWelcomeLabel: 'स्वागत स्क्रीन पर वापस जाएँ',
      voiceScript:
        'कृपया अपना मोबाइल नंबर दर्ज करें और सत्यापन कोड पाने के लिए आगे बढ़ें पर टैप करें।',
      whatsMyNumberInfoTitle: 'फ़ोन नंबर सुझाव',
      whatsMyNumberInfoBody:
        'फ़ोन नंबर बॉक्स पर टैप करके कीबोर्ड सुझाव बार से अपना सेव किया हुआ नंबर चुनें, या अपना 10 अंकों का मोबाइल नंबर दर्ज करें। सिम नंबर पॉपअप केवल Android Dev/Release बिल्ड में उपलब्ध है।',
    },
    otpFallback: {
      verifyingTitle: 'अपना नंबर सत्यापित करें',
      wrongNumber: 'गलत नंबर?',
      didntReceiveCode: 'कोड नहीं मिला?',
      sheetTitle: 'सत्यापन का तरीका चुनें',
      sheetSubtitle: 'अपना मोबाइल नंबर सत्यापित करने का तरीका चुनें।',
      recommendedBadge: 'सुझाया गया',
      tryAgainIn: 'फिर प्रयास करें:',
      continueButton: 'जारी रखें',
      resendSmsTitle: 'एसएमएस प्राप्त करें',
      resendSmsDesc: 'अपने मोबाइल नंबर पर नया 6 अंकों का एसएमएस कोड प्राप्त करें।',
      whatsappTitle: 'व्हाट्सऐप से सत्यापित करें',
      whatsappDesc: 'पहले से भरे संदेश के साथ व्हाट्सऐप खुलेगा — बस Send दबाएँ।',
      voiceCallTitle: 'वॉइस कॉल',
      voiceCallDesc: 'ऑटोमेटेड फ़ोन कॉल पर अपना 6 अंकों का सत्यापन कोड सुनें।',
      callChannelBadge: 'वॉइस कॉल कोड',
      subheadlineCall: 'इस नंबर पर आए फ़ोन कॉल में बताया गया 6 अंकों का कोड दर्ज करें:',
    },
    legalModal: {
      privacyTitle: 'गोपनीयता नीति',
      privacyBody:
        'AbodeMe आपके सत्यापित मोबाइल नंबर का उपयोग केवल आपके खाते को सुरक्षित रखने, आपकी सेव की गई प्रॉपर्टी सिंक करने और आपको सत्यापित सलाहकारों व मालिकों से जोड़ने के लिए करता है। आपका नंबर सुरक्षित रूप से एन्क्रिप्ट रहता है।',
      termsTitle: 'सेवा की शर्तें',
      termsBody:
        'AbodeMe का उपयोग करके आप सही संपर्क विवरण देने, प्रॉपर्टी मालिकों व सलाहकारों से सम्मानपूर्वक संवाद करने और प्लेटफ़ॉर्म पर RERA पारदर्शिता नियमों का पालन करने के लिए सहमत होते हैं।',
      closeLabel: 'समझ गया',
    },
    phoneStep: {
      headline: 'AbodeMe में\nसाइन इन करें',
      subheadline: 'शुरू करने के लिए एसएमएस या व्हाट्सऐप के ज़रिए अपना मोबाइल नंबर सत्यापित करें।',
      ownerHeadline: 'पार्टनर साइन इन',
      ownerSubheadline:
        'अपनी AbodeMe प्रॉपर्टी लिस्टिंग, मीडिया टूर और सत्यापित खरीदार पूछताछ प्रबंधित करें।',
      mobileNumberLabel: 'मोबाइल नंबर',
      selectCountryTitle: 'देश का कोड चुनें',
      useDetectedNumberLabel: 'सिम से मोबाइल नंबर चुनें',
      clearNumberLabel: 'मोबाइल नंबर हटाएँ',
      continueWithSms: 'मोबाइल नंबर से जारी रखें',
      orDivider: 'या',
      continueWithWhatsapp: 'व्हाट्सऐप से जारी रखें',
      sendingCode: 'कोड भेजा जा रहा है...',
    },
    otpStep: {
      headline: 'अपना मोबाइल नंबर\nसत्यापित करें',
      subheadlineSms: 'इस नंबर पर एसएमएस से भेजा गया 6 अंकों का कोड दर्ज करें:',
      subheadlineWhatsapp: 'सत्यापन के लिए व्हाट्सऐप में Send दबाएँ:',
      smsChannelBadge: 'एसएमएस कोड',
      whatsappChannelBadge: 'व्हाट्सऐप सत्यापन',
      changeNumber: 'नंबर बदलें',
      codeInputLabel: '6 अंकों का सत्यापन कोड',
      verifyAndContinue: 'सत्यापित करें और आगे बढ़ें',
      verifyingCode: 'सत्यापन हो रहा है...',
      resendAvailableIn: 'फिर से भेजें',
      secondsSuffix: ' सेकंड में',
      resendSms: 'एसएमएस फिर से भेजें',
      resendWhatsapp: 'व्हाट्सऐप फिर से भेजें',
      tryWhatsappInstead: 'व्हाट्सऐप से कोड मँगवाएँ',
      trySmsInstead: 'एसएमएस से कोड मँगवाएँ',
    },
    whatsappReverse: {
      title: 'व्हाट्सऐप से सत्यापित करें',
      subtitle: 'व्हाट्सऐप पर AbodeMe को पहले से भरा हुआ सत्यापन संदेश भेजने के लिए नीचे टैप करें।',
      openWhatsappCta: 'व्हाट्सऐप खोलें और भेजें',
      reopenWhatsappCta: 'व्हाट्सऐप फिर से खोलें',
      openingInLabel: 'व्हाट्सऐप खुल रहा है',
      openingPortalCue: 'व्हाट्सऐप खुल रहा है… बस Send दबाएँ',
      waitingStatus: 'आपके व्हाट्सऐप संदेश का इंतज़ार है...',
      waitingHint: 'व्हाट्सऐप में संदेश भेजकर यहाँ वापस आएँ — सत्यापन अपने आप पूरा हो जाएगा।',
      codeLabel: 'सत्यापन टोकन',
      scanQrHint: 'या अपने फ़ोन कैमरे से यह QR कोड स्कैन करें',
      useSmsFallback: 'इसके बजाय एसएमएस कोड का उपयोग करें',
      tryAnotherWay: 'दूसरा तरीका चुनें',
      mismatchError:
        'यह संदेश किसी दूसरे व्हाट्सऐप नंबर से आया है। कृपया चुने हुए मोबाइल नंबर से कोड भेजें।',
      expiredError: 'सत्यापन अनुरोध की समय-सीमा समाप्त हो गई। नया अनुरोध शुरू करने के लिए नीचे टैप करें।',
      verifiedStatus: 'व्हाट्सऐप सत्यापित हो गया!',
    },
    nameStep: {
      headline: 'आपका खाता\nलगभग तैयार है',
      subheadline: 'अपना नाम जोड़ें ताकि प्रॉपर्टी मालिक और सलाहकार आपसे सही नाम से बात कर सकें।',
      ownerHeadline: 'आपकी पार्टनर\nपहचान',
      ownerSubheadline:
        'अपना या अपनी एजेंसी का नाम जोड़ें ताकि सत्यापित खरीदार जान सकें कि वे किससे जुड़ रहे हैं।',
      fullNameLabel: 'पूरा नाम',
      ownerNameLabel: 'पार्टनर / पूरा नाम',
      fullNamePlaceholder: 'जैसे आरव शर्मा',
      ownerNamePlaceholder: 'जैसे विक्रमादित्य ओबेरॉय',
      completeCta: 'AbodeMe में आगे बढ़ें',
      ownerCompleteCta: 'पार्टनर पोर्टल खोलें',
      savingProfile: 'सहेजा जा रहा है...',
    },
    legal: {
      termsPrefix: 'आगे बढ़कर, आप AbodeMe की',
      termsOfService: 'सेवा की शर्तों',
      andWord: 'और',
      privacyPolicy: 'गोपनीयता नीति',
      termsSuffix: ' से सहमत होते हैं।',
      fullNotice:
        'आगे बढ़कर, आप AbodeMe की सेवा की शर्तों और गोपनीयता नीति से सहमत होते हैं।',
      securityFooter: 'सत्यापित मोबाइल साइन-इन · सुरक्षित ओटीपी प्रमाणीकरण',
    },
    validation: {
      invalidPhoneLength: 'कृपया चुने हुए देश के लिए मान्य मोबाइल नंबर दर्ज करें।',
      incompleteOtp: 'कृपया 6 अंकों का सत्यापन कोड दर्ज करें।',
      shortFullName: 'कृपया अपना पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।',
    },
    errors: {
      invalid_phone:
        'कृपया चुने हुए देश के अनुसार सही अंकों वाला मान्य मोबाइल नंबर दर्ज करें।',
      phone_exists:
        'यह मोबाइल नंबर पहले से किसी अन्य AbodeMe खाते से जुड़ा हुआ है।',
      invalid_otp:
        'दर्ज किया गया 6 अंकों का सत्यापन कोड गलत है। कृपया जाँच कर फिर से प्रयास करें।',
      otp_expired:
        'यह सत्यापन कोड समाप्त हो गया है। कृपया नया कोड मँगवाएँ।',
      rate_limited:
        'बहुत कम समय में कई प्रयास किए गए हैं। कृपया नया कोड मँगवाने से पहले थोड़ा इंतज़ार करें।',
      provider_not_configured:
        'सर्वर पर एसएमएस सेवा कॉन्फ़िगर न होने के कारण एसएमएस लॉगिन अभी उपलब्ध नहीं है।',
      whatsapp_provider_unsupported:
        'व्हाट्सऐप सत्यापन अभी सक्रिय नहीं है। कृपया मोबाइल नंबर (एसएमएस) से जारी रखें विकल्प चुनें।',
      whatsapp_test_recipient_blocked:
        'यह नंबर अभी Meta WhatsApp टेस्ट सूची में नहीं है। कृपया इसके बजाय एसएमएस ओटीपी आज़माएँ।',
      whatsapp_auth_failed:
        'सर्वर पर व्हाट्सऐप प्रमाणीकरण विफल रहा। कृपया इसके बजाय एसएमएस ओटीपी आज़माएँ।',
      whatsapp_template_error:
        'व्हाट्सऐप ओटीपी टेम्पलेट अभी स्वीकृत या कॉन्फ़िगर नहीं है। कृपया एसएमएस ओटीपी आज़माएँ।',
      whatsapp_send_failed:
        'अभी व्हाट्सऐप पर सत्यापन कोड नहीं भेजा जा सका। कृपया एसएमएस ओटीपी आज़माएँ।',
      voice_provider_unsupported:
        'ऑटोमेटेड वॉइस कॉल सत्यापन अभी सर्वर पर सक्रिय नहीं है। कृपया एसएमएस फिर से भेजें या व्हाट्सऐप विकल्प चुनें।',
      sms_send_failed:
        'अभी आपका सत्यापन कोड भेजा नहीं जा सका। कृपया नंबर जाँचें या दूसरे माध्यम से प्रयास करें।',
      signup_disabled:
        'नए मोबाइल नंबर से पंजीकरण अभी बंद हैं। कृपया सहायता से संपर्क करें।',
      network_error:
        'अभी कनेक्ट नहीं हो पा रहा है। कृपया अपना इंटरनेट कनेक्शन जाँचें और फिर से प्रयास करें।',
      unknown_error:
        'साइन इन करते समय कोई समस्या आ गई। कृपया फिर से प्रयास करें।',
    },
  },
};

let memoryAuthLanguage: AuthLanguage = 'en';

function getAuthStorageAdapter(): AuthStorageAdapter | null {
  const globalStorage = (globalThis as { __AGY_AUTH_STORAGE__?: AuthStorageAdapter })
    ?.__AGY_AUTH_STORAGE__;
  if (globalStorage) {
    return globalStorage;
  }

  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }

  return null;
}

function normalizeAuthLanguage(value: unknown): AuthLanguage | null {
  if (value === 'en' || value === 'hi') {
    return value;
  }
  return null;
}

/**
 * Reads the persisted login UI language (`'en' | 'hi'`) from `globalThis.__AGY_AUTH_STORAGE__`
 * (key `agy_auth_language_v1`) with an in-memory fallback.
 */
export function getAuthLanguage(): AuthLanguage {
  try {
    const storage = getAuthStorageAdapter();
    if (storage && typeof storage.getItem === 'function') {
      const raw = storage.getItem(AUTH_LANGUAGE_STORAGE_KEY);
      if (typeof raw === 'string') {
        const parsed = normalizeAuthLanguage(raw.trim());
        if (parsed) {
          memoryAuthLanguage = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // Graceful fallback to in-memory preference
  }
  return memoryAuthLanguage;
}

/**
 * Persists the selected login UI language (`'en' | 'hi'`) via `globalThis.__AGY_AUTH_STORAGE__`
 * (key `agy_auth_language_v1`) and updates the in-memory fallback.
 */
export function setAuthLanguage(lang: AuthLanguage): AuthLanguage {
  const normalized: AuthLanguage = lang === 'hi' ? 'hi' : 'en';
  memoryAuthLanguage = normalized;

  try {
    const storage = getAuthStorageAdapter();
    if (storage && typeof storage.setItem === 'function') {
      const maybePromise = storage.setItem(AUTH_LANGUAGE_STORAGE_KEY, normalized);
      if (
        maybePromise &&
        typeof (maybePromise as Promise<void>).catch === 'function'
      ) {
        void (maybePromise as Promise<void>).catch(() => {
          // Non-fatal persistence failure; in-memory fallback remains updated
        });
      }
    }
  } catch {
    // Graceful fallback to in-memory preference
  }

  return normalized;
}

/**
 * Returns the localized auth copy dictionary for the provided or persisted language.
 */
export function getAuthCopy(lang?: AuthLanguage): AuthCopy {
  const resolved = normalizeAuthLanguage(lang) ?? getAuthLanguage();
  return AUTH_COPY[resolved];
}

/**
 * Classifies a phone auth error and returns both its `PhoneAuthErrorCode`
 * and localized user-facing message.
 */
export function getLocalizedPhoneAuthError(
  error: unknown,
  channel: PhoneOtpChannel = 'sms',
  lang?: AuthLanguage
): { code: PhoneAuthErrorCode; message: string } {
  const code = classifyPhoneAuthError(error, channel);
  const copy = getAuthCopy(lang);
  return {
    code,
    message: copy.errors[code] ?? copy.errors.unknown_error,
  };
}
