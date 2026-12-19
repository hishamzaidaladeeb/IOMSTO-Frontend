// Data-access boundary for the UI.
// The UI talks only to `PortfolioRepository`. Today the only implementation is an in-memory DEMO
// (see createDemoRepository). When the Backend contract is agreed, add an API implementation of the
// same interface and switch the factory in App.tsx; no page component needs to change.
//
// Nothing here persists: a page reload restores the demo seed data.
import {
  demoProjects, demoRequests, projectTasks, teamMembers,
  type Project, type RequestItem, type RequestStatus, type TaskItem, type TaskStatus,
} from '../data.ts'

export type TeamMember = (typeof teamMembers)[number]
export type ProjectTeamAssignments = Record<string, string[]>

export interface PortfolioRepository {
  listProjects(): Promise<Project[]>
  createProject(project: Project): Promise<Project>
  updateProject(project: Project): Promise<Project>
  listTasks(): Promise<TaskItem[]>
  setTaskStatus(id: number, status: TaskStatus): Promise<TaskItem>
  assignTaskOwner(id: number, owner: string): Promise<TaskItem>
  listRequests(): Promise<RequestItem[]>
  decideRequest(id: string, next: RequestStatus, note?: string): Promise<RequestItem>
  listTeamMembers(): Promise<TeamMember[]>
  createTeamMember(member: TeamMember): Promise<TeamMember>
  updateTeamMember(previousName: string, member: TeamMember): Promise<TeamMember>
  listProjectTeamAssignments(): Promise<ProjectTeamAssignments>
  addProjectTeamMember(projectId: string, memberName: string): Promise<string[]>
  removeProjectTeamMember(projectId: string, memberName: string): Promise<string[]>
}

// Yields to the event loop so callers always handle results asynchronously, as they would with a network call.
const boundary = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

export function createDemoRepository(): PortfolioRepository {
  let projects: Project[] = structuredClone(demoProjects)
  let tasks: TaskItem[] = structuredClone(projectTasks)
  let requests: RequestItem[] = structuredClone(demoRequests)
  let people: TeamMember[] = teamMembers.map((member) => ({ ...member }))
  const projectTeams: ProjectTeamAssignments = {}
  const normalizeName = (name: string) => name.trim().toLocaleLowerCase('ar')

  return {
    async listProjects() { await boundary(); return projects.map((p) => ({ ...p })) },
    async createProject(project) {
      await boundary()
      if (projects.some((p) => p.id === project.id)) throw new Error(`duplicate project id ${project.id}`)
      projects = [project, ...projects]
      return { ...project }
    },
    async updateProject(project) {
      await boundary()
      if (!projects.some((p) => p.id === project.id)) throw new Error(`unknown project id ${project.id}`)
      projects = projects.map((p) => (p.id === project.id ? project : p))
      return { ...project }
    },
    async listTasks() { await boundary(); return tasks.map((t) => ({ ...t })) },
    async setTaskStatus(id, status) {
      await boundary()
      const current = tasks.find((t) => t.id === id)
      if (!current) throw new Error(`unknown task id ${id}`)
      const updated = { ...current, status }
      tasks = tasks.map((t) => (t.id === id ? updated : t))
      return { ...updated }
    },
    async assignTaskOwner(id, owner) {
      await boundary()
      if (!people.some((member) => member.name === owner)) throw new Error(`unknown team member ${owner}`)
      const current = tasks.find((task) => task.id === id)
      if (!current) throw new Error(`unknown task id ${id}`)
      const updated = { ...current, owner }
      tasks = tasks.map((task) => task.id === id ? updated : task)
      return { ...updated }
    },
    async listRequests() { await boundary(); return requests.map((r) => ({ ...r })) },
    async decideRequest(id, next, note) {
      await boundary()
      const current = requests.find((r) => r.id === id)
      if (!current) throw new Error(`unknown request id ${id}`)
      const updated = { ...current, status: next, decisionNote: note ?? current.decisionNote }
      requests = requests.map((r) => (r.id === id ? updated : r))
      return { ...updated }
    },
    async listTeamMembers() { await boundary(); return people.map((m) => ({ ...m })) },
    async createTeamMember(member) {
      await boundary()
      if (!member.name.trim() || !member.role.trim()) throw new Error('member name and role are required')
      if (people.some((person) => normalizeName(person.name) === normalizeName(member.name))) {
        throw new Error('team member already exists')
      }
      const created = { ...member, name: member.name.trim(), role: member.role.trim() }
      people = [...people, created]
      return { ...created }
    },
    async updateTeamMember(previousName, member) {
      await boundary()
      if (!member.name.trim() || !member.role.trim()) throw new Error('member name and role are required')
      if (!people.some((person) => person.name === previousName)) throw new Error(`unknown team member ${previousName}`)
      if (people.some((person) => person.name !== previousName && normalizeName(person.name) === normalizeName(member.name))) {
        throw new Error('team member already exists')
      }
      const updated = { ...member, name: member.name.trim(), role: member.role.trim() }
      people = people.map((person) => person.name === previousName ? updated : person)
      projects = projects.map((project) => project.manager === previousName ? { ...project, manager: updated.name } : project)
      tasks = tasks.map((task) => task.owner === previousName ? { ...task, owner: updated.name } : task)
      requests = requests.map((request) => request.requester === previousName ? { ...request, requester: updated.name } : request)
      for (const [projectId, members] of Object.entries(projectTeams)) {
        projectTeams[projectId] = members.map((name) => name === previousName ? updated.name : name)
      }
      return { ...updated }
    },
    async listProjectTeamAssignments() {
      await boundary()
      return Object.fromEntries(Object.entries(projectTeams).map(([projectId, members]) => [projectId, [...members]]))
    },
    async addProjectTeamMember(projectId, memberName) {
      await boundary()
      if (!projects.some((project) => project.id === projectId)) throw new Error(`unknown project id ${projectId}`)
      if (!people.some((member) => member.name === memberName)) throw new Error(`unknown team member ${memberName}`)
      const members = projectTeams[projectId] ?? []
      if (members.includes(memberName)) throw new Error('team member is already assigned to this project')
      projectTeams[projectId] = [...members, memberName]
      return [...projectTeams[projectId]]
    },
    async removeProjectTeamMember(projectId, memberName) {
      await boundary()
      const members = projectTeams[projectId]
      if (!members || !members.includes(memberName)) throw new Error('project team assignment not found')
      projectTeams[projectId] = members.filter((name) => name !== memberName)
      return [...projectTeams[projectId]]
    },
  }
}
