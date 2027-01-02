const assert = require('node:assert/strict')

;(async () => {
  const { calculateAttendanceStats, lateMinutesFromActual, formatDuration } = await import('../src/features/attendance/attendanceStats.ts')
  const rules = { start: '08:00', grace: 10 }
  const entry = (id, day, input, status = 'حاضر', employeeId = 'E1') => ({ id, day, employeeId, person: 'Test', name: 'Attendance', dept: 'HR', date: day, status, values: input ? { in: input } : {} })
  const period = { from: '2027-01-01', to: '2027-01-31' }
  const leave = (state = 'approved', employee = 'E1') => ({ kind: 'leave', state, employee, period: ['2027-01-05', '2027-01-06'] })

  assert.equal(calculateAttendanceStats([entry('a', '2027-01-02', '08:05')], rules, period).attendanceDays, 1)
  assert.deepEqual(calculateAttendanceStats([entry('a', '2027-01-02', '08:20')], rules, period), { attendanceDays: 1, leaveDays: 0, lateDays: 1, totalLateMinutes: 10, averageLateMinutes: 10, confirmedAbsenceDays: undefined })
  assert.equal(calculateAttendanceStats([entry('a', '2027-01-02', undefined, 'غائب')], rules, period, [], new Set(['2027-01-02'])).confirmedAbsenceDays, 1)
  assert.equal(calculateAttendanceStats([], rules, period, [leave()]).leaveDays, 2)
  assert.equal(calculateAttendanceStats([], rules, period, [leave('pending'), leave('rejected')]).leaveDays, 0)
  assert.equal(calculateAttendanceStats([entry('a', '2027-01-02', '08:20'), entry('duplicate', '2027-01-02', '08:20')], rules, period).lateDays, 1)
  assert.equal(calculateAttendanceStats([entry('a', '2027-01-02', undefined)], rules, period).lateDays, 0)
  assert.equal(calculateAttendanceStats([entry('a', '2027-01-02', '09:25')], rules, period).totalLateMinutes, 75)
  assert.equal(calculateAttendanceStats([entry('a', '2027-01-02', undefined, 'غائب')], rules, period).confirmedAbsenceDays, undefined)
  assert.equal(calculateAttendanceStats([], rules, period).attendanceDays, 0)
  assert.equal(lateMinutesFromActual(entry('a', '2027-01-02', '08:20'), rules), 10)
  assert.equal(formatDuration(335), '5 ساعات و35 دقيقة')
  console.log('attendance-stats: 11 cases passed')
})().catch(error => {
  console.error(error)
  process.exitCode = 1
})
