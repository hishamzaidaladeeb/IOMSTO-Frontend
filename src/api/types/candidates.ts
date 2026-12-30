export type CandidateApplication = {
  id: number
  jobRequisitionId: number
  candidateId: number
  fullName: string
  email: string
  status: string
  appliedAt: string
}
export type CandidateApplicationStatus = 'SCREENING' | 'INTERVIEW' | 'OFFERED' | 'REJECTED' | 'WITHDRAWN'
export type CandidateStageHistory = { id: number; candidateApplicationId: number; jobRequisitionId: number; previousRecruitmentStageId?: number | null; recruitmentStageId: number; previousApplicationStatus?: string | null; applicationStatus: string; changedAt: string; notes?: string | null; changeReason?: string | null }
export type CandidateDocument = { documentId: number; documentType: string; title?: string | null; note?: string | null; fileName: string; contentType: string; sizeBytes: number; versionNumber: number; status: string; isCurrent: boolean; submittedAt: string }
export type CandidateEvaluation = { id: number; candidateApplicationId: number; candidateInterviewId?: number | null; templateId: number; evaluatorEmployeeId: number; status: string; recommendation?: string | null; overallScore?: number | null; evaluationNotes?: string | null; createdAt: string; submittedAt?: string | null; items: Array<{ criterionId: number; score: number; comments?: string | null }> }
