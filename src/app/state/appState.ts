import type { Entry, Employee } from '@/domain/hr/types.ts'
import type { Account, HiringRequest, Notice } from '@/domain/identity/identity.ts'
import type { Correction, Project, Rules } from '@/domain/operations/operations.ts'
import type { Service } from '@/domain/transactions/transactions.ts'

/** Empty initial state is intentional: records are never fabricated in the browser. */
export const emptyAppState = {
  users: [] as Account[], requests: [] as HiringRequest[], employees: [] as Employee[], records: {} as Record<string, Entry[]>,
  projects: [] as Project[], rules: undefined as Rules | undefined, services: [] as Service[], corrections: [] as Correction[], notices: [] as Notice[],
}
