export const COUNTRIES = [
  { code: 'IN', name: 'India' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'SG', name: 'Singapore' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'JP', name: 'Japan' },
  { code: 'BR', name: 'Brazil' },
  { code: 'OTHER', name: 'Other' },
] as const;

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी (Hindi)' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'pt', name: 'Português' },
] as const;

export const REPORT_REASONS = [
  { value: 'harassment', label: 'Harassment or Bullying' },
  { value: 'nudity_inappropriate', label: 'Nudity or Inappropriate Content' },
  { value: 'spam_scam', label: 'Spam or Scam' },
  { value: 'underage_concern', label: 'Underage User Concern (Under 18)' },
  { value: 'hate_speech', label: 'Hate Speech or Threats' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'other', label: 'Other' },
] as const;

export const API_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1');
export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'https://omnilivein-1.onrender.com';
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export const EMOJI_QUICK_PICK = [
  '👋', '😊', '😄', '😂', '❤️', '🔥', '🎉', '👍',
  '🙌', '😍', '🤔', '😎', '🙏', '✨', '💯', '🌍',
  '🇮🇳', '🎥', '💬', '😉', '🥳', '🤝', '🌟', '⚡',
];
