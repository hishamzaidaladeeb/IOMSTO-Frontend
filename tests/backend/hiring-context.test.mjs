import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveEmployeeContext } from '../../src/features/hr/resolveEmployeeContext.ts'

const requisition = {
  jobRequisitionId: 7,
  departmentCode: 'IT',
  positionCode: 'SWE',
  employmentTypeCode: 'FULL_TIME',
  remainingVacancies: 1,
}

const application = {
  id: 21,
  jobRequisitionId: 7,
  fullName: 'Candidate Name',
  email: 'candidate@example.test',
}

test('resolves employee details only from the matching available requisition and application IDs', () => {
  assert.deepEqual(resolveEmployeeContext(21, [{ requisition, applications: [application] }]), {
    kind: 'resolved',
    context: {
      fullName: 'Candidate Name',
      email: 'candidate@example.test',
      departmentCode: 'IT',
      positionCode: 'SWE',
      employmentTypeCode: 'FULL_TIME',
    },
  })
})

test('does not match by display names when application or requisition IDs differ', () => {
  assert.deepEqual(resolveEmployeeContext(21, [{
    requisition: { ...requisition, jobRequisitionId: 8 },
    applications: [application],
  }]), { kind: 'not-found' })
})

test('stops when Backend data yields more than one matching requisition', () => {
  assert.deepEqual(resolveEmployeeContext(21, [
    { requisition, applications: [application] },
    { requisition: { ...requisition, jobRequisitionId: 9 }, applications: [{ ...application, jobRequisitionId: 9 }] },
  ]), { kind: 'ambiguous' })
})

test('does not permit employee creation when reference codes or candidate name are missing', () => {
  assert.deepEqual(resolveEmployeeContext(21, [{
    requisition: { ...requisition, positionCode: null },
    applications: [application],
  }]), { kind: 'incomplete' })
})
