import { createContext, useContext, useEffect, useState } from 'react'
import { db } from '../lib/db'
import { useAuth } from './AuthContext'

type Branch = { id:string; name:string }
type CtxT = { branchId: string; setBranchId: (v:string)=>void; branches: Branch[]; refreshBranches: ()=>Promise<void> }
const Ctx = createContext<CtxT>(null as any)

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth()
  const [branches, setBranches] = useState<Branch[]>([])
  const [branchId, setBranchId] = useState('')
  async function refreshBranches() {
    const list = await db.list('branches') as any[]
    setBranches(list.map((b:any)=>({id:b.id,name:b.name})))
    if (profile?.role !== 'admin') setBranchId(profile?.branch_id || '')
    else setBranchId(prev => prev || list[0]?.id || '')
  }
  useEffect(()=>{ refreshBranches() }, [profile?.id, profile?.branch_id, profile?.role])
  useEffect(()=>{
    const onSynced = () => { refreshBranches() }
    window.addEventListener('hrm:synced', onSynced)
    return () => window.removeEventListener('hrm:synced', onSynced)
  }, [profile?.id, profile?.role])
  return <Ctx.Provider value={{ branchId: profile?.role === 'admin' ? branchId : (profile?.branch_id || ''), setBranchId, branches, refreshBranches }}>{children}</Ctx.Provider>
}
export function useBranch() { return useContext(Ctx) }