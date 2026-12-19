import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, apiErrorMessage as backendErrorMessage, createBackendApi } from '../../src/api/index.ts'

const session = {
  accessToken: 'mock-access-token',
  tokenType: 'Bearer',
  expiresAt: '2027-01-01T00:00:00.000Z',
  mustChangePassword: false,
}

const employee = {
  employeeId: 31,
  employeeNumber: 'E-31',
  fullName: 'Test Employee',
  departmentName: 'Operations',
  jobTitle: 'Analyst',
  employmentStatus: 'Active',
}

const requisition = {
  id: 52,
  departmentId: 2,
  jobTitle: 'Engineer',
  vacancyCount: 2,
  requisitionStatus: 'Draft',
}

const vacancy = {
  id: 52,
  jobTitle: 'Engineer',
  vacancyCount: 2,
  departmentName: 'Operations',
}

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => body instanceof Blob ? body : new Blob([typeof body === 'string' ? body : JSON.stringify(body)]),
  }
}

test('lists and creates employees using Bearer auth and the documented employee contract', async () => {
  const requests = []
  const api = createBackendApi({
    baseUrl: 'https://api.example.test/',
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      return requests.length === 1 ? response(200, [employee]) : response(201, employee)
    },
  })

  test('loads the documented HR dashboard report with date filters and validates its response', async () => {
    let request
    const report = {
      totalEmployees: 12,
      activeEmployees: 10,
      inactiveEmployees: 2,
      byDepartment: [{ code: 'OPS', name: 'Operations', count: 10 }],
      byStatus: [{ code: 'ACTIVE', name: 'Active', count: 10 }],
      pendingHiringRequests: 3,
      rejectedHiringRequests: 1,
      newHiresLast30Days: 2,
      terminationsLast30Days: 0,
    }
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        request = { url, options }
        return response(200, report)
      },
    })

    assert.deepEqual(await api.getHrDashboard(session, { from: '2026-12-01', to: '2026-12-19' }), report)
    assert.equal(request.url, '/api/hr/reports/dashboard?from=2026-12-01&to=2026-12-19')
    assert.equal(request.options.headers.Authorization, 'Bearer mock-access-token')
  })

  test('rejects malformed HR dashboard report fields instead of rendering fabricated values', async () => {
    for (const body of [
      { totalEmployees: '248' },
      { byDepartment: [{ name: 'Operations', count: '12' }] },
      { activeEmployees: null },
    ]) {
      const api = createBackendApi({ fetchImpl: async () => response(200, body) })
      await assert.rejects(
        api.getHrDashboard(session),
        (error) => error instanceof ApiError && error.kind === 'invalid_response',
      )
    }
  })
  const employeeInput = {
    employeeNumber: 'E-32',
    fullName: 'Another Employee',
    departmentCode: 'OPS',
    positionCode: 'ANL',
    employmentTypeCode: 'FT',
    workPatternCode: 'STD',
    email: 'employee@example.test',
  }

  assert.deepEqual(await api.listEmployees(session), [employee])
  assert.deepEqual(await api.createEmployee(session, employeeInput), employee)
  assert.equal(requests[0].options.headers.Authorization, 'Bearer mock-access-token')
  assert.equal(requests[1].url, 'https://api.example.test/api/employees')
  assert.equal(requests[1].options.method, 'POST')
  assert.deepEqual(JSON.parse(requests[1].options.body), employeeInput)
})

test('rejects employee creation responses that omit the required hired employee id', async () => {
  const api = createBackendApi({
    fetchImpl: async () => response(201, { fullName: 'Test Employee' }),
  })

  await assert.rejects(
    api.createEmployee(session, {
      employeeNumber: 'E-32',
      fullName: 'Test Employee',
      departmentCode: 'OPS',
      positionCode: 'ANL',
      workPatternCode: 'STD',
    }),
    (error) => error instanceof ApiError && error.kind === 'invalid_response',
  )
})

test('requests an employee account invitation with no body and requires 202', async () => {
  let request
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(202, null)
    },
  })

  await api.inviteEmployee(session, 31)
  assert.equal(request.url, '/api/employees/31/account-invitations')
  assert.equal(request.options.method, 'POST')
  assert.equal(request.options.body, undefined)
})

