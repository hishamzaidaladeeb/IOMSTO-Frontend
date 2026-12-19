import assert from 'node:assert/strict'
import test from 'node:test'
import { createDemoRepository } from '../../src/data/repository.ts'

const demoMember = {
  name: 'مها تجريبية',
  role: 'محللة بيانات',
  initials: 'مت',
  color: 'teal',
}

test('creates and renames preview employees while keeping task assignments consistent', async () => {
  const repository = createDemoRepository()
  await repository.createTeamMember(demoMember)
  await repository.assignTaskOwner(1, demoMember.name)

  assert.equal((await repository.listTeamMembers()).at(-1)?.name, demoMember.name)

  await repository.updateTeamMember(demoMember.name, { ...demoMember, name: 'مها معدلة' })
  assert.equal((await repository.listTeamMembers()).at(-1)?.name, 'مها معدلة')
  assert.equal((await repository.listTasks()).find((task) => task.id === 1)?.owner, 'مها معدلة')
})

test('rejects duplicate preview employees', async () => {
  const repository = createDemoRepository()
  await assert.rejects(repository.createTeamMember({
    ...demoMember,
    name: ' هشام زيد ثابت الأديب ',
  }), /already exists/)
})

test('renaming a preview employee updates manager and requester display references', async () => {
  const repository = createDemoRepository()
  const previousName = 'هشام زيد ثابت الأديب'
  const member = (await repository.listTeamMembers()).find((person) => person.name === previousName)
  assert.ok(member)

  await repository.updateTeamMember(previousName, { ...member, name: 'هشام تجريبي معدّل' })
  assert.equal((await repository.listProjects()).find((project) => project.id === 'atlas')?.manager, 'هشام تجريبي معدّل')
  assert.equal((await repository.listRequests()).find((request) => request.id === 'RQ-101')?.requester, 'هشام تجريبي معدّل')
})

test('assigns a task only to an available preview employee', async () => {
  const repository = createDemoRepository()
  await repository.createTeamMember(demoMember)

  const assigned = await repository.assignTaskOwner(1, demoMember.name)
  assert.equal(assigned.owner, demoMember.name)
  await assert.rejects(repository.assignTaskOwner(1, 'مستخدم غير معروف'), /unknown team member/)
})

test('adds and removes project team members and follows employee renames', async () => {
  const repository = createDemoRepository()
  await repository.createTeamMember(demoMember)

  assert.deepEqual(await repository.addProjectTeamMember('atlas', demoMember.name), [demoMember.name])
  await assert.rejects(repository.addProjectTeamMember('atlas', demoMember.name), /already assigned/)

  await repository.updateTeamMember(demoMember.name, { ...demoMember, name: 'مها معدلة' })
  assert.deepEqual((await repository.listProjectTeamAssignments()).atlas, ['مها معدلة'])
  assert.deepEqual(await repository.removeProjectTeamMember('atlas', 'مها معدلة'), [])
})
