import { brand } from '@/config/brand'
import type { TaskDetails } from '@/types/tasks'
import type { Projects } from '@/types/project'

/**
 * Entry generik untuk tampilan kalender Tugas, Peluang, dan Event.
 * `kind` membedakan sumber data agar UI bisa memakai warna/ikon berbeda.
 */
export interface CalendarEntry {
  id: string
  kind: 'task' | 'project' | 'event'
  title: string
  subtitle: string
  statusLabel: string
  statusKey: string
  date: Date
  dateKey: string
  rawTask?: TaskDetails
  rawProject?: Projects
}

/** Kontrak sementara untuk data Event dari backend yang akan diintegrasikan. */
export interface CalendarEvent {
  id: string | number
  title: string
  date: string
  status?: string
  subtitle?: string
}

function normalizeText(value: unknown, fallback = ''): string {
  if (value == null) return fallback
  const text = String(value).trim()
  return !text || text === '-' ? fallback : text
}

function toResourceKey(value: unknown, fallback = 'unknown'): string {
  return (
    normalizeText(value, fallback)
      .toLocaleLowerCase('id-ID')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || fallback
  )
}

/** Parse YYYY-MM-DD (atau YYYY-MM-DD HH:mm:ss) jadi tengah malam lokal. */
export function parseLocalDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return null
  const date = new Date(year, month - 1, day, 0, 0, 0, 0)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  )
    return null
  return date
}

export function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function mapTaskToCalendarEntry(task: TaskDetails): CalendarEntry | null {
  const date =
    parseLocalDate(task.scheduledAt) || parseLocalDate(task.dueDate)
  if (!date) return null

  const status = normalizeText(task.status, 'Unknown')
  return {
    id: `task-${task.id}`,
    kind: 'task',
    title: normalizeText(task.title, 'Tugas tanpa judul'),
    subtitle: normalizeText(task.hospital, 'Tanpa faskes'),
    statusLabel: status,
    statusKey: toResourceKey(status),
    date,
    dateKey: dateKey(date),
    rawTask: task,
  }
}

export function mapProjectToCalendarEntry(
  project: Projects,
): CalendarEntry | null {
  const date = parseLocalDate(project.expectedCloseDate)
  if (!date) return null

  const stage = normalizeText(project.stageName, 'Tanpa tahap')
  return {
    id: `project-${project.id}`,
    kind: 'project',
    title: normalizeText(project.projectName, 'Peluang tanpa nama'),
    subtitle: normalizeText(project.companyName, 'Tanpa faskes'),
    statusLabel: stage,
    statusKey: toResourceKey(stage),
    date,
    dateKey: dateKey(date),
    rawProject: project,
  }
}

export function mapEventToCalendarEntry(event: CalendarEvent): CalendarEntry | null {
  const date = parseLocalDate(event.date)
  if (!date) return null
  const status = normalizeText(event.status, 'Event')
  return {
    id: `event-${event.id}`,
    kind: 'event',
    title: normalizeText(event.title, 'Event tanpa judul'),
    subtitle: normalizeText(event.subtitle),
    statusLabel: status,
    statusKey: toResourceKey(status),
    date,
    dateKey: dateKey(date),
  }
}

/** Warna aksen per kind + status, dipakai sebagai border/dot kartu entry. */
export function entryAccent(entry: CalendarEntry): string {
  if (entry.kind === 'event') return '#a855f7'
  if (entry.kind === 'project') {
    return '#10b981'
  }
  return brand.primaryColor
}
