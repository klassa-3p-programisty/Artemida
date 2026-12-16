// Set VITE_APP_LANGUAGE=pl to use Polish instead of the English default.
export const language = import.meta.env?.VITE_APP_LANGUAGE === 'pl' ? 'pl' : 'en'
export const locale = language === 'pl' ? 'pl-PL' : 'en-GB'