test('lists hiring requisitions for employee creation using the secured endpoint', async () => {
  const hiringRequisition = {
    jobRequisitionId: 52,
    jobTitle: 'Engineer',
    departmentId: 2,
    departmentCode: 'OPS',
    departmentName: 'Operations',
    positionCode: 'ENG',
    vacancyCount: 2,
    hiredCount: 0,
    remainingVacancies: 2,
  }
  let request
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(200, [hiringRequisition])
    },
  })

  test('searches employees with Swagger query names and Bearer authentication', async () => {
    const requests = []
    const searchResult = {
      items: [{ ...employee, email: 'employee@example.test' }],
      page: 1,
      pageSize: 20,
      totalCount: 1,
      totalPages: 1,
    }
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        return response(200, searchResult)
      },
    })

    assert.deepEqual(await api.searchEmployees(session, {
      query: 'employee',
      departmentCode: 'OPS',
      statusCode: 'ACTIVE',
      page: 1,
      pageSize: 20,
    }), searchResult)
    const query = new URL(requests[0].url, 'https://example.test').searchParams
    assert.equal(requests[0].url.split('?')[0], '/api/employees/search')
    assert.equal(query.get('Query'), 'employee')
    assert.equal(query.get('DepartmentCode'), 'OPS')
    assert.equal(query.get('StatusCode'), 'ACTIVE')
    assert.equal(query.get('Page'), '1')
    assert.equal(query.get('PageSize'), '20')
    assert.equal(requests[0].options.headers.Authorization, 'Bearer mock-access-token')

    await api.searchEmployees(session, { page: 2, pageSize: 20 })
    const secondQuery = new URL(requests[1].url, 'https://example.test').searchParams
    assert.equal(secondQuery.get('Page'), '2')
    assert.equal(secondQuery.get('PageSize'), '20')

    const pagesOnlyApi = createBackendApi({
      fetchImpl: async () => response(200, {
        items: [],
        page: 2,
        pageSize: 20,
        totalPages: 3,
      }),
    })
    assert.deepEqual(await pagesOnlyApi.searchEmployees(session, { page: 2, pageSize: 20 }), {
      items: [],
      page: 2,
      pageSize: 20,
      totalPages: 3,
    })
  })

  test('gets employee details and updates personal data with the documented body', async () => {
    const details = {
      employeeId: 31,
      employeeNumber: 'E-31',
      fullName: 'Test Employee',
      email: 'employee@example.test',
      phone: '+10000000000',
      nationalNumberMasked: '******7890',
      employment: { departmentCode: 'OPS', departmentName: 'Operations', jobTitle: 'Analyst' },
      history: [{
        aspect: 'Position',
        code: 'ANL',
        name: 'Analyst',
        effectiveFrom: '2020-06-01',
        effectiveTo: null,
        changeReason: 'Initial hire',
      }],
    }
    const requests = []
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        return response(200, details)
      },
    })

    assert.deepEqual(await api.getEmployeeDetails(session, 31), details)
    assert.deepEqual(await api.updateEmployeePersonal(session, 31, {
      fullName: 'Updated Employee',
      email: 'updated@example.test',
      phone: '+10000000001',
      reason: 'Correcting personal details',
    }), details)
    assert.equal(requests[0].url, '/api/employees/31')
    assert.equal(requests[1].url, '/api/employees/31/personal')
    assert.equal(requests[1].options.method, 'PUT')
    assert.equal(JSON.parse(requests[1].options.body).reason, 'Correcting personal details')
    assert.equal(requests[1].options.headers.Authorization, 'Bearer mock-access-token')
    assert.deepEqual(await api.updateEmployeeEmployment(session, 31, {
      departmentCode: 'OPS',
      positionCode: 'ANL',
      employmentTypeCode: 'FULL_TIME',
      reason: 'Correcting employment details',
    }), details)
    assert.equal(requests[2].url, '/api/employees/31/employment')
    assert.equal(requests[2].options.method, 'PUT')
    assert.equal(JSON.parse(requests[2].options.body).departmentCode, 'OPS')
  })

  test('updates employment status with documented codes and validates the lifecycle response', async () => {
    const employeeDetails = {
      employeeId: 31,
      fullName: 'Test Employee',
      employment: { departmentCode: 'OPS', statusCode: 'ON_LEAVE' },
    }
    const lifecycleResult = {
      employeeId: 31,
      operation: 'EmploymentStatusChanged',
      effectiveAt: '2026-12-19T10:00:00Z',
      employee: employeeDetails,
    }
    let request
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        request = { url, options }
        return response(200, lifecycleResult)
      },
    })

    assert.deepEqual(await api.updateEmployeeEmploymentStatus(session, 31, {
      statusCode: 'ON_LEAVE',
      reason: 'Approved leave',
      referenceNumber: 'LV-100',
    }), lifecycleResult)
    assert.equal(request.url, '/api/employees/31/employment-status')
    assert.equal(request.options.method, 'PUT')
    assert.equal(request.options.headers.Authorization, 'Bearer mock-access-token')
    assert.deepEqual(JSON.parse(request.options.body), {
      statusCode: 'ON_LEAVE',
      reason: 'Approved leave',
      referenceNumber: 'LV-100',
    })

    const malformedApi = createBackendApi({
      fetchImpl: async () => response(200, { ...lifecycleResult, employee: { fullName: 'No ID' } }),
    })
    await assert.rejects(
      malformedApi.updateEmployeeEmploymentStatus(session, 31, {
        statusCode: 'ACTIVE',
        reason: 'Returning to active status',
      }),
      (error) => error instanceof ApiError && error.kind === 'invalid_response',
    )
  })

  test('loads server-provided termination reasons and posts the documented termination body', async () => {
    const reasons = [{ reasonCode: 'RESIGNATION', reasonName: 'Resignation', isVoluntary: true }]
    const lifecycleResult = {
      employeeId: 31,
      operation: 'EmployeeTerminated',
      effectiveAt: '2026-12-19T10:00:00Z',
      employee: { employeeId: 31, fullName: 'Test Employee' },
    }
    const requests = []
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        return url === '/api/employees/termination-reasons'
          ? response(200, reasons)
          : response(200, lifecycleResult)
      },
    })

    assert.deepEqual(await api.listTerminationReasons(session), reasons)
    assert.deepEqual(await api.terminateEmployee(session, 31, {
      terminationReasonCode: 'RESIGNATION',
      lastWorkingDate: '2026-12-31',
      reasonDetails: 'Employee resignation',
      disableAccount: true,
      referenceNumber: 'TERM-100',
    }), lifecycleResult)
    assert.equal(requests[0].url, '/api/employees/termination-reasons')
    assert.equal(requests[0].options.headers.Authorization, 'Bearer mock-access-token')
    assert.equal(requests[1].url, '/api/employees/31/termination')
    assert.equal(requests[1].options.method, 'POST')
    assert.deepEqual(JSON.parse(requests[1].options.body), {
      terminationReasonCode: 'RESIGNATION',
      lastWorkingDate: '2026-12-31',
      reasonDetails: 'Employee resignation',
      disableAccount: true,
      referenceNumber: 'TERM-100',
    })

    const malformedApi = createBackendApi({
      fetchImpl: async () => response(200, [{ reasonCode: 'BAD', reasonName: 'Bad', isVoluntary: 'yes' }]),
    })
    await assert.rejects(
      malformedApi.listTerminationReasons(session),
      (error) => error instanceof ApiError && error.kind === 'invalid_response',
    )
  })

  test('sends documented employee transfer and supervisor update requests', async () => {
    const lifecycleResult = {
      employeeId: 31,
      operation: 'EmployeeUpdated',
      effectiveAt: '2026-12-19T10:00:00Z',
      employee: { employeeId: 31, fullName: 'Test Employee' },
    }
    const requests = []
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        return response(200, lifecycleResult)
      },
    })

    assert.deepEqual(await api.transferEmployee(session, 31, {
      departmentCode: 'FIN',
      positionCode: 'ACCOUNTANT',
      effectiveDate: '2026-12-31',
      supervisorEmployeeId: 22,
      reason: 'Department transfer',
      referenceNumber: 'TR-100',
    }), lifecycleResult)
    assert.deepEqual(await api.updateEmployeeSupervisor(session, 31, {
      supervisorEmployeeId: null,
      reason: 'Supervisor assignment ended',
    }), lifecycleResult)
    assert.deepEqual(requests.map(({ url, options }) => ({
      url,
      method: options.method,
      authorization: options.headers.Authorization,
      body: JSON.parse(options.body),
    })), [
      {
        url: '/api/employees/31/transfers',
        method: 'POST',
        authorization: 'Bearer mock-access-token',
        body: {
          departmentCode: 'FIN',
          positionCode: 'ACCOUNTANT',
          effectiveDate: '2026-12-31',
          supervisorEmployeeId: 22,
          reason: 'Department transfer',
          referenceNumber: 'TR-100',
        },
      },
      {
        url: '/api/employees/31/supervisor',
        method: 'PUT',
        authorization: 'Bearer mock-access-token',
        body: {
          supervisorEmployeeId: null,
          reason: 'Supervisor assignment ended',
        },
      },
    ])
  })

  test('rejects employee history entries that do not match the Swagger contract', async () => {
    const api = createBackendApi({
      fetchImpl: async () => response(200, {
        employeeId: 31,
        history: [{ aspect: 'Position', name: 'Analyst' }],
      }),
    })

    test('loads the detailed employee timeline and periods from the documented history endpoint', async () => {
      const history = {
        employeeId: 31,
        employeeNumber: 'E-31',
        periods: [{ employmentPeriodId: 101, startDate: '2020-06-01', endDate: null }],
        timeline: [{
          aspect: 'Position',
          employmentPeriodId: 101,
          code: 'ANL',
          name: 'Analyst',
          changeType: 'Assignment',
          effectiveFrom: '2020-06-01',
          effectiveTo: null,
          reason: 'Initial hire',
          recordedAt: '2020-06-01T10:00:00Z',
        }],
      }
      let request
      const api = createBackendApi({
        fetchImpl: async (url, options) => {
          request = { url, options }
          return response(200, history)
        },
      })

      assert.deepEqual(await api.getEmployeeHistory(session, 31), history)
      assert.equal(request.url, '/api/employees/31/history')
      assert.equal(request.options.headers.Authorization, 'Bearer mock-access-token')
    })

    test('rejects malformed employee history responses instead of rendering partial records', async () => {
      const api = createBackendApi({
        fetchImpl: async () => response(200, {
          employeeId: 31,
          timeline: [{ employmentPeriodId: 101, effectiveFrom: '2020-06-01' }],
        }),
      })

      await assert.rejects(
        api.getEmployeeHistory(session, 31),
        (error) => error instanceof ApiError && error.kind === 'invalid_response',
      )
    })

    await assert.rejects(
      api.getEmployeeDetails(session, 31),
      (error) => error instanceof ApiError && error.kind === 'invalid_response',
    )
  })

  test('lists, downloads, and archives employee documents using secured APIs', async () => {
    const document = {
      documentId: 44,
      fileId: 900,
      documentType: 'CONTRACT',
      title: 'Employment contract',
      fileStatus: 'ACTIVE',
      currentVersion: {
        fileVersionId: 901,
        versionNumber: 2,
        fileName: 'contract.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1200,
        status: 'AVAILABLE',
        uploadedAt: '2026-01-20T10:00:00Z',
      },
    }
    const requests = []
    const binary = new Blob(['document bytes'], { type: 'application/pdf' })
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        if (requests.length === 2) return response(200, binary)
        return response(200, requests.length === 1 ? [document] : document)
      },
    })

    assert.deepEqual(await api.listEmployeeDocuments(session, 31, { includeArchived: false, includeVersions: true }), [document])
    assert.equal(await api.downloadEmployeeDocument(session, 31, 44, 2), binary)
    assert.deepEqual(await api.archiveEmployeeDocument(session, 31, 44, { reason: 'Superseded by a newer version' }), document)
    assert.equal(requests[0].url, '/api/employees/31/documents?includeArchived=false&includeVersions=true')
    assert.equal(requests[1].url, '/api/employees/31/documents/44/content?version=2')
    assert.equal(requests[1].options.headers.Authorization, 'Bearer mock-access-token')
    assert.equal(requests[2].url, '/api/employees/31/documents/44/archive')
    assert.equal(JSON.parse(requests[2].options.body).reason, 'Superseded by a newer version')
  })

  test('uploads employee documents and versions as Swagger multipart requests', async () => {
    const document = { documentId: 44, fileId: 900, documentType: 'CONTRACT', title: 'Signed contract', fileStatus: 'PENDING_SCAN' }
    const requests = []
    const api = createBackendApi({
      fetchImpl: async (url, options) => {
        requests.push({ url, options })
        return response(201, document)
      },
    })
    const file = new Blob(['document bytes'], { type: 'application/pdf' })

    assert.deepEqual(await api.uploadEmployeeDocument(session, 31, {
      file,
      fileName: 'contract.pdf',
      documentType: 'CONTRACT',
      title: 'Signed contract',
      note: 'Signed by both parties',
    }), document)
    assert.deepEqual(await api.uploadEmployeeDocumentVersion(session, 31, 44, {
      file,
      fileName: 'contract-v2.pdf',
      note: 'Updated version',
    }), document)
    assert.equal(requests[0].url, '/api/employees/31/documents')
    assert.equal(requests[0].options.method, 'POST')
    assert.equal(requests[0].options.headers.Authorization, 'Bearer mock-access-token')
    assert.equal(requests[0].options.headers['Content-Type'], undefined)
    assert.equal(requests[0].options.body.get('DocumentType'), 'CONTRACT')
    assert.equal(requests[0].options.body.get('Title'), 'Signed contract')
    assert.equal(requests[0].options.body.get('Note'), 'Signed by both parties')
    assert.equal(requests[0].options.body.get('file').name, 'contract.pdf')
    assert.equal(requests[1].url, '/api/employees/31/documents/44/versions')
    assert.equal(requests[1].options.headers['Content-Type'], undefined)
    assert.equal(requests[1].options.body.get('Note'), 'Updated version')
    assert.equal(requests[1].options.body.get('file').name, 'contract-v2.pdf')
  })

  assert.deepEqual(await api.listHiringRequisitions(session), [hiringRequisition])
  assert.equal(request.url, '/api/employees/hiring-requisitions')
  assert.equal(request.options.headers.Authorization, 'Bearer mock-access-token')
})

