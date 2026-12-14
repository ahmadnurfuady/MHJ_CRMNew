import { api } from '@/services/api'

export interface NotifMonitorSummary {
  notifications: { total: number; unread: number; today: number; week: number }
  devices: { total: number; by_platform: Record<string, number>; users: number }
  trend: { day: string; total: number }[]
}

export interface NotifMonitorItem {
  id: number
  user_id: number
  user_name: string | null
  user_cabang: string | null
  type: string
  title: string | null
  body: string
  is_read: boolean
  created_at: string
  read_at: string | null
  /** Jumlah perangkat push (FCM) milik user penerima. 0 = push tidak sampai ke HP/browser. */
  device_count: number
}

export interface NotifMonitorPage {
  data: NotifMonitorItem[]
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface NotifMonitorFilter {
  search?: string
  status?: 'all' | 'read' | 'unread'
  date_from?: string
  date_to?: string
  page?: number
  per_page?: number
}

export interface NotifDevice {
  id: number
  user_id: number
  user_name: string | null
  platform: string
  registered_at: string
  last_seen_at: string
}

function clean(params: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))
}

export async function fetchNotifSummary(): Promise<NotifMonitorSummary> {
  const res = await api.get<NotifMonitorSummary>('/notification-monitor/summary')
  return res.data
}

export async function fetchNotifList(filter: NotifMonitorFilter): Promise<NotifMonitorPage> {
  const res = await api.get<NotifMonitorPage>('/notification-monitor/list', { params: clean(filter) })
  return res.data
}

export async function fetchNotifDevices(search = ''): Promise<NotifDevice[]> {
  const res = await api.get<{ data: NotifDevice[] }>('/notification-monitor/devices', {
    params: clean({ search }),
  })
  return res.data?.data ?? []
}
