import { useRef, useState, type FormEvent } from 'react'
import type { AdminDownload, AdminWrite } from '../services/apiClient'
import { accountRoleLabels, accountStatusLabels, type AccountImportPreview, type AccountImportResult, type AccountImportRow, type AccountValues } from '../types/accountImport'
import Modal from './Modal'
import '../styles/accountImport.css'

const PAGE_SIZE = 10
const fields: { key: keyof AccountValues; label: string }[] = [
  { key: 'fullName', label: 'Họ và Tên' }, { key: 'email', label: 'Email' },
  { key: 'studentCode', label: 'Mã số' }, { key: 'role', label: 'Vai trò' },
  { key: 'priorityLevel', label: 'Mức ưu tiên' }, { key: 'status', label: 'Trạng thái' },
]

function displayValue(field: keyof AccountValues, value: string | number | null): string {
  if (value === null || value === '') return '—'
  if (field === 'role') return accountRoleLabels[String(value)] || String(value)
  if (field === 'status') return accountStatusLabels[String(value)] || String(value)
  return String(value)
}

function PreviewCell({ item, field }: { item: AccountImportRow; field: keyof AccountValues }) {
  const change = item.changes.find(value => value.field === field)
  return <td>{change ? <div className="account-import-change">
    <del>{displayValue(field, change.before)}</del>
    <strong>{displayValue(field, change.after)}</strong>
  </div> : displayValue(field, item.after[field])}</td>
}

function isPreview(value: unknown): value is AccountImportPreview {
  if (!value || typeof value !== 'object') return false
  const preview = value as Partial<AccountImportPreview>
  return Array.isArray(preview.changes) && Array.isArray(preview.additions)
    && Array.isArray(preview.errors) && typeof preview.previewToken === 'string'
    && [...preview.changes, ...preview.additions].every(item => item && item.after
      && typeof item.after.email === 'string' && Array.isArray(item.changes))
}

