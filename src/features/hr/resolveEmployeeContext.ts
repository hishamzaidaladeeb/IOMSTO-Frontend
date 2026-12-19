import type { CandidateApplicationResponse, HiringRequisitionResponse } from '../../api/contracts'

export type EmployeeContext = {
  fullName: string
  email?: string | null
  departmentCode: string
  positionCode: string
  employmentTypeCode?: string | null
}

export type EmployeeContextResolution =
  | { kind: 'resolved'; context: EmployeeContext }
  | { kind: 'not-found' | 'ambiguous' | 'incomplete' }

export function resolveEmployeeContext(
  candidateApplicationId: number,
  available: Array<{
    requisition: HiringRequisitionResponse
    applications: CandidateApplicationResponse[]
  }>,
): EmployeeContextResolution {
  let context: EmployeeContext | null = null

  for (const { requisition, applications } of available) {
    const jobRequisitionId = requisition.jobRequisitionId
    if (typeof jobRequisitionId !== 'number'
      || !Number.isSafeInteger(jobRequisitionId)
      || (requisition.remainingVacancies !== undefined && requisition.remainingVacancies <= 0)) continue

    const application = applications.find((item) =>
      item.id === candidateApplicationId
      && item.jobRequisitionId === jobRequisitionId)
    if (!application) continue
    if (context) return { kind: 'ambiguous' }
    if (!requisition.departmentCode?.trim()
      || !requisition.positionCode?.trim()
      || !application.fullName?.trim()) return { kind: 'incomplete' }
    context = {
      fullName: application.fullName.trim(),
      email: application.email,
      departmentCode: requisition.departmentCode,
      positionCode: requisition.positionCode,
      employmentTypeCode: requisition.employmentTypeCode,
    }
  }

  return context ? { kind: 'resolved', context } : { kind: 'not-found' }
}
