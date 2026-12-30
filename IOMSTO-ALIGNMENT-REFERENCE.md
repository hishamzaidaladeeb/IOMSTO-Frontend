# IOMSTO – HR Frontend Alignment Reference
## Purpose
This file accompanies the supplied React/TypeScript HR UI prototype. Use the existing UI as a visual starting point only. Before extending screens, align its information architecture, forms, workflow states, role visibility, and API integration with the actual IOMSTO backend.

## Source of truth and precedence
1. Backend source code at `Hamdi-Jarban/EOMS-Backend`, especially `EomsDbContext`, Domain entities, EF Core configurations, application contracts, controllers, authorization matrix, and workflow seeder.
2. Existing API contracts and integration guide in the backend repository.
3. The supplied UI source is a visual prototype, NOT a source of truth for business fields, statuses, permissions, or workflow.
4. Do not invent fields, statuses, endpoints, permissions, roles, or approval steps. If the backend does not expose a capability through an API, mark it as pending/not integrated instead of simulating a working feature.

## Actual identity and authorization model
The backend defines these role codes (use the exact codes in authorization checks; Arabic labels are presentation only):
- `SystemAdmin`
- `HrManager`
- `HrOfficer`
- `DepartmentHead`
- `ExecutiveApprover`
- `FinanceManager`
- `ProjectManager`
- `TeamLead`
- `Employee`

Important:
- Do not replace this model with the four hard-coded Arabic roles currently in `hr-data.ts`.
- A user may have more than one role (the seed examples assign `Employee` alongside an additional role).
- Role membership alone is not sufficient to decide access. The backend authorization model combines role permissions, permission codes, permission scopes, department role assignments, and explicit overrides.
- Respect the effective scope returned/represented by the backend. The project uses scopes such as `Organization`, `Department`, `Project`, `Team`, `Self`, and `AssignedWorkflow` in its authorization design. Never assume a user can see all employees or all departments just because their role is `HrOfficer` or `DepartmentHead`.
- The UI may hide or disable an action for usability, but the API remains the final authorization authority. Handle `401` and `403` responses.

## HR permission codes confirmed in backend
Use exact permission codes rather than invented UI role checks:
- `HR.EMPLOYEE.VIEW`
- `HR.EMPLOYEE.CREATE`
- `HR.EMPLOYEE.EDIT`
- `HR.EMPLOYEE.REVIEW`
- `HR.EMPLOYEE.APPROVE`
- `HR.EMPLOYEE.REJECT`
- `HR.EMPLOYEE.DOWNLOAD`
- `HR.EMPLOYEE.ARCHIVE`
- `HR.RECRUITMENT.MANAGE`
- `HR.HIRING.REVIEW`
- `HR.HIRING.APPROVE`
- `HR.HIRING.REJECT`
- `HR.REPORTS.VIEW`
- `HR.LEAVE.VIEW`
- `HR.LEAVE.MANAGE`
- `HR.LEAVE.APPROVE`
- `HR.ATTENDANCE.VIEW`
- `HR.ATTENDANCE.MANAGE`
- `HR.ATTENDANCE.APPROVE`

Do not infer a permission code from a screen title. Verify the API/controller contract and authorization policy for each action. For example, `HR.EMPLOYEE.CREATE` is described in the backend seed as creating an employee after an approved hiring request.

## Employee data model – do not use the prototype's fake flat model
The backend EF model exposes `Employee` with:
- `EmployeeId`
- `PersonId`
- `EmployeeNumber`
- navigation to `Person`
- related `EmploymentPeriods`

The `employees` table is configured with `employee_id`, `person_id`, `employee_number`, `created_at`, and `updated_at`. Employee identity/personal information is related through `Person`; employment facts are modeled separately through employment periods and related organization/history entities. The prototype's `Employee` type (`name`, `job`, `dept`, `email`, `phone`, `date`, `status`, `balance`) is only mock UI data and must not be treated as the real database shape.

