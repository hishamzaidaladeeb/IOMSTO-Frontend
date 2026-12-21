export type Audit = { title: string; date: string; note?: string }[]

export type Entry = {
  id: string
  employeeId?: string
  name: string
  person: string
  dept: string
  date: string
  status: string
  detail?: string
  history?: Audit
  versions?: File[]
  values?: Record<string, string>
  link?: string
  day?: string
}

export type Employee = {
  id: string
  name: string
  job: string
  dept: string
  email: string
  phone: string
  date: string
  status: string
  balance: number
  history?: Audit
}

export const shortDate = (date = new Date()) =>
  new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', numberingSystem: 'latn' }).format(date)

export const dateAt = (offset = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return shortDate(date)
}

export const isoDay = (offset = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export const formatDay = (day: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' }).format(new Date(`${day}T12:00:00`))
    : day
