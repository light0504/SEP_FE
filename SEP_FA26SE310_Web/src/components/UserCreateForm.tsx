import { useEffect, useState, type FormEvent } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'

export default function UserCreateForm({ request, write, onBusy, onCreated, onClose }: {
  request: AdminGet
  write: AdminWrite
  onBusy: (busy: boolean) => void
  onCreated: () => void
  onClose: () => void
}) {
  const [form, setForm] = useState({ email: '', role: '' })
  const [roles, setRoles] = useState<string[]>([])
  const [loadingRoles, setLoadingRoles] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoadingRoles(true)
    request<Array<{ id: number; name: string }>>('/admin/roles', controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        const names = result.map(role => role.name).filter(Boolean)
        setRoles(names)
        setForm(current => ({ ...current, role: current.role || names[0] || '' }))
      })
      .catch(reason => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải danh sách vai trò.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRoles(false)
      })
    return () => controller.abort()
  }, [request])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !form.role) return
    setSaving(true); onBusy(true); setError('')
    try {
      await write('POST', '/admin/users', { email: form.email.trim(), role: form.role })
      onCreated()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tạo tài khoản.')
    } finally {
      setSaving(false); onBusy(false)
    }
  }

  return <form onSubmit={submit}><fieldset disabled={saving || loadingRoles} className="operation-fields">
    <label>Email<input type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
    <label>Vai trò<select required value={form.role} onChange={event => setForm({ ...form, role: event.target.value })}>
      {!roles.length ? <option value="">Đang tải vai trò…</option> : roles.map(role => <option key={role} value={role}>{role}</option>)}
    </select></label>
  </fieldset>{error ? <p role="alert" className="operation-error">{error}</p> : null}<div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={saving || loadingRoles || !form.role}>{saving ? 'Đang tạo…' : 'Tạo tài khoản'}</button></div></form>
}