When designing the employee profile, separate sections according to backend resources and available API contracts:
- Person / personal identity and contact information.
- Employee identifier and employee number.
- Employment period, status, contract/employment type, and relevant dates (only fields supported by the actual API).
- Department, position/job title, and supervision/organizational history.
- Employee documents and their security/availability state.
- User account/invitation status, when supported by the employee account endpoints.
- Leave/attendance/payroll information only when the relevant authorized API is available.

Use IDs for relationships in requests, not display labels. Load departments, positions, job titles, employment types/statuses, and other lookup data from backend APIs where those APIs exist. Do not hard-code the sample department names in `hr-data.ts` as production reference data.

## Hiring and recruitment workflow
The backend contains distinct recruitment/hiring concepts, including `HiringRequest`, `HiringRequestApproval`, `HiringApprovalPolicyStep`, `JobRequisition`, candidates/applications, recruitment stages, interviews/evaluations, and job offers. Do not collapse them into one generic "job" record.

The canonical IT `JobRequisition` workflow in the current Backend handoff is explicitly:
1. `DEPARTMENT_HEAD_REVIEW` – Department head review.
2. `IT_MANAGER_REVIEW` – IT manager review.
3. `FINANCE_MANAGER_REVIEW` – Finance manager review.
4. `HR_MANAGER_APPROVAL` – HR manager approval.

`ExecutiveApprover` is not an IT requisition stage. Opening a vacancy is a separate authorized `open` operation after final approval; it is not an automatic side effect.

The workflow is configured/published through workflow definitions and versions. Runtime workflow instances, step instances, approver assignments/rules, decisions, and events drive the actual state. Therefore:
- Do not hard-code a universal linear status list in the frontend.
- Render the current step, assigned approver, decision history, comments/reasons, and available actions from the API response.
- A user should see an approval action only when the backend says the workflow step is assigned/available and the user has the required permission/scope.
- Include approve, reject, and return-for-correction only if those actions are actually exposed for that endpoint/workflow state.
- After final approval, show the vacancy/opening stage only according to the backend state; do not mark a request as approved or a vacancy as open locally.
- Candidate applications, screening, interviews, evaluations, offers, and hiring are subsequent recruitment stages. Keep each stage linked to its actual backend record and status.

### Employee onboarding / employee creation
Design this as a controlled lifecycle, not a free-form "Add Employee" shortcut:
1. Start from the approved hiring request/requisition where the backend requires it.
2. Capture personal data against the `Person` resource and employee-specific data against the employee/employment resources according to the actual create contract.
3. Associate the new employee with the approved requisition when required by the endpoint.
4. Capture department, position/job title, manager/supervisor, employment type/status, start date, and contract data only when those properties are supported by the relevant request contract.
5. Support document upload as a separate, permission-controlled operation and display scan/availability status from the API.
6. Create/send an account invitation through the account-invitation operation where available; do not create a password in the HR employee form or expose credentials.
7. Refresh employee directory, department summaries, dashboards, and related screens from API state. Use server events/SignalR only if the backend exposes them; otherwise use query invalidation/refetch after successful mutations.

Do not assume all these are one atomic endpoint. Inspect the exact backend DTOs and endpoints before implementing each step.

## Existing prototype: changes required
The supplied prototype currently has local in-memory data and hard-coded demo behavior:
- `initialEmployees` fabricates 248 employees and sample contact details.
- `initialRecords` fabricates leave, attendance, documents, hiring, candidate, interview, offer, payroll, performance, training, benefits, and offboarding records.
- `roles` currently contains only four Arabic role labels.
- `modules` and `formFields` define generic forms and status lists that are not guaranteed to match backend DTOs.
- UI authorization checks are local booleans and role-name comparisons.
- The current "recent activity" is derived from fake employee arrays, not audit/notification data.

