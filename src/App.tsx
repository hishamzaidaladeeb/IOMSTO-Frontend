import { useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactElement, ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { activity, demoProjects, demoRequests, Project, ProjectPriority, ProjectStatus, RequestItem, RequestStatus, TaskItem, TaskStatus } from './data'
import { AuthApiError, type AuthErrorKind } from './auth/api'
import { useAuth } from './auth/context'
import type { AuthSession } from './auth/session'
import { AccessDeniedPage, SessionVerificationPage } from './auth/AccessDeniedPage'
import { canAccessWorkspace, featurePermissionDecision, hasRole, roleWorkspaceRoutes, type ProtectedFeature } from './auth/permissions'
import { usePreferences } from './preferences'
import type { Key, Lang } from './i18n'
import type { TeamMember } from './data/repository'
import { WorkspaceShell, type WorkspaceNavigationItem } from './components/WorkspaceShell'
import { EmployeesPage } from './features/hr/EmployeesPage'
import { HiringRequestsPage } from './features/hr/HiringRequestsPage'
import { JobRequisitionDetailPage, JobRequisitionsPage } from './features/recruitment/JobRequisitionsPage'
import { VacanciesPage, VacancyDetailPage } from './features/recruitment/VacanciesPage'
import { UserRoleWorkspace, type UserWorkspaceRole } from './features/workspace/UserRoleWorkspace'
import { LeaveAttendancePage } from './features/hr/LeaveAttendancePage'

type IconName = 'grid' | 'folder' | 'users' | 'clipboard' | 'inbox' | 'bar' | 'settings' | 'search' | 'bell' | 'chevron' | 'plus' | 'arrow' | 'calendar' | 'filter' | 'more' | 'clock' | 'check' | 'alert' | 'file' | 'edit' | 'close' | 'menu' | 'sun' | 'download' | 'refresh' | 'moon' | 'eye' | 'eyeOff' | 'logout'

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  const paths: Record<IconName, ReactElement> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    folder: <><path d="M3 6.8A1.8 1.8 0 0 1 4.8 5h5l2 2h7.4A1.8 1.8 0 0 1 21 8.8v8.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.2V6.8Z" /><path d="M3 10h18" /></>,
    users: <><path d="M16 21v-1.8a3.7 3.7 0 0 0-3.7-3.7H6.7A3.7 3.7 0 0 0 3 19.2V21" /><circle cx="9.5" cy="7.5" r="3.5" /><path d="M16.4 11a3.5 3.5 0 0 0 0-7M21 21v-1.8a3.7 3.7 0 0 0-2.7-3.6" /></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M8 9h8M8 13h6M8 17h4" /></>,
    inbox: <><path d="M4 4h16v16H4z" /><path d="M4 14h4l1.5 2h5L16 14h4M8 8h8" /></>,
    bar: <><path d="M4 19V9M10 19V5M16 19v-7M22 19V3" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-2.5v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H6v-2.5h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V6h2.5v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1v2.5h-.1a1.7 1.7 0 0 0-1.6 1Z" /></>,
    search: <><circle cx="11" cy="11" r="6.7" /><path d="m16 16 4.5 4.5" /></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    filter: <><path d="M4 6h16M7 12h10M10 18h4" /></>,
    more: <><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
    check: <path d="m5 12 4.2 4.2L19 6.5" />,
    alert: <><path d="M10.2 4.5 3.5 17a2 2 0 0 0 1.8 3h13.4a2 2 0 0 0 1.8-3L13.8 4.5a2 2 0 0 0-3.6 0Z" /><path d="M12 9v4M12 16.5v.1" /></>,
    file: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h5" /></>,
    edit: <><path d="m4 16-.8 4.8L8 20l10.8-10.8a2.1 2.1 0 0 0-3-3L5 17" /><path d="m14.5 7.5 2 2" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    download: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></>,
    moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
    refresh: <><path d="M20 11a8 8 0 0 0-14.7-4L3 10M3 5v5h5M4 13a8 8 0 0 0 14.7 4L21 14M21 19v-5h-5" /></>,
    eye: <><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    eyeOff: <><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.3 0 9.5 6 9.5 6a15 15 0 0 1-3.2 3.8M6.2 6.2C3.8 7.7 2.5 12 2.5 12s3.2 6 9.5 6c.9 0 1.8-.2 2.6-.4" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  }
  return <svg {...common}>{paths[name]}</svg>
}

function StatusBadge({ status }: { status: ProjectStatus | string }) {
  const { tv } = usePreferences()
  const tone = status === 'قيد التنفيذ' || status === 'منجز' || status === 'مقبول' ? 'success' : status === 'متوقف مؤقتًا' || status === 'متأخر' || status === 'بانتظار المراجعة' || status === 'معاد للتعديل' ? 'warning' : status === 'مكتمل' ? 'info' : 'neutral'
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{tv(status)}</span>
}

function ProgressBar({ value }: { value: number }) {
  return <div className="progress-wrap" aria-label={`نسبة الإنجاز ${value}%`}><div className="progress-track"><div className="progress-fill" style={{ width: `${value}%` }} /></div><span>{value}%</span></div>
}

function Avatar({ initials, color = 'teal' }: { initials: string; color?: string }) {
  return <span className={`avatar avatar-${color}`}>{initials}</span>
}

