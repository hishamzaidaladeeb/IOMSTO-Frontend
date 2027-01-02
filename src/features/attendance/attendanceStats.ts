type Entry = {
  id: string
  employeeId?: string
  person: string
  name: string
  dept: string
  date: string
  status: string
  day?: string
  values?: Record<string, string>
}
type Rules = { start: string; grace: number }
type Service = { kind: string; state: string; employee: string; period?: [string, string] }

export type AttendancePeriod = { from: string; to: string }
export type AttendanceDetail = {
  entry: Entry
  day: string
  actualIn?: string
  expectedStart?: string
  lateMinutes?: number
  status: string
  note?: string
}

export type AttendanceStats = {
  attendanceDays: number
  leaveDays: number
  lateDays: number
  totalLateMinutes: number
  averageLateMinutes?: number
  confirmedAbsenceDays?: number
}

const isoDayPattern = /^\d{4}-\d{2}-\d{2}$/
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

function timeToMinutes(value: string | undefined): number | undefined {
  if (!value || !timePattern.test(value)) return undefined
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
}

function inPeriod(day: string, period: AttendancePeriod): boolean {
  return isoDayPattern.test(day) && day >= period.from && day <= period.to
}

function datesBetween(from: string, to: string): string[] {
  if (!isoDayPattern.test(from) || !isoDayPattern.test(to) || from > to) return []
  const result: string[] = []
  const cursor = new Date(`${from}T12:00:00`)
  const end = new Date(`${to}T12:00:00`)
  while (cursor <= end) {
    result.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`)
    cursor.setDate(cursor.getDate() + 1)
  }
  return result
}

function uniqueEntries(rows: Entry[], period: AttendancePeriod): Entry[] {
  const byDay = new Map<string, Entry>()
  for (const row of rows) {
    const day = row.day ?? ''
    if (!row.employeeId || !inPeriod(day, period)) continue
    const key = `${row.employeeId}:${day}`
    const previous = byDay.get(key)
    if (!previous || (!previous.values?.in && row.values?.in)) byDay.set(key, row)
  }
  return [...byDay.values()].sort((a, b) => (a.day ?? '').localeCompare(b.day ?? ''))
}

function approvedLeaveDays(leaves: Service[], period: AttendancePeriod): Set<string> {
  const days = new Set<string>()
  for (const leave of leaves) {
    if (leave.kind !== 'leave' || leave.state !== 'approved' || !leave.period) continue
    const [start, end] = leave.period
    const from = start > period.from ? start : period.from
    const to = end < period.to ? end : period.to
    for (const day of datesBetween(from, to)) days.add(`${leave.employee}:${day}`)
  }
  return days
}

export function lateMinutesFromActual(entry: Entry, rules: Rules): number | undefined {
  const actual = timeToMinutes(entry.values?.in)
  const expected = timeToMinutes(rules.start)
  if (actual === undefined || expected === undefined || !Number.isInteger(rules.grace) || rules.grace < 0) return undefined
  return Math.max(0, actual - expected - rules.grace)
}

export function formatDuration(minutes: number | undefined): string {
  if (minutes === undefined) return 'غير متاح'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} دقيقة`
  const hourLabel = hours === 1 ? 'ساعة' : 'ساعات'
  if (!rest) return `${hours} ${hourLabel}`
  return `${hours} ${hourLabel} و${rest} دقيقة`
}

export function attendanceDetails(rows: Entry[], rules: Rules, period: AttendancePeriod, statusOf: (entry: Entry) => string): AttendanceDetail[] {
  return uniqueEntries(rows, period).map(entry => {
    const late = lateMinutesFromActual(entry, rules)
    return {
      entry,
      day: entry.day!,
      actualIn: entry.values?.in || undefined,
      expectedStart: timeToMinutes(rules.start) === undefined ? undefined : rules.start,
      lateMinutes: late,
      status: statusOf(entry),
      note: !entry.values?.in ? 'وقت الحضور الفعلي غير متوفر.' : undefined,
    }
  })
}

export function calculateAttendanceStats(
  rows: Entry[],
  rules: Rules,
  period: AttendancePeriod,
  leaves: Service[] = [],
  workDates?: ReadonlySet<string>,
): AttendanceStats {
  const entries = uniqueEntries(rows, period)
  const leaveDays = approvedLeaveDays(leaves, period)
  const attendanceDays = entries.filter(entry => !!entry.values?.in).length
  const lateValues = entries.map(entry => lateMinutesFromActual(entry, rules)).filter((value): value is number => value !== undefined && value > 0)
  const confirmedAbsenceDays = workDates
    ? entries.filter(entry => entry.status === 'غائب' && !!entry.employeeId && !!entry.day && workDates.has(entry.day) && !leaveDays.has(`${entry.employeeId}:${entry.day}`)).length
    : undefined
  return {
    attendanceDays,
    leaveDays: leaveDays.size,
    lateDays: lateValues.length,
    totalLateMinutes: lateValues.reduce((total, value) => total + value, 0),
    averageLateMinutes: lateValues.length ? Math.round(lateValues.reduce((total, value) => total + value, 0) / lateValues.length) : undefined,
    confirmedAbsenceDays,
  }
}
