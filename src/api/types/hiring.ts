export type HiringRequestRecord = {
  id: number
  candidateApplicationId: number
  jobOfferId: number
  status: string
  rejectionReason?: string | null
  employeeId?: number | null
  approvals: Array<{
    id: number
    stepOrder: number
    stepCode: string
    approverRole: string
    decision: string
    decidedByUserId?: string | null
    decidedAt?: string | null
    reason?: string | null
  }>
}
