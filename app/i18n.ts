import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      privacyNoticeTitle: 'Privacy Notice',
      privacyNoticeBody: 'We respect your privacy and explain how information is used in our policy.',
      privacyNoticePolicyLink: 'Privacy Policy',
      privacyNoticeRespect: 'You can change your choice at any time.',
      privacyNoticeAgree: 'Agree',
      privacyNoticeReject: 'Reject',
      paymentTag: 'Secure checkout',
      paymentTitle: 'Complete your purchase',
      paymentSelected: 'Selected package',
      paymentAwait: 'Your reading is almost ready',
      paymentAwaitsBody: 'Complete payment securely to continue.',
      paymentProcessing: 'Processing…',
      paymentBtn: 'Continue to payment',
      changePackage: 'Change Selection',
    },
  },
} as const;

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: 'en',
    fallbackLng: 'en',
    load: 'languageOnly',
    interpolation: { escapeValue: false },
  });
}

export default i18n;
