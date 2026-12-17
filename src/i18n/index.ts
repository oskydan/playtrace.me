/**
 * All words shown in the app live in the JSON files in this folder.
 * To add a language: copy en.json to e.g. lv.json, translate it, and add it to `resources` below.
 */
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'

export const languages = { en: 'English' } as const

i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export default i18n
