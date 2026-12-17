import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { db } from '../lib/db'
import { useAuth } from './AuthContext'

type Branch = { id:string; name:string }
type CtxT = { branchId: string; setBranchId: (v:string)=>void; branches: Branch[]; refreshBranches: ()=>Promise<void> }
const Ctx = createContext<CtxT | null>(null)

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth()
  const [branches, setBranches] = useState<Branch[]>([])
  const [branchId, setBranchId] = useState('')
  const refreshBranches = useCallback(async () => {
    const list = await db.list('branches')
    setBranches(list.map(({ id, name })=>({id,name})))
    if (profile?.role !== 'admin') setBranchId(profile?.branch_id || '')
    else setBranchId(prev => prev || list[0]?.id || '')
  }, [profile?.branch_id, profile?.role])
  useEffect(()=>{ refreshBranches() }, [profile?.id, refreshBranches])
  useEffect(()=>{
    const onSynced = () => { refreshBranches() }
    window.addEventListener('hrm:synced', onSynced)
    return () => window.removeEventListener('hrm:synced', onSynced)
  }, [refreshBranches])
  return <Ctx.Provider value={{ branchId: profile?.role === 'admin' ? branchId : (profile?.branch_id || ''), setBranchId, branches, refreshBranches }}>{children}</Ctx.Provider>
}
export function useBranch(): CtxT {
  const context = useContext(Ctx)
  if (!context) throw new Error('useBranch must be used within BranchProvider')
  return context
}