test('sends documented job-requisition query names and supports the pending queue', async () => {
  const requests = []
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      return requests.length === 1
        ? response(200, { items: [requisition], page: 2, pageSize: 50, totalCount: 61, totalPages: 2 })
        : response(200, [requisition])
    },
  })

  const page = await api.listJobRequisitions(session, {
    search: 'senior engineer',
    status: 'Submitted',
    departmentId: 2,
    page: 2,
    pageSize: 50,
    createdFrom: '2026-01-01T00:00:00.000Z',
  })
  assert.deepEqual(page.items, [requisition])
  const query = new URL(requests[0].url, 'https://example.test').searchParams
  assert.equal(query.get('Search'), 'senior engineer')
  assert.equal(query.get('Status'), 'Submitted')
  assert.equal(query.get('DepartmentId'), '2')
  assert.equal(query.get('Page'), '2')
  assert.equal(query.get('PageSize'), '50')
  assert.equal(query.get('CreatedFrom'), '2026-01-01T00:00:00.000Z')
  assert.deepEqual(await api.listPendingJobRequisitions(session), [requisition])
  assert.equal(requests[1].url, '/api/job-requisitions/pending')
})

test('sends executive decisions only to the documented workflow endpoint with a required reason', async () => {
  let request
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(200, requisition)
    },
  })

  assert.deepEqual(await api.executiveDecisionJobRequisition(session, 52, {
    decision: 'APPROVE',
    reason: 'Urgent operational need',
  }), requisition)
  assert.equal(request.url, '/api/job-requisitions/52/executive-decision')
  assert.equal(request.options.method, 'POST')
  assert.deepEqual(JSON.parse(request.options.body), { decision: 'APPROVE', reason: 'Urgent operational need' })
  assert.equal(request.options.headers.Authorization, 'Bearer mock-access-token')
})

