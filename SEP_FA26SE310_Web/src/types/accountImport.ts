export interface AccountValues {
  fullName: string
  email: string
  studentCode: string | null
  role: string
  priorityLevel: number
  status: string
}

export interface AccountChange {
  field: keyof AccountValues
  before: string | null
  after: string | null
}

export interface AccountImportRow {
  row: number
  userId: number | null
  before: AccountValues | null
  after: AccountValues
  changes: AccountChange[]
}

export interface AccountImportPreview {
  changes: AccountImportRow[]
  additions: AccountImportRow[]
  errors: { row: number; email: string; message: string }[]
  previewToken: string
}

export interface AccountImportResult {
  totalRows: number
  created: number
  updated: number
  skipped: number
  failed: number
}

export const accountRoleLabels: Record<string, string> = {
  ADMIN: 'Quản trị viên', STUDENT: 'Sinh viên', DRIVER: 'Tài xế', LECTURER: 'Giảng viên',
}

export const accountStatusLabels: Record<string, string> = {
  ACTIVE: 'Hoạt động', DISABLED: 'Vô hiệu hóa', LOCKED: 'Đã khóa',
}
