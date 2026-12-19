import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import { accountRoleLabels } from '../types/accountImport'

export default function UserCreateForm({ request, write, onBusy, onCreated, onClose }: {
  request: AdminGet; write: AdminWrite; onBusy: (busy: boolean) => void
  onCreated: () => void; onClose: () => void
}) {
  const [form, setForm] = useState({ fullName: '', email: '', studentCode: '', role: '', priorityLevel: 3 })
  const [roles, setRoles] = useState<string[]>([])
  const [loadingRoles, setLoadingRoles] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoadingRoles(true)
    request<Array<{ id: number; name: string }>>('/admin/roles', controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        const names = result.map(role => role.name).filter(Boolean)
        setRoles(names)
        setForm(current => ({ ...current, role: current.role || (names.includes('STUDENT') ? 'STUDENT' : names[0]) || '' }))
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải vai trò.') })
      .finally(() => { if (!controller.signal.aborted) setLoadingRoles(false) })
    return () => controller.abort()
  }, [request])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || !form.role || !form.fullName.trim()) return
    submitting.current = true; setSaving(true); onBusy(true); setError('')
    try {
      await write('POST', '/admin/users', {
        fullName: form.fullName.trim(), email: form.email.trim(), studentCode: form.studentCode.trim() || null,
        role: form.role, priorityLevel: form.priorityLevel,
      })
      onCreated()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể tạo tài khoản.') }
    finally { submitting.current = false; setSaving(false); onBusy(false) }
  }

  return <form onSubmit={submit}><fieldset disabled={saving || loadingRoles} className="operation-fields">
    <label>Họ và Tên<input required maxLength={150} autoComplete="name" value={form.fullName} onChange={event => setForm({ ...form, fullName: event.target.value })} /></label>
    <label>Email<input type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
    <label>Mã số<input maxLength={30} value={form.studentCode} onChange={event => setForm({ ...form, studentCode: event.target.value })} /></label>
    <label>Vai trò<select required value={form.role} onChange={event => setForm({ ...form, role: event.target.value, priorityLevel:event.target.value==='LECTURER'?1:form.priorityLevel })}>
      {!roles.length ? <option value="">{loadingRoles ? 'Đang tải…' : 'Chưa có vai trò'}</option> : roles.map(role => <option key={role} value={role}>{accountRoleLabels[role] || role}</option>)}
    </select></label>
    <label>Mức ưu tiên<select disabled={form.role==='LECTURER'} value={form.priorityLevel} onChange={event => setForm({ ...form, priorityLevel: Number(event.target.value) })}>
      {[1, 2, 3].map(level => <option key={level} value={level}>{level}</option>)}
    </select></label>
  </fieldset>{error ? <p role="alert" className="operation-error">{error}</p> : null}
    <div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={onClose}>Hủy</button>
      <button type="submit" className="primary-button" disabled={saving || loadingRoles || !form.role || !form.fullName.trim()}>{saving ? 'Đang tạo…' : 'Tạo tài khoản'}</button></div>
  </form>
}
