import { Moon, Palette, Sun } from 'lucide-react'
import { appearanceBackgrounds, appearanceColors, useTheme } from '../context/ThemeContext'
import { useLocale, type Language } from '../context/LocaleContext'
import { Card, Select } from './ui'

export function AppearanceSettingsPanel() {
  const { t, language, setLanguage } = useLocale()
  const { theme, setTheme, primaryColor, setPrimaryColor, secondaryColor, setSecondaryColor, backgroundPalette, setBackgroundPalette } = useTheme()

  return (
    <Card>
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-panel2 text-brand-accent"><Palette className="h-5 w-5" /></div>
        <div><h2 className="font-semibold">{t('Appearance')}</h2><p className="text-xs text-brand-muted">{t('Choose your theme, background palette, and accent colors. Preferences are saved on this device.')}</p></div>
      </div>
      <label className="mb-6 grid max-w-sm gap-1.5 text-xs font-medium text-brand-muted">
        {t('Language')}
        <Select aria-label={t('Select language')} value={language} onChange={event => setLanguage(event.target.value as Language)}>
          <option value="en">English</option>
          <option value="am">አማርኛ</option>
          <option value="om">Afaan Oromoo</option>
        </Select>
        <span className="text-[11px] font-normal">{t('Choose the language used throughout the app.')}</span>
      </label>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">{t('Theme')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {([
              { value: 'light', label: t('Light'), icon: <Sun className="h-4 w-4" /> },
              { value: 'dark', label: t('Dark'), icon: <Moon className="h-4 w-4" /> }
            ] as const).map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={theme === option.value}
                onClick={() => setTheme(option.value)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${theme === option.value ? 'border-brand-accent bg-brand-panel2 text-brand-accent' : 'border-brand-line text-brand-muted hover:bg-brand-panel2'}`}
              >
                {option.icon}{option.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{t('Background colors')}</h3>
          <p className="mb-2 mt-1 text-[11px] text-brand-muted">{t('Paired page and surface colors for light and dark themes.')}</p>
          <div className="grid grid-cols-2 gap-2">
            {appearanceBackgrounds.map(palette => {
              const base = theme === 'dark' ? palette.darkBase : palette.lightBase
              const surface = theme === 'dark' ? palette.darkSurface : palette.lightSurface
              return (
                <button
                  key={palette.value}
                  type="button"
                  aria-label={t('Background palette: {name}', { name: t(palette.label) })}
                  aria-pressed={backgroundPalette === palette.value}
                  onClick={() => setBackgroundPalette(palette.value)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${backgroundPalette === palette.value ? 'border-brand-accent bg-brand-panel2' : 'border-brand-line hover:bg-brand-panel2'}`}
                >
                  <span className="flex h-7 w-9 shrink-0 overflow-hidden rounded-md border border-brand-line" style={{ backgroundColor: base }}>
                    <span className="m-auto h-4 w-5 rounded-sm border border-black/10" style={{ backgroundColor: surface }} />
                  </span>
                  <span className="text-[11px] font-medium text-brand-text">{t(palette.label)}</span>
                </button>
              )
            })}
          </div>
        </div>
        {([
          { label: t('Primary accent'), value: primaryColor, onChange: setPrimaryColor, description: t('Buttons and main actions') },
          { label: t('Secondary accent'), value: secondaryColor, onChange: setSecondaryColor, description: t('Selected navigation accent') }
        ] as const).map(group => (
          <div key={group.label}>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">{group.label}</h3>
            <p className="mb-2 mt-1 text-[11px] text-brand-muted">{group.description}</p>
            <div className="flex flex-wrap gap-2">
              {appearanceColors.map(color => (
                <button
                  key={color.value}
                  type="button"
                  aria-label={t('{label}: {name}', { label: group.label, name: t(color.label) })}
                  aria-pressed={group.value === color.value}
                  title={t(color.label)}
                  onClick={() => group.onChange(color.value)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-110 ${group.value === color.value ? 'border-brand-text' : 'border-transparent'}`}
                >
                  <span className="h-5 w-5 rounded-full" style={{ backgroundColor: color.swatch }} />
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] font-medium text-brand-text">{t(appearanceColors.find(color => color.value === group.value)?.label || '')}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-3 border-t border-brand-line pt-4 text-xs text-brand-muted">
        <span>{t('Preview')}</span>
        <span className="rounded-md bg-brand-accent px-3 py-1.5 font-semibold text-white">{t('Primary')}</span>
        <span className="rounded-md bg-brand-secondary/15 px-3 py-1.5 font-semibold text-brand-secondary">{t('Secondary')}</span>
      </div>
    </Card>
  )
}
