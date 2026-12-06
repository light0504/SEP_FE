import { useRef, useState, type FormEvent } from 'react'
import type { AdminDownload, AdminWrite } from '../services/apiClient'
import Modal from './Modal'

export interface AccountImportConflict {
  userId: number
  username: string
  email: string
  fullName: string
  oldRole: string
  newRole: string
}

export interface AccountImportPreview {
  duplicates: AccountImportConflict[]
  newAccounts: number
  duplicateAccounts: number
}

export interface AccountImportResult {
  totalRows: number
  created: number
  updated: number
  skipped: number
  failed: number
}

export default function AccountExcelImport({ write, download, onImported }: {
  write: AdminWrite
  download: AdminDownload
  onImported: () => void
}) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<AccountImportPreview | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AccountImportResult | null>(null)
  const submitting = useRef(false)

  async function downloadFile(path: string, filename: string) {
    setBusy(true); setError('')
    try {
      const blob = await download(path)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = filename
      document.body.appendChild(link); link.click(); link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải Excel.')
    } finally { setBusy(false) }
  }

  async function previewImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file || submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try {
      const form = new FormData(); form.append('file', file)
      const raw = await write<unknown>('POST', '/admin/users/accounts/import/preview', form)
      const value = (raw && typeof raw === 'object' && 'data' in (raw as object)
        ? (raw as { data: AccountImportPreview }).data
        : raw) as AccountImportPreview
      if (!value || !Array.isArray(value.duplicates) || !Number.isInteger(value.newAccounts) || !Number.isInteger(value.duplicateAccounts)) {
        throw new Error('Máy chủ trả về dữ liệu xem trước không hợp lệ.')
      }
      setPreview(value)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể xem trước import.')
    } finally { submitting.current = false; setBusy(false) }
  }

  async function confirmImport(overwrite: boolean) {
    if (!file || submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try {
      const form = new FormData(); form.append('file', file)
      const raw = await write<unknown>('POST', `/admin/users/accounts/import/confirm?overwrite=${overwrite}`, form)
      const value = (raw && typeof raw === 'object' && 'data' in (raw as object)
        ? (raw as { data: AccountImportResult }).data
        : raw) as AccountImportResult
      setResult(value); setConfirming(false); onImported()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể import tài khoản.')
    } finally { submitting.current = false; setBusy(false) }
  }

  function close() {
    setOpen(false); setFile(null); setPreview(null); setConfirming(false); setError(''); setResult(null)
  }

  return <>
    <div className="users-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void downloadFile('/admin/users/accounts/export', 'fbus-accounts.xlsx')}>Xuất Excel</button>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void downloadFile('/admin/users/accounts/template', 'fbus-account-template.xlsx')}>Tải mẫu tài khoản</button>
      <button type="button" className="primary-button" disabled={busy} onClick={() => setOpen(true)}>Nhập Excel tài khoản</button>
    </div>

    {open ? <Modal title="Nhập tài khoản bằng Excel" busy={busy} onClose={close}>
      {!result ? <>
        {preview ? <>
          <p><strong>{preview.newAccounts}</strong> tài khoản mới · <strong>{preview.duplicateAccounts}</strong> email trùng</p>
          {preview.duplicates.length ? <div className="table-scroll" tabIndex={0} role="region" aria-label="Tài khoản trùng email"><table>
            <thead><tr><th>Email</th><th>Tài khoản hiện tại</th><th>Vai trò hiện tại</th><th>Vai trò mới</th></tr></thead>
            <tbody>{preview.duplicates.map(item => <tr key={item.email}><td>{item.email}</td><td>{item.fullName || item.username} · ID {item.userId}</td><td>{item.oldRole}</td><td>{item.newRole}</td></tr>)}</tbody>
          </table></div> : null}
          {preview.duplicates.length ? <p className="operation-error">Email trùng sẽ thay thế vai trò và thu hồi access/refresh token của tài khoản hiện tại.</p> : null}
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={busy} onClick={close}>Hủy</button>
            {preview.duplicates.length ? <button type="button" className="primary-button" disabled={busy} onClick={() => setConfirming(true)}>Xác nhận thay thế</button> : <button type="button" className="primary-button" disabled={busy} onClick={() => void confirmImport(false)}>Nhập tài khoản</button>}
          </div>
        </> : <form onSubmit={previewImport}>
          <fieldset className="operation-fields" disabled={busy}><label>Tệp Excel<input type="file" required accept=".xlsx,.xls" onChange={event => setFile(event.target.files?.[0] ?? null)} /></label><p>Cột bắt buộc: <strong>Email</strong>, <strong>Role</strong>. Tối đa 2.000 dòng / 2 MB.</p></fieldset>
          {error ? <p role="alert" className="operation-error">{error}</p> : null}
          <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={close}>Hủy</button><button type="submit" className="primary-button" disabled={busy || !file}>{busy ? 'Đang kiểm tra…' : 'Xem trước'}</button></div>
        </form>}
      </> : <div><p role="status"><strong>{result.created}</strong> tài khoản mới · <strong>{result.updated}</strong> tài khoản cập nhật · <strong>{result.skipped}</strong> bỏ qua · <strong>{result.failed}</strong> lỗi</p><div className="modal-actions"><button type="button" className="primary-button" onClick={close}>Đóng</button></div></div>}
    </Modal> : null}

    {confirming ? <Modal title="Xác nhận thay thế tài khoản" busy={busy} onClose={() => setConfirming(false)}>
      <p>Bạn đồng ý thay vai trò cho <strong>{preview?.duplicateAccounts ?? 0}</strong> tài khoản trùng email? Toàn bộ phiên đăng nhập hiện tại của các tài khoản đó sẽ bị thu hồi.</p>
      {error ? <p role="alert" className="operation-error">{error}</p> : null}
      <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setConfirming(false)}>Không</button><button type="button" className="primary-button" disabled={busy} onClick={() => void confirmImport(true)}>{busy ? 'Đang thay thế…' : 'Đồng ý thay thế'}</button></div>
    </Modal> : null}
  </>
}