test('uses the documented requisition workflow and candidate application operations', async () => {
  const requests = []
  const application = { id: 9, jobRequisitionId: 52, fullName: 'Candidate', email: 'candidate@example.test', status: 'Received' }
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      if (url.endsWith('/applications') && options.method === 'GET') return response(200, [application])
      if (url.endsWith('/applications') && options.method === 'POST') return response(200, application)
      if (url.endsWith('/status')) return response(200, { ...application, status: 'Reviewed' })
      if (url.endsWith('/api/job-requisitions') && options.method === 'POST') return response(201, requisition)
      return response(200, requisition)
    },
  })

  for (const action of ['submitJobRequisition', 'approveJobRequisition', 'rejectJobRequisition', 'openJobRequisition']) {
    assert.deepEqual(await api[action](session, 52), requisition)
  }
  assert.deepEqual(await api.getJobRequisition(session, 52), requisition)
  assert.deepEqual(await api.updateJobRequisition(session, 52, { jobTitle: 'Engineer II' }), requisition)
  assert.deepEqual(await api.createJobRequisition(session, { jobTitle: 'Engineer', departmentId: 2 }), requisition)
  assert.deepEqual(await api.requestJobRequisitionChanges(session, 52, { comment: 'Please update the description.' }), requisition)
  assert.equal(requests.at(-1).url, '/api/job-requisitions/52/request-changes')
  assert.deepEqual(JSON.parse(requests.at(-1).options.body), { comment: 'Please update the description.' })
  assert.deepEqual(await api.listCandidateApplications(session, 52), [application])
  assert.deepEqual(await api.createCandidateApplication(session, 52, { fullName: 'Candidate', email: 'candidate@example.test' }), application)
  assert.equal(requests.at(-1).options.method, 'POST')
  assert.deepEqual(JSON.parse(requests.at(-1).options.body), { fullName: 'Candidate', email: 'candidate@example.test' })
  assert.deepEqual(await api.updateCandidateApplicationStatus(session, 52, 9, { status: 'INTERVIEW', reason: 'Screening' }), { ...application, status: 'Reviewed' })
  assert.deepEqual(JSON.parse(requests.at(-1).options.body), { status: 'INTERVIEW', reason: 'Screening' })
  assert.equal(requests.every((request) => request.options.headers.Authorization === 'Bearer mock-access-token'), true)
})

