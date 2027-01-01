export type CandidateInterview = {
  id: number
  candidateApplicationId: number
  scheduledStart: string
  scheduledEnd: string
  mode: string
  status: string
  result: string
  notes?: string | null
}

export type JobOffer = {
  id: number
  candidateApplicationId: number
  offerNumber: string
  status: string
  offeredJobTitle: string
  issuedAt?: string | null
  expiresAt?: string | null
  respondedAt?: string | null
}

export type Vacancy = {
  id: number
  jobTitle: string
  vacancyCount: number
  departmentName: string
  employmentTypeName?: string | null
  jobDescription?: string | null
  requiredQualifications?: string | null
  requiredQualification?: string | null
  minimumExperienceYears?: number | null
  requiredSkills?: string | null
  responsibilities?: string | null
  workNature?: string | null
  workPattern?: string | null
  requiredCertificates?: string | null
  targetStartDate?: string | null
  openedAt?: string | null
}

export type PublicVacancyPage = {
  items: Vacancy[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export type CandidatePortalReceipt = {
  reference: string
  accessToken: string
  accessTokenExpiresAt: string
}

export type CandidatePortalTracking = {
  reference: string
  jobTitle: string
  status: string
  appliedAt: string
  stages: Array<{ status: string; changedAt: string }>
}

export type CandidatePortalDocument = {
  documentId: number
  documentType: string
  title?: string | null
  fileName: string
  status: string
  submittedAt: string
}
