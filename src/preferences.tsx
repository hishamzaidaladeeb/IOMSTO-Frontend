import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dictionaries, valueDictionary, type Key, type Lang } from './i18n'

export type Theme = 'light' | 'dark'

type Preferences = {
  lang: Lang
  theme: Theme
  setLang: (lang: Lang) => void
  setTheme: (theme: Theme) => void
  /** Translate a UI key. `{name}` placeholders are replaced from `vars`. */
  t: (key: Key, vars?: Record<string, string | number>) => string
  /** Translate a stored data value for display only. Returns the value unchanged in Arabic. */
  tv: (value: string) => string
}

const LANG_KEY = 'iomsto-lang'
const THEME_KEY = 'iomsto-theme'

// localStorage can be unavailable (private mode, blocked storage). Preferences then live in memory only.
function readStored(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}
function writeStored(key: string, value: string) {
  try { window.localStorage.setItem(key, value) } catch { /* keep in memory */ }
}

const PreferencesContext = createContext<Preferences | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (readStored(LANG_KEY) === 'en' ? 'en' : 'ar'))
  const [theme, setThemeState] = useState<Theme>(() => (readStored(THEME_KEY) === 'dark' ? 'dark' : 'light'))

  useEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = lang === 'ar' ? 'rtl' : 'ltr'
    root.dataset.theme = theme
  }, [lang, theme])

  const value = useMemo<Preferences>(() => {
    const dict = dictionaries[lang]
    return {
      lang,
      theme,
      setLang: (next) => { setLangState(next); writeStored(LANG_KEY, next) },
      setTheme: (next) => { setThemeState(next); writeStored(THEME_KEY, next) },
      t: (key, vars) => {
        let text = dict[key]
        if (vars) for (const [name, v] of Object.entries(vars)) text = text.replace(`{${name}}`, String(v))
        return text
      },
      tv: (raw) => (lang === 'en' ? (valueDictionary[raw] ?? raw) : raw),
    }
  }, [lang, theme])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): Preferences {
  const context = useContext(PreferencesContext)
  if (!context) throw new Error('usePreferences must be used inside PreferencesProvider')
  return context
}