test('uses documented interview, offer, hiring approval, and employee endpoints with Bearer auth', async () => {
  const requests = []
  const interview = {
    id: 14,
    candidateApplicationId: 9,
    scheduledStart: '2026-12-20T07:00:00Z',
    scheduledEnd: '2026-12-20T08:00:00Z',
    mode: 'ONLINE',
    status: 'SCHEDULED',
    result: null,
    notes: null,
  }
  const offer = {
    id: 18,
    candidateApplicationId: 9,
    offerNumber: 'OF-18',
    status: 'DRAFT',
    offeredJobTitle: 'Engineer',
    issuedAt: null,
    expiresAt: '2027-01-01T00:00:00Z',
    respondedAt: null,
  }
  const approval = {
    id: 21,
    stepOrder: 1,
    stepCode: 'HR_REVIEW',
    approverRole: 'HrManager',
    decision: 'PENDING',
    decidedByUserId: null,
    decidedAt: null,
    reason: null,
  }
  const hiringRequest = {
    id: 24,
    candidateApplicationId: 9,
    jobOfferId: 18,
    status: 'PENDING_HR_REVIEW',
    rejectionReason: null,
    employeeId: null,
    approvals: [approval],
  }
  const employeeResult = {
    employeeId: 31,
    employeeNumber: 'E-31',
    fullName: 'Test Candidate',
    departmentName: 'Operations',
    jobTitle: 'Engineer',
    employmentStatus: 'Active',
    jobRequisitionId: 52,
    candidateApplicationId: 9,
    remainingVacancies: 1,
    requisitionStatus: 'OPEN',
  }
  const policyStep = { id: 5, stepCode: 'HR_REVIEW', stepOrder: 1, approverRole: 'HrManager', isActive: true }
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      const pathname = new URL(url, 'http://localhost').pathname
      if (url.endsWith('/interviews') && options.method === 'GET') return response(200, [interview])
      if (url.endsWith('/interviews') && options.method === 'POST') return response(200, interview)
      if (url.endsWith('/complete')) return response(200, { ...interview, result: 'PASSED', notes: 'Completed' })
      if (url.endsWith('/offers') && options.method === 'POST') return response(200, offer)
      if (url.endsWith('/send')) return response(200, { ...offer, status: 'SENT' })
      if (url.endsWith('/respond')) return response(200, { ...offer, status: 'ACCEPTED' })
      if (pathname === '/api/hiring-requests/policy-steps' && options.method === 'GET') return response(200, [policyStep])
      if (pathname === '/api/hiring-requests/policy-steps' && options.method === 'POST') return response(201, policyStep)
      if (pathname === '/api/hiring-requests/policy-steps/5') return response(200, policyStep)
      if (url.endsWith('/employee')) return response(201, employeeResult)
      if (url.endsWith('/approve')) return response(200, { ...hiringRequest, status: 'APPROVED' })
      if (url.endsWith('/reject')) return response(200, { ...hiringRequest, status: 'REJECTED' })
      if (url === '/api/hiring-requests' && options.method === 'POST') return response(201, hiringRequest)
      if (url === '/api/hiring-requests') return response(200, [hiringRequest])
      throw new Error(`Unexpected request: ${url}`)
    },
  })

  assert.deepEqual(await api.listCandidateInterviews(session, 9), [interview])
  assert.deepEqual(await api.scheduleCandidateInterview(session, 9, {
    candidateApplicationId: 9,
    scheduledStart: interview.scheduledStart,
    scheduledEnd: interview.scheduledEnd,
    timeZoneId: 'Asia/Riyadh',
    interviewMode: 'ONLINE',
  }), interview)
  assert.deepEqual(await api.completeCandidateInterview(session, 14, { result: 'PASSED', notes: 'Completed' }), {
    ...interview, result: 'PASSED', notes: 'Completed',
  })
  assert.deepEqual(await api.createJobOffer(session, {
    candidateApplicationId: 9,
    offerNumber: 'OF-18',
    offeredJobTitle: 'Engineer',
    departmentId: 2,
    proposedSalary: 12000,
    currencyCode: 'SAR',
  }), offer)
  assert.deepEqual(await api.sendJobOffer(session, 18), { ...offer, status: 'SENT' })
  assert.deepEqual(await api.respondToJobOffer(session, 18, { status: 'ACCEPTED' }), { ...offer, status: 'ACCEPTED' })
  assert.deepEqual(await api.listHiringRequests(session), [hiringRequest])
  assert.deepEqual(await api.createHiringRequest(session, { candidateApplicationId: 9, jobOfferId: 18 }), hiringRequest)
  assert.deepEqual(await api.approveHiringRequest(session, 24), { ...hiringRequest, status: 'APPROVED' })
  assert.deepEqual(await api.rejectHiringRequest(session, 24, { reason: 'Not approved' }), { ...hiringRequest, status: 'REJECTED' })
  assert.deepEqual(await api.listHiringApprovalPolicySteps(session, true), [policyStep])
  assert.deepEqual(await api.createHiringApprovalPolicyStep(session, {
    stepCode: 'HR_REVIEW', stepOrder: 1, approverRole: 'HrManager', isActive: true,
  }), policyStep)
  assert.deepEqual(await api.updateHiringApprovalPolicyStep(session, 5, {
    stepCode: 'HR_REVIEW', stepOrder: 1, approverRole: 'HrManager', isActive: true,
  }), policyStep)
  assert.deepEqual(await api.createEmployeeFromHiringRequest(session, 24, {
    hiringRequestId: 24,
    employeeNumber: 'E-31',
    fullName: 'Test Candidate',
    departmentCode: 'OPS',
    positionCode: 'ENG',
  }), employeeResult)

  assert.equal(requests.every((request) => request.options.headers.Authorization === 'Bearer mock-access-token'), true)
  assert.equal(requests.some((request) => request.url === '/api/recruitment/offers/18' && request.options.method === 'GET'), false)
  assert.deepEqual(JSON.parse(requests.find((request) => request.url.endsWith('/employee')).options.body), {
    hiringRequestId: 24,
    employeeNumber: 'E-31',
    fullName: 'Test Candidate',
    departmentCode: 'OPS',
    positionCode: 'ENG',
  })
})

