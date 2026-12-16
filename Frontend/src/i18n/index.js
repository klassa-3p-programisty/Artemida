import en from './locales/en.json'
import pl from './locales/pl.json'
import { language } from './locale.js'

export { locale } from './locale.js'
export const messages = language === 'pl' ? pl : en
