import { createContext, useContext, useEffect, useState } from 'react'

type Theme = 'light' | 'dark'
export const appearanceColors = [
  { value: 'green', label: 'Green', swatch: '#16845b' },
  { value: 'blue', label: 'Blue', swatch: '#2563eb' },
  { value: 'violet', label: 'Violet', swatch: '#7c3aed' },
  { value: 'teal', label: 'Teal', swatch: '#0d9488' },
  { value: 'amber', label: 'Amber', swatch: '#b45309' },
  { value: 'rose', label: 'Rose', swatch: '#e11d48' }
] as const
export type AppearanceColor = typeof appearanceColors[number]['value']

type ThemeContextValue = {
  theme: Theme
  setTheme: (theme: Theme) => void
  primaryColor: AppearanceColor
  setPrimaryColor: (color: AppearanceColor) => void
  secondaryColor: AppearanceColor
  setSecondaryColor: (color: AppearanceColor) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const colorValues: Record<AppearanceColor, { light: string; lightHover: string; dark: string; darkHover: string; darkAccent: string }> = {
  green: { light: '22 132 91', lightHover: '17 105 70', dark: '21 128 61', darkHover: '22 101 52', darkAccent: '74 222 128' },
  blue: { light: '37 99 235', lightHover: '29 78 216', dark: '29 78 216', darkHover: '30 64 175', darkAccent: '96 165 250' },
  violet: { light: '124 58 237', lightHover: '109 40 217', dark: '109 40 217', darkHover: '91 33 182', darkAccent: '167 139 250' },
  teal: { light: '15 118 110', lightHover: '17 94 89', dark: '15 118 110', darkHover: '13 94 87', darkAccent: '45 212 191' },
  amber: { light: '180 83 9', lightHover: '146 64 14', dark: '180 83 9', darkHover: '146 64 14', darkAccent: '251 191 36' },
  rose: { light: '225 29 72', lightHover: '190 18 60', dark: '190 18 60', darkHover: '159 18 57', darkAccent: '251 113 133' }
}

function readColor(key: string, fallback: AppearanceColor): AppearanceColor {
  const saved = window.localStorage.getItem(key)
  return appearanceColors.find(color => color.value === saved)?.value || fallback
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    window.localStorage.getItem('hrm-theme') === 'dark' ? 'dark' : 'light'
  )
  const [primaryColor, setPrimaryColor] = useState<AppearanceColor>(() => readColor('hrm-primary-color', 'green'))
  const [secondaryColor, setSecondaryColor] = useState<AppearanceColor>(() => readColor('hrm-secondary-color', 'blue'))

  useEffect(() => {
    const root = document.documentElement
    const isDark = theme === 'dark'
    root.classList.toggle('dark', isDark)
    window.localStorage.setItem('hrm-theme', theme)
    window.localStorage.setItem('hrm-primary-color', primaryColor)
    window.localStorage.setItem('hrm-secondary-color', secondaryColor)

    const primary = colorValues[primaryColor]
    const secondary = colorValues[secondaryColor]
    root.style.setProperty('--brand-accent', isDark ? primary.dark : primary.light)
    root.style.setProperty('--brand-accent2', isDark ? primary.darkHover : primary.lightHover)
    root.style.setProperty('--brand-secondary', isDark ? secondary.darkAccent : secondary.light)
  }, [theme, primaryColor, secondaryColor])

  return <ThemeContext.Provider value={{ theme, setTheme, primaryColor, setPrimaryColor, secondaryColor, setSecondaryColor }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider')
  return context
}