test('guards interview and hiring employee requests against mismatched route identifiers', async () => {
  let requests = 0
  const api = createBackendApi({ fetchImpl: async () => { requests += 1; return response(200, {}) } })

  assert.throws(() => api.scheduleCandidateInterview(session, 9, {
    candidateApplicationId: 10,
    scheduledStart: '2026-12-20T07:00:00Z',
    scheduledEnd: '2026-12-20T08:00:00Z',
    timeZoneId: 'Asia/Riyadh',
    interviewMode: 'ONLINE',
  }), TypeError)
  assert.throws(() => api.createEmployeeFromHiringRequest(session, 24, {
    hiringRequestId: 25,
    employeeNumber: 'E-31',
    fullName: 'Test Candidate',
    departmentCode: 'OPS',
    positionCode: 'ENG',
  }), TypeError)
  assert.equal(requests, 0)
})

test('lists and updates notifications using documented filters and secured operations', async () => {
  const requests = []
  const notification = {
    id: 8,
    type: 'Recruitment',
    title: 'Request updated',
    body: 'A requisition changed.',
    relatedEntityType: 'JobRequisition',
    relatedEntityId: '52',
    createdAt: '2026-12-12T10:00:00Z',
    readAt: null,
  }
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      if (url.includes('/unread-count')) return response(200, 3)
      if (url.startsWith('/api/notifications?')) {
        return response(200, { items: [notification], page: 1, pageSize: 10, totalCount: 1, unreadCount: 1 })
      }
      return response(200, null)
    },
  })

  assert.deepEqual(await api.listNotifications(session, { unreadOnly: true, page: 1, pageSize: 10 }), {
    items: [notification], page: 1, pageSize: 10, totalCount: 1, unreadCount: 1,
  })
  const query = new URL(requests[0].url, 'https://example.test').searchParams
  assert.equal(query.get('unreadOnly'), 'true')
  assert.equal(query.get('page'), '1')
  assert.equal(query.get('pageSize'), '10')
  assert.equal(await api.getUnreadNotificationCount(session), 3)
  await api.markNotificationRead(session, 8)
  await api.markAllNotificationsRead(session)
  assert.equal(requests[2].url, '/api/notifications/8/read')
  assert.equal(requests[3].url, '/api/notifications/read-all')
  assert.equal(requests.every((request) => request.options.headers.Authorization === 'Bearer mock-access-token'), true)
})

