export type CurrentUserDepartmentScope = {
  departmentId: number
  departmentCode: string
  departmentName: string
  roles: string[]
  permissions: string[]
}
export type CurrentUserProjectScope = { projectId: number; projectCode: string; projectName: string; permissions: string[] }
export type CurrentUserTeamScope = { teamId: number; teamCode: string; teamName: string; joinedOn: string; roles: string[]; isLeader: boolean }
