import { useCallback, useEffect, useRef, useState } from 'react'
import type { Project, RequestItem, RequestStatus, TaskItem, TaskStatus } from '../data'
import type { PortfolioRepository, ProjectTeamAssignments, TeamMember } from './repository'

export type LoadStatus = 'loading' | 'ready' | 'error'

type PortfolioState = {
  status: LoadStatus
  projects: Project[]
  tasks: TaskItem[]
  requests: RequestItem[]
  people: TeamMember[]
  projectTeams: ProjectTeamAssignments
  actionFailed: boolean
}

const initial: PortfolioState = { status: 'loading', projects: [], tasks: [], requests: [], people: [], projectTeams: {}, actionFailed: false }

// Loads the portfolio through the repository. Mutations are OPTIMISTIC: the screen changes at once,
// the repository confirms in the background, and a failure rolls the item back and raises actionFailed.
export function usePortfolio(repo: PortfolioRepository) {
  const [state, setState] = useState<PortfolioState>(initial)
  const latest = useRef(state)
  latest.current = state

  useEffect(() => {
    let alive = true
    Promise.all([repo.listProjects(), repo.listTasks(), repo.listRequests(), repo.listTeamMembers(), repo.listProjectTeamAssignments()])
      .then(([projects, tasks, requests, people, projectTeams]) => {
        if (alive) setState((s) => ({ ...s, status: 'ready', projects, tasks, requests, people, projectTeams }))
      })
      .catch(() => { if (alive) setState((s) => ({ ...s, status: 'error' })) })
    return () => { alive = false }
  }, [repo])

  const addProject = useCallback(async (project: Project) => {
    setState((s) => ({ ...s, projects: [project, ...s.projects], actionFailed: false }))
    try {
      const saved = await repo.createProject(project)
      setState((s) => ({ ...s, projects: s.projects.map((p) => (p.id === project.id ? saved : p)) }))
      return true
    } catch {
      setState((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== project.id), actionFailed: true }))
      return false
    }
  }, [repo])

  const updateProject = useCallback(async (project: Project) => {
    const before = latest.current.projects.find((p) => p.id === project.id)
    setState((s) => ({ ...s, projects: s.projects.map((p) => (p.id === project.id ? project : p)), actionFailed: false }))
    try {
      const saved = await repo.updateProject(project)
      setState((s) => ({ ...s, projects: s.projects.map((p) => (p.id === saved.id ? saved : p)) }))
      return true
    } catch {
      setState((s) => ({ ...s, projects: before ? s.projects.map((p) => (p.id === before.id ? before : p)) : s.projects, actionFailed: true }))
      return false
    }
  }, [repo])

  const changeTaskStatus = useCallback(async (id: number, status: TaskStatus) => {
    const before = latest.current.tasks.find((t) => t.id === id)
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, status } : t)), actionFailed: false }))
    try {
      const saved = await repo.setTaskStatus(id, status)
      setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === saved.id ? saved : t)) }))
    } catch {
      setState((s) => ({ ...s, tasks: before ? s.tasks.map((t) => (t.id === before.id ? before : t)) : s.tasks, actionFailed: true }))
    }
  }, [repo])

  const assignTaskOwner = useCallback(async (id: number, owner: string) => {
    const before = latest.current.tasks.find((task) => task.id === id)
    setState((s) => ({ ...s, tasks: s.tasks.map((task) => task.id === id ? { ...task, owner } : task), actionFailed: false }))
    try {
      const saved = await repo.assignTaskOwner(id, owner)
      setState((s) => ({ ...s, tasks: s.tasks.map((task) => task.id === saved.id ? saved : task) }))
      return true
    } catch {
      setState((s) => ({ ...s, tasks: before ? s.tasks.map((task) => task.id === before.id ? before : task) : s.tasks, actionFailed: true }))
      return false
    }
  }, [repo])

  const createTeamMember = useCallback(async (member: TeamMember) => {
    setState((s) => ({ ...s, actionFailed: false }))
    try {
      const saved = await repo.createTeamMember(member)
      setState((s) => ({ ...s, people: [...s.people, saved] }))
      return true
    } catch {
      setState((s) => ({ ...s, actionFailed: true }))
      return false
    }
  }, [repo])

  const updateTeamMember = useCallback(async (previousName: string, member: TeamMember) => {
    setState((s) => ({ ...s, actionFailed: false }))
    try {
      const saved = await repo.updateTeamMember(previousName, member)
      setState((s) => ({
        ...s,
        people: s.people.map((person) => person.name === previousName ? saved : person),
        projects: s.projects.map((project) => project.manager === previousName ? { ...project, manager: saved.name } : project),
        tasks: s.tasks.map((task) => task.owner === previousName ? { ...task, owner: saved.name } : task),
        requests: s.requests.map((request) => request.requester === previousName ? { ...request, requester: saved.name } : request),
        projectTeams: Object.fromEntries(Object.entries(s.projectTeams).map(([projectId, members]) => [
          projectId,
          members.map((name) => name === previousName ? saved.name : name),
        ])),
      }))
      return true
    } catch {
      setState((s) => ({ ...s, actionFailed: true }))
      return false
    }
  }, [repo])

  const addProjectTeamMember = useCallback(async (projectId: string, memberName: string) => {
    const before = latest.current.projectTeams[projectId] ?? []
    setState((s) => ({ ...s, projectTeams: { ...s.projectTeams, [projectId]: [...before, memberName] }, actionFailed: false }))
    try {
      const saved = await repo.addProjectTeamMember(projectId, memberName)
      setState((s) => ({ ...s, projectTeams: { ...s.projectTeams, [projectId]: saved } }))
      return true
    } catch {
      setState((s) => ({ ...s, projectTeams: { ...s.projectTeams, [projectId]: before }, actionFailed: true }))
      return false
    }
  }, [repo])

  const removeProjectTeamMember = useCallback(async (projectId: string, memberName: string) => {
    const before = latest.current.projectTeams[projectId] ?? []
    setState((s) => ({ ...s, projectTeams: { ...s.projectTeams, [projectId]: before.filter((name) => name !== memberName) }, actionFailed: false }))
    try {
      const saved = await repo.removeProjectTeamMember(projectId, memberName)
      setState((s) => ({ ...s, projectTeams: { ...s.projectTeams, [projectId]: saved } }))
      return true
    } catch {
      setState((s) => ({ ...s, projectTeams: { ...s.projectTeams, [projectId]: before }, actionFailed: true }))
      return false
    }
  }, [repo])

  const decideRequest = useCallback(async (id: string, next: RequestStatus, note?: string) => {
    const before = latest.current.requests.find((r) => r.id === id)
    setState((s) => ({ ...s, requests: s.requests.map((r) => (r.id === id ? { ...r, status: next, decisionNote: note ?? r.decisionNote } : r)), actionFailed: false }))
    try {
      const saved = await repo.decideRequest(id, next, note)
      setState((s) => ({ ...s, requests: s.requests.map((r) => (r.id === saved.id ? saved : r)) }))
    } catch {
      setState((s) => ({ ...s, requests: before ? s.requests.map((r) => (r.id === before.id ? before : r)) : s.requests, actionFailed: true }))
    }
  }, [repo])

  return {
    ...state,
    addProject,
    updateProject,
    changeTaskStatus,
    assignTaskOwner,
    createTeamMember,
    updateTeamMember,
    addProjectTeamMember,
    removeProjectTeamMember,
    decideRequest,
  }
}