export default function AccountExcelImport({ write, download, onImported }: {
  write: AdminWrite; download: AdminDownload; onImported: () => void
}) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<AccountImportPreview | null>(null)
  const [tab, setTab] = useState<'changes' | 'additions'>('changes')
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AccountImportResult | null>(null)
  const submitting = useRef(false)

  async function downloadFile(path: string, filename: string) {
    if (submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try {
      const blob = await download(path)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = filename
      document.body.appendChild(link); link.click(); link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể tải Excel.')
    } finally { submitting.current = false; setBusy(false) }
  }

  async function previewImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file || submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try {
      const form = new FormData(); form.append('file', file)
      const value = await write<unknown>('POST', '/admin/users/accounts/import/preview?compact=true', form)
      if (!isPreview(value)) throw new Error('Không thể tải bản xem trước. Vui lòng thử lại.')
      setPreview(value); setPage(0); setTab(value.changes.length ? 'changes' : 'additions')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể kiểm tra tệp.')
    } finally { submitting.current = false; setBusy(false) }
  }

  async function confirmImport() {
    if (!file || !preview || preview.errors.length || submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try {
      const form = new FormData(); form.append('file', file)
      const value = await write<AccountImportResult>('POST', '/admin/users/accounts/import/confirm?overwrite=true&previewToken=' + encodeURIComponent(preview.previewToken), form)
      if (!value || !Number.isInteger(value.created) || !Number.isInteger(value.updated)) throw new Error('Kết quả nhập không hợp lệ.')
      setResult(value); onImported()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể nhập tài khoản.')
    } finally { submitting.current = false; setBusy(false) }
  }

  function close() {
    if (submitting.current) return
    setOpen(false); setFile(null); setPreview(null); setPage(0); setError(''); setResult(null)
  }

  const rows = preview?.[tab] ?? []
  const pages = Math.ceil(rows.length / PAGE_SIZE)
  const changesCount = preview?.changes.filter(row => row.changes.length > 0).length ?? 0
  const canConfirm = !!preview && !preview.errors.length && changesCount + preview.additions.length > 0

  return <>
    <div className="users-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void downloadFile('/admin/users/accounts/export', 'fbus-accounts.xlsx')}>Xuất Excel</button>
      <button type="button" className="secondary-button" disabled={busy} onClick={() => void downloadFile('/admin/users/accounts/template', 'fbus-account-template.xlsx')}>Tải mẫu nhập liệu</button>
      <button type="button" className="primary-button" disabled={busy} onClick={() => { setError(''); setOpen(true) }}>Nhập tài khoản</button>
    </div>
    {!open && error ? <p role="alert" className="operation-error">{error}</p> : null}
    {open ? <Modal title={preview && !result ? 'Xác nhận nhập tài khoản' : 'Nhập tài khoản'} size={preview && !result ? 'wide' : 'default'} busy={busy} onClose={close}>
      {result ? <>
        <p role="status">Đã thêm {result.created} · Cập nhật {result.updated} · Không thay đổi {result.skipped}</p>
        <div className="modal-actions"><button type="button" className="primary-button" onClick={close}>Đóng</button></div>
      </> : preview ? <>
        <div className="users-view-switch" role="group" aria-label="Kết quả nhập tài khoản">
          <button type="button" disabled={busy} aria-pressed={tab === 'changes'} onClick={() => { setTab('changes'); setPage(0) }}>Thay đổi ({preview.changes.length})</button>
          <button type="button" disabled={busy} aria-pressed={tab === 'additions'} onClick={() => { setTab('additions'); setPage(0) }}>Thêm mới ({preview.additions.length})</button>
        </div>
        <div className="table-scroll account-import-preview" role="region" aria-label={tab === 'changes' ? 'Các tài khoản đã tồn tại' : 'Các tài khoản mới'} tabIndex={0}>
          <table><thead><tr><th>Dòng</th>{fields.map(field => <th key={field.key}>{field.label}</th>)}{tab === 'changes' ? <th>Kết quả</th> : null}</tr></thead>
            <tbody>{rows.length ? rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(item => <tr key={item.row}>
              <td>{item.row}</td>{fields.map(field => <PreviewCell key={field.key} field={field.key} item={item} />)}
              {tab === 'changes' ? <td>{item.changes.length ? 'Cập nhật' : 'Không thay đổi'}</td> : null}
            </tr>) : <tr><td colSpan={tab === 'changes' ? 8 : 7} className="empty-state">{tab === 'changes' ? 'Không có email đã tồn tại.' : 'Không có tài khoản mới.'}</td></tr>}</tbody>
          </table>
        </div>
        {pages > 1 ? <div className="users-pagination"><span>{rows.length} tài khoản</span><div>
          <button type="button" className="secondary-button" disabled={busy || page === 0} onClick={() => setPage(value => value - 1)}>Trước</button>
          <span>Trang {page + 1} / {pages}</span>
          <button type="button" className="secondary-button" disabled={busy || page + 1 >= pages} onClick={() => setPage(value => value + 1)}>Sau</button>
        </div></div> : null}
        {preview.errors.length ? <div role="alert" className="operation-error account-import-errors"><p>{preview.errors.length} dòng cần sửa</p><ul>{preview.errors.map(item => <li key={item.row}>Dòng {item.row}{item.email ? ` · ${item.email}` : ''}: {item.message}</li>)}</ul></div> : null}
        {error ? <p role="alert" className="operation-error">{error}</p> : null}
        <div className="modal-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => { setPreview(null); setError(''); setPage(0) }}>Chọn lại tệp</button>
          <button type="button" className="secondary-button" disabled={busy} onClick={close}>Hủy</button>
          <button type="button" className="primary-button" disabled={busy || !canConfirm} onClick={() => void confirmImport()}>{busy ? 'Đang nhập…' : 'Xác nhận nhập'}</button>
        </div>
      </> : <form onSubmit={previewImport}>
        <fieldset className="operation-fields" disabled={busy}>
          <label>Tệp Excel<input type="file" required accept=".xlsx,.xls" onChange={event => { setFile(event.target.files?.[0] ?? null); setError('') }} /></label>
        </fieldset>
        {error ? <p role="alert" className="operation-error">{error}</p> : null}
        <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={close}>Hủy</button><button type="submit" className="primary-button" disabled={busy || !file}>{busy ? 'Đang kiểm tra…' : 'Xem trước'}</button></div>
      </form>}
    </Modal> : null}
  </>
}
