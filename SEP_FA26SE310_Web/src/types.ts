export type Page = 'tracking' | 'semesters' | 'overview' | 'trips' | 'routes' | 'incident-reports' | 'statistics' | 'users' | 'vehicles' | 'roles'

export type Trip = {
  id: string
  route: string
  date: string
  time: string
  vehicle: string
  driver: string
  booked: number
  capacity: number
  status: 'Đang hoạt động' | 'Sắp khởi hành' | 'Tạm dừng'
}

export type RouteInfo = { id: string; name: string; code: string; stops: string[]; duration: string; buses: number }
