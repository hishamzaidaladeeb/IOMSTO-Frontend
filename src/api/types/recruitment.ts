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
  targetStartDate?: string | null
  openedAt?: string | null
}