test('lists and reads public vacancies without adding authorization headers', async () => {
  const requests = []
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      return requests.length === 1
        ? response(200, { items: [vacancy], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 })
        : response(200, vacancy)
    },
  })

  const page = await api.listVacancies({ search: 'engineer', departmentId: 2, employmentTypeId: 1, page: 1, pageSize: 20 })
  assert.deepEqual(page.items, [vacancy])
  assert.deepEqual(await api.getVacancy(52), vacancy)
  assert.equal(new URL(requests[0].url, 'https://example.test').searchParams.get('EmploymentTypeId'), '1')
  assert.equal(requests[0].options.headers.Authorization, undefined)
  assert.equal(requests[1].url, '/api/vacancies/52')
})

test('expires the local session on secured 401 and surfaces Backend ProblemDetails safely', async () => {
  let unauthorized = 0
  const api = createBackendApi({
    fetchImpl: async () => response(403, { title: 'Forbidden', detail: 'Insufficient permission', instance: '/private/path' }),
  })

  await assert.rejects(api.listEmployees(session, () => { unauthorized += 1 }), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 403)
    assert.equal(error.message, 'Insufficient permission')
    assert.equal(error.message.includes('/private/path'), false)
    return true
  })
  assert.equal(unauthorized, 0)

  const unauthorizedApi = createBackendApi({ fetchImpl: async () => response(401, { title: 'Unauthorized' }) })
  await assert.rejects(unauthorizedApi.listEmployees(session, () => { unauthorized += 1 }), { status: 401 })
  assert.equal(unauthorized, 1)

  const messages = (key) => key
  assert.equal(backendErrorMessage(new ApiError('http', 403), messages), 'api.forbidden')
})

test('keeps request timeout active while reading a JSON response body', async () => {
  const api = createBackendApi({
    timeoutMs: 5,
    fetchImpl: (_url, options) => Promise.resolve({
      ok: true,
      status: 200,
      json: () => new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('abort detail')), { once: true })
      }),
    }),
  })

  await assert.rejects(api.listEmployees(session), { kind: 'timeout' })
})

test('maps HTTP validation, rate-limit, and server failures to safe user messages', () => {
  const translate = (key) => key
  assert.equal(backendErrorMessage(new ApiError('http', 422), translate), 'api.validation')
  assert.equal(backendErrorMessage(new ApiError('http', 429), translate), 'api.rateLimited')
  assert.equal(
    backendErrorMessage(new ApiError('http', 503, { detail: 'internal stack detail' }), translate),
    'api.server',
  )
  assert.equal(
    backendErrorMessage(new ApiError('http', 403, { detail: 'internal authorization detail' }), translate),
    'api.forbidden',
  )
})

test('aborts pending read requests when their page is left', async () => {
  const controller = new AbortController()
  const api = createBackendApi({
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
    }),
  })
  const request = api.listEmployees(session, undefined, controller.signal)
  controller.abort()

  await assert.rejects(request, (error) => error instanceof ApiError && error.kind === 'aborted')
})

