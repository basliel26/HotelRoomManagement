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
export const appearanceBackgrounds = [
  { value: 'classic', label: 'Classic', lightBase: '#f4f7f5', lightSurface: '#ffffff', darkBase: '#0b1220', darkSurface: '#111c2e' },
  { value: 'warm', label: 'Warm', lightBase: '#f8f6f1', lightSurface: '#fffdf9', darkBase: '#191512', darkSurface: '#241e1a' },
  { value: 'mist', label: 'Mist', lightBase: '#f4f7fb', lightSurface: '#ffffff', darkBase: '#0b1320', darkSurface: '#111d30' },
  { value: 'forest', label: 'Forest', lightBase: '#f2f7f2', lightSurface: '#ffffff', darkBase: '#09150f', darkSurface: '#0f1f17' }
] as const
export type AppearanceBackground = typeof appearanceBackgrounds[number]['value']

type ThemeContextValue = {
  theme: Theme
  setTheme: (theme: Theme) => void
  primaryColor: AppearanceColor
  setPrimaryColor: (color: AppearanceColor) => void
  secondaryColor: AppearanceColor
  setSecondaryColor: (color: AppearanceColor) => void
  backgroundPalette: AppearanceBackground
  setBackgroundPalette: (palette: AppearanceBackground) => void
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

type BackgroundTokens = {
  bg: string
  panel: string
  panel2: string
  line: string
  text: string
  muted: string
  dark: string
  dark2: string
}

const backgroundValues: Record<AppearanceBackground, { light: BackgroundTokens; dark: BackgroundTokens }> = {
  classic: {
    light: { bg: '244 247 245', panel: '255 255 255', panel2: '237 243 239', line: '221 231 225', text: '23 32 27', muted: '88 105 95', dark: '16 38 28', dark2: '22 56 42' },
    dark: { bg: '11 18 32', panel: '17 28 46', panel2: '26 41 64', line: '43 62 91', text: '230 238 250', muted: '156 174 200', dark: '8 13 24', dark2: '14 24 43' }
  },
  warm: {
    light: { bg: '248 246 241', panel: '255 253 249', panel2: '241 236 227', line: '226 218 204', text: '49 43 35', muted: '111 99 84', dark: '47 39 29', dark2: '67 54 38' },
    dark: { bg: '25 21 18', panel: '36 30 26', panel2: '50 41 35', line: '72 60 51', text: '242 234 224', muted: '185 169 151', dark: '14 11 9', dark2: '32 25 20' }
  },
  mist: {
    light: { bg: '244 247 251', panel: '255 255 255', panel2: '234 240 247', line: '216 225 235', text: '28 40 56', muted: '91 107 127', dark: '21 37 61', dark2: '31 52 82' },
    dark: { bg: '11 19 32', panel: '17 29 48', panel2: '26 42 67', line: '45 65 93', text: '228 237 249', muted: '157 176 202', dark: '7 12 23', dark2: '14 25 45' }
  },
  forest: {
    light: { bg: '242 247 242', panel: '255 255 255', panel2: '230 239 231', line: '211 224 213', text: '27 43 31', muted: '90 108 94', dark: '16 42 27', dark2: '22 60 38' },
    dark: { bg: '9 21 15', panel: '15 31 23', panel2: '23 43 33', line: '42 64 48', text: '229 241 231', muted: '154 178 158', dark: '5 13 9', dark2: '11 25 16' }
  }
}

function readColor(key: string, fallback: AppearanceColor): AppearanceColor {
  const saved = window.localStorage.getItem(key)
  return appearanceColors.find(color => color.value === saved)?.value || fallback
}

function readBackground(key: string, fallback: AppearanceBackground): AppearanceBackground {
  const saved = window.localStorage.getItem(key)
  return appearanceBackgrounds.find(palette => palette.value === saved)?.value || fallback
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    window.localStorage.getItem('hrm-theme') === 'dark' ? 'dark' : 'light'
  )
  const [primaryColor, setPrimaryColor] = useState<AppearanceColor>(() => readColor('hrm-primary-color', 'green'))
  const [secondaryColor, setSecondaryColor] = useState<AppearanceColor>(() => readColor('hrm-secondary-color', 'blue'))
  const [backgroundPalette, setBackgroundPalette] = useState<AppearanceBackground>(() => readBackground('hrm-background-palette', 'classic'))

  useEffect(() => {
    const root = document.documentElement
    const isDark = theme === 'dark'
    root.classList.toggle('dark', isDark)
    window.localStorage.setItem('hrm-theme', theme)
    window.localStorage.setItem('hrm-primary-color', primaryColor)
    window.localStorage.setItem('hrm-secondary-color', secondaryColor)
    window.localStorage.setItem('hrm-background-palette', backgroundPalette)

    const primary = colorValues[primaryColor]
    const secondary = colorValues[secondaryColor]
    const surfaces = backgroundValues[backgroundPalette][isDark ? 'dark' : 'light']
    for (const [token, value] of Object.entries(surfaces)) {
      root.style.setProperty(`--brand-${token}`, value)
    }
    root.style.setProperty('--brand-accent', isDark ? primary.dark : primary.light)
    root.style.setProperty('--brand-accent2', isDark ? primary.darkHover : primary.lightHover)
    root.style.setProperty('--brand-secondary', isDark ? secondary.darkAccent : secondary.light)
  }, [theme, primaryColor, secondaryColor, backgroundPalette])

  return <ThemeContext.Provider value={{ theme, setTheme, primaryColor, setPrimaryColor, secondaryColor, setSecondaryColor, backgroundPalette, setBackgroundPalette }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider')
  return context
}
