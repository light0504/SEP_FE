import { useEffect, useState } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import Modal from '../components/Modal'
import '../styles/operations.css'

interface Permission { id: number; code: string; name: string }
interface Role { id: number; name: string; permissions: Permission[] }

export default function RolesPage({ request, write }: { request: AdminGet; write: AdminWrite }) {
  const [roles, setRoles] = useState<Role[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [roleModal, setRoleModal] = useState<{ mode: 'create' | 'edit'; role?: Role } | null>(null)
  const [roleName, setRoleName] = useState('')
  const [permissionModal, setPermissionModal] = useState<Permission | null>(null)
  const [permissionName, setPermissionName] = useState('')

  async function load() {
    setLoading(true); setError('')
    try {
      const [roleResult, permissionResult] = await Promise.all([
        request<Role[]>('/admin/roles'),
        request<Permission[]>('/admin/permissions'),
      ])
      setRoles(roleResult)
      setPermissions(permissionResult)
      if (selectedId === null && roleResult.length) setSelectedId(roleResult[0].id)
      const selected = roleResult.find(role => role.id === selectedId) || roleResult[0]
      setSelectedIds(new Set(selected?.permissions.map(permission => permission.id) ?? []))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải vai trò và quyền.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [request])

  useEffect(() => {
    const selected = roles.find(role => role.id === selectedId)
    setSelectedIds(new Set(selected?.permissions.map(permission => permission.id) ?? []))
  }, [selectedId, roles])

  function openCreateRole() { setRoleName(''); setRoleModal({ mode: 'create' }) }
  function openEditRole(role: Role) { setRoleName(role.name); setRoleModal({ mode: 'edit', role }) }

  async function saveRole() {
    if (!roleName.trim()) return
    setSaving(true); setError('')
    try {
      if (roleModal?.mode === 'edit' && roleModal.role) {
        await write('PUT', `/admin/roles/${roleModal.role.id}`, { name: roleName.trim() })
      } else {
        await write('POST', '/admin/roles', { name: roleName.trim() })
      }
      setRoleModal(null); await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu vai trò.') }
    finally { setSaving(false) }
  }

  async function savePermissions() {
    if (selectedId === null) return
    setSaving(true); setError('')
    try {
      await write('PUT', `/admin/roles/${selectedId}/permissions`, { permissionIds: Array.from(selectedIds) })
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu quyền.') }
    finally { setSaving(false) }
  }

  function openPermission(permission: Permission) {
    setPermissionName(permission.name); setPermissionModal(permission)
  }

  async function savePermissionName() {
    if (!permissionModal || !permissionName.trim()) return
    setSaving(true); setError('')
    try {
      await write('PUT', `/admin/permissions/${permissionModal.id}`, { name: permissionName.trim() })
      setPermissionModal(null); await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu tên quyền.') }
    finally { setSaving(false) }
  }

  const selectedRole = roles.find(role => role.id === selectedId)

  return <section className="panel table-panel users-panel">
    <div className="panel-heading table-heading users-heading"><h2>Quản lý vai trò & quyền</h2><div className="users-actions"><button className="secondary-button" disabled={loading} onClick={() => void load()}>Tải lại</button><button className="primary-button" onClick={openCreateRole}>Tạo vai trò</button></div></div>
    {error ? <p role="alert" className="operation-error">{error}</p> : null}
    {loading ? <div className="users-message">Đang tải vai trò và quyền…</div> : <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 0.35fr) minmax(420px, 1fr)', gap: 16, padding: 16 }}>
      <div>
        <h3>Vai trò</h3>
        <div style={{ display: 'grid', gap: 8 }}>{roles.map(role => <button key={role.id} type="button" className="secondary-button" style={{ justifyContent: 'space-between', display: 'flex', borderColor: selectedId === role.id ? '#1976b9' : undefined }} onClick={() => setSelectedId(role.id)}><span>{role.name}</span><span>{role.permissions.length}</span></button>)}</div>
        {selectedRole ? <div className="modal-actions" style={{ marginTop: 12 }}><button type="button" className="secondary-button" onClick={() => openEditRole(selectedRole)}>Sửa</button></div> : null}
      </div>
      <div>
        <h3>Quyền của {selectedRole?.name || 'vai trò'}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 8 }}>
          {permissions.map(permission => <label key={permission.id} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 8, border: '1px solid #e4ebe7', borderRadius: 8, padding: 10 }}>
            <input type="checkbox" checked={selectedIds.has(permission.id)} onChange={event => setSelectedIds(current => { const next = new Set(current); event.target.checked ? next.add(permission.id) : next.delete(permission.id); return next })}/>
            <span><strong>{permission.name}</strong><small style={{ display: 'block', color: '#718077' }}>{permission.code}</small></span>
            <button type="button" className="secondary-button" onClick={() => openPermission(permission)}>Sửa tên</button>
          </label>)}
        </div>
        {selectedRole ? <div className="modal-actions"><button type="button" className="primary-button" disabled={saving} onClick={() => void savePermissions()}>{saving ? 'Đang lưu…' : 'Lưu quyền cho vai trò'}</button></div> : null}
      </div>
    </div>}

    {roleModal ? <Modal title={roleModal.mode === 'create' ? 'Tạo vai trò' : 'Sửa vai trò'} busy={saving} onClose={() => setRoleModal(null)}>
      <fieldset className="operation-fields" disabled={saving}><label>Tên vai trò<input value={roleName} onChange={event => setRoleName(event.target.value)} required maxLength={50}/></label></fieldset>
      <div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={() => setRoleModal(null)}>Hủy</button><button type="button" className="primary-button" disabled={saving || !roleName.trim()} onClick={() => void saveRole()}>{saving ? 'Đang lưu…' : 'Lưu vai trò'}</button></div>
    </Modal> : null}

    {permissionModal ? <Modal title="Sửa tên quyền" busy={saving} onClose={() => setPermissionModal(null)}>
      <fieldset className="operation-fields" disabled={saving}><p><strong>{permissionModal.code}</strong></p><label>Tên hiển thị<input value={permissionName} onChange={event => setPermissionName(event.target.value)} required/></label></fieldset>
      <div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={() => setPermissionModal(null)}>Hủy</button><button type="button" className="primary-button" disabled={saving || !permissionName.trim()} onClick={() => void savePermissionName()}>{saving ? 'Đang lưu…' : 'Lưu tên quyền'}</button></div>
    </Modal> : null}
  </section>
}