test('uses the documented leave endpoints, Bearer auth, multipart fields, and binary attachment response', async () => {
  const requests = []
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      if (String(url).endsWith('/attachments/15/content')) return response(200, new Blob(['file bytes']))
      if (String(url).endsWith('/attachments') && options.method === 'POST') {
        return response(201, { attachmentId: 15, fileName: 'proof.pdf', sizeBytes: 10 })
      }
      if (String(url).endsWith('/submit')) return response(200, { leaveRequestId: 71, requestStatus: 2 })
      if (String(url).endsWith('/decision')) return response(200, { leaveRequestId: 71, requestStatus: 3 })
      if (String(url).endsWith('/api/hr/leave/requests') && options.method === 'POST') {
        return response(201, { leaveRequestId: 71, leaveTypeId: 4, requestStatus: 1 })
      }
      return response(200, [])
    },
  })

  assert.deepEqual(await api.listLeaveTypes(session), [])
  assert.deepEqual(await api.listLeaveBalances(session), [])
  assert.deepEqual(await api.listLeaveRequests(session), [])
  assert.deepEqual(await api.listLeaveApprovals(session), [])
  await api.createLeaveRequest(session, { leaveTypeId: 4, startDate: '2027-01-10', endDate: '2027-01-11' })
  await api.submitLeaveRequest(session, 71)
  await api.decideLeaveRequest(session, 71, { decision: 1, reason: 'Reviewed' })
  assert.deepEqual(await api.listLeaveAttachments(session, 71), [])

  const file = new File(['proof'], 'proof.pdf', { type: 'application/pdf' })
  await api.uploadLeaveAttachment(session, 71, { file, documentPurpose: 'supporting-document', title: 'Supporting file' })
  const downloaded = await api.downloadLeaveAttachment(session, 71, 15)

  assert.equal(downloaded instanceof Blob, true)
  assert.equal(requests[4].url, '/api/hr/leave/requests')
  assert.equal(requests[5].url, '/api/hr/leave/requests/71/submit')
  assert.equal(requests[6].url, '/api/hr/leave/requests/71/decision')
  assert.equal(requests[7].url, '/api/hr/leave/requests/71/attachments')
  assert.equal(requests[8].url, '/api/hr/leave/requests/71/attachments')
  assert.equal(requests[8].options.body instanceof FormData, true)
  assert.equal(requests[8].options.body.get('file').name, 'proof.pdf')
  assert.equal(requests[8].options.body.get('documentPurpose'), 'supporting-document')
  assert.equal(requests[8].options.body.get('title'), 'Supporting file')
  assert.equal(requests[8].options.headers['Content-Type'], undefined)
  assert.equal(requests[9].url, '/api/hr/leave/requests/71/attachments/15/content')
  assert.equal(requests.every(({ options }) => options.headers.Authorization === 'Bearer mock-access-token'), true)
})

test('uses documented attendance date filters and mutation routes without adding employee identity', async () => {
  const requests = []
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      if (options.method === 'POST') {
        const path = new URL(url, 'https://example.test').pathname
        return response(path === '/api/hr/attendance/events' || path === '/api/hr/attendance/days/91/corrections' ? 201 : 200, {})
      }
      return response(200, [])
    },
  })

  assert.deepEqual(await api.listAttendanceDays(session, { from: '2027-01-01', to: '2027-01-31' }), [])
  assert.deepEqual(await api.listAttendanceEvents(session, { from: '2027-01-01', to: '2027-01-31' }), [])
  assert.deepEqual(await api.listAttendanceApprovals(session), [])
  await api.recordAttendanceEvent(session, { eventType: 4, occurredAt: '2027-01-10T09:00:00Z' })
  await api.createAttendanceCorrection(session, 91, {
    correctionType: 1,
    proposedOccurredAt: '2027-01-10T09:00:00Z',
    proposedEventType: 2,
    reason: 'Documented correction request',
  })
  await api.resubmitAttendanceCorrection(session, 92, { correctionType: 3, proposedWorkedMinutes: 420, reason: 'Resubmitted' })
  await api.decideAttendanceCorrection(session, 92, { decision: 2, reason: 'Reviewed' })

  assert.equal(requests[0].url, '/api/hr/attendance/days?from=2027-01-01&to=2027-01-31')
  assert.equal(requests[1].url, '/api/hr/attendance/events?from=2027-01-01&to=2027-01-31')
  assert.equal(requests[2].url, '/api/hr/attendance/corrections/approvals')
  assert.equal(requests[3].url, '/api/hr/attendance/events')
  assert.equal(JSON.parse(requests[3].options.body).eventType, 4)
  assert.equal('employeeId' in JSON.parse(requests[3].options.body), false)
  assert.equal(requests[4].url, '/api/hr/attendance/days/91/corrections')
  assert.equal(requests[5].url, '/api/hr/attendance/corrections/92/resubmit')
  assert.equal(requests[6].url, '/api/hr/attendance/corrections/92/decision')
  assert.throws(() => api.recordAttendanceEvent(session, { eventType: 5, occurredAt: '2027-01-10T09:00:00Z' }), TypeError)
  assert.throws(() => api.createAttendanceCorrection(session, 91, {
    correctionType: 4,
    reason: 'Unsupported enum',
  }), TypeError)
  assert.throws(() => api.decideAttendanceCorrection(session, 92, { decision: 4 }), TypeError)
  assert.equal(requests.length, 7)
})

test('propagates protected leave and attendance 401/403 responses without success fallbacks', async () => {
  let expired = 0
  const forbiddenApi = createBackendApi({ fetchImpl: async () => response(403, { title: 'Forbidden' }) })
  await assert.rejects(forbiddenApi.listLeaveRequests(session), { status: 403 })
  await assert.rejects(forbiddenApi.listAttendanceDays(session), { status: 403 })

  const unauthorizedApi = createBackendApi({ fetchImpl: async () => response(401, { title: 'Unauthorized' }) })
  await assert.rejects(unauthorizedApi.listLeaveTypes(session, () => { expired += 1 }), { status: 401 })
  assert.equal(expired, 1)
})
