import { useEffect, useState } from 'react'
import { ApiError, type AdminDownload, type AdminGet, type AdminWrite } from '../services/apiClient'
import Modal from '../components/Modal'
import UserCreateForm from '../components/UserCreateForm'
import type { PriorityGroup } from '../types/bookingPriority'
import '../styles/emailAccess.css'
import '../styles/operations.css'
import { getAdminUsers } from '../services/adminUserService'
import type { AdminUsersPage } from '../types/adminUsers'
import type { AdminUser } from '../types/adminUsers'
import AccountExcelImport from '../components/AccountExcelImport'

const priorityLevels: Record<PriorityGroup, number> = { STAFF: 1, STUDENT: 2, REGULAR: 3 }

const roleLabels: Record<string, string> = { ADMIN: 'Quản trị viên', STUDENT: 'Học sinh', DRIVER: 'Tài xế', LECTURER: 'Giảng viên' }

export default function UsersPage({ request, write, download }: { request: AdminGet; write: AdminWrite; download: AdminDownload }) {
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(20)
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState<AdminUsersPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roles, setRoles] = useState<string[]>([])
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null)
  const [selectedRole, setSelectedRole] = useState('')
  const [savingRole, setSavingRole] = useState(false)
  const [forceLogoutUser, setForceLogoutUser] = useState<AdminUser | null>(null)
  const [forceLoggingOut, setForceLoggingOut] = useState(false)
  const [forceLogoutError, setForceLogoutError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [unlockUser,setUnlockUser]=useState<AdminUser|null>(null)
  const [unlockBusy,setUnlockBusy]=useState(false)
  const [unlockError,setUnlockError]=useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setData(null)
    const load = async () => {
      try {
        const result = await getAdminUsers(request, page, size, controller.signal)
        if (controller.signal.aborted) return
        if (page > 0 && page >= result.page.totalPages) {
          setPage(Math.max(0, result.page.totalPages - 1))
          return
        }
        setData(result)
      } catch (reason) {
        if (controller.signal.aborted) return
        const denied = reason instanceof ApiError && reason.status === 403
        setError(denied ? 'Tài khoản của bạn không có quyền xem danh sách người dùng.'
          : reason instanceof Error ? reason.message : 'Không thể tải danh sách người dùng.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [request, page, size, attempt])

  useEffect(() => {
    const controller = new AbortController()
    request<Array<{ id: number; name: string }>>('/admin/roles', controller.signal)
      .then(result => setRoles(result.map(role => role.name).filter(Boolean)))
      .catch(() => setRoles([]))
    return () => controller.abort()
  }, [request])

  const totalPages = data?.page.totalPages ?? 0
  const totalElements = data?.page.totalElements ?? 0
  const start = data?.content.length ? data.page.number * data.page.size + 1 : 0
  const end = data?.content.length ? start + data.content.length - 1 : 0

  function openRoleEditor(user: AdminUser) {
    setEditingUser(user)
    setSelectedRole(user.role)
  }

  async function updateRole() {
    if (!editingUser || !selectedRole) return
    setSavingRole(true)
    setError('')
    try {
      const updated = await write<{ role: string }>('PUT', `/admin/users/${editingUser.userId}/role`, { role: selectedRole })
      setData(current => current ? {
        ...current,
        content: current.content.map(user => user.userId === editingUser.userId
          ? { ...user, role: updated.role || selectedRole }
          : user),
      } : current)
      setEditingUser(null)
      setAttempt(value => value + 1)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể cập nhật vai trò.')
    } finally {
      setSavingRole(false)
    }
  }

  async function forceLogout() {
    if (!forceLogoutUser) return
    setForceLoggingOut(true)
    setForceLogoutError('')
    setSuccessMessage('')
    try {
      await write<null>('POST', `/session/force-logout/${forceLogoutUser.userId}`, {})
      setSuccessMessage(`Đã buộc ${forceLogoutUser.fullName || forceLogoutUser.username} đăng xuất khỏi tất cả thiết bị.`)
      setForceLogoutUser(null)
    } catch (reason) {
      setForceLogoutError(reason instanceof Error ? reason.message : 'Không thể buộc người dùng đăng xuất.')
    } finally {
      setForceLoggingOut(false)
    }
  }

  async function unlockBooking(){
    if(!unlockUser||unlockBusy)return;setUnlockBusy(true);setUnlockError('')
    try{await write('PUT','/admin/users/'+unlockUser.userId+'/booking-restriction/unlock',{});setUnlockUser(null);setAttempt(v=>v+1)}
    catch(e){setUnlockError(e instanceof Error?e.message:'Không thể mở đặt chỗ.')}
    finally{setUnlockBusy(false)}
  }

  return <section className="panel table-panel users-panel" aria-busy={loading}>
    <div className="panel-heading table-heading users-heading">
      <h2>Danh sách người dùng</h2>
      <div className="users-actions"><button className="secondary-button" disabled={loading} onClick={() => setAttempt(value => value + 1)}>Tải lại</button><AccountExcelImport write={write} download={download} onImported={() => setAttempt(value => value + 1)} /><button className="primary-button" onClick={() => setCreating(true)}>Tạo tài khoản</button></div>
    </div>
    <div className="users-toolbar">
      <label>Số dòng mỗi trang <select value={size} disabled={loading} onChange={event => { setSize(Number(event.target.value)); setPage(0) }}>
        <option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
      </select></label>
      {data ? <span>{totalElements.toLocaleString('vi-VN')} tài khoản</span> : null}
    </div>
    {successMessage ? <div className="users-success" role="status">{successMessage}</div> : null}
    {loading ? <div className="users-message" role="status">Đang tải danh sách người dùng…</div> : error ? <div className="users-message users-error" role="alert">
      <p>{error}</p>
      <button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Thử lại</button>
    </div> : <>
      <div className="table-scroll"><table className="users-table users-accounts-table">
        <caption className="users-sr-only">Danh sách người dùng hệ thống Fbus</caption>
        <thead><tr><th scope="col">NGƯỜI DÙNG</th><th scope="col">EMAIL</th><th scope="col">MÃ SỐ</th><th scope="col">VAI TRÒ</th><th scope="col">TRẠNG THÁI</th><th scope="col">MỨC ƯU TIÊN</th><th scope="col">THAO TÁC</th></tr></thead>
        <tbody>{data?.content.length ? data.content.map(user => <tr key={user.userId}>
          <td><strong>{user.fullName || user.username}</strong><small>@{user.username} · ID {user.userId}</small></td>
          <td>{user.email}</td>
          <td>{user.studentCode || '—'}</td>
          <td>{user.role}</td>
          <td><span className={`status ${!user.locked && user.status === 'ACTIVE' ? 'status-live' : 'status-paused'}`}><i />{user.locked ? 'Đã khóa' : user.status === 'ACTIVE' ? 'Hoạt động' : user.status === 'DISABLED' ? 'Vô hiệu hóa' : user.status}</span>{(user.bookingNoShowCount??0)>0&&<small>{user.bookingNoShowCount} lần vắng mặt</small>}{user.bookingBlocked&&<small className="operation-error">{'Khóa đặt chỗ đến '+new Date(user.bookingBlockedUntil!+'+07:00').toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</small>}</td>
          <td>{priorityLevels[(user.bookingGroup || 'REGULAR') as PriorityGroup] ?? '—'}</td>
          <td><div className="user-row-actions">{(user.bookingNoShowCount??0)>0&&<button className="secondary-button" onClick={()=>{setUnlockError('');setUnlockUser(user)}}>Mở đặt chỗ</button>}<button className="secondary-button" onClick={() => openRoleEditor(user)}>Sửa vai trò</button><button className="secondary-button force-logout-button" onClick={() => { setForceLogoutError(''); setForceLogoutUser(user) }}>Buộc đăng xuất</button></div></td>
        </tr>) : <tr><td className="empty-state" colSpan={7}>Chưa có người dùng nào.</td></tr>}</tbody>
      </table></div>
      <div className="users-pagination">
        <span aria-live="polite">Hiển thị {start}–{end} / {totalElements} người dùng</span>
        <div><button className="secondary-button" disabled={!data || page <= 0} onClick={() => setPage(value => value - 1)}>← Trước</button>
          <span>{totalPages ? `Trang ${(data?.page.number ?? page) + 1} / ${totalPages}` : 'Chưa có trang dữ liệu'}</span>
          <button className="secondary-button" disabled={!data || page + 1 >= totalPages} onClick={() => setPage(value => value + 1)}>Sau →</button></div>
      </div>
    </>}
    {creating ? <Modal title="Tạo tài khoản" busy={saving} onClose={() => setCreating(false)}><UserCreateForm request={request} write={write} onBusy={setSaving} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); setPage(Math.floor(totalElements / size)); setAttempt(value => value + 1) }} /></Modal> : null}
    {editingUser ? <Modal title="Sửa vai trò người dùng" busy={savingRole} onClose={() => setEditingUser(null)}>
      <fieldset disabled={savingRole} className="operation-fields">
        <p><strong>{editingUser.fullName || editingUser.username}</strong><br/><small>{editingUser.email}</small></p>
        <label>Vai trò mới
          <select value={selectedRole} onChange={event => setSelectedRole(event.target.value)}>
            {roles.map(role => <option key={role} value={role}>{roleLabels[role] || role}</option>)}
          </select>
        </label>
        <p className="operation-error">Thay đổi vai trò sẽ thu hồi tất cả access token và refresh token hiện tại của tài khoản này.</p>
      </fieldset>
      {error ? <p role="alert" className="operation-error">{error}</p> : null}
      <div className="modal-actions">
        <button type="button" className="secondary-button" disabled={savingRole} onClick={() => setEditingUser(null)}>Hủy</button>
        <button type="button" className="primary-button" disabled={savingRole || !selectedRole || selectedRole === editingUser.role} onClick={() => void updateRole()}>{savingRole ? 'Đang lưu…' : 'Lưu vai trò'}</button>
      </div>
    </Modal> : null}
    {unlockUser&&<Modal title="Mở lại quyền đặt chỗ?" busy={unlockBusy} onClose={()=>setUnlockUser(null)}>
      <p>{unlockUser.fullName||unlockUser.username}</p><p>Đặt lại số lần vi phạm về 0 và mở quyền đặt chỗ.</p>
      {unlockError&&<p className="operation-error" role="alert">{unlockError}</p>}
      <div className="modal-actions"><button className="secondary-button" disabled={unlockBusy} onClick={()=>setUnlockUser(null)}>Hủy</button><button className="primary-button" disabled={unlockBusy} onClick={()=>void unlockBooking()}>Xác nhận</button></div>
    </Modal>}
    {forceLogoutUser ? <Modal title={`Buộc đăng xuất ${forceLogoutUser.fullName || forceLogoutUser.username}`} busy={forceLoggingOut} onClose={() => setForceLogoutUser(null)}>
      <p>Tài khoản sẽ bị đăng xuất khỏi tất cả thiết bị. Access token và refresh token hiện tại sẽ không còn hiệu lực.</p>
      {forceLogoutError ? <p role="alert" className="operation-error">{forceLogoutError}</p> : null}
      <div className="modal-actions">
        <button type="button" className="secondary-button" disabled={forceLoggingOut} onClick={() => setForceLogoutUser(null)}>Đóng</button>
        <button type="button" className="primary-button" disabled={forceLoggingOut} onClick={() => void forceLogout()}>{forceLoggingOut ? 'Đang thực hiện…' : 'Buộc đăng xuất'}</button>
      </div>
    </Modal> : null}
  </section>
}
