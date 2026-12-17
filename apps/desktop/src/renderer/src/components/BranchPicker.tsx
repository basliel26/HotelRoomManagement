import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { Select } from '../components/ui'
import { useLocale } from '../context/LocaleContext'

export function BranchPicker() {
  const { t } = useLocale()
  const { profile } = useAuth()
  const { branchId, setBranchId, branches } = useBranch()
  if (profile?.role !== 'admin') return null
  return (
    <label className="flex items-center gap-2 rounded-lg border border-brand-line bg-brand-panel px-3 py-1.5 text-sm shadow-sm">
      <span className="text-brand-muted">{t('Branch')}</span>
      <Select value={branchId} onChange={e=>setBranchId(e.target.value)} aria-label={t('Branch')} className="w-fit max-w-full border-0 bg-transparent p-0 pr-7 text-sm shadow-none focus:ring-1 focus:ring-brand-accent/40 sm:max-w-[240px]">
        <option value="">{t('All branches')}</option>
        {branches.map(branch => (
          <option key={branch.id} value={branch.id}>{branch.name}</option>
        ))}
      </Select>
    </label>
  )
}
