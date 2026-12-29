import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { en, type Key } from './en'
import { sv } from './sv'

export type Lang = 'en' | 'sv'
export type Translate = (key: Key, params?: Record<string, string | number>) => string

const dictionaries = { en, sv }

const translator =
  (lang: Lang): Translate =>
  (key, params = {}) =>
    dictionaries[lang][key].replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole))

function initialLang(): Lang {
  const saved = localStorage.getItem('lang')
  if (saved === 'en' || saved === 'sv') return saved
  return navigator.language.toLowerCase().startsWith('sv') ? 'sv' : 'en'
}

const Context = createContext<{ lang: Lang; setLang: (lang: Lang) => void; t: Translate } | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
    localStorage.setItem('lang', lang)
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, t: translator(lang) }), [lang])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useI18n() {
  const value = useContext(Context)
  if (!value) throw new Error('useI18n needs an I18nProvider')
  return value
}
