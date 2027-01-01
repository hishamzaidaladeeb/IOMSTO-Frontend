export type JobRequisitionType = 'INTERNAL' | 'RECRUITMENT'

export type JobRequisitionResponse = {
  id: number
  departmentId: number
  positionId?: number | null
  jobTitleId?: number | null
  jobTitle: string
  vacancyCount: number
  employmentTypeId?: number | null
  jobDescription?: string | null
  requiredQualifications?: string | null
  recruitmentEvaluationTemplateId?: number | null
  requestType?: JobRequisitionType | null
  targetStartDate?: string | null
  priority?: string | null
  needReason?: string | null
  justification?: string | null
  requiredQualification?: string | null
  minimumExperienceYears?: number | null
  requiredSkills?: string | null
  responsibilities?: string | null
  internalCoverageReason?: string | null
  workNature?: string | null
  workPattern?: string | null
  requiredCertificates?: string | null
  requestedByEmployeeId?: number | null
  createdAt: string
  openedAt?: string | null
  closedAt?: string | null
  requisitionStatus: string
  currentStage?: string | null
  currentAssigneeUserIds: string[]
  awaitingAssignment: boolean
  approvalHistory: Array<{
    stepCode: string
    stepName: string
    decision: string
    actorUserId?: string | null
    comment?: string | null
    decidedAt?: string | null
  }>
  allowedActions: string[]
}

export type JobRequisitionLookups = {
  departments: Array<{ departmentId: number; parentDepartmentId?: number | null; departmentCode: string; departmentName: string }>
  jobTitles: Array<{ jobTitleId: number; titleCode: string; titleName: string }>
  positions: Array<{ positionId: number; departmentId: number; jobTitleId: number; positionCode: string; positionName: string }>
  employmentTypes: Array<{ employmentTypeId: number; typeCode: string; typeName: string }>
  evaluationTemplates: Array<{ recruitmentEvaluationTemplateId: number; templateCode: string; templateName: string; criteria: Array<{ recruitmentEvaluationCriterionId: number; criterionCode: string; criterionName: string; weightPercent: number; maximumScore: number }> }>
}
