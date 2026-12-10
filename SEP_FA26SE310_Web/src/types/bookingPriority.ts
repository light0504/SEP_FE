export type PriorityGroup='STAFF'|'STUDENT'|'REGULAR'
export const priorityLabels:Record<PriorityGroup,string>={STAFF:'Giảng viên / nhân viên',STUDENT:'Sinh viên ưu tiên',REGULAR:'Còn lại'}
export interface BookingOpening { staffOpensAt:string;priorityStudentOpensAt:string;regularOpensAt:string }
export interface BookingOpeningLead { staffMinutes: number | null; priorityStudentMinutes: number | null; regularMinutes: number | null }
export interface PriorityEntry {email:string;group:'STAFF'|'STUDENT';userId:number|null;fullName:string|null;updatedAt:string}
export interface PriorityPage {content:PriorityEntry[];page:{number:number;size:number;totalElements:number;totalPages:number}}
export interface PriorityImportResult {totalRows:number;imported:number;updated:number;skipped:number;failed:number;errors:{row:number;email:string;message:string}[]}

