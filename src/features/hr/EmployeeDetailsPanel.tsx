import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { AuthSession } from '../../auth/session'
import { useAuth } from '../../auth/context'
import { backendPermissions, canEditEmployeePersonalDetails, hasDepartmentPermission } from '../../auth/permissions'
import { ApiError, apiErrorMessage } from '../../api/client'
import type {
  EmployeeDetailsResponse,
  EmployeeDocumentResponse,
  EmployeeDocumentType,
  EmployeeTerminationRequest,
  EmployeeEmploymentStatus,
  EmployeeHistoryResponse,
  EmployeeEmploymentUpdateRequest,
  TerminationReasonResponse,
} from '../../api/contracts'
import { employeeApi } from '../../api/service'
import type { Key } from '../../i18n'
import { usePreferences } from '../../preferences'

type Props = {
  employeeId: number
  session: AuthSession
  onUnauthorized: () => void
  onClose: () => void
  onSaved: (employee: EmployeeDetailsResponse) => void
}

function isValidEmail(value: string): boolean {
  return value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function safeDownloadName(value: string | null | undefined, documentId: number, version: number): string {
  const fileName = value?.split(/[\\/]/).pop()?.replace(/[<>:"|?*]/g, '_').trim()
  return fileName || `document-${documentId}-v${version}`
}

function dateLabel(value: string | null | undefined, lang: string, unavailable: string): string {
  if (!value) return unavailable
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(date)
}

const employeeDocumentTypes: Array<{ value: EmployeeDocumentType; label: Key }> = [
  { value: 'CONTRACT', label: 'employees.documentType.contract' },
  { value: 'ID_DOCUMENT', label: 'employees.documentType.identity' },
  { value: 'QUALIFICATION', label: 'employees.documentType.qualification' },
  { value: 'CERTIFICATE', label: 'employees.documentType.certificate' },
  { value: 'ADMINISTRATIVE_DECISION', label: 'employees.documentType.decision' },
  { value: 'OTHER', label: 'employees.documentType.other' },
]
const employmentStatusOptions: Array<{ value: EmployeeEmploymentStatus; label: Key }> = [
  { value: 'ACTIVE', label: 'employees.statusActive' },
  { value: 'ON_LEAVE', label: 'employees.statusOnLeave' },
  { value: 'SUSPENDED', label: 'employees.statusSuspended' },
]
const allowedDocumentExtensions = new Set(['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg'])
const maxEmployeeDocumentBytes = 5 * 1024 * 1024

export function EmployeeDetailsPanel({ employeeId, session, onUnauthorized, onClose, onSaved }: Props) {
  const { t, lang } = usePreferences()
  const { currentUser } = useAuth()
  const [employee, setEmployee] = useState<EmployeeDetailsResponse | null>(null)
  const [documents, setDocuments] = useState<EmployeeDocumentResponse[]>([])
  const [employmentHistory, setEmploymentHistory] = useState<EmployeeHistoryResponse | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyLoadAttempt, setHistoryLoadAttempt] = useState(0)
  const [detailsLoadAttempt, setDetailsLoadAttempt] = useState(0)
  const [documentsLoadAttempt, setDocumentsLoadAttempt] = useState(0)
  const [documentsEnabled, setDocumentsEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [savingPersonal, setSavingPersonal] = useState(false)
  const [invitingAccount, setInvitingAccount] = useState(false)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [conflictError, setConflictError] = useState<string | null>(null)
  const [documentsError, setDocumentsError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [reason, setReason] = useState('')
  const [employmentEditOpen, setEmploymentEditOpen] = useState(false)
  const [employmentStatusEditOpen, setEmploymentStatusEditOpen] = useState(false)
  const [departmentCodeDraft, setDepartmentCodeDraft] = useState('')
  const [positionCodeDraft, setPositionCodeDraft] = useState('')
  const [employmentTypeCodeDraft, setEmploymentTypeCodeDraft] = useState('')
  const [employmentReason, setEmploymentReason] = useState('')
  const [employmentStatusCodeDraft, setEmploymentStatusCodeDraft] = useState<EmployeeEmploymentStatus | ''>('')
  const [employmentStatusReason, setEmploymentStatusReason] = useState('')
  const [employmentStatusReference, setEmploymentStatusReference] = useState('')
  const [terminationOpen, setTerminationOpen] = useState(false)
  const [terminationReasons, setTerminationReasons] = useState<TerminationReasonResponse[]>([])
  const [terminationReasonsLoading, setTerminationReasonsLoading] = useState(false)
  const [terminationReasonsLoaded, setTerminationReasonsLoaded] = useState(false)
  const [terminationReasonsError, setTerminationReasonsError] = useState<string | null>(null)
  const [terminationReasonsLoadAttempt, setTerminationReasonsLoadAttempt] = useState(0)
  const [terminationReasonCode, setTerminationReasonCode] = useState('')
  const [lastWorkingDate, setLastWorkingDate] = useState('')
  const [terminationReasonDetails, setTerminationReasonDetails] = useState('')
  const [disableAccountOnTermination, setDisableAccountOnTermination] = useState(false)
  const [terminationReference, setTerminationReference] = useState('')
  const [transferOpen, setTransferOpen] = useState(false)
  const [transferDepartmentCode, setTransferDepartmentCode] = useState('')
  const [transferPositionCode, setTransferPositionCode] = useState('')
  const [transferEffectiveDate, setTransferEffectiveDate] = useState('')
  const [transferSupervisorId, setTransferSupervisorId] = useState('')
  const [transferReason, setTransferReason] = useState('')
  const [transferReference, setTransferReference] = useState('')
  const [supervisorOpen, setSupervisorOpen] = useState(false)
  const [supervisorId, setSupervisorId] = useState('')
  const [supervisorReason, setSupervisorReason] = useState('')
  const [clearSupervisor, setClearSupervisor] = useState(false)
  const [uploadTarget, setUploadTarget] = useState<{ documentId?: number } | null>(null)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadDocumentType, setUploadDocumentType] = useState('')
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadNote, setUploadNote] = useState('')
  const [uploadingDocument, setUploadingDocument] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState<EmployeeDocumentResponse | null>(null)
  const [archiveReason, setArchiveReason] = useState('')
  const [archiving, setArchiving] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const savingPersonalRef = useRef(false)
  const archivingRef = useRef(false)
  const downloadingRef = useRef(false)
  const uploadingDocumentRef = useRef(false)
  const invitingAccountRef = useRef(false)

  const departmentCode = employee?.employment?.departmentCode ?? null
  const canViewDepartment = Boolean(departmentCode && hasDepartmentPermission(
    currentUser, backendPermissions.employeeView, { departmentCode },
  ))
  const canEditPersonal = Boolean(employee
    && canEditEmployeePersonalDetails(currentUser, employee.employeeId, departmentCode))
  const canDownload = Boolean(departmentCode && hasDepartmentPermission(
    currentUser, backendPermissions.employeeDownload, { departmentCode },
  ))
  const canArchive = Boolean(departmentCode && hasDepartmentPermission(
    currentUser, backendPermissions.employeeArchive, { departmentCode },
  ))
  const canInviteAccount = Boolean(
    employee
    && departmentCode
    && canEditPersonal
    && employee.employment?.statusCode === 'ACTIVE'
  )
  const loadDocuments = useCallback(async (signal?: AbortSignal) => {
    setDocumentsLoading(true)
    setDocumentsError(null)
    try {
      const result = await employeeApi.listEmployeeDocuments(session, employeeId, {
        includeArchived: false,
        includeVersions: true,
      }, onUnauthorized, signal)
      setDocuments(result)
    } catch (requestError) {
      if (!signal?.aborted) setDocumentsError(apiErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setDocumentsLoading(false)
    }
  }, [employeeId, onUnauthorized, session, t])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const load = async () => {
      setLoading(true)
      setEmployee(null)
      setDocuments([])
      setDocumentsEnabled(false)
      setDocumentsLoading(false)
      setError(null)
      setDocumentsError(null)
      try {
        const details = await employeeApi.getEmployeeDetails(session, employeeId, onUnauthorized, controller.signal)
        if (!active || controller.signal.aborted) return
        const targetDepartmentCode = details.employment?.departmentCode
        if (!targetDepartmentCode || !hasDepartmentPermission(currentUser, backendPermissions.employeeView, {
          departmentCode: targetDepartmentCode,
        })) {
          setError(t('employees.scopeUnverified'))
          return
        }
        setEmployee(details)
        setFullName(details.fullName ?? '')
        setEmail(details.email ?? '')
        setPhone(details.phone ?? '')
        setDocumentsLoading(true)
        setDocumentsLoadAttempt((attempt) => attempt + 1)
        setDocumentsEnabled(true)
      } catch (requestError) {
        if (active) setError(apiErrorMessage(requestError, t))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
      controller.abort()
    }
  }, [currentUser, employeeId, detailsLoadAttempt, onUnauthorized, session, t])

  useEffect(() => {
    if (!documentsEnabled) return
    const controller = new AbortController()
    void loadDocuments(controller.signal)
    return () => controller.abort()
  }, [documentsEnabled, documentsLoadAttempt, loadDocuments])

  useEffect(() => {
    if (!employee || !canViewDepartment) {
      setEmploymentHistory(null)
      setHistoryLoading(false)
      setHistoryError(null)
      return
    }

    const controller = new AbortController()
    let active = true
    setEmploymentHistory(null)
    setHistoryLoading(true)
    setHistoryError(null)
    void employeeApi.getEmployeeHistory(session, employeeId, onUnauthorized, controller.signal)
      .then((result) => {
        if (active && !controller.signal.aborted) setEmploymentHistory(result)
      })
      .catch((requestError) => {
        if (active && !controller.signal.aborted) setHistoryError(apiErrorMessage(requestError, t))
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setHistoryLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [canViewDepartment, employee?.employeeId, employeeId, historyLoadAttempt, onUnauthorized, session, t])

  useEffect(() => {
    if (!terminationOpen || terminationReasonsLoaded || !canEditPersonal) return
    const controller = new AbortController()
    let active = true
    setTerminationReasonsLoading(true)
    setTerminationReasonsError(null)
    void employeeApi.listTerminationReasons(session, onUnauthorized, controller.signal)
      .then((result) => {
        if (active && !controller.signal.aborted) {
          setTerminationReasons(result)
          setTerminationReasonsLoaded(true)
        }
      })
      .catch((requestError) => {
        if (active && !controller.signal.aborted) {
          setTerminationReasonsError(apiErrorMessage(requestError, t))
        }
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setTerminationReasonsLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [canEditPersonal, onUnauthorized, session, terminationOpen, terminationReasonsLoadAttempt, terminationReasonsLoaded, t])

  const handleEmployeeMutationError = async (requestError: unknown) => {
    if (!(requestError instanceof ApiError) || requestError.status !== 409) {
      setError(apiErrorMessage(requestError, t))
      return
    }
    try {
      const latest = await employeeApi.getEmployeeDetails(session, employeeId, onUnauthorized)
      const latestDepartmentCode = latest.employment?.departmentCode
      if (!latestDepartmentCode || !hasDepartmentPermission(currentUser, backendPermissions.employeeView, {
        departmentCode: latestDepartmentCode,
      })) {
        setEmployee(null)
        setError(t('employees.scopeUnverified'))
        return
      }
      setEmployee(latest)
      setEditOpen(false)
      setEmploymentEditOpen(false)
      setEmploymentStatusEditOpen(false)
      setTerminationOpen(false)
      setHistoryLoadAttempt((attempt) => attempt + 1)
      setConflictError(apiErrorMessage(requestError, t))
      onSaved(latest)
    } catch (refreshError) {
      setError(apiErrorMessage(refreshError, t))
    }
  }

  const inviteAccount = async () => {
    if (!employee || !canInviteAccount || invitingAccountRef.current) return
    if (!window.confirm(t('employees.inviteConfirm'))) return
    invitingAccountRef.current = true
    setInvitingAccount(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    setNotice(null)
    try {
      await employeeApi.inviteEmployee(session, employee.employeeId, onUnauthorized)
      setNotice(t('employees.invitationAccepted'))
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      invitingAccountRef.current = false
      setInvitingAccount(false)
    }
  }

  const savePersonal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || savingPersonalRef.current) return
    const normalizedReason = reason.trim()
    if (fullName.trim().length > 500 || email.trim().length > 256
      || !isValidEmail(email.trim()) || phone.trim().length > 100
      || normalizedReason.length < 3 || normalizedReason.length > 1000) {
      setValidationError(t('employees.personalFieldsInvalid'))
      return
    }
    savingPersonalRef.current = true
    setSavingPersonal(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    try {
      const updated = await employeeApi.updateEmployeePersonal(session, employeeId, {
        fullName: fullName.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        reason: normalizedReason,
      }, onUnauthorized)
      setEmployee(updated)
      setEditOpen(false)
      setNotice(t('employees.personalUpdated'))
      onSaved(updated)
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      savingPersonalRef.current = false
      setSavingPersonal(false)
    }
  }

  const saveEmployment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || savingPersonalRef.current) return
    const normalizedReason = employmentReason.trim()
    const departmentCodeValue = departmentCodeDraft.trim()
    const positionCodeValue = positionCodeDraft.trim()
    const employmentTypeCodeValue = employmentTypeCodeDraft.trim()
    if (normalizedReason.length < 3 || normalizedReason.length > 1000
      || departmentCodeValue.length > 50 || positionCodeValue.length > 50 || employmentTypeCodeValue.length > 50) {
      setValidationError(t('employees.employmentFieldsInvalid'))
      return
    }
    const input: EmployeeEmploymentUpdateRequest = { reason: normalizedReason }
    if (departmentCodeValue !== (employee.employment?.departmentCode ?? '')) input.departmentCode = departmentCodeValue || null
    if (positionCodeValue !== (employee.employment?.positionCode ?? '')) input.positionCode = positionCodeValue || null
    if (employmentTypeCodeValue !== (employee.employment?.employmentTypeCode ?? '')) input.employmentTypeCode = employmentTypeCodeValue || null
    if (Object.keys(input).length === 1) {
      setValidationError(t('employees.employmentNoChanges'))
      return
    }
    savingPersonalRef.current = true
    setSavingPersonal(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    try {
      const updated = await employeeApi.updateEmployeeEmployment(session, employeeId, input, onUnauthorized)
      setEmployee(updated)
      setEmploymentEditOpen(false)
      setNotice(t('employees.employmentUpdated'))
      onSaved(updated)
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      savingPersonalRef.current = false
      setSavingPersonal(false)
    }
  }

  const saveEmploymentStatus = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || savingPersonalRef.current) return
    const normalizedReason = employmentStatusReason.trim()
    const normalizedReference = employmentStatusReference.trim()
    const statusCode = employmentStatusOptions.find((option) => option.value === employmentStatusCodeDraft)?.value
    if (!statusCode || normalizedReason.length === 0) {
      setValidationError(t('employees.employmentStatusInvalid'))
      return
    }
    savingPersonalRef.current = true
    setSavingPersonal(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    try {
      const result = await employeeApi.updateEmployeeEmploymentStatus(session, employeeId, {
        statusCode,
        reason: normalizedReason,
        ...(normalizedReference ? { referenceNumber: normalizedReference } : {}),
      }, onUnauthorized)
      setEmployee(result.employee)
      setEmploymentStatusEditOpen(false)
      setEmploymentStatusReason('')
      setEmploymentStatusReference('')
      setNotice(t('employees.employmentStatusUpdated'))
      setHistoryLoadAttempt((attempt) => attempt + 1)
      onSaved(result.employee)
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      savingPersonalRef.current = false
      setSavingPersonal(false)
    }
  }

  const saveTransfer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || savingPersonalRef.current) return
    const targetDepartment = transferDepartmentCode.trim()
    const targetPosition = transferPositionCode.trim()
    const normalizedReason = transferReason.trim()
    const normalizedSupervisorId = transferSupervisorId.trim()
    const supervisorIdValue = normalizedSupervisorId ? Number(normalizedSupervisorId) : undefined
    if (!targetDepartment || !targetPosition || !normalizedReason
      || (normalizedSupervisorId && (!Number.isSafeInteger(supervisorIdValue) || (supervisorIdValue ?? 0) <= 0))) {
      setValidationError(t('employees.transferFieldsInvalid'))
      return
    }
    if (!hasDepartmentPermission(currentUser, backendPermissions.employeeEdit, { departmentCode: targetDepartment })
      || !hasDepartmentPermission(currentUser, backendPermissions.employeeView, { departmentCode: targetDepartment })) {
      setValidationError(t('employees.transferScopeDenied'))
      return
    }
    savingPersonalRef.current = true
    setSavingPersonal(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    try {
      const result = await employeeApi.transferEmployee(session, employeeId, {
        departmentCode: targetDepartment,
        positionCode: targetPosition,
        ...(transferEffectiveDate ? { effectiveDate: transferEffectiveDate } : {}),
        ...(supervisorIdValue !== undefined ? { supervisorEmployeeId: supervisorIdValue } : {}),
        reason: normalizedReason,
        ...(transferReference.trim() ? { referenceNumber: transferReference.trim() } : {}),
      }, onUnauthorized)
      setEmployee(result.employee)
      setTransferOpen(false)
      setNotice(t('employees.transferCompleted'))
      setHistoryLoadAttempt((attempt) => attempt + 1)
      onSaved(result.employee)
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      savingPersonalRef.current = false
      setSavingPersonal(false)
    }
  }

  const saveSupervisor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || savingPersonalRef.current) return
    const normalizedReason = supervisorReason.trim()
    const normalizedId = supervisorId.trim()
    const supervisorIdValue = normalizedId ? Number(normalizedId) : undefined
    if (!normalizedReason || (clearSupervisor
      ? false
      : !Number.isSafeInteger(supervisorIdValue) || (supervisorIdValue ?? 0) <= 0)) {
      setValidationError(t('employees.supervisorFieldsInvalid'))
      return
    }
    savingPersonalRef.current = true
    setSavingPersonal(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    try {
      const result = await employeeApi.updateEmployeeSupervisor(session, employeeId, {
        supervisorEmployeeId: clearSupervisor ? null : Number(normalizedId),
        reason: normalizedReason,
      }, onUnauthorized)
      setEmployee(result.employee)
      setSupervisorOpen(false)
      setSupervisorId('')
      setSupervisorReason('')
      setClearSupervisor(false)
      setNotice(t('employees.supervisorUpdated'))
      setHistoryLoadAttempt((attempt) => attempt + 1)
      onSaved(result.employee)
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      savingPersonalRef.current = false
      setSavingPersonal(false)
    }
  }

  const terminateEmployee = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || savingPersonalRef.current) return
    const reason = terminationReasonDetails.trim()
    const selectedReason = terminationReasons.find((item) => item.reasonCode === terminationReasonCode)
    if (!selectedReason || !lastWorkingDate || !reason) {
      setValidationError(t('employees.terminationFieldsInvalid'))
      return
    }
    const input: EmployeeTerminationRequest = {
      terminationReasonCode: selectedReason.reasonCode,
      lastWorkingDate,
      reasonDetails: reason,
      disableAccount: disableAccountOnTermination,
      ...(terminationReference.trim() ? { referenceNumber: terminationReference.trim() } : {}),
    }
    savingPersonalRef.current = true
    setSavingPersonal(true)
    setError(null)
    setConflictError(null)
    setValidationError(null)
    try {
      const result = await employeeApi.terminateEmployee(session, employeeId, input, onUnauthorized)
      setEmployee(result.employee)
      setTerminationOpen(false)
      setTerminationReasonsLoaded(false)
      setNotice(t('employees.terminated'))
      setHistoryLoadAttempt((attempt) => attempt + 1)
      onSaved(result.employee)
    } catch (requestError) {
      await handleEmployeeMutationError(requestError)
    } finally {
      savingPersonalRef.current = false
      setSavingPersonal(false)
    }
  }

  const uploadDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!employee || !departmentCode || !canEditPersonal || !uploadTarget || uploadingDocumentRef.current) return
    const file = uploadFile
    const extension = file?.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    const documentType = employeeDocumentTypes.find((item) => item.value === uploadDocumentType)?.value
    if (!file || file.size === 0 || file.size > maxEmployeeDocumentBytes || !extension || !allowedDocumentExtensions.has(extension)
      || (uploadTarget.documentId === undefined && !documentType)
      || uploadTitle.trim().length > 200 || uploadNote.trim().length > 1000) {
      setValidationError(t('employees.documentUploadInvalid'))
      return
    }
    uploadingDocumentRef.current = true
    setUploadingDocument(true)
    setDocumentsError(null)
    setValidationError(null)
    try {
      let updated: EmployeeDocumentResponse
      if (uploadTarget.documentId === undefined) {
        if (!documentType) {
          setValidationError(t('employees.documentUploadInvalid'))
          return
        }
        updated = await employeeApi.uploadEmployeeDocument(session, employeeId, {
            file,
            fileName: file.name,
            documentType,
            ...(uploadTitle.trim() ? { title: uploadTitle.trim() } : {}),
            ...(uploadNote.trim() ? { note: uploadNote.trim() } : {}),
          }, onUnauthorized)
      } else {
        updated = await employeeApi.uploadEmployeeDocumentVersion(session, employeeId, uploadTarget.documentId, {
            file,
            fileName: file.name,
            ...(uploadNote.trim() ? { note: uploadNote.trim() } : {}),
          }, onUnauthorized)
      }
      setDocuments((current) => uploadTarget.documentId === undefined
        ? [...current, updated]
        : current.map((document) => document.documentId === updated.documentId ? updated : document))
      setUploadTarget(null)
      setUploadFile(null)
      setUploadTitle('')
      setUploadNote('')
      setNotice(t(uploadTarget.documentId === undefined ? 'employees.documentUploaded' : 'employees.documentVersionUploaded'))
    } catch (requestError) {
      setDocumentsError(apiErrorMessage(requestError, t))
    } finally {
      uploadingDocumentRef.current = false
      setUploadingDocument(false)
    }
  }

  const download = async (document: EmployeeDocumentResponse, version: number, fileName?: string | null) => {
    if (!canDownload || document.fileStatus !== 'ACTIVE' || downloadingRef.current) return
    downloadingRef.current = true
    setDownloadingId(document.documentId)
    setDocumentsError(null)
    try {
      const file = await employeeApi.downloadEmployeeDocument(session, employeeId, document.documentId, version, onUnauthorized)
      const url = window.URL.createObjectURL(file)
      const link = window.document.createElement('a')
      link.href = url
      link.download = safeDownloadName(fileName, document.documentId, version)
      window.document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setDocumentsError(apiErrorMessage(requestError, t))
    } finally {
      downloadingRef.current = false
      setDownloadingId(null)
    }
  }

  const archive = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!archiveTarget || !canArchive || archiveTarget.fileStatus !== 'ACTIVE' || archivingRef.current) return
    const normalizedReason = archiveReason.trim()
    if (normalizedReason.length < 3 || normalizedReason.length > 1000) {
      setValidationError(t('employees.archiveReasonInvalid'))
      return
    }
    archivingRef.current = true
    setArchiving(true)
    setDocumentsError(null)
    setValidationError(null)
    try {
      const updated = await employeeApi.archiveEmployeeDocument(session, employeeId, archiveTarget.documentId, {
        reason: normalizedReason,
      }, onUnauthorized)
      setDocuments((current) => current.map((document) =>
        document.documentId === updated.documentId ? updated : document))
      setArchiveTarget(null)
      setArchiveReason('')
      setNotice(t('employees.documentArchived'))
    } catch (requestError) {
      setDocumentsError(apiErrorMessage(requestError, t))
    } finally {
      archivingRef.current = false
      setArchiving(false)
    }
  }

  const unavailable = t('employees.notAvailable')

  return <div className="modal-backdrop employee-details-backdrop" role="presentation">
    <section className="modal employee-details-modal" role="dialog" aria-modal="true" aria-labelledby="employee-details-title">
      <div className="modal-head">
        <div><span className="section-kicker">{t('employees.title')}</span><h2 id="employee-details-title">{t('employees.details')}</h2></div>
        <button className="icon-button" type="button" onClick={onClose} aria-label={t('action.close')}>×</button>
      </div>
      {loading
        ? <p className="modal-content employee-details-loading" role="status">{t('common.loading')}</p>
        : error || !employee
          ? <div className="modal-content"><div className="form-error" role="alert">{error || t('api.invalidResponse')}</div>
            <button type="button" className="button button-ghost" onClick={() => setDetailsLoadAttempt((attempt) => attempt + 1)}>{t('common.retry')}</button>
          </div>
          : <div className="modal-content employee-details-content">
            {notice && <div className="auth-success" role="status">{notice}</div>}
            {conflictError && <div className="form-error" role="alert">{conflictError}</div>}
            <div className="employee-detail-hero">
              <div className="employee-detail-identity">
                <span>{t('employees.employeeNumber')}: {employee.employeeNumber || unavailable}</span>
                <h3>{employee.fullName || unavailable}</h3>
              </div>
              <div className="employee-detail-status">
                <span>{t('employees.status')}</span>
                <strong>{employee.employment?.statusName || employee.employment?.statusCode || unavailable}</strong>
              </div>
              {canInviteAccount && <div className="employee-details-actions">
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => void inviteAccount()}
                  disabled={invitingAccount}
                >
                  {invitingAccount ? t('employees.inviting') : t('employees.invite')}
                </button>
              </div>}
            </div>
            <section className="employee-details-section" aria-labelledby="employee-personal-heading">
              <h3 id="employee-personal-heading">{t('employees.personalInformation')}</h3>
              <dl className="employee-detail-grid employee-personal-details">
                <div><dt>{t('employees.employeeId')}</dt><dd>{employee.employeeId}</dd></div>
                <div><dt>{t('employees.personId')}</dt><dd>{employee.personId ?? unavailable}</dd></div>
                <div><dt>{t('employees.nationalNumber')}</dt><dd>{employee.nationalNumberMasked || unavailable}</dd></div>
                <div><dt>{t('employees.birthDate')}</dt><dd>{dateLabel(employee.birthDate, lang, unavailable)}</dd></div>
                <div><dt>{t('employees.email')}</dt><dd>{employee.email || unavailable}</dd></div>
                <div><dt>{t('employees.phone')}</dt><dd>{employee.phone || unavailable}</dd></div>
              </dl>
            </section>
            <section className="employee-details-section" aria-labelledby="employee-employment-heading">
              <h3 id="employee-employment-heading">{t('employees.employmentInformation')}</h3>
              <dl className="employee-detail-grid employee-employment-details">
                <div><dt>{t('employees.department')}</dt><dd>{employee.employment?.departmentName || unavailable}</dd></div>
                <div><dt>{t('employees.departmentCode')}</dt><dd>{departmentCode || unavailable}</dd></div>
                <div><dt>{t('employees.jobTitle')}</dt><dd>{employee.employment?.jobTitle || unavailable}</dd></div>
                <div><dt>{t('employees.positionName')}</dt><dd>{employee.employment?.positionName || unavailable}</dd></div>
                <div><dt>{t('employees.positionCode')}</dt><dd>{employee.employment?.positionCode || unavailable}</dd></div>
                <div><dt>{t('employees.employmentTypeName')}</dt><dd>{employee.employment?.employmentTypeName || unavailable}</dd></div>
                <div><dt>{t('employees.employmentTypeCode')}</dt><dd>{employee.employment?.employmentTypeCode || unavailable}</dd></div>
                <div><dt>{t('employees.workPatternCode')}</dt><dd>{employee.employment?.workPatternCode || unavailable}</dd></div>
                <div><dt>{t('employees.employmentPeriodId')}</dt><dd>{employee.employment?.employmentPeriodId ?? unavailable}</dd></div>
                <div><dt>{t('employees.startDate')}</dt><dd>{dateLabel(employee.employment?.startDate, lang, unavailable)}</dd></div>
                <div><dt>{t('employees.endDate')}</dt><dd>{dateLabel(employee.employment?.endDate, lang, unavailable)}</dd></div>
                <div><dt>{t('employees.status')}</dt><dd>{employee.employment?.statusName || employee.employment?.statusCode || unavailable}</dd></div>
              </dl>
              {canEditPersonal && !employmentEditOpen && <div className="employee-details-actions">
                <button className="button button-ghost" type="button" onClick={() => {
                  setDepartmentCodeDraft(employee.employment?.departmentCode ?? '')
                  setPositionCodeDraft(employee.employment?.positionCode ?? '')
                  setEmploymentTypeCodeDraft(employee.employment?.employmentTypeCode ?? '')
                  setEmploymentReason('')
                  setValidationError(null)
                  setEmploymentEditOpen(true)
                }}>{t('employees.editEmployment')}</button>
              </div>}
              {employmentEditOpen && canEditPersonal && <form className="employee-personal-form" onSubmit={(event) => void saveEmployment(event)} noValidate>
                <h3>{t('employees.editEmployment')}</h3>
                <label className="form-field"><span>{t('employees.departmentCode')}</span><input maxLength={50} value={departmentCodeDraft} onChange={(event) => setDepartmentCodeDraft(event.target.value)} /></label>
                <label className="form-field"><span>{t('employees.positionCode')}</span><input maxLength={50} value={positionCodeDraft} onChange={(event) => setPositionCodeDraft(event.target.value)} /></label>
                <label className="form-field"><span>{t('employees.employmentTypeCode')}</span><input maxLength={50} value={employmentTypeCodeDraft} onChange={(event) => setEmploymentTypeCodeDraft(event.target.value)} /></label>
                <p className="dashboard-data-note">{t('employees.codeValuesNote')}</p>
                <label className="form-field"><span>{t('employees.changeReason')} *</span><textarea rows={2} minLength={3} maxLength={1000} required value={employmentReason} onChange={(event) => setEmploymentReason(event.target.value)} /></label>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() => setEmploymentEditOpen(false)} disabled={savingPersonal}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit" disabled={savingPersonal}>{savingPersonal ? t('common.saving') : t('action.save')}</button>
                </div>
              </form>}
              {canEditPersonal && !employmentStatusEditOpen && <div className="employee-details-actions">
                <button className="button button-ghost" type="button" onClick={() => {
                  const currentStatus = employee.employment?.statusCode
                  setEmploymentStatusCodeDraft(
                    employmentStatusOptions.find((option) => option.value === currentStatus)?.value ?? '',
                  )
                  setEmploymentStatusReason('')
                  setEmploymentStatusReference('')
                  setValidationError(null)
                  setEmploymentStatusEditOpen(true)
                }}>{t('employees.changeEmploymentStatus')}</button>
              </div>}
              {employmentStatusEditOpen && canEditPersonal && <form className="employee-personal-form" onSubmit={(event) => void saveEmploymentStatus(event)} noValidate>
                <h3>{t('employees.changeEmploymentStatus')}</h3>
                <label className="form-field"><span>{t('employees.status')} *</span>
                  <select required value={employmentStatusCodeDraft} onChange={(event) => {
                    const selected = event.target.value
                    setEmploymentStatusCodeDraft(
                      employmentStatusOptions.find((option) => option.value === selected)?.value ?? '',
                    )
                  }}>
                    <option value="">{t('employees.selectEmploymentStatus')}</option>
                    {employmentStatusOptions.map((option) =>
                      <option key={option.value} value={option.value}>{t(option.label)}</option>)}
                  </select>
                </label>
                <label className="form-field"><span>{t('employees.changeReason')} *</span>
                  <textarea rows={2} required value={employmentStatusReason} onChange={(event) =>
                    setEmploymentStatusReason(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.referenceNumber')}</span>
                  <input value={employmentStatusReference} onChange={(event) =>
                    setEmploymentStatusReference(event.target.value)} />
                </label>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() =>
                    setEmploymentStatusEditOpen(false)} disabled={savingPersonal}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit" disabled={savingPersonal}>
                    {savingPersonal ? t('common.saving') : t('action.save')}
                  </button>
                </div>
              </form>}
              {canEditPersonal && <div className="employee-details-actions">
                {!transferOpen && <button className="button button-ghost" type="button" onClick={() => {
                  setTransferDepartmentCode('')
                  setTransferPositionCode('')
                  setTransferEffectiveDate('')
                  setTransferSupervisorId('')
                  setTransferReason('')
                  setTransferReference('')
                  setValidationError(null)
                  setTransferOpen(true)
                }}>{t('employees.transferEmployee')}</button>}
                {!supervisorOpen && <button className="button button-ghost" type="button" onClick={() => {
                  setSupervisorId('')
                  setSupervisorReason('')
                  setClearSupervisor(false)
                  setValidationError(null)
                  setSupervisorOpen(true)
                }}>{t('employees.updateSupervisor')}</button>}
              </div>}
              {transferOpen && canEditPersonal && <form className="employee-personal-form" onSubmit={(event) => void saveTransfer(event)} noValidate>
                <h3>{t('employees.transferEmployee')}</h3>
                <label className="form-field"><span>{t('employees.newDepartmentCode')} *</span>
                  <input required maxLength={50} value={transferDepartmentCode} onChange={(event) =>
                    setTransferDepartmentCode(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.newPositionCode')} *</span>
                  <input required maxLength={50} value={transferPositionCode} onChange={(event) =>
                    setTransferPositionCode(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.effectiveDate')}</span>
                  <input type="date" value={transferEffectiveDate} onChange={(event) =>
                    setTransferEffectiveDate(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.optionalSupervisorId')}</span>
                  <input type="number" min={1} step={1} value={transferSupervisorId} onChange={(event) =>
                    setTransferSupervisorId(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.changeReason')} *</span>
                  <textarea rows={2} required value={transferReason} onChange={(event) =>
                    setTransferReason(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.referenceNumber')}</span>
                  <input value={transferReference} onChange={(event) => setTransferReference(event.target.value)} />
                </label>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() =>
                    setTransferOpen(false)} disabled={savingPersonal}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit" disabled={savingPersonal}>
                    {savingPersonal ? t('common.saving') : t('employees.confirmTransfer')}
                  </button>
                </div>
              </form>}
              {supervisorOpen && canEditPersonal && <form className="employee-personal-form" onSubmit={(event) => void saveSupervisor(event)} noValidate>
                <h3>{t('employees.updateSupervisor')}</h3>
                <label className="form-field"><span>{t('employees.supervisorEmployeeId')} *</span>
                  <input type="number" min={1} step={1} required={!clearSupervisor} disabled={clearSupervisor}
                    value={supervisorId} onChange={(event) => setSupervisorId(event.target.value)} />
                </label>
                <label className="form-field">
                  <span>{t('employees.clearSupervisor')}</span>
                  <input className="employee-termination-checkbox" type="checkbox" checked={clearSupervisor}
                    onChange={(event) => setClearSupervisor(event.target.checked)} />
                </label>
                <label className="form-field"><span>{t('employees.changeReason')} *</span>
                  <textarea rows={2} required value={supervisorReason} onChange={(event) =>
                    setSupervisorReason(event.target.value)} />
                </label>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() => setSupervisorOpen(false)}
                    disabled={savingPersonal}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit" disabled={savingPersonal}>
                    {savingPersonal ? t('common.saving') : t('action.save')}
                  </button>
                </div>
              </form>}
              {canEditPersonal && !terminationOpen && <div className="employee-details-actions">
                <button className="button button-ghost" type="button" onClick={() => {
                  setTerminationReasons([])
                  setTerminationReasonsLoaded(false)
                  setTerminationReasonCode('')
                  setLastWorkingDate('')
                  setTerminationReasonDetails('')
                  setDisableAccountOnTermination(false)
                  setTerminationReference('')
                  setValidationError(null)
                  setTerminationOpen(true)
                }}>{t('employees.terminateEmployment')}</button>
              </div>}
              {terminationOpen && canEditPersonal && <form className="employee-personal-form" onSubmit={(event) => void terminateEmployee(event)} noValidate>
                <h3>{t('employees.terminateEmployment')}</h3>
                <p className="dashboard-data-note">{t('employees.terminationWarning')}</p>
                {terminationReasonsLoading
                  ? <p role="status">{t('common.loading')}</p>
                  : terminationReasonsError
                    ? <div>
                      <p className="form-error" role="alert">{terminationReasonsError}</p>
                      <button className="button button-ghost" type="button" onClick={() => {
                        setTerminationReasonsLoaded(false)
                        setTerminationReasonsLoadAttempt((attempt) => attempt + 1)
                      }}>{t('common.retry')}</button>
                    </div>
                    : terminationReasonsLoaded && terminationReasons.length === 0
                      ? <p className="dashboard-data-note" role="status">{t('employees.terminationReasonsEmpty')}</p>
                      : null}
                <label className="form-field"><span>{t('employees.terminationReason')} *</span>
                  <select required value={terminationReasonCode} onChange={(event) =>
                    setTerminationReasonCode(event.target.value)} disabled={terminationReasonsLoading || !terminationReasonsLoaded}>
                    <option value="">{t('employees.selectTerminationReason')}</option>
                    {terminationReasons.map((item) =>
                      <option key={item.reasonCode} value={item.reasonCode}>{item.reasonName} ({item.reasonCode})</option>)}
                  </select>
                </label>
                <label className="form-field"><span>{t('employees.lastWorkingDate')} *</span>
                  <input type="date" required value={lastWorkingDate} onChange={(event) =>
                    setLastWorkingDate(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.terminationDetails')} *</span>
                  <textarea rows={3} required value={terminationReasonDetails} onChange={(event) =>
                    setTerminationReasonDetails(event.target.value)} />
                </label>
                <label className="form-field"><span>{t('employees.referenceNumber')}</span>
                  <input value={terminationReference} onChange={(event) =>
                    setTerminationReference(event.target.value)} />
                </label>
                <label className="form-field">
                  <span>{t('employees.disableAccountOnTermination')}</span>
                  <input className="employee-termination-checkbox" type="checkbox" checked={disableAccountOnTermination} onChange={(event) =>
                    setDisableAccountOnTermination(event.target.checked)} />
                </label>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() => {
                    setTerminationOpen(false)
                    setTerminationReasonsLoading(false)
                  }} disabled={savingPersonal}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit"
                    disabled={savingPersonal || terminationReasonsLoading || !terminationReasonsLoaded || terminationReasons.length === 0}>
                    {savingPersonal ? t('common.saving') : t('employees.confirmTermination')}
                  </button>
                </div>
              </form>}
            </section>
            <section className="employee-details-section" aria-labelledby="employee-history-heading">
              <h3 id="employee-history-heading">{t('employees.history')}</h3>
              {historyLoading
                ? <p role="status">{t('common.loading')}</p>
                : historyError
                  ? <div>
                    <p className="form-error" role="alert">{historyError}</p>
                    <button className="button button-ghost" type="button" disabled={historyLoading} onClick={() =>
                      setHistoryLoadAttempt((attempt) => attempt + 1)}>{t('common.retry')}</button>
                  </div>
                  : <div className="employee-history-content">
                    <h4>{t('employees.historyPeriods')}</h4>
                    {employmentHistory?.periods?.length
                      ? <div className="table-wrap employee-history-wrap">
                        <table className="projects-table employee-history-table">
                          <thead><tr>
                            <th>{t('employees.employmentPeriodId')}</th>
                            <th>{t('employees.startDate')}</th>
                            <th>{t('employees.endDate')}</th>
                            <th>{t('employees.historySeparation')}</th>
                          </tr></thead>
                          <tbody>{employmentHistory.periods.map((period) => <tr key={period.employmentPeriodId}>
                            <td>{period.employmentPeriodId}</td>
                            <td>{dateLabel(period.startDate, lang, unavailable)}</td>
                            <td>{dateLabel(period.endDate, lang, unavailable)}</td>
                            <td>{period.termination?.reasonName || period.separationReason || unavailable}</td>
                          </tr>)}</tbody>
                        </table>
                      </div>
                      : <p className="dashboard-data-note" role="status">{t('employees.historyEmpty')}</p>}
                    <h4>{t('employees.historyTimeline')}</h4>
                    {employmentHistory?.timeline?.length
                      ? <div className="table-wrap employee-history-wrap">
                        <table className="projects-table employee-history-table">
                          <thead><tr>
                            <th>{t('employees.historyAspect')}</th>
                            <th>{t('employees.historyValue')}</th>
                            <th>{t('employees.historyChangeType')}</th>
                            <th>{t('employees.historyEffectiveFrom')}</th>
                            <th>{t('employees.historyEffectiveTo')}</th>
                            <th>{t('employees.changeReason')}</th>
                          </tr></thead>
                          <tbody>{employmentHistory.timeline.map((entry, index) => <tr key={`${entry.employmentPeriodId}-${entry.aspect ?? 'history'}-${entry.effectiveFrom}-${index}`}>
                            <td>{entry.aspect || unavailable}</td>
                            <td>{entry.name || entry.code || unavailable}</td>
                            <td>{entry.changeType || unavailable}</td>
                            <td>{dateLabel(entry.effectiveFrom, lang, unavailable)}</td>
                            <td>{dateLabel(entry.effectiveTo, lang, unavailable)}</td>
                            <td>{entry.reason || unavailable}</td>
                          </tr>)}</tbody>
                        </table>
                      </div>
                      : <p className="dashboard-data-note" role="status">{t('employees.historyEmpty')}</p>}
                  </div>}
            </section>
            <section className="employee-details-section" aria-labelledby="employee-hiring-heading">
              <h3 id="employee-hiring-heading">{t('employees.hiringRequestInformation')}</h3>
              <p className="dashboard-data-note">{t('employees.hiringLinkUnavailable')}</p>
              <dl className="employee-detail-grid employee-employment-details">
                <div><dt>{t('employees.hiringReason')}</dt><dd>{t('employees.fieldUnavailableFromServer')}</dd></div>
                <div><dt>{t('employees.requestedBy')}</dt><dd>{unavailable}</dd></div>
                <div><dt>{t('employees.departmentManager')}</dt><dd>{t('employees.fieldUnavailableFromServer')}</dd></div>
                <div><dt>{t('employees.requestDate')}</dt><dd>{unavailable}</dd></div>
                <div><dt>{t('employees.hiringRequestNumber')}</dt><dd>{unavailable}</dd></div>
                <div><dt>{t('employees.hiringRequestStatus')}</dt><dd>{unavailable}</dd></div>
              </dl>
            </section>
            {!canViewDepartment && <p className="dashboard-data-note">{t('employees.scopeUnverified')}</p>}
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="employee-details-actions">
              {canEditPersonal && !editOpen && <button className="button button-ghost" type="button" onClick={() => setEditOpen(true)}>{t('employees.editPersonal')}</button>}
            </div>
            {(currentUser?.employeeId === undefined || currentUser.employeeId === null) && <p className="dashboard-data-note">{t('employees.selfEditIdentityGap')}</p>}
            {employee.employeeId === currentUser?.employeeId && <p className="dashboard-data-note">{t('employees.selfEditBlocked')}</p>}
            {editOpen && canEditPersonal && <form className="employee-personal-form" onSubmit={(event) => void savePersonal(event)} noValidate>
              <h3>{t('employees.editPersonal')}</h3>
              <label className="form-field"><span>{t('employees.fullName')}</span><input maxLength={500} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.email')}</span><input type="email" maxLength={256} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.phone')}</span><input maxLength={100} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.changeReason')} *</span><textarea rows={2} minLength={3} maxLength={1000} required value={reason} onChange={(event) => setReason(event.target.value)} /></label>
              {validationError && <div className="form-error" role="alert">{validationError}</div>}
              <div className="row-actions">
                <button className="button button-ghost" type="button" onClick={() => setEditOpen(false)} disabled={savingPersonal}>{t('action.cancel')}</button>
                <button className="button button-primary" type="submit" disabled={savingPersonal}>{savingPersonal ? t('common.saving') : t('action.save')}</button>
              </div>
            </form>}
            <section className="employee-documents-section" aria-labelledby="employee-documents-heading">
              <div className="employee-documents-heading">
                <h3 id="employee-documents-heading">{t('employees.documents')}</h3>
                <p className="dashboard-data-note">{t('employees.documentUploadContractGap')}</p>
                <div className="employee-details-actions">
                  {canEditPersonal && <button className="button button-ghost" type="button" disabled={uploadingDocument || documentsLoading || archiving} onClick={() => {
                    setUploadTarget({})
                    setUploadFile(null)
                    setUploadDocumentType('')
                    setUploadTitle('')
                    setUploadNote('')
                    setValidationError(null)
                    setDocumentsError(null)
                  }}>{t('employees.uploadDocument')}</button>}
                  <button className="button button-ghost" type="button" disabled={documentsLoading || uploadingDocument || archiving} onClick={() => {
                    setDocumentsError(null)
                    setDocumentsLoadAttempt((attempt) => attempt + 1)
                  }}>{t('employees.refreshDocuments')}</button>
                </div>
              </div>
              {uploadTarget && <form className="employee-personal-form employee-document-upload-form" onSubmit={(event) => void uploadDocument(event)} noValidate>
                <h3>{t(uploadTarget.documentId === undefined ? 'employees.uploadDocument' : 'employees.addDocumentVersion')}</h3>
                {uploadTarget.documentId === undefined && <label className="form-field"><span>{t('employees.documentType')} *</span><select required value={uploadDocumentType} onChange={(event) => setUploadDocumentType(event.target.value)}>
                  <option value="">{t('employees.selectDocumentType')}</option>
                  {employeeDocumentTypes.map(({ value, label }) => <option key={value} value={value}>{t(label)} ({value})</option>)}
                </select></label>}
                {uploadTarget.documentId === undefined && <label className="form-field"><span>{t('employees.documentTitle')}</span><input maxLength={200} value={uploadTitle} onChange={(event) => setUploadTitle(event.target.value)} /></label>}
                <label className="form-field"><span>{t('employees.documentFile')} *</span><input type="file" required accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)} /></label>
                <label className="form-field"><span>{t('employees.documentNote')}</span><textarea rows={2} maxLength={1000} value={uploadNote} onChange={(event) => setUploadNote(event.target.value)} /></label>
                <p className="dashboard-data-note">{t('employees.documentScanNote')}</p>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() => setUploadTarget(null)} disabled={uploadingDocument}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit" disabled={uploadingDocument}>{uploadingDocument ? t('common.saving') : t('action.save')}</button>
                </div>
              </form>}
              {documentsError && <div className="form-error" role="alert">{documentsError}</div>}
              {documentsError && <button type="button" className="button button-ghost" disabled={documentsLoading} onClick={() => {
                setDocumentsError(null)
                setDocumentsLoading(true)
                setDocumentsLoadAttempt((attempt) => attempt + 1)
              }}>{t('common.retry')}</button>}
              {documentsLoading
                ? <p className="employee-documents-state" role="status">{t('common.loading')}</p>
                : documentsError
                  ? null
                  : documents.length === 0
                  ? <p className="dashboard-empty employee-documents-empty" role="status">{t('employees.documentsEmpty')}</p>
                  : <div className="table-wrap employee-documents-wrap"><table className="projects-table employee-documents-table">
                    <thead><tr>
                      <th>{t('employees.documentTitle')}</th><th>{t('employees.documentType')}</th>
                      <th>{t('employees.documentStatus')}</th><th>{t('employees.documentUploadedAt')}</th><th>{t('table.action')}</th>
                    </tr></thead>
                    <tbody>{documents.map((document) => {
                      const versions = document.versions?.length
                        ? document.versions
                        : document.currentVersion ? [document.currentVersion] : []
                      const latestVersion = document.currentVersion
                        ?? [...versions].sort((a, b) => b.versionNumber - a.versionNumber)[0]
                      return <tr key={document.documentId}>
                        <td>{document.title || document.currentVersion?.fileName || `#${document.documentId}`}</td>
                        <td>{document.documentType || unavailable}</td>
                        <td>{document.fileStatus || unavailable}</td>
                        <td>{dateLabel(latestVersion?.uploadedAt, lang, unavailable)}</td>
                        <td><div className="row-actions">
                          {canEditPersonal && document.fileStatus === 'ACTIVE' && <button className="button button-ghost" type="button" onClick={() => {
                            setUploadTarget({ documentId: document.documentId })
                            setUploadFile(null)
                            setUploadNote('')
                            setValidationError(null)
                            setDocumentsError(null)
                          }}>{t('employees.addDocumentVersion')}</button>}
                          {canDownload && document.fileStatus === 'ACTIVE' && versions.filter((version) => version.status === 'AVAILABLE' && version.versionNumber > 0).map((version) =>
                            <button key={version.versionNumber} className="button button-ghost" type="button" disabled={downloadingId === document.documentId} onClick={() => void download(document, version.versionNumber, version.fileName)}>
                              {downloadingId === document.documentId ? t('common.loading') : t('employees.downloadDocumentVersion', { version: version.versionNumber })}
                            </button>)}
                          {canArchive && document.fileStatus === 'ACTIVE' && <button className="button button-ghost" type="button" onClick={() => {
                            setArchiveTarget(document)
                            setArchiveReason('')
                            setValidationError(null)
                          }}>{t('employees.archiveDocument')}</button>}
                        </div></td>
                      </tr>
                    })}</tbody>
                  </table></div>}
              {archiveTarget && <form className="employee-archive-form" onSubmit={(event) => void archive(event)}>
                <label className="form-field"><span>{t('employees.archiveReason')} *</span><textarea rows={2} minLength={3} maxLength={1000} required value={archiveReason} onChange={(event) => setArchiveReason(event.target.value)} /></label>
                {validationError && <div className="form-error" role="alert">{validationError}</div>}
                <div className="row-actions">
                  <button className="button button-ghost" type="button" onClick={() => setArchiveTarget(null)} disabled={archiving}>{t('action.cancel')}</button>
                  <button className="button button-primary" type="submit" disabled={archiving}>{archiving ? t('common.saving') : t('employees.archiveDocument')}</button>
                </div>
              </form>}
            </section>
          </div>}
    </section>
  </div>
}