function Layout({ children, pendingRequests }: { children: ReactNode; pendingRequests: number }) {
  const [mobileNav, setMobileNav] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { signOut } = useAuth()
  const { t, lang, theme, setLang, setTheme } = usePreferences()
  const historyIndex = window.history.state?.idx
  const navItems = [
    { to: '/', label: t('nav.dashboard'), icon: 'grid' as IconName, end: true },
    { to: '/projects', label: t('nav.projects'), icon: 'folder' as IconName },
    { to: '/people', label: t('nav.people'), icon: 'users' as IconName },
    { to: '/recruitment', label: t('nav.recruitment'), icon: 'inbox' as IconName },
    { to: '/vacancies', label: t('nav.vacancies'), icon: 'folder' as IconName },
    { to: '/tasks', label: t('nav.tasks'), icon: 'clipboard' as IconName },
    { to: '/requests', label: t('nav.requests'), icon: 'inbox' as IconName },
    { to: '/reports', label: t('nav.reports'), icon: 'bar' as IconName },
  ]

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`} aria-label="التنقل الرئيسي">
      <div className="brand-lockup">
        <div className="brand-mark"><span>I</span><i /></div>
        <div><strong>IOMSTO</strong><small>Operations workspace</small></div>
        <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="إغلاق القائمة"><Icon name="close" /></button>
      </div>
      <div className="workspace-switcher"><div className="workspace-icon">م</div><div><span>{t('workspace.label')}</span><strong>فريق التقنية</strong></div><Icon name="chevron" size={16} /></div>
      <nav className="nav-stack">
        <span className="nav-label">{t('nav.sectionMain')}</span>
        {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileNav(false)} className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}><Icon name={item.icon} /><span>{item.label}</span>{item.to === '/requests' && pendingRequests > 0 && <em>{fmtNum(pendingRequests)}</em>}</NavLink>)}
        <span className="nav-label nav-label-spaced">{t('nav.sectionAdmin')}</span>
        <button className="nav-item nav-button" disabled title="غير متاح في هذه المعاينة"><Icon name="settings" /><span>{t('nav.settings')}</span><span className="nav-soon">{t('nav.soon')}</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><span className="help-spark">✦</span><strong>تحتاج إلى مساعدة؟</strong><span>راجع دليل التشغيل الداخلي</span><button disabled title="غير متاح في هذه المعاينة">الدليل قريبًا</button></div>
        <div className="profile-mini"><Avatar initials="IO" color="teal" /><div><strong>{t('auth.sessionActive')}</strong></div><button className="icon-button" onClick={() => { signOut(); navigate('/login', { replace: true }) }} aria-label={t('auth.signOut')} title={t('auth.signOut')}><Icon name="logout" size={17} /></button></div>
      </div>
    </aside>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="إغلاق القائمة" />}
    <main className="main-shell">
      <header className="topbar">
        <div className="topbar-start">{location.pathname === '/' && <button className="icon-button dashboard-back-button" onClick={() => typeof historyIndex === 'number' && historyIndex > 1 ? navigate(-1) : navigate('/projects')} aria-label={t('dash.back')} title={t('dash.back')}><Icon name="arrow" /></button>}<button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="فتح القائمة"><Icon name="menu" /></button><div className="breadcrumb"><span>{t('breadcrumb.home')}</span><Icon name="chevron" size={14} /><strong><RoutesBreadcrumb /></strong></div></div>
        <div className="topbar-actions">
          {location.pathname !== '/people' && !location.pathname.startsWith('/recruitment') && <span className="demo-pill"><span /> {t('topbar.demo')}</span>}
          <button className="lang-switch" data-testid="lang-toggle" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t('topbar.language')}</button><button className="icon-button" data-testid="theme-toggle" aria-label={t('topbar.theme')} title={t('topbar.theme')} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
          <div className="notification-wrap"><button className="icon-button has-notice" aria-label={t('dash.notificationsTitle')} aria-expanded={showNotifications} aria-controls="notification-popover" onClick={() => setShowNotifications(!showNotifications)}><Icon name="bell" /><span /></button>{showNotifications && <div className="notification-popover" id="notification-popover" role="region" aria-label={t('dash.notificationsTitle')}><div className="popover-head"><strong>{t('dash.notificationsTitle')}</strong><button onClick={() => setShowNotifications(false)} aria-label={t('dash.dismissNotifications')}><Icon name="close" size={17} /></button></div><p className="popover-demo-note">{t('dash.notificationsPreviewNote')}</p><div className="popover-item"><span className="notice-icon notice-amber"><Icon name="alert" size={16} /></span><div><strong>{t('dash.sampleApprovalNotification')}</strong><small>{t('dash.sampleNotification')}</small></div></div><div className="popover-item"><span className="notice-icon notice-teal"><Icon name="check" size={16} /></span><div><strong>{t('dash.sampleTaskNotification')}</strong><small>{t('dash.activityReportTime')}</small></div></div><button className="popover-link" onClick={() => { setShowNotifications(false); navigate('/requests') }}>{t('nav.requests')}</button></div>}</div>
          <button type="button" className="button button-ghost logout-button" onClick={() => { signOut(); navigate('/login', { replace: true }) }}><Icon name="logout" size={17} />{t('auth.signOut')}</button>
          <div className="topbar-user"><Avatar initials="IO" color="teal" /><div><strong>{t('auth.sessionActive')}</strong></div></div>
        </div>
      </header>
      <div className="content-area">{children}</div>
    </main>
    {location.pathname === '/' && <div className="dashboard-scroll-controls">
      <button className="icon-button dashboard-scroll-button dashboard-scroll-to-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label={t('dash.scrollToTop')} title={t('dash.scrollToTop')}><Icon name="arrow" /></button>
      <button className="icon-button dashboard-scroll-button dashboard-scroll-to-bottom" onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })} aria-label={t('dash.scrollToBottom')} title={t('dash.scrollToBottom')}><Icon name="arrow" /></button>
    </div>}
    {toast && <div className="toast" role="status"><span className="toast-check"><Icon name="check" size={16} /></span>{toast}<button onClick={() => setToast(null)} aria-label="إغلاق الرسالة"><Icon name="close" size={15} /></button></div>}
  </div>
}

function RoutesBreadcrumb() {
  const { t } = usePreferences()
  const { pathname } = useLocation()
  if (pathname.startsWith('/projects/')) return <>{t('breadcrumb.projectDetail')}</>
  if (pathname.startsWith('/recruitment/')) return <>{t('recruitment.details')}</>
  if (pathname === '/recruitment') return <>{t('nav.recruitment')}</>
  if (pathname === '/projects') return <>{t('breadcrumb.projects')}</>
  if (pathname === '/people') return <>{t('breadcrumb.people')}</>
  if (pathname === '/tasks') return <>{t('breadcrumb.tasks')}</>
  if (pathname === '/requests') return <>{t('breadcrumb.requests')}</>
  if (pathname === '/reports') return <>{t('breadcrumb.reports')}</>
  if (pathname === '/vacancies' || pathname.startsWith('/vacancies/')) return <>{t('nav.vacancies')}</>
  return <>{t('breadcrumb.dashboard')}</>
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-header"><div><div className="eyebrow">{eyebrow || 'IOMSTO / مساحة التشغيل'}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="page-header-action">{action}</div>}</div>
}

function MetricCard({ label, value, change, note, icon, tone }: { label: string; value: string; change?: string; note: string; icon: IconName; tone: string }) {
  return <div className="metric-card"><div className={`metric-icon metric-${tone}`}><Icon name={icon} size={21} /></div><div className="metric-main"><span>{label}</span><strong>{value}</strong><small><b className={change?.startsWith('-') ? 'negative' : ''}>{change}</b> {note}</small></div></div>
}

function Dashboard({ projects, tasks, requests, people }: { projects: Project[]; tasks: TaskItem[]; requests: RequestItem[]; people: TeamMember[] }) {
  const navigate = useNavigate()
  const { t, tv } = usePreferences()
  const [noticeOpen, setNoticeOpen] = useState(true)
  const inProgressProjects = projects.filter((project) => project.status === 'قيد التنفيذ')
  const incompleteProjects = projects.filter((project) => project.status !== 'مكتمل')
  const inProgressTasks = tasks.filter((task) => task.status === 'قيد التنفيذ')
  const openTasks = tasks.filter((task) => task.status !== 'منجز')
  const pendingRequests = requests.filter((r) => r.status === 'بانتظار المراجعة').length
  const waitingRequests = requests.filter((request) => request.status === 'بانتظار المراجعة').slice(0, 3)
  const actionableTasks = openTasks.slice(0, 4)
  const projectStatuses: ProjectStatus[] = ['قيد التنفيذ', 'مخطط', 'متوقف مؤقتًا', 'مكتمل']
  const projectStatusCounts = projectStatuses.map((status) => ({
    status,
    count: projects.filter((project) => project.status === status).length,
  }))
  const projectCountScale = Math.max(projects.length, 1)
  const activityText: Record<(typeof activity)[number]['type'], { title: string; detail: string; time: string }> = {
    approval: { title: t('dash.activityApprovalTitle'), detail: t('dash.activityApprovalDetail'), time: t('dash.activityApprovalTime') },
    task: { title: t('dash.activityTaskTitle'), detail: t('dash.activityTaskDetail'), time: t('dash.activityTaskTime') },
    risk: { title: t('dash.activityRiskTitle'), detail: t('dash.activityRiskDetail'), time: t('dash.activityRiskTime') },
    report: { title: t('dash.activityReportTitle'), detail: t('dash.activityReportDetail'), time: t('dash.activityReportTime') },
  }

  return <div className="page dashboard-page">
    <PageHeader eyebrow={t('dash.eyebrow')} title={t('dash.greeting')} description={t('dash.summary', { n: fmtNum(pendingRequests) })} action={<button className="button button-primary" onClick={() => navigate('/projects?new=1')}><Icon name="plus" size={18} /> {t('action.newProject')}</button>} />
    {noticeOpen && <div className="notice-banner" role="note"><div className="notice-banner-icon"><Icon name="alert" size={19} /></div><div><strong>{t('dash.permissionWarningTitle')}</strong><span>{t('dash.permissionWarning')}</span></div><button className="icon-button" onClick={() => setNoticeOpen(false)} aria-label={t('dash.dismissWarning')}><Icon name="close" size={17} /></button></div>}
    <section className="metric-grid" aria-label={t('dash.metrics')}>
      <MetricCard label={t('metric.projectsInProgress')} value={fmtNum(inProgressProjects.length)} note={t('dash.previewMetric')} icon="folder" tone="teal" />
      <MetricCard label={t('metric.tasksInProgress')} value={fmtNum(inProgressTasks.length)} note={t('dash.previewMetric')} icon="clipboard" tone="violet" />
      <MetricCard label={t('metric.teamMembers')} value={fmtNum(people.length)} note={t('dash.previewMetric')} icon="users" tone="blue" />
      <MetricCard label={t('metric.requestsWaiting')} value={fmtNum(pendingRequests)} note={t('dash.previewMetric')} icon="inbox" tone="amber" />
    </section>
    <div className="dashboard-grid dashboard-admin-grid">
      <section className="surface chart-card" aria-labelledby="dashboard-project-status-title">
        <div className="section-head"><div><span className="section-kicker">{t('dash.portfolio')}</span><h2 id="dashboard-project-status-title">{t('dash.projectStatus')}</h2></div><span className="ghost-label">{t('common.demoData')}</span></div>
        {projects.length === 0
          ? <p className="dashboard-empty">{t('dash.noProjects')}</p>
          : <div className="dashboard-status-list">{projectStatusCounts.map(({ status, count }, index) => {
            const percentage = Math.round((count / projectCountScale) * 100)
            return <div className="dashboard-status-item" key={status}>
              <div className="dashboard-status-heading"><span>{tv(status)}</span><strong>{fmtNum(count)}</strong></div>
              <div className={`dashboard-status-track dashboard-status-track-${index}`} role="progressbar" aria-label={t('dash.projectStatusBar', { status: tv(status), count: fmtNum(count) })} aria-valuemin={0} aria-valuemax={projectCountScale} aria-valuenow={count}>
                <span style={{ width: `${percentage}%` }} />
              </div>
            </div>
          })}</div>}
        <Link className="dashboard-card-link" to="/reports">{t('dash.derivedReports')} <Icon name="arrow" size={15} /></Link>
      </section>
      <section className="surface activity-card" aria-labelledby="dashboard-approvals-title">
        <div className="section-head"><div><span className="section-kicker">{t('dash.needsAction')}</span><h2 id="dashboard-approvals-title">{t('dash.pendingApprovals')}</h2></div><Link className="dashboard-card-link" to="/requests">{t('dash.viewAll')} <Icon name="arrow" size={15} /></Link></div>
        <p className="dashboard-data-note">{t('dash.previewOnly')}</p>
        {waitingRequests.length === 0
          ? <p className="dashboard-empty">{t('dash.noPendingApprovals')}</p>
          : <div className="dashboard-queue">{waitingRequests.map((request) => <Link className="dashboard-queue-item" key={request.id} to="/requests" aria-label={t('dash.openRequest', { id: request.id })}>
            <span className="dashboard-queue-marker"><Icon name="inbox" size={16} /></span>
            <span className="dashboard-queue-content"><strong>{request.title}</strong><small>{request.id} · {request.requester} · {request.projectCode}</small></span>
            <StatusBadge status={request.status} />
          </Link>)}</div>}
      </section>
    </div>
    <div className="dashboard-grid dashboard-admin-grid">
      <section className="surface activity-card" aria-labelledby="dashboard-tasks-title">
        <div className="section-head"><div><span className="section-kicker">{t('dash.workQueue')}</span><h2 id="dashboard-tasks-title">{t('dash.openTasks', { n: fmtNum(openTasks.length) })}</h2></div><Link className="dashboard-card-link" to="/tasks">{t('dash.viewAll')} <Icon name="arrow" size={15} /></Link></div>
        <p className="dashboard-data-note">{t('dash.noOverdueClaim')}</p>
        {actionableTasks.length === 0
          ? <p className="dashboard-empty">{t('dash.noOpenTasks')}</p>
          : <div className="dashboard-queue">{actionableTasks.map((task) => <Link className="dashboard-queue-item" key={task.id} to="/tasks" aria-label={t('dash.openTask', { id: task.id })}>
            <span className="dashboard-queue-marker"><Icon name="clipboard" size={16} /></span>
            <span className="dashboard-queue-content"><strong>{task.title}</strong><small>{task.owner} · {task.date}</small></span>
            <StatusBadge status={task.status} />
          </Link>)}</div>}
      </section>
      <section className="surface activity-card" aria-labelledby="dashboard-activity-title">
        <div className="section-head"><div><span className="section-kicker">{t('dash.previewActivity')}</span><h2 id="dashboard-activity-title">{t('dash.recentActivity')}</h2></div><Link className="dashboard-card-link" to="/reports">{t('dash.derivedReports')} <Icon name="arrow" size={15} /></Link></div>
        <p className="dashboard-data-note">{t('dash.notAuditLog')}</p>
        <div className="activity-list">{activity.map((item) => {
          const text = activityText[item.type]
          return <div className="activity-item" key={item.type}><span className={`activity-icon activity-${item.tone}`}><Icon name={item.type === 'approval' ? 'inbox' : item.type === 'task' ? 'clipboard' : item.type === 'risk' ? 'alert' : 'bar'} size={17} /></span><div><strong>{text.title}</strong><span>{text.detail}</span><small>{text.time}</small></div></div>
        })}</div>
      </section>
    </div>
    <section className="surface projects-preview" aria-labelledby="dashboard-active-projects-title">
      <div className="section-head"><div><span className="section-kicker">{t('dash.portfolio')}</span><h2 id="dashboard-active-projects-title">{t('dash.incompleteProjects')}</h2></div><Link className="dashboard-card-link" to="/projects">{t('dash.viewAll')} <Icon name="arrow" size={15} /></Link></div>
      <p className="dashboard-data-note">{t('dash.previewOnly')}</p>
      <div className="table-wrap"><table><thead><tr><th>{t('table.project')}</th><th>{t('table.manager')}</th><th>{t('table.status')}</th><th>{t('table.progress')}</th><th>{t('table.endDate')}</th><th /></tr></thead><tbody>
        {incompleteProjects.slice(0, 3).map((project) => <tr key={project.id}>
          <td><Link className="project-cell dashboard-project-link" to={`/projects/${project.id}`}><span className={`project-symbol symbol-${project.accent}`}><Icon name="folder" size={17} /></span><span><strong>{project.name}</strong><small>{project.code} · {project.product}</small></span></Link></td>
          <td><div className="person-cell"><Avatar initials={project.manager.split(' ').map((part) => part[0]).join('').slice(0, 2)} color={project.accent} /><span>{project.manager}</span></div></td>
          <td><StatusBadge status={project.status} /></td><td><ProgressBar value={project.progress} /></td><td><span className="muted-text">{formatDate(project.plannedEndDate)}</span></td><td aria-hidden="true"><Icon name="arrow" size={16} /></td>
        </tr>)}
        {incompleteProjects.length === 0 && <tr><td colSpan={6}><p className="dashboard-empty">{t('dash.noIncompleteProjects')}</p></td></tr>}
      </tbody></table></div>
    </section>
  </div>
}

function ProjectsPage({ projects, people, onCreate }: { projects: Project[]; people: TeamMember[]; onCreate: (project: Project) => Promise<boolean> }) {
  const navigate = useNavigate()
  const { t, tv, lang } = usePreferences()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'الكل' | ProjectStatus>('الكل')
  const [openForm, setOpenForm] = useState(new URLSearchParams(window.location.search).get('new') === '1')
  const [showFilters, setShowFilters] = useState(false)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => projects.filter((project) => (status === 'الكل' || project.status === status) && `${project.name} ${project.code} ${project.manager}`.toLocaleLowerCase().includes(normalizedQuery)), [projects, normalizedQuery, status])
  const statuses: Array<'الكل' | ProjectStatus> = ['الكل', 'قيد التنفيذ', 'مخطط', 'متوقف مؤقتًا', 'مكتمل']
  return <div className="page"><PageHeader eyebrow={t('projects.eyebrow')} title={t('projects.title')} description={t('projects.desc')} action={<button className="button button-primary" onClick={() => setOpenForm(true)}><Icon name="plus" size={18} /> {t('action.newProject')}</button>} />
    <div className="toolbar"><div className="search-field"><Icon name="search" size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('projects.search')} aria-label={t('projects.search')} /></div><div className="toolbar-actions"><button className={`button button-ghost ${showFilters ? 'button-ghost-active' : ''}`} onClick={() => setShowFilters(!showFilters)}><Icon name="filter" size={17} /> {t('action.filters')} {status !== 'الكل' && <span className="filter-count">1</span>}</button><button className="button button-ghost" onClick={() => { setQuery(''); setStatus('الكل'); setShowFilters(false) }}><Icon name="refresh" size={17} /> {t('action.clearFilters')}</button></div></div>
    {showFilters && <div className="filter-panel"><span>{t('status.label')}</span>{statuses.map((item) => <button key={item} onClick={() => setStatus(item)} className={`filter-chip ${status === item ? 'filter-chip-active' : ''}`}>{tv(item)}</button>)}</div>}
    <div className="list-summary"><span><strong>{filtered.length}</strong> {t('projects.visibleCount')} <span className="dot-separator">•</span> {t('common.demoData')}</span></div>
    <section className="surface projects-table-card"><div className="table-wrap"><table className="projects-table projects-clickable-rows"><thead><tr><th>{t('table.project')}</th><th>{t('table.clientProduct')}</th><th>{t('table.manager')}</th><th>{t('table.status')}</th><th>{t('table.progress')}</th><th>{t('table.budget')}</th><th>{t('table.plannedEnd')}</th><th /></tr></thead><tbody>{filtered.length ? filtered.map((project) => <tr key={project.id} onClick={() => navigate(`/projects/${project.id}`)}><td><div className="project-cell"><span className={`project-symbol symbol-${project.accent}`}><Icon name="folder" size={17} /></span><div><strong>{project.name}</strong><small>{project.code}</small></div></div></td><td><div className="client-cell"><strong>{project.client}</strong><span>{project.product}</span></div></td><td><div className="person-cell"><Avatar initials={project.manager.split(' ').map((part) => part[0]).join('').slice(0, 2)} color={project.accent} /><span>{project.manager}</span></div></td><td><StatusBadge status={project.status} /><small className="priority-label"><span className={`priority-dot priority-${project.priority}`} /> {t('projects.priorityPrefix')} {tv(project.priority)}</small></td><td><ProgressBar value={project.progress} /></td><td><strong className="budget-cell">{formatCurrency(project.budget, tv(project.currency), lang)}</strong><small className="spent-cell">{t('projects.spentPrefix')} {formatCurrency(project.spent, tv(project.currency), lang)}</small></td><td><div className="date-cell"><Icon name="calendar" size={15} /><span>{formatDate(project.plannedEndDate, lang)}</span></div></td><td aria-hidden="true"><Icon name="arrow" size={16} /></td></tr>) : <tr><td colSpan={8}><EmptyState onReset={() => { setQuery(''); setStatus('الكل') }} /></td></tr>}</tbody></table></div></section>
    <div className="table-footer"><span>{t('projects.paginationSummary', { shown: filtered.length, total: projects.length })}</span><div><button className="pagination-button" disabled>{t('action.previous')}</button><span className="pagination-current" aria-current="page">1</span><button className="pagination-button" disabled>{t('action.next')}</button></div></div>
    {openForm && <ProjectForm people={people} onClose={() => { setOpenForm(false); window.history.replaceState({}, '', '/projects') }} onSave={onCreate} />}
  </div>
}

function EmptyState({ onReset }: { onReset: () => void }) {
  const { t } = usePreferences()
  return <div className="empty-state"><div className="empty-icon"><Icon name="search" size={22} /></div><strong>{t('empty.title')}</strong><span>{t('empty.desc')}</span><button className="text-button" onClick={onReset}>{t('empty.reset')}</button></div>
}

function ProjectForm({ onClose, onSave, initial, people }: { onClose: () => void; onSave: (project: Project) => Promise<boolean>; initial?: Project; people: TeamMember[] }) {
  const { t, tv } = usePreferences()
  const [form, setForm] = useState({ name: initial?.name || '', code: initial?.code || 'PRJ-025', description: initial?.description || '', client: initial?.client || '', product: initial?.product || '', manager: initial?.manager || '', status: initial?.status || 'مخطط' as ProjectStatus, priority: initial?.priority || 'متوسطة' as ProjectPriority, startDate: initial?.startDate || '2026-12-10', plannedEndDate: initial?.plannedEndDate || '2027-03-31', currency: initial?.currency || 'ر.س' })
  const [managerQuery, setManagerQuery] = useState(initial?.manager ?? '')
  const [error, setError] = useState('')
  const [baseline] = useState(form)
  const [confirmClose, setConfirmClose] = useState(false)
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline)
  const managerOptions = people.filter((person) => person.name === form.manager || `${person.name} ${person.role}`.toLocaleLowerCase().includes(managerQuery.trim().toLocaleLowerCase()))
  const requestClose = () => (dirty ? setConfirmClose(true) : onClose())
  const update = (key: string, value: string) => { setError(''); setForm((current) => ({ ...current, [key]: value })) }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.name.trim() || !form.manager.trim()) { setError(t('projects.requiredValidation')); return }
    if (!form.code.trim()) { setError(t('projects.codeValidation')); return }
    if (form.plannedEndDate < form.startDate) { setError(t('projects.dateValidation')); return }
    if (saving) return
    setSaving(true)
    const project = initial
      ? { ...initial, ...form }
      : { id: `project-${Date.now()}`, ...form, progress: 0, budget: 0, spent: 0, teamSize: 0, milestones: 0, openTasks: 0, risks: 0, accent: 'teal' as const }
    const saved = await onSave(project)
    if (!saved) {
      setSaving(false)
      setError(t('common.actionFailed'))
    }
  }
  return <div className="modal-backdrop" role="presentation">
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="project-form-title">
      <div className="modal-head">
        <div>
          <span className="section-kicker">{t('projects.formDemo')}</span>
          <h2 id="project-form-title">{t(initial ? 'projects.editTitle' : 'projects.createTitle')}</h2>
          <p>{t('projects.formDescription')}</p>
        </div>
        <button className="icon-button" onClick={requestClose} aria-label={t('projects.closeForm')} disabled={saving}><Icon name="close" /></button>
      </div>
      {saving
        ? <SavedPanel message={t(initial ? 'projects.savedEdits' : 'projects.savedNew')} onClose={onClose} />
        : <form onSubmit={submit}>
          <div className="form-grid">
            <label className="form-field form-field-wide">
              <span>{t('projects.nameLabel')} <i>*</i></span>
              <input autoFocus value={form.name} onChange={(event) => update('name', event.target.value)} placeholder={t('projects.namePlaceholder')} />
            </label>
            <label className="form-field">
              <span>{t('projects.codeLabel')}</span>
              <input value={form.code} onChange={(event) => update('code', event.target.value)} />
            </label>
            <label className="form-field">
              <span>{t('projects.managerLabel')} <i>*</i></span>
              <input value={managerQuery} onChange={(event) => setManagerQuery(event.target.value)} placeholder={t('projects.searchManager')} aria-label={t('projects.searchManager')} />
              <select aria-label={t('projects.managerLabel')} value={form.manager} onChange={(event) => { update('manager', event.target.value); setManagerQuery(event.target.value) }}>
                <option value="">{t('projects.chooseManager')}</option>
                {managerOptions.map((person) => <option key={person.name} value={person.name}>{person.name} — {tv(person.role)}</option>)}
                {!managerOptions.length && <option value="" disabled>{t('empty.title')}</option>}
              </select>
              <small className="muted-text">{t('projects.managerPreviewOnly')}</small>
            </label>
            <label className="form-field">
              <span>{t('projects.clientLabel')}</span>
              <input value={form.client} onChange={(event) => update('client', event.target.value)} placeholder={t('projects.clientPlaceholder')} />
            </label>
            <label className="form-field">
              <span>{t('projects.productLabel')}</span>
              <input value={form.product} onChange={(event) => update('product', event.target.value)} />
            </label>
            <label className="form-field">
              <span>{t('projects.statusLabel')}</span>
              <select value={form.status} onChange={(event) => update('status', event.target.value)}>
                {(['مخطط', 'قيد التنفيذ', 'متوقف مؤقتًا', 'مكتمل'] as ProjectStatus[]).map((value) => <option key={value} value={value}>{tv(value)}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>{t('projects.priorityLabel')}</span>
              <select value={form.priority} onChange={(event) => update('priority', event.target.value)}>
                {(['عالية', 'متوسطة', 'منخفضة'] as ProjectPriority[]).map((value) => <option key={value} value={value}>{tv(value)}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>{t('projects.startDateLabel')}</span>
              <input type="date" value={form.startDate} onChange={(event) => update('startDate', event.target.value)} />
            </label>
            <label className="form-field">
              <span>{t('projects.plannedEndLabel')}</span>
              <input type="date" value={form.plannedEndDate} onChange={(event) => update('plannedEndDate', event.target.value)} />
            </label>
            <label className="form-field">
              <span>{t('projects.currencyLabel')}</span>
              <select value={form.currency} onChange={(event) => update('currency', event.target.value)}>
                {(['ر.س', 'دولار', 'يورو']).map((value) => <option key={value} value={value}>{tv(value)}</option>)}
              </select>
            </label>
            <label className="form-field form-field-wide">
              <span>{t('projects.descriptionLabel')}</span>
              <textarea value={form.description} onChange={(event) => update('description', event.target.value)} placeholder={t('projects.descriptionPlaceholder')} rows={3} />
            </label>
          </div>
          {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
          {confirmClose && <div className="form-error" role="alert">
            <Icon name="alert" size={17} />
            <span>{t('projects.unsavedChanges')}</span>
            <button type="button" className="text-button" onClick={() => setConfirmClose(false)}>{t('projects.continueEditing')}</button>
            <button type="button" className="text-button" onClick={onClose}>{t('projects.discardChanges')}</button>
          </div>}
          <div className="modal-actions">
            <button type="button" className="button button-ghost" onClick={requestClose} disabled={saving}>{t('action.cancel')}</button>
            <button type="submit" className="button button-primary" disabled={saving}><Icon name="check" size={17} /> {t(initial ? 'projects.saveEdits' : 'projects.savePreview')}</button>
          </div>
        </form>}
    </div>
  </div>
}

function ProjectDetail({ projects, people, projectTeams, onUpdate, onAddTeamMember, onRemoveTeamMember }: {
  projects: Project[]
  people: TeamMember[]
  projectTeams: Record<string, string[]>
  onUpdate: (project: Project) => Promise<boolean>
  onAddTeamMember: (projectId: string, memberName: string) => Promise<boolean>
  onRemoveTeamMember: (projectId: string, memberName: string) => Promise<boolean>
}) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t, tv, lang } = usePreferences()
  const project = projects.find((item) => item.id === id)
  const [activeTab, setActiveTab] = useState('overview')
  const [showForm, setShowForm] = useState(false)
  const tabs = [
    { id: 'overview', label: t('projects.overviewTab') },
    { id: 'plan', label: t('projects.planTab') },
    { id: 'team', label: t('projects.teamTab') },
    { id: 'finance', label: t('projects.financeTab') },
    { id: 'files', label: t('projects.filesTab') },
  ]
  if (!project) return <div className="page">
    <button className="back-link" onClick={() => navigate('/projects')}><Icon name="arrow" size={17} /> {t('projects.backToList')}</button>
    <section className="surface placeholder-page">
      <div className="placeholder-icon"><Icon name="search" size={28} /></div>
      <h2>{t('projects.notFoundTitle')}</h2>
      <p>{t('projects.notFoundDescription')}</p>
    </section>
  </div>
  const budgetUsage = project.budget > 0 ? Math.round((project.spent / project.budget) * 100) : 0
  const money = (amount: number) => formatCurrency(amount, tv(project.currency), lang)
  const date = (value: string) => formatDate(value, lang)
  return <div className="page project-detail-page">
    <button className="back-link" onClick={() => navigate('/projects')}><Icon name="arrow" size={17} /> {t('projects.backToList')}</button>
    <div className="detail-hero">
      <div className={`detail-symbol symbol-${project.accent}`}><Icon name="folder" size={25} /></div>
      <div className="detail-title">
        <div className="detail-meta"><span>{project.code}</span><span className="dot-separator">•</span><span>{project.product}</span><StatusBadge status={project.status} /></div>
        <h1>{project.name}</h1>
        <p>{project.description}</p>
      </div>
      <div className="detail-actions"><button className="button button-ghost" onClick={() => setShowForm(true)}><Icon name="edit" size={17} /> {t('action.edit')}</button></div>
    </div>
    <div className="detail-meta-grid">
      <div><span>{t('projects.managerLabel')}</span><div className="person-cell"><Avatar initials={project.manager.split(' ').map((part) => part[0]).join('').slice(0, 2)} color={project.accent} /><strong>{project.manager}</strong></div></div>
      <div><span>{t('projects.plannedPeriod')}</span><strong><Icon name="calendar" size={15} /> {date(project.startDate)} — {date(project.plannedEndDate)}</strong></div>
      <div><span>{t('projects.priorityLabel')}</span><strong><span className={`priority-dot priority-${project.priority}`} />{tv(project.priority)}</strong></div>
      <div><span>{t('projects.progressLabel')}</span><strong>{project.progress}%</strong></div>
    </div>
    <div className="detail-tabs" role="tablist">{tabs.map((tab) => <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? 'detail-tab-active' : ''} onClick={() => setActiveTab(tab.id)}>{tab.label}</button>)}</div>
    {activeTab === 'overview' && <>
      <div className="detail-grid">
        <section className="surface detail-progress-card">
          <div className="section-head"><div><span className="section-kicker">{t('projects.progressSummary')}</span><h2>{t('projects.projectPath')}</h2></div><span className="ghost-label">{t('projects.updatedPreview')}</span></div>
          <div className="big-progress">
            <div className="progress-ring"><span>{project.progress}<small>%</small></span></div>
            <div><strong>{t('projects.onTrack')}</strong><p>{t('projects.progressPreviewNote')}</p><ProgressBar value={project.progress} /></div>
          </div>
          <div className="milestone-strip">
            <div><span>{t('projects.milestones')}</span><strong>{project.milestones}</strong></div>
            <div><span>{t('projects.openTasks')}</span><strong>{project.openTasks}</strong></div>
            <div><span>{t('projects.openRisks')}</span><strong>{project.risks}</strong></div>
            <div><span>{t('projects.teamTab')}</span><strong>{t('projects.teamMembershipUnavailable')}</strong></div>
          </div>
        </section>
        <section className="surface detail-budget-card">
          <div className="section-head"><div><span className="section-kicker">{t('projects.financialScope')}</span><h2>{t('projects.budgetMonitor')}</h2></div></div>
          <div className="budget-number"><strong>{money(project.budget)}</strong><span>{t('projects.budgetLabel')} <i>{t('projects.previewTag')}</i></span></div>
          <div className="budget-bar"><span style={{ width: `${budgetUsage}%` }} /></div>
          <div className="budget-foot"><span>{t('projects.spent')} <strong>{money(project.spent)}</strong></span><span>{t('projects.remaining')} <strong>{money(project.budget - project.spent)}</strong></span></div>
        </section>
        <section className="surface detail-tasks-card">
          <div className="section-head"><div><span className="section-kicker">{t('projects.execution')}</span><h2>{t('projects.previewTasks')}</h2></div><button className="text-button" onClick={() => setActiveTab('plan')}>{t('projects.allTasks')} <Icon name="arrow" size={15} /></button></div>
          <p className="dashboard-data-note">{t('projects.taskRelationUnavailable')}</p>
        </section>
        <section className="surface detail-team-card">
          <div className="section-head"><div><span className="section-kicker">{t('projects.responsibilities')}</span><h2>{t('projects.teamTitle')}</h2></div><button className="text-button" onClick={() => setActiveTab('team')}>{t('projects.viewTeam')} <Icon name="arrow" size={15} /></button></div>
          <p className="dashboard-data-note">{t('projects.memberRelationUnavailable')}</p>
        </section>
      </div>
      <p className="dashboard-data-note">{t('projects.previewMetricsNote')}</p>
    </>}
    {activeTab === 'plan' && <PlanPanel />}
    {activeTab === 'team' && <TeamPanel project={project} people={people} members={projectTeams[project.id] ?? []} onAdd={onAddTeamMember} onRemove={onRemoveTeamMember} />}
    {activeTab === 'finance' && <FinancePanel project={project} />}
    {activeTab === 'files' && <FilesPanel />}
    {showForm && <ProjectForm people={people} initial={project} onClose={() => setShowForm(false)} onSave={onUpdate} />}
  </div>
}

function PlanPanel() {
  const { t } = usePreferences()
  return <div className="detail-grid single-column"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">{t('projects.executionPlan')}</span><h2>{t('projects.taskPanelTitle')}</h2></div><div className="disabled-action"><span className="muted-text">{t('projects.taskWriteUnavailable')}</span><button className="button button-primary" disabled><Icon name="plus" size={17} /> {t('projects.newTask')}</button></div></div><p className="dashboard-empty">{t('projects.taskRelationUnavailable')}</p></section></div>
}

function TeamPanel({ project, people, members, onAdd, onRemove }: {
  project: Project
  people: TeamMember[]
  members: string[]
  onAdd: (projectId: string, memberName: string) => Promise<boolean>
  onRemove: (projectId: string, memberName: string) => Promise<boolean>
}) {
  const { t, tv } = usePreferences()
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const available = people.filter((person) => !members.includes(person.name))
  const addMember = async () => {
    if (!selected || busy) return
    setBusy(true)
    const saved = await onAdd(project.id, selected)
    setBusy(false)
    if (saved) {
      setSelected('')
      setMessage(t('projects.memberAdded'))
    } else {
      setMessage(t('common.actionFailed'))
    }
  }
  const removeMember = async (name: string) => {
    if (busy) return
    setBusy(true)
    const saved = await onRemove(project.id, name)
    setBusy(false)
    setMessage(t(saved ? 'projects.memberRemoved' : 'common.actionFailed'))
  }
  return <div className="detail-grid single-column">
    <section className="surface panel-card">
      <div className="section-head"><div><span className="section-kicker">{t('projects.memberRoles')}</span><h2>{t('projects.teamForProject', { name: project.name })}</h2></div></div>
      <p className="dashboard-data-note">{t('projects.teamDemoNote')}</p>
      <div className="toolbar">
        <label className="form-field" style={{ flex: 1 }}>
          <span>{t('projects.selectMember')}</span>
          <select value={selected} onChange={(event) => { setSelected(event.target.value); setMessage('') }} disabled={!available.length || busy}>
            <option value="">{t('projects.selectMember')}</option>
            {available.map((person) => <option key={person.name} value={person.name}>{person.name} — {tv(person.role)}</option>)}
          </select>
        </label>
        <button className="button button-primary" onClick={addMember} disabled={!selected || busy}><Icon name="plus" size={17} />{t('projects.assignMember')}</button>
      </div>
      {message && <p className="dashboard-data-note" role="status">{message}</p>}
      {members.length ? <div className="team-stack">{members.map((name) => {
        const person = people.find((item) => item.name === name)
        if (!person) return null
        return <div className="team-row" key={name}><Avatar initials={person.initials} color={person.color} /><div><strong>{person.name}</strong><span>{tv(person.role)}</span></div><button className="button button-ghost" onClick={() => removeMember(name)} disabled={busy} aria-label={`${t('projects.removeMember')}: ${person.name}`}>{t('projects.removeMember')}</button></div>
      })}</div> : <p className="dashboard-empty">{t('projects.noTeamMembers')}</p>}
    </section>
  </div>
}

function FinancePanel({ project }: { project: Project }) {
  const { t, tv, lang } = usePreferences()
  const money = (amount: number) => formatCurrency(amount, tv(project.currency), lang)
  return <div className="detail-grid single-column"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">{t('projects.financePanelTitle')}</span><h2>{t('projects.budgetMonitor')}</h2></div><span className="ghost-label">{t('common.demoData')}</span></div><div className="finance-stat-grid"><div><span>{t('projects.budgetLabel')}</span><strong>{money(project.budget)}</strong></div><div><span>{t('projects.spentToDate')}</span><strong>{money(project.spent)}</strong></div><div><span>{t('projects.remaining')}</span><strong>{money(project.budget - project.spent)}</strong></div><div><span>{t('projects.budgetUsage')}</span><strong>{project.budget > 0 ? Math.round((project.spent / project.budget) * 100) : 0}%</strong></div></div><p className="dashboard-data-note"><strong>{t('projects.teamCost')}: </strong>{t('projects.teamCostUnavailable')}</p><p className="dashboard-data-note">{t('projects.budgetApprovalUnavailable')}</p></section></div>
}

function FilesPanel() {
  const { t } = usePreferences()
  return <div className="detail-grid"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">{t('projects.documents')}</span><h2>{t('projects.projectFiles')}</h2></div><div className="disabled-action"><span className="muted-text">{t('projects.fileUploadUnavailable')}</span><button className="button button-primary" disabled><Icon name="plus" size={17} /> {t('projects.uploadFile')}</button></div></div><p className="dashboard-empty">{t('projects.filesUnavailable')}</p></section><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">{t('projects.audit')}</span><h2>{t('projects.recentActivity')}</h2></div></div><p className="dashboard-empty">{t('projects.auditUnavailable')}</p></section></div>
}

function ReportsPage({ projects, tasks, requests }: { projects: Project[]; tasks: TaskItem[]; requests: RequestItem[] }) {
  const { t, tv } = usePreferences()
  const countOf = (values: string[], value: string) => values.filter((v) => v === value).length
  const projectStatuses: ProjectStatus[] = ['مخطط', 'قيد التنفيذ', 'متوقف مؤقتًا', 'مكتمل']
  const taskStatuses: TaskStatus[] = ['لم تبدأ', 'قيد التنفيذ', 'منجز']
  const requestStatuses: RequestStatus[] = ['بانتظار المراجعة', 'معاد للتعديل', 'مقبول', 'مرفوض']
  const currencies = [...new Set(projects.map((p) => p.currency))]
  const budgetRows = currencies.map((currency) => {
    const list = projects.filter((p) => p.currency === currency)
    const budget = list.reduce((sum, p) => sum + p.budget, 0)
    const spent = list.reduce((sum, p) => sum + p.spent, 0)
    return { currency, budget, spent, remaining: budget - spent }
  })
  const Summary = ({ title, rows, total }: { title: string; rows: ReactElement[]; total: number }) => (
    <section className="surface projects-table-card report-card"><h2 className="report-title">{title}</h2><div className="table-wrap"><table className="projects-table"><thead><tr><th>{t('table.status')}</th><th>{t('reports.count')}</th></tr></thead><tbody>{rows}<tr><td><strong>{t('reports.total')}</strong></td><td><strong>{fmtNum(total)}</strong></td></tr></tbody></table></div></section>
  )
  return <div className="page">
    <PageHeader eyebrow={t('reports.eyebrow')} title={t('reports.title')} description={t('reports.desc')} />
    <p className="ghost-label">{t('common.demoData')}</p>
    <div className="report-grid">
      <Summary title={t('reports.projectsByStatus')} total={projects.length} rows={projectStatuses.map((s) => <tr key={s}><td><StatusBadge status={s} /></td><td>{fmtNum(countOf(projects.map((p) => p.status), s))}</td></tr>)} />
      <Summary title={t('reports.tasksByStatus')} total={tasks.length} rows={taskStatuses.map((s) => <tr key={s}><td><StatusBadge status={s} /></td><td>{fmtNum(countOf(tasks.map((x) => x.status), s))}</td></tr>)} />
      <Summary title={t('reports.requestsByStatus')} total={requests.length} rows={requestStatuses.map((s) => <tr key={s}><td><StatusBadge status={s} /></td><td>{fmtNum(countOf(requests.map((x) => x.status), s))}</td></tr>)} />
    </div>
    <section className="surface projects-table-card report-card"><h2 className="report-title">{t('reports.budgets')}</h2><div className="table-wrap"><table className="projects-table"><thead><tr><th>{t('reports.currency')}</th><th>{t('reports.budget')}</th><th>{t('reports.spent')}</th><th>{t('reports.remaining')}</th></tr></thead><tbody>{budgetRows.map((row) => <tr key={row.currency}><td>{row.currency}</td><td>{formatCurrency(row.budget, row.currency)}</td><td>{formatCurrency(row.spent, row.currency)}</td><td>{formatCurrency(row.remaining, row.currency)}</td></tr>)}</tbody></table></div></section>
  </div>
}

function TasksPage({ tasks, people, onStatusChange, onAssignOwner }: {
  tasks: TaskItem[]
  people: TeamMember[]
  onStatusChange: (id: number, status: TaskStatus) => void
  onAssignOwner: (id: number, owner: string) => Promise<boolean>
}) {
  const { t, tv } = usePreferences()
  const [query, setQuery] = useState('')
  const [assignmentTask, setAssignmentTask] = useState<TaskItem | null>(null)
  const lastRun = useRef({ key: '', at: 0 })
  const runOnce = (key: string, fn: () => void) => { const now = Date.now(); if (lastRun.current.key === key && now - lastRun.current.at < 600) return; lastRun.current = { key, at: now }; fn() }
  const [filter, setFilter] = useState<'الكل' | TaskStatus>('الكل')
  const statuses: Array<'الكل' | TaskStatus> = ['الكل', 'لم تبدأ', 'قيد التنفيذ', 'منجز']
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => tasks.filter((task) => (filter === 'الكل' || task.status === filter) && `${task.title} ${task.owner}`.toLocaleLowerCase().includes(normalizedQuery)), [tasks, query, filter, normalizedQuery])
  const nextAction = (status: TaskStatus): { label: string; to: TaskStatus } => status === 'لم تبدأ' ? { label: t('action.start'), to: 'قيد التنفيذ' } : status === 'قيد التنفيذ' ? { label: t('action.finish'), to: 'منجز' } : { label: t('action.reopen'), to: 'قيد التنفيذ' }
  return <div className="page">
    <PageHeader eyebrow={t('tasks.eyebrow')} title={t('tasks.title')} description={t('tasks.desc')} />
    <div className="toolbar"><div className="search-field"><Icon name="search" size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('tasks.search')} aria-label={t('tasks.search')} /></div><div className="toolbar-actions"><button className="button button-ghost" onClick={() => { setQuery(''); setFilter('الكل') }} disabled={!query && filter === 'الكل'}><Icon name="refresh" size={17} />{t('action.clearFilters')}</button></div></div>
    <p className="dashboard-data-note">{t('tasks.assignmentPreview')} {t('tasks.projectLinkUnavailable')}</p>
    <div className="filter-panel"><span>{t('status.label')}</span>{statuses.map((item) => <button key={item} onClick={() => setFilter(item)} className={`filter-chip ${filter === item ? 'filter-chip-active' : ''}`}>{tv(item)}</button>)}</div>
    <div className="list-summary"><span><strong>{fmtNum(filtered.length)}</strong> {t('tasks.visibleCount')} <span className="dot-separator">•</span> {t('common.demoData')}</span></div>
    <section className="surface projects-table-card"><div className="table-wrap"><table className="projects-table"><thead><tr><th>{t('table.task')}</th><th>{t('table.owner')}</th><th>{t('table.priority')}</th><th>{t('table.due')}</th><th>{t('table.status')}</th><th>{t('table.action')}</th></tr></thead><tbody>{filtered.length ? filtered.map((task) => { const action = nextAction(task.status); return <tr key={task.id}><td><strong>{task.title}</strong></td><td><div className="row-actions"><span>{task.owner}</span><button className="button button-ghost" onClick={() => setAssignmentTask(task)}>{t('tasks.assign')}</button></div></td><td><span className="priority-label"><span className={`priority-dot priority-${task.priority}`} /> {tv(task.priority)}</span></td><td><span className="muted-text">{task.date}</span></td><td><StatusBadge status={task.status} /></td><td><button className="button button-ghost" onClick={() => runOnce(`task-${task.id}`, () => onStatusChange(task.id, action.to))} aria-label={`${action.label}: ${task.title}`}>{action.label}</button></td></tr> }) : <tr><td colSpan={6}><EmptyState onReset={() => { setQuery(''); setFilter('الكل') }} /></td></tr>}</tbody></table></div></section>
    {assignmentTask && <TaskAssignmentDialog task={assignmentTask} people={people} onClose={() => setAssignmentTask(null)} onSave={onAssignOwner} />}
  </div>
}

function TaskAssignmentDialog({ task, people, onClose, onSave }: {
  task: TaskItem
  people: TeamMember[]
  onClose: () => void
  onSave: (id: number, owner: string) => Promise<boolean>
}) {
  const { t, tv } = usePreferences()
  const [owner, setOwner] = useState(task.owner)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (!people.some((person) => person.name === owner)) {
      setError(t('tasks.assigneeRequired'))
      return
    }
    setSaving(true)
    const saved = await onSave(task.id, owner)
    setSaving(false)
    if (saved) onClose()
    else setError(t('common.actionFailed'))
  }
  return <div className="modal-backdrop" role="presentation">
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="task-assignment-title">
      <div className="modal-head"><div><span className="section-kicker">{t('common.demoData')}</span><h2 id="task-assignment-title">{t('tasks.assignTitle')}</h2><p>{task.title}</p></div><button className="icon-button" onClick={onClose} aria-label={t('action.close')} disabled={saving}><Icon name="close" /></button></div>
      <form onSubmit={submit}>
        <label className="form-field form-field-wide"><span>{t('tasks.assigneeLabel')}</span><select value={owner} onChange={(event) => { setOwner(event.target.value); setError('') }} disabled={saving}>{people.map((person) => <option key={person.name} value={person.name}>{person.name} — {tv(person.role)}</option>)}</select></label>
        <p className="dashboard-data-note">{t('tasks.assignmentPreview')}</p>
        {error && <div className="form-error" role="alert"><Icon name="alert" size={17} />{error}</div>}
        <div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>{t('action.cancel')}</button><button type="submit" className="button button-primary" disabled={saving || owner === task.owner}><Icon name="check" size={17} />{t('tasks.saveAssignment')}</button></div>
      </form>
    </div>
  </div>
}

function RequestsPage({ requests, onDecide }: { requests: RequestItem[]; onDecide: (id: string, next: RequestStatus, note?: string) => void }) {
  const { t, tv } = usePreferences()
  const lastRun = useRef({ key: '', at: 0 })
  const runOnce = (key: string, fn: () => void) => { const now = Date.now(); if (lastRun.current.key === key && now - lastRun.current.at < 600) return; lastRun.current = { key, at: now }; fn() }
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'الكل' | RequestStatus>('الكل')
  const [decision, setDecision] = useState<{ id: string; action: 'approve' | 'return' | 'reject' | 'resubmit' } | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState('')
  const statuses: Array<'الكل' | RequestStatus> = ['الكل', 'بانتظار المراجعة', 'معاد للتعديل', 'مقبول', 'مرفوض']
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = requests.filter((item) => (filter === 'الكل' || item.status === filter) && `${item.title} ${item.type} ${item.projectCode} ${item.requester}`.toLocaleLowerCase().includes(normalizedQuery))
  const openDecision = (id: string, action: 'approve' | 'return' | 'reject' | 'resubmit') => { setDecision({ id, action }); setNote(''); setNoteError('') }
  const confirmDecision = () => {
    if (!decision) return
    const requiresNote = decision.action === 'return' || decision.action === 'reject'
    if (requiresNote && note.trim().length < 5) { setNoteError(t('requests.reasonValidation')); return }
    const nextStatus: Record<typeof decision.action, RequestStatus> = {
      approve: 'مقبول',
      return: 'معاد للتعديل',
      reject: 'مرفوض',
      resubmit: 'بانتظار المراجعة',
    }
    runOnce(`${decision.id}-${decision.action}`, () => {
      onDecide(decision.id, nextStatus[decision.action], requiresNote ? note.trim() : undefined)
      setDecision(null)
    })
  }
  const selectedRequest = decision && requests.find((request) => request.id === decision.id)
  const decisionTitle = !decision ? '' : decision.action === 'approve' ? t('requests.dialogApproveTitle')
    : decision.action === 'return' ? t('requests.dialogReturnTitle')
      : decision.action === 'reject' ? t('requests.dialogRejectTitle')
        : t('requests.dialogResubmitTitle')
  return <div className="page">
    <PageHeader eyebrow={t('requests.eyebrow')} title={t('requests.title')} description={t('requests.desc')} />
    <p className="dashboard-data-note">{t('requests.demoActionsNote')}</p>
    <div className="toolbar"><div className="search-field"><Icon name="search" size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('requests.search')} aria-label={t('requests.search')} /></div><div className="toolbar-actions"><button className="button button-ghost" onClick={() => { setQuery(''); setFilter('الكل') }} disabled={!query && filter === 'الكل'}><Icon name="refresh" size={17} />{t('action.clearFilters')}</button></div></div>
    <div className="filter-panel"><span>{t('status.label')}</span>{statuses.map((item) => <button key={item} onClick={() => setFilter(item)} className={`filter-chip ${filter === item ? 'filter-chip-active' : ''}`}>{tv(item)}</button>)}</div>
    <div className="list-summary"><span><strong>{fmtNum(filtered.length)}</strong> {t('requests.visibleCount')} <span className="dot-separator">•</span> {t('common.demoData')}</span></div>
    <section className="surface projects-table-card"><div className="table-wrap"><table className="projects-table"><thead><tr><th>{t('table.request')}</th><th>{t('table.project')}</th><th>{t('table.requester')}</th><th>{t('table.submitted')}</th><th>{t('table.status')}</th><th>{t('table.action')}</th></tr></thead><tbody>{filtered.length ? filtered.map((item) => <tr key={item.id}><td><div><strong>{item.title}</strong><small className="muted-text">{item.id} · {item.type}</small>{item.decisionNote && <small className="muted-text">{t('requests.decisionNotePrefix')} {item.decisionNote}</small>}</div></td><td>{item.projectCode}</td><td>{item.requester}</td><td><span className="muted-text">{item.submittedAt}</span></td><td><StatusBadge status={item.status} /></td><td>{item.status === 'بانتظار المراجعة' && <div className="row-actions"><button className="button button-primary" onClick={() => openDecision(item.id, 'approve')}>{t('action.approve')}</button><button className="button button-ghost" onClick={() => openDecision(item.id, 'return')}>{t('action.return')}</button><button className="button button-ghost" onClick={() => openDecision(item.id, 'reject')}>{t('action.reject')}</button></div>}{item.status === 'معاد للتعديل' && <button className="button button-ghost" onClick={() => openDecision(item.id, 'resubmit')}>{t('action.resubmit')}</button>}{(item.status === 'مقبول' || item.status === 'مرفوض') && <span className="muted-text">{t('action.finalDecision')}</span>}</td></tr>) : <tr><td colSpan={6}><EmptyState onReset={() => { setQuery(''); setFilter('الكل') }} /></td></tr>}</tbody></table></div></section>
    {decision && <div className="modal-backdrop" role="presentation"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="decision-title"><div className="modal-head"><div><span className="section-kicker">{t('requests.dialogKicker')}</span><h2 id="decision-title">{decisionTitle}</h2><p>{selectedRequest?.title}</p></div><button className="icon-button" onClick={() => setDecision(null)} aria-label={t('requests.closeDialog')}><Icon name="close" /></button></div>{decision.action === 'return' || decision.action === 'reject' ? <><p className="dashboard-data-note">{t('requests.dialogHint')}</p><label className="form-field form-field-wide"><span>{t('requests.reasonLabel')} <i>*</i></span><textarea value={note} onChange={(event) => { setNote(event.target.value); setNoteError('') }} rows={3} autoFocus /></label></> : <p className="dashboard-data-note">{t('requests.confirmActionHint')}</p>}{noteError && <div className="form-error" role="alert"><Icon name="alert" size={17} />{noteError}</div>}<div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setDecision(null)}>{t('action.cancel')}</button><button type="button" className="button button-primary" onClick={confirmDecision}>{t('action.confirmDecision')}</button></div></div></div>}
  </div>
}

function PreviewFeaturePage({ area }: { area: string }) {
  const { t, lang } = usePreferences()
  const [notice, setNotice] = useState<string | null>(null)
  const isArabic = lang === 'ar'
  const title = area === 'admin'
    ? (isArabic ? 'معاينة إدارة النظام' : 'Administration preview')
    : isArabic ? `معاينة ${area}` : `${area} preview`
  const actions = area === 'employees'
    ? (isArabic ? ['إضافة موظف', 'دعوة حساب', 'تصدير القائمة'] : ['Add employee', 'Invite account', 'Export list'])
    : area === 'projects'
      ? (isArabic ? ['إنشاء مشروع', 'تعيين مدير', 'تصدير المشاريع'] : ['Create project', 'Assign manager', 'Export projects'])
      : area === 'tasks'
        ? (isArabic ? ['إنشاء مهمة', 'تعيين منفذ', 'تغيير الحالة'] : ['Create task', 'Assign owner', 'Change status'])
        : area === 'finance'
          ? (isArabic ? ['إنشاء ميزانية', 'تسجيل مصروف', 'تصدير التقرير'] : ['Create budget', 'Record expense', 'Export report'])
          : (isArabic ? ['عرض التقرير', 'تصدير البيانات', 'تصفية السجل'] : ['View report', 'Export data', 'Filter record'])

  return <div className="page preview-page">
    <div className="page-header">
      <div><div className="eyebrow">{isArabic ? 'معاينة آمنة' : 'Safe preview'}</div><h1>{title}</h1></div>
    </div>
    <p className="dashboard-data-note">{isArabic
      ? 'هذه صفحة معاينة تصميم فقط ولا تعرض بيانات حساسة ولا تنفذ عمليات خادم.'
      : 'This is a design-only preview. It shows no sensitive data and performs no server operations.'}</p>
    <section className="surface" style={{ padding: 20 }}>
      <div className="row-actions">
        {actions.map((action) => <button key={action} type="button" className="button button-ghost" onClick={() => setNotice(
          isArabic
            ? 'هذه الوظيفة قيد التطوير، ولم يتم ربطها بالـ Backend بعد'
            : 'This function is under development and has not been connected to the Backend yet',
        )}>{action}</button>)}
      </div>
      {notice && <p className="form-error" role="status" style={{ marginTop: 16 }}>{notice}</p>}
    </section>
  </div>
}

function PreviewFeatureRoute({ area }: { area: string }) {
  const { status, session, currentUser, signOut } = useAuth()
  const { t, lang } = usePreferences()
  if (status !== 'authenticated' || !currentUser || !session || Date.parse(session.expiresAt) <= Date.now()) {
    return <Navigate to="/" replace />
  }
  if (session.mustChangePassword) return <Navigate to="/change-password" replace />
  const navigation = previewNavigation(currentUser, t, lang)
  return <WorkspaceShell
    navigation={navigation}
    breadcrumb={area === 'admin' ? t('nav.settings') : area}
    currentUserName={currentUser.fullName?.trim() || currentUser.username?.trim() || t('auth.sessionActive')}
    onSignOut={signOut}
  >
    <PreviewFeaturePage area={area} />
  </WorkspaceShell>
}

function PreviewAreaRoute() {
  const { area } = useParams()
  return <PreviewFeatureRoute area={area ?? 'dashboard'} />
}

function AdminPreviewRoute() {
  const { status, session, currentUser } = useAuth()
  if (status !== 'authenticated' || !currentUser || !session || Date.parse(session.expiresAt) <= Date.now()) {
    return <Navigate to="/" replace />
  }
  if (session.mustChangePassword) return <Navigate to="/change-password" replace />
  if (!hasRole(currentUser, 'SystemAdmin')) return <Navigate to="/access-denied" replace />
  return <PreviewFeatureRoute area="admin" />
}

function previewNavigation(
  currentUser: ReturnType<typeof useAuth>['currentUser'],
  t: (key: Key, vars?: Record<string, string | number>) => string,
  lang: Lang,
): WorkspaceNavigationItem[] {
  if (!currentUser) return []
  const items: WorkspaceNavigationItem[] = []
  const add = (to: string, label: string, icon: ReactElement) => items.push({ to, label, icon })
  if (featurePermissionDecision(currentUser, 'recruitment') === 'allowed') {
    add('/recruitment', t('nav.recruitment'), <Icon name="inbox" size={18} />)
  }
  if (featurePermissionDecision(currentUser, 'hiringRequests') === 'allowed') {
    add('/hiring-requests', t('nav.hiringRequests'), <Icon name="clipboard" size={18} />)
  }
  if (featurePermissionDecision(currentUser, 'employees') === 'allowed') {
    add('/employees', t('nav.people'), <Icon name="users" size={18} />)
  }
  if (items.length === 0) add('/preview/dashboard', lang === 'ar' ? 'لوحة المعاينة' : 'Preview dashboard', <Icon name="grid" size={18} />)
  return items
}

function App() {
  const { status, session } = useAuth()
  const { t } = usePreferences()
  if (status === 'checking') {
    return <main className="auth-page"><div className="auth-checking" role="status">{t('auth.checkingSession')}</div></main>
  }
  if (status === 'verification_failed') return <SessionVerificationPage />

  const mustChangePassword = status === 'authenticated' && session?.mustChangePassword === true
  return <Routes>
    <Route path="/" element={status === 'authenticated'
      ? mustChangePassword ? <Navigate to="/change-password" replace /> : <AuthenticatedWorkspaceRoute />
      : <LoginPage />} />
    <Route path="/login" element={<Navigate to="/" replace />} />
    <Route path="/access-denied" element={status === 'authenticated'
      ? mustChangePassword ? <Navigate to="/change-password" replace /> : <AuthenticatedWorkspaceRoute deniedFallback />
      : <Navigate to="/" replace />} />
    <Route path="/change-password" element={status === 'authenticated'
      ? mustChangePassword ? <RequiredPasswordChangePage /> : <Navigate to="/access-denied" replace />
      : <Navigate to="/" replace />} />
    <Route path="/activate-account" element={status === 'authenticated'
      ? mustChangePassword ? <Navigate to="/change-password" replace /> : <Navigate to="/access-denied" replace />
      : <ActivateEmployeeAccountPage />} />
    <Route path="/recruitment/:id" element={<BackendFeatureRoute feature="recruitment" render={(activeSession, onUnauthorized) => <JobRequisitionDetailPage session={activeSession} onUnauthorized={onUnauthorized} />} />} />
    <Route path="/recruitment" element={<BackendFeatureRoute feature="recruitment" render={(activeSession, onUnauthorized) => <JobRequisitionsPage session={activeSession} onUnauthorized={onUnauthorized} />} />} />
    <Route path="/hiring-requests" element={<BackendFeatureRoute feature="hiringRequests" render={(activeSession, onUnauthorized) => <HiringRequestsPage session={activeSession} onUnauthorized={onUnauthorized} />} />} />
    <Route path="/employees" element={<BackendFeatureRoute feature="employees" render={(activeSession, onUnauthorized) => <EmployeesPage session={activeSession} onUnauthorized={onUnauthorized} />} />} />
    <Route path="/hr/leave" element={<BackendFeatureRoute feature="leave" render={(activeSession, onUnauthorized) => <LeaveAttendancePage area="leave" session={activeSession} onUnauthorized={onUnauthorized} />} />} />
    <Route path="/hr/attendance" element={<BackendFeatureRoute feature="attendance" render={(activeSession, onUnauthorized) => <LeaveAttendancePage area="attendance" session={activeSession} onUnauthorized={onUnauthorized} />} />} />
    <Route path="/admin" element={<UserRoleWorkspace role="admin" />} />
    <Route path="/admin/:page" element={<UserRoleWorkspace role="admin" />} />
    <Route path="/hr-manager/jobs/:id" element={<UserRoleWorkspace role="hr.manager" />} />
    <Route path="/hr-manager" element={<UserRoleWorkspace role="hr.manager" />} />
    <Route path="/hr-manager/:page" element={<UserRoleWorkspace role="hr.manager" />} />
    <Route path="/finance-manager" element={<UserRoleWorkspace role="finance.manager" />} />
    <Route path="/finance-manager/:page" element={<UserRoleWorkspace role="finance.manager" />} />
    <Route path="/project-manager" element={<UserRoleWorkspace role="project.manager" />} />
    <Route path="/project-manager/:page" element={<UserRoleWorkspace role="project.manager" />} />
    <Route path="/team-lead" element={<UserRoleWorkspace role="team.lead" />} />
    <Route path="/team-lead/:page" element={<UserRoleWorkspace role="team.lead" />} />
    <Route path="/employee" element={<UserRoleWorkspace role="employee" />} />
    <Route path="/employee/:page" element={<UserRoleWorkspace role="employee" />} />
    <Route path="/employees-workspace" element={<UserRoleWorkspace role="employees" />} />
    <Route path="/employees-workspace/:page" element={<UserRoleWorkspace role="employees" />} />
    <Route path="/preview/:area" element={<PreviewAreaRoute />} />
    <Route path="/vacancies" element={<VacanciesPage />} />
    <Route path="/vacancies/:id" element={<VacancyDetailPage />} />
    <Route path="*" element={<ProtectedApplication />} />
  </Routes>
}

function BackendFeatureRoute({ feature, render }: {
  feature: ProtectedFeature
  render: (session: AuthSession, onUnauthorized: () => void) => ReactNode
}) {
  const { status, session, currentUser, expireSession, signOut } = useAuth()
  const { t, lang } = usePreferences()
  const { pathname } = useLocation()
  if (status !== 'authenticated' || !currentUser || !session || Date.parse(session.expiresAt) <= Date.now()) {
    return <Navigate to="/" replace />
  }
  if (session.mustChangePassword) return <Navigate to="/change-password" replace />
  const permissionDecision = featurePermissionDecision(currentUser, feature)
  if (permissionDecision !== 'allowed') {
    return <AccessDeniedPage reason={permissionDecision} />
  }
  const links: Array<WorkspaceNavigationItem & { feature: ProtectedFeature }> = [
    { feature: 'recruitment', to: '/recruitment', label: t('nav.recruitment'), icon: <Icon name="inbox" size={18} /> },
    { feature: 'hiringRequests', to: '/hiring-requests', label: t('nav.hiringRequests'), icon: <Icon name="clipboard" size={18} /> },
    { feature: 'employees', to: '/employees', label: t('nav.people'), icon: <Icon name="users" size={18} /> },
    { feature: 'leave', to: '/hr/leave', label: lang === 'ar' ? 'الإجازات' : 'Leave', icon: <Icon name="calendar" size={18} /> },
    { feature: 'attendance', to: '/hr/attendance', label: lang === 'ar' ? 'الحضور والانصراف' : 'Attendance', icon: <Icon name="clock" size={18} /> },
  ]
  const navigation: WorkspaceNavigationItem[] = links
    .filter(({ feature: itemFeature }) => featurePermissionDecision(currentUser, itemFeature) === 'allowed')
    .map(({ to, label, icon }) => ({ to, label, icon }))
  if (canAccessWorkspace(currentUser, 'hr.manager')) {
    navigation.unshift({
      to: '/hr-manager',
      label: t('nav.dashboard'),
      icon: <Icon name="grid" size={18} />,
      pinned: true,
    })
  }
  const previewItems = previewNavigation(currentUser, t, lang)
  const seen = new Set(navigation.map((item) => item.to))
  for (const item of previewItems) {
    if (!seen.has(item.to)) {
      navigation.push(item)
      seen.add(item.to)
    }
  }
  const currentLink = navigation.find(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
  const currentUserName = currentUser.fullName?.trim() || currentUser.username?.trim() || t('auth.sessionActive')

  return <WorkspaceShell
    navigation={navigation}
    breadcrumb={currentLink?.label ?? t('auth.workspaceNavigation')}
    currentUserName={currentUserName}
    onSignOut={signOut}
    session={session}
    onUnauthorized={expireSession}
  >
    {render(session, expireSession)}
  </WorkspaceShell>
}

function defaultWorkspacePath(currentUser: ReturnType<typeof useAuth>['currentUser']): string | null {
  const roleWorkspace = roleWorkspaceRoutes.find(({ role }) => canAccessWorkspace(currentUser, role))
  if (roleWorkspace) return roleWorkspace.path

  const features: Array<{ feature: ProtectedFeature; path: string }> = [
    { feature: 'leave', path: '/hr/leave' },
    { feature: 'attendance', path: '/hr/attendance' },
    { feature: 'recruitment', path: '/recruitment' },
    { feature: 'hiringRequests', path: '/hiring-requests' },
    { feature: 'employees', path: '/employees' },
  ]
  return features.find(({ feature }) => featurePermissionDecision(currentUser, feature) === 'allowed')?.path ?? null
}

function AuthenticatedWorkspaceRoute({ deniedFallback = false }: { deniedFallback?: boolean }) {
  const { status, session, currentUser } = useAuth()
  const valid = status === 'authenticated' && currentUser !== null && session !== null && Date.parse(session.expiresAt) > Date.now()
  if (!valid) return <Navigate to="/" replace />
  if (session.mustChangePassword) return <Navigate to="/change-password" replace />
  const path = defaultWorkspacePath(currentUser)
  if (path) return <Navigate to={path} replace />
  return deniedFallback ? <AccessDeniedPage /> : <Navigate to="/access-denied" replace />
}

function ProtectedApplication() {
  return <AuthenticatedWorkspaceRoute />
}

function LoginPage() {
  const { signIn, storageError, sessionExpired } = useAuth()
  const { t, lang, theme, setLang, setTheme } = usePreferences()
  const navigate = useNavigate()
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [userNameError, setUserNameError] = useState(false)
  const [passwordError, setPasswordError] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const submittingRef = useRef(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submittingRef.current) return

    const missingUserName = userName.trim().length === 0
    const missingPassword = password.length === 0
    setUserNameError(missingUserName)
    setPasswordError(missingPassword)
    setMessage(null)
    if (missingUserName || missingPassword) return

    submittingRef.current = true
    setSubmitting(true)
    try {
      await signIn({ userName: userName.trim(), password })
      navigate('/', { replace: true })
    } catch (error) {
      if (error instanceof AuthApiError) {
        if (error.kind === 'storage') {
          setMessage(null)
          return
        }
        const messages: Record<AuthErrorKind, string> = {
          invalid_credentials: t('auth.invalidCredentials'),
          validation: t('auth.validationError'),
          unauthorized: t('auth.sessionExpired'),
          forbidden: t('auth.forbidden'),
          server_unavailable: t('auth.serverUnavailable'),
          network: t('auth.networkError'),
          timeout: t('auth.timeout'),
          invalid_response: t('auth.invalidResponse'),
          storage: t('auth.storageError'),
          http: t('auth.serverError'),
          request_in_progress: t('auth.serverError'),
          invalid_state: t('auth.serverError'),
        }
        setMessage(messages[error.kind] ?? t('auth.serverError'))
      } else {
        setMessage(t('auth.serverError'))
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return <main className="auth-page">
    <div className="auth-top-actions">
      <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t('topbar.language')}</button>
      <button className="icon-button auth-theme-toggle" data-testid="theme-toggle" aria-label={t('topbar.theme')} title={t('topbar.theme')} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
    </div>
    <div className="auth-shell">
      <AuthBrand />
      <section className="auth-form-pane">
        <div className="auth-form-heading">
          <span className="eyebrow">{t('auth.eyebrow')}</span>
          <h2>{t('auth.title')}</h2>
          <p>{t('auth.description')}</p>
        </div>
        {storageError && <div className="auth-error" role="alert">{t('auth.storageError')}</div>}
        {sessionExpired && <div className="auth-error" role="alert">{t('auth.sessionExpired')}</div>}
        {message && <div className="auth-error" role="alert">{message}</div>}
        <form className="auth-form" onSubmit={submit} aria-busy={submitting} noValidate>
          <label className="auth-field" htmlFor="auth-user-name">
            <span>{t('auth.userName')}</span>
            <input id="auth-user-name" name="userName" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={256} value={userName} onChange={(event) => { setUserName(event.target.value); setUserNameError(false) }} aria-required="true" aria-invalid={userNameError} aria-describedby={userNameError ? 'auth-user-name-error' : undefined} autoFocus />
            {userNameError && <small id="auth-user-name-error" className="auth-field-error">{t('auth.missingUserName')}</small>}
          </label>
          <label className="auth-field" htmlFor="auth-password">
            <span>{t('auth.password')}</span>
            <span className="auth-password-wrap">
              <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={256} value={password} onChange={(event) => { setPassword(event.target.value); setPasswordError(false) }} aria-required="true" aria-invalid={passwordError} aria-describedby={passwordError ? 'auth-password-error' : undefined} />
              <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')} title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}><Icon name={showPassword ? 'eyeOff' : 'eye'} size={19} /></button>
            </span>
            {passwordError && <small id="auth-password-error" className="auth-field-error">{t('auth.missingPassword')}</small>}
          </label>
          <button type="submit" className="button button-primary auth-submit" disabled={submitting} data-testid="login-submit">
            {submitting && <span className="auth-spinner" aria-hidden="true" />}
            {submitting ? t('auth.submitting') : t('auth.submit')}
          </button>
        </form>
      </section>
    </div>
  </main>
}

function RequiredPasswordChangePage() {
  const { changePassword, passwordChangeCompleted, signOut } = useAuth()
  const { t, lang, theme, setLang, setTheme } = usePreferences()
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submittingRef.current || passwordChangeCompleted) return

    if (!currentPassword || !newPassword || !confirmation) {
      setError(t('auth.changePasswordMissingFields'))
      return
    }
    if (currentPassword.length > 256 || newPassword.length < 12 || newPassword.length > 256) {
      setError(t('auth.changePasswordInvalidFields'))
      return
    }
    if (newPassword !== confirmation) {
      setError(t('auth.activationPasswordMismatch'))
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    setError(null)
    try {
      await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
    } catch (requestError) {
      if (requestError instanceof AuthApiError) {
        const messages: Partial<Record<AuthErrorKind, string>> = {
          validation: t('auth.changePasswordValidationError'),
          forbidden: t('auth.forbidden'),
          network: t('auth.changePasswordNetworkError'),
          timeout: t('auth.changePasswordTimeout'),
          invalid_response: t('auth.changePasswordInvalidResponse'),
          http: t('auth.changePasswordServerError'),
          request_in_progress: t('auth.changePasswordServerError'),
          invalid_state: t('auth.serverError'),
        }
        if (requestError.kind !== 'unauthorized') setError(messages[requestError.kind] ?? t('auth.changePasswordServerError'))
      } else {
        setError(t('auth.changePasswordServerError'))
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const finishLocally = () => {
    signOut()
    navigate('/', { replace: true })
  }

  return <main className="auth-page">
    <div className="auth-top-actions">
      <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t('topbar.language')}</button>
      <button className="icon-button auth-theme-toggle" data-testid="theme-toggle" aria-label={t('topbar.theme')} title={t('topbar.theme')} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
    </div>
    <div className="auth-shell">
      <AuthBrand />
      <section className="auth-form-pane">
        <div className="auth-form-heading">
          <span className="eyebrow">{t('auth.eyebrow')}</span>
          <h2>{t('auth.changePasswordTitle')}</h2>
          <p>{t('auth.changePasswordDescription')}</p>
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {passwordChangeCompleted
          ? <div className="auth-form">
            <div className="auth-success" role="status">{t('auth.changePasswordCompleted')}</div>
            <div className="auth-error" role="note">{t('auth.changePasswordSessionUnverified')}</div>
            <button type="button" className="button button-primary auth-submit" onClick={finishLocally} data-testid="finish-password-change">
              {t('auth.endSession')}
            </button>
          </div>
          : <form className="auth-form" onSubmit={submit} aria-busy={submitting} noValidate>
            <label className="auth-field" htmlFor="auth-current-password">
              <span>{t('auth.currentPassword')}</span>
              <input id="auth-current-password" type="password" autoComplete="current-password" maxLength={256} value={currentPassword} onChange={(event) => { setCurrentPassword(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <label className="auth-field" htmlFor="auth-new-password">
              <span>{t('auth.newPassword')}</span>
              <input id="auth-new-password" type="password" autoComplete="new-password" minLength={12} maxLength={256} value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <label className="auth-field" htmlFor="auth-password-confirmation">
              <span>{t('auth.confirmPassword')}</span>
              <input id="auth-password-confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={256} value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <button type="submit" className="button button-primary auth-submit" disabled={submitting} data-testid="change-password-submit">
              {submitting && <span className="auth-spinner" aria-hidden="true" />}
              {submitting ? t('auth.changingPassword') : t('auth.changePasswordSubmit')}
            </button>
            <button type="button" className="button button-ghost auth-submit" onClick={finishLocally} disabled={submitting}>
              {t('auth.signOut')}
            </button>
          </form>}
      </section>
    </div>
  </main>
}

function AuthBrand() {
  const { t } = usePreferences()
  return <section className="auth-brand" aria-label="IOMSTO">
    <div className="auth-brand-lockup"><span className="brand-mark"><span>I</span><i /></span><strong>IOMSTO</strong></div>
    <div className="auth-brand-copy">
      <span className="auth-brand-tagline">{t('auth.brandTagline')}</span>
      <h1>{t('auth.brandTitle')}</h1>
      <p>{t('auth.brandDescription')}</p>
    </div>
    <ul className="auth-feature-list">
      <li><Icon name="check" size={17} />{t('auth.featureProjects')}</li>
      <li><Icon name="check" size={17} />{t('auth.featureRequests')}</li>
      <li><Icon name="check" size={17} />{t('auth.featureReports')}</li>
    </ul>
    <span className="auth-brand-orb auth-brand-orb-one" aria-hidden="true" />
    <span className="auth-brand-orb auth-brand-orb-two" aria-hidden="true" />
  </section>
}

function ActivateEmployeeAccountPage() {
  const { activateEmployeeAccount } = useAuth()
  const { t, lang, theme, setLang, setTheme } = usePreferences()
  const [userId, setUserId] = useState(() => new URLSearchParams(window.location.search).get('userId') ?? '')
  const [token, setToken] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [completed, setCompleted] = useState(false)
  const submittingRef = useRef(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submittingRef.current) return

    if (!userId.trim() || !token.trim() || password.length === 0 || confirmation.length === 0) {
      setError(t('auth.activationMissingFields'))
      return
    }
    if (userId.trim().length > 450 || token.trim().length < 32 || token.trim().length > 256 || password.length < 12 || password.length > 256) {
      setError(t('auth.activationInvalidFields'))
      return
    }
    if (password !== confirmation) {
      setError(t('auth.activationPasswordMismatch'))
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    setError(null)
    try {
      await activateEmployeeAccount({ userId: userId.trim(), token: token.trim(), password })
      setCompleted(true)
    } catch (requestError) {
      const messageKey = requestError instanceof AuthApiError
        ? requestError.kind === 'network' ? 'auth.activationNetworkError'
          : requestError.kind === 'timeout' ? 'auth.activationTimeout'
            : requestError.kind === 'invalid_response' ? 'auth.activationResponseError'
              : 'auth.activationError'
        : 'auth.activationError'
      setError(t(messageKey))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return <main className="auth-page">
    <div className="auth-top-actions">
      <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t('topbar.language')}</button>
      <button className="icon-button auth-theme-toggle" data-testid="theme-toggle" aria-label={t('topbar.theme')} title={t('topbar.theme')} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
    </div>
    <div className="auth-shell">
      <AuthBrand />
      <section className="auth-form-pane">
        <div className="auth-form-heading">
          <span className="eyebrow">{t('auth.eyebrow')}</span>
          <h2>{t('auth.activationTitle')}</h2>
          <p>{t('auth.activationDescription')}</p>
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {completed
          ? <div className="auth-success" role="status">{t('auth.activationSuccess')}</div>
          : <form className="auth-form" onSubmit={submit} aria-busy={submitting} noValidate>
            <label className="auth-field" htmlFor="activation-user-id">
              <span>{t('auth.activationUserId')}</span>
              <input id="activation-user-id" name="userId" autoComplete="off" minLength={1} maxLength={450} value={userId} onChange={(event) => { setUserId(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <label className="auth-field" htmlFor="activation-token">
              <span>{t('auth.activationToken')}</span>
              <input id="activation-token" name="token" type="password" autoComplete="off" minLength={32} maxLength={256} value={token} onChange={(event) => { setToken(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <label className="auth-field" htmlFor="activation-password">
              <span>{t('auth.newPassword')}</span>
              <input id="activation-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} value={password} onChange={(event) => { setPassword(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <label className="auth-field" htmlFor="activation-password-confirmation">
              <span>{t('auth.confirmPassword')}</span>
              <input id="activation-password-confirmation" name="passwordConfirmation" type="password" autoComplete="new-password" minLength={12} maxLength={256} value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(null) }} aria-required="true" />
            </label>
            <button type="submit" className="button button-primary auth-submit" disabled={submitting}>
              {submitting && <span className="auth-spinner" aria-hidden="true" />}
              {submitting ? t('auth.activating') : t('auth.activateAccount')}
            </button>
          </form>}
        <p className="auth-footnote"><Link className="text-button" to="/login">{t('auth.backToLogin')}</Link></p>
      </section>
    </div>
  </main>
}

function SavedPanel({ message, onClose }: { message: string; onClose: () => void }) {
  const { t } = usePreferences()
  return <div className="saved-panel" role="status"><span className="saved-icon"><Icon name="check" size={22} /></span><strong>{message}</strong><p>{t('common.savedPreviewNote')}</p><button type="button" className="button button-primary" onClick={onClose}>{t('action.close')}</button></div>
}
function fmtNum(n: number) { return new Intl.NumberFormat('ar-EG').format(n) }
function todayLabel() { return new Intl.DateTimeFormat('ar-SA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()) }
function formatCurrency(amount: number, currency: string, lang: Lang = 'ar') { return `${new Intl.NumberFormat(lang === 'ar' ? 'ar-SA' : 'en-US').format(amount)} ${currency}` }
function formatDate(value: string, lang: Lang = 'ar') { return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`)) }

export default App