Refactor this in stages:
1. Keep the visual language, reusable components, responsive layout, and Arabic RTL support.
2. Separate API clients, DTO types, query hooks, permission helpers, and UI components.
3. Replace local demo data with API-backed queries. Demo fixtures may remain only in an explicitly named demo mode and must never be mistaken for production data.
4. Create typed frontend DTOs that mirror the actual backend request/response contracts. Do not mirror EF entities directly when the API contract differs.
5. Use backend-provided statuses, lookup values, workflow state, pagination, and validation errors.
6. Implement permission-aware navigation and actions using effective permissions/scopes from the backend.
7. Add loading, empty, error, forbidden, retry, and success states.
8. Remove or label as "غير مفعّل بعد" any prototype module for which no verified backend API is available. The existence of a DbSet/table alone does not prove that a complete frontend API exists.
9. Ensure that no frontend code connects directly to PostgreSQL or contains database business logic.
10. Do not modify backend code or database schema as part of this UI alignment task.

## Required screen behavior
- Employee directory: search/filter/page through the authorized scope; open employee details; show create/edit actions only when permitted.
- Employee profile: use separate sections/tabs for personal information, employment, organization/history, documents, and account state where supported.
- Hiring requests/requisitions: show request details, workflow timeline, current assigned step, decision trail, and action-specific forms.
- Approval inbox: show only workflow items assigned/available to the signed-in user; provide a clear reason/comment field where required.
- Recruitment: distinguish vacancy/requisition, candidate application, stage history, interview/evaluation, offer, and final hiring.
- Leave and attendance: use the backend's own contracts, statuses, validation, and approval assignments; do not reuse generic status values from the prototype.
- Notifications: show actual backend notifications and unread/read state rather than calculating pending requests from local arrays.
- Reports/payroll: show only data the current user is authorized to access and only when a verified API contract exists.

## API integration rules
- REST APIs are the source of truth for reads and writes.
- On create/update/approve/reject, wait for the API response before showing success.
- After successful mutations, invalidate/refetch all affected queries (directory, profile, dashboards, counts, and approval inbox as relevant).
- Do not optimistically mark workflow steps approved unless the API confirms it.
- Handle validation errors from the backend and map field errors to form controls.
- Never store access tokens in source code or expose secrets.
- Use real-time events only if a documented backend hub/event contract is confirmed. Otherwise use refetch/query invalidation.
- Use stable IDs and pagination; avoid loading the entire employee list into the browser.

## Deliverables expected from the next AI agent
1. First produce a read-only mapping report: prototype screen -> backend endpoint -> request/response DTO -> permission code -> scope -> workflow state.
2. Identify unsupported screens/fields and mark them; do not invent replacement APIs.
3. Then update the UI source in a separate implementation pass.
4. Keep the current visual design unless a change is needed to represent the real workflow or data.
5. Report every modified file, every endpoint consumed, and any unresolved backend gap.
6. Run TypeScript/build/lint/tests if project configuration is provided. The supplied ZIP currently contains source files only and does not include `package.json`, lockfile, or build configuration, so a complete build cannot be guaranteed from this archive alone.

## Backend files inspected for this reference
- `src/EOMS.Infrastructure/Persistence/EomsDbContext.cs`
- `src/EOMS.Infrastructure/Persistence/Configurations/Employment/EmployeeConfiguration.cs`
- `src/EOMS.Domain/Employment/Entities/Employee.cs`
- `src/EOMS.Application/Common/Security/RoleNames.cs`
- `src/EOMS.Application/Common/Security/HrPermissionCodes.cs`
- `src/EOMS.Infrastructure/Iam/PermissionResolver.cs`
- `src/EOMS.Seeding/Seeders/ReferenceDataSeeder.cs`
- `src/EOMS.Seeding/Seeders/JobRequisitionWorkflowSeeder.cs`
- `src/EOMS.Infrastructure/Recruitment/JobRequisitions/JobRequisitionWorkflowEngine.cs`
- `src/EOMS.Api/Controllers/HR/Employees/EmployeesController.cs`
- `src/EOMS.Api/Controllers/HR/Employees/EmployeeManagementController.cs`

Backend branch/revision inspected by the current handoff: `main` at commit `afefe7f` (see `IOMSTO_FRONTEND_INTEGRATION_HANDOFF.md` for the evidence date and contract catalog).
