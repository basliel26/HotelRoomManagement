import { useAuth } from '../context/AuthContext'
import { useBranch } from '../context/BranchContext'
import { Select } from '../components/ui'

export function BranchPicker() {
  const { profile } = useAuth()
  const { branchId, setBranchId, branches } = useBranch()
  if (profile?.role !== 'admin') return null
  return (
    <label className="flex items-center gap-2 text-sm text-brand-muted">
      Branch
      <Select value={branchId} onChange={e=>setBranchId(e.target.value)} className="w-fit max-w-xs"/>
    </label>
  )
}
