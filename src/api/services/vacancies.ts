import type { VacancyFilters, VacancyPage, VacancyResponse } from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalString, isPage, isRecord } from '../validation.ts'

function isVacancy(value: unknown): value is VacancyResponse {
  return isRecord(value)
    && isInteger(value.id)
    && isOptionalString(value.jobTitle)
    && isInteger(value.vacancyCount)
    && isOptionalString(value.departmentName)
    && isOptionalString(value.employmentTypeName)
    && isOptionalString(value.jobDescription)
    && isOptionalString(value.requiredQualifications)
    && isOptionalString(value.targetStartDate)
    && isOptionalString(value.openedAt)
}

export function createVacancyService(client: ApiClient) {
  return {
    listVacancies(filters: VacancyFilters, signal?: AbortSignal) {
      const query = client.queryString({
        Search: filters.search,
        DepartmentId: filters.departmentId,
        EmploymentTypeId: filters.employmentTypeId,
        Page: filters.page,
        PageSize: filters.pageSize,
      })
      return client.json(`/api/vacancies${query}`, (value): value is VacancyPage => isPage(value, isVacancy), { signal })
    },
    getVacancy(id: number, signal?: AbortSignal) {
      return client.json(`/api/vacancies/${id}`, isVacancy, { signal })
    },
  }
}
