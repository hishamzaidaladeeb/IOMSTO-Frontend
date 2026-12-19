import { useMemo, useState } from 'react'
import type { FormEvent, ReactElement, ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { activity, chartData, demoProjects, projectTasks, teamMembers, Project, ProjectPriority, ProjectStatus } from './data'

type IconName = 'grid' | 'folder' | 'users' | 'clipboard' | 'inbox' | 'bar' | 'settings' | 'search' | 'bell' | 'chevron' | 'plus' | 'arrow' | 'calendar' | 'filter' | 'more' | 'clock' | 'check' | 'alert' | 'file' | 'edit' | 'close' | 'menu' | 'sun' | 'download' | 'refresh'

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
    refresh: <><path d="M20 11a8 8 0 0 0-14.7-4L3 10M3 5v5h5M4 13a8 8 0 0 0 14.7 4L21 14M21 19v-5h-5" /></>,
  }
  return <svg {...common}>{paths[name]}</svg>
}

function StatusBadge({ status }: { status: ProjectStatus | string }) {
  const tone = status === 'قيد التنفيذ' || status === 'منجز' ? 'success' : status === 'متوقف مؤقتًا' || status === 'متأخر' ? 'warning' : status === 'مكتمل' ? 'info' : 'neutral'
  return <span className={`badge badge-${tone}`}><span className="badge-dot" />{status}</span>
}

function ProgressBar({ value }: { value: number }) {
  return <div className="progress-wrap" aria-label={`نسبة الإنجاز ${value}%`}><div className="progress-track"><div className="progress-fill" style={{ width: `${value}%` }} /></div><span>{value}%</span></div>
}

function Avatar({ initials, color = 'teal' }: { initials: string; color?: string }) {
  return <span className={`avatar avatar-${color}`}>{initials}</span>
}

function Layout({ children }: { children: ReactNode }) {
  const [mobileNav, setMobileNav] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const navItems = [
    { to: '/', label: 'لوحة التحكم', icon: 'grid' as IconName, end: true },
    { to: '/projects', label: 'المشاريع', icon: 'folder' as IconName },
    { to: '/people', label: 'الموظفون', icon: 'users' as IconName },
    { to: '/tasks', label: 'المهام والوقت', icon: 'clipboard' as IconName },
    { to: '/requests', label: 'الطلبات والموافقات', icon: 'inbox' as IconName },
    { to: '/reports', label: 'التقارير', icon: 'bar' as IconName },
  ]
  const handleComingSoon = (label: string) => {
    setToast(`واجهة ${label} ستُستكمل في مرحلة الوحدات التالية`)
    window.setTimeout(() => setToast(null), 2800)
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`} aria-label="التنقل الرئيسي">
      <div className="brand-lockup">
        <div className="brand-mark"><span>I</span><i /></div>
        <div><strong>IOMSTO</strong><small>Operations workspace</small></div>
        <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="إغلاق القائمة"><Icon name="close" /></button>
      </div>
      <div className="workspace-switcher"><div className="workspace-icon">م</div><div><span>مساحة العمل</span><strong>فريق التقنية</strong></div><Icon name="chevron" size={16} /></div>
      <nav className="nav-stack">
        <span className="nav-label">المساحة الرئيسية</span>
        {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileNav(false)} className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}><Icon name={item.icon} /><span>{item.label}</span>{item.to === '/requests' && <em>3</em>}</NavLink>)}
        <span className="nav-label nav-label-spaced">إدارة النظام</span>
        <button className="nav-item nav-button" onClick={() => handleComingSoon('الموارد البشرية')}><Icon name="users" /><span>الموارد البشرية</span><span className="nav-soon">قريبًا</span></button>
        <button className="nav-item nav-button" onClick={() => handleComingSoon('الإعدادات')}><Icon name="settings" /><span>الإعدادات</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><span className="help-spark">✦</span><strong>تحتاج إلى مساعدة؟</strong><span>راجع دليل التشغيل الداخلي</span><button onClick={() => handleComingSoon('دليل التشغيل')}>فتح الدليل <Icon name="arrow" size={15} /></button></div>
        <div className="profile-mini"><Avatar initials="ه أ" color="teal" /><div><strong>هشام الأديب</strong><span>مدير النظام</span></div><Icon name="more" size={18} /></div>
      </div>
    </aside>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="إغلاق القائمة" />}
    <main className="main-shell">
      <header className="topbar">
        <div className="topbar-start"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="فتح القائمة"><Icon name="menu" /></button><div className="breadcrumb"><span>المساحة الرئيسية</span><Icon name="chevron" size={14} /><strong><RoutesBreadcrumb /></strong></div></div>
        <div className="topbar-actions">
          <span className="demo-pill"><span /> وضع المعاينة — بيانات تجريبية</span>
          <button className="icon-button" aria-label="تبديل المظهر" onClick={() => setToast('تم الاحتفاظ بالمظهر الفاتح لهذه المعاينة')}><Icon name="sun" /></button>
          <div className="notification-wrap"><button className="icon-button has-notice" aria-label="الإشعارات" onClick={() => setShowNotifications(!showNotifications)}><Icon name="bell" /><span /></button>{showNotifications && <div className="notification-popover"><div className="popover-head"><strong>الإشعارات</strong><button onClick={() => setShowNotifications(false)} aria-label="إغلاق"><Icon name="close" size={17} /></button></div><div className="popover-item"><span className="notice-icon notice-amber"><Icon name="alert" size={16} /></span><div><strong>طلب اعتماد جديد</strong><small>منذ 18 دقيقة</small></div></div><div className="popover-item"><span className="notice-icon notice-teal"><Icon name="check" size={16} /></span><div><strong>اكتملت مهمة في PRJ-021</strong><small>أمس، 16:45</small></div></div><button className="popover-link" onClick={() => setToast('سيتم توسيع مركز الإشعارات في المرحلة التالية')}>عرض كل الإشعارات</button></div>}</div>
          <div className="topbar-user"><Avatar initials="ه أ" color="teal" /><div><strong>هشام الأديب</strong><span>مدير النظام</span></div><Icon name="chevron" size={16} /></div>
        </div>
      </header>
      <div className="content-area">{children}</div>
    </main>
    {toast && <div className="toast" role="status"><span className="toast-check"><Icon name="check" size={16} /></span>{toast}<button onClick={() => setToast(null)} aria-label="إغلاق الرسالة"><Icon name="close" size={15} /></button></div>}
  </div>
}

function RoutesBreadcrumb() {
  const { pathname } = window.location
  if (pathname.startsWith('/projects/')) return <>تفاصيل المشروع</>
  if (pathname === '/projects') return <>المشاريع</>
  return <>لوحة التحكم</>
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-header"><div><div className="eyebrow">{eyebrow || 'IOMSTO / مساحة التشغيل'}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="page-header-action">{action}</div>}</div>
}

function MetricCard({ label, value, change, note, icon, tone }: { label: string; value: string; change?: string; note: string; icon: IconName; tone: string }) {
  return <div className="metric-card"><div className={`metric-icon metric-${tone}`}><Icon name={icon} size={21} /></div><div className="metric-main"><span>{label}</span><strong>{value}</strong><small><b className={change?.startsWith('-') ? 'negative' : ''}>{change}</b> {note}</small></div><button className="metric-more" aria-label={`خيارات ${label}`}><Icon name="more" size={18} /></button></div>
}

function Dashboard({ projects }: { projects: Project[] }) {
  const navigate = useNavigate()
  return <div className="page dashboard-page">
    <PageHeader eyebrow="الخميس، ٤ ديسمبر ٢٠٢٦" title="صباح الخير، هشام" description="هذه نظرة هادئة على مسار العمل اليوم. لديك ٣ إجراءات تنتظر انتباهك." action={<button className="button button-primary" onClick={() => navigate('/projects?new=1')}><Icon name="plus" size={18} /> مشروع جديد</button>} />
    <div className="notice-banner"><div className="notice-banner-icon"><Icon name="file" size={19} /></div><div><strong>هذه بيئة معاينة تصميمية</strong><span>الأرقام والمشاريع الظاهرة أدناه بيانات تجريبية منفصلة عن أي قاعدة بيانات أو API حقيقي.</span></div><button className="icon-button" onClick={(e) => e.currentTarget.parentElement?.remove()} aria-label="إخفاء التنبيه"><Icon name="close" size={17} /></button></div>
    <section className="metric-grid"><MetricCard label="المشاريع النشطة" value="١٢" change="+٢" note="منذ بداية الشهر" icon="folder" tone="teal" /><MetricCard label="المهام قيد التنفيذ" value="٣٨" change="+٨٪" note="مقارنة بالأسبوع الماضي" icon="clipboard" tone="violet" /><MetricCard label="طلبات بانتظارك" value="٣" change="" note="تحتاج إلى مراجعة" icon="inbox" tone="amber" /><MetricCard label="متوسط الإنجاز" value="٦٨٪" change="+٥٪" note="عبر المشاريع النشطة" icon="bar" tone="blue" /></section>
    <div className="dashboard-grid">
      <section className="surface chart-card"><div className="section-head"><div><span className="section-kicker">أداء المشاريع</span><h2>نسبة الإنجاز خلال الأسابيع</h2></div><button className="select-button">آخر ٦ أسابيع <Icon name="chevron" size={15} /></button></div><div className="chart-meta"><strong>٦٨٪</strong><span className="trend-up">↑ ٥٪</span><small>مقارنة بالفترة السابقة</small></div><div className="chart"><div className="chart-y"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div className="chart-body"><div className="chart-grid-lines"><i /><i /><i /><i /><i /></div><div className="chart-bars">{chartData.map((item, index) => <div className="bar-item" key={item.label}><div className="bar-column"><span style={{ height: `${item.value}%` }}><b>{item.value}%</b></span></div><small>{item.label}</small></div>)}</div></div></div></section>
      <section className="surface activity-card"><div className="section-head"><div><span className="section-kicker">آخر التحديثات</span><h2>النشاط الأخير</h2></div><button className="text-button" onClick={() => navigate('/projects')}>عرض الكل <Icon name="arrow" size={15} /></button></div><div className="activity-list">{activity.map((item) => <div className="activity-item" key={item.title}><span className={`activity-icon activity-${item.tone}`}><Icon name={item.type === 'approval' ? 'inbox' : item.type === 'task' ? 'clipboard' : item.type === 'risk' ? 'alert' : 'bar'} size={17} /></span><div><strong>{item.title}</strong><span>{item.detail}</span><small>{item.time}</small></div></div>)}</div></section>
    </div>
    <section className="surface projects-preview"><div className="section-head"><div><span className="section-kicker">محفظة العمل</span><h2>المشاريع النشطة</h2></div><button className="text-button" onClick={() => navigate('/projects')}>إدارة المشاريع <Icon name="arrow" size={15} /></button></div><div className="table-wrap"><table><thead><tr><th>المشروع</th><th>المدير</th><th>الحالة</th><th>الإنجاز</th><th>تاريخ النهاية</th><th /></tr></thead><tbody>{projects.filter((p) => p.status !== 'مكتمل').slice(0, 3).map((project) => <tr key={project.id} onClick={() => navigate(`/projects/${project.id}`)}><td><div className="project-cell"><span className={`project-symbol symbol-${project.accent}`}><Icon name="folder" size={17} /></span><div><strong>{project.name}</strong><small>{project.code} · {project.product}</small></div></div></td><td><div className="person-cell"><Avatar initials={project.manager.split(' ').map((part) => part[0]).join('').slice(0, 2)} color={project.accent} /><span>{project.manager}</span></div></td><td><StatusBadge status={project.status} /></td><td><ProgressBar value={project.progress} /></td><td><span className="muted-text">{formatDate(project.plannedEndDate)}</span></td><td><button className="row-more" onClick={(event) => event.stopPropagation()} aria-label="خيارات المشروع"><Icon name="more" size={18} /></button></td></tr>)}</tbody></table></div></section>
  </div>
}

function ProjectsPage({ projects, onCreate }: { projects: Project[]; onCreate: (project: Project) => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'الكل' | ProjectStatus>('الكل')
  const [openForm, setOpenForm] = useState(new URLSearchParams(window.location.search).get('new') === '1')
  const [showFilters, setShowFilters] = useState(false)
  const filtered = useMemo(() => projects.filter((project) => (status === 'الكل' || project.status === status) && `${project.name} ${project.code} ${project.manager}`.includes(query)), [projects, query, status])
  const statuses: Array<'الكل' | ProjectStatus> = ['الكل', 'قيد التنفيذ', 'مخطط', 'متوقف مؤقتًا', 'مكتمل']
  return <div className="page"><PageHeader eyebrow="إدارة العمل / المشاريع" title="المشاريع" description="تابع محفظة المشاريع، تقدمها، وقراراتها التشغيلية من مساحة واحدة." action={<button className="button button-primary" onClick={() => setOpenForm(true)}><Icon name="plus" size={18} /> مشروع جديد</button>} />
    <div className="toolbar"><div className="search-field"><Icon name="search" size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث باسم المشروع أو الرمز أو المدير" aria-label="البحث في المشاريع" /></div><div className="toolbar-actions"><button className={`button button-ghost ${showFilters ? 'button-ghost-active' : ''}`} onClick={() => setShowFilters(!showFilters)}><Icon name="filter" size={17} /> الفلاتر {status !== 'الكل' && <span className="filter-count">1</span>}</button><button className="button button-ghost" onClick={() => setQuery('')}><Icon name="refresh" size={17} /> تحديث</button></div></div>
    {showFilters && <div className="filter-panel"><span>الحالة:</span>{statuses.map((item) => <button key={item} onClick={() => setStatus(item)} className={`filter-chip ${status === item ? 'filter-chip-active' : ''}`}>{item}</button>)}</div>}
    <div className="list-summary"><span><strong>{filtered.length}</strong> مشاريع ظاهرة <span className="dot-separator">•</span> بيانات تجريبية</span><div className="view-switcher"><button className="view-active" aria-label="عرض القائمة"><Icon name="clipboard" size={17} /></button><button aria-label="عرض البطاقات" onClick={() => navigate('/projects?view=cards')}><Icon name="grid" size={17} /></button></div></div>
    <section className="surface projects-table-card"><div className="table-wrap"><table className="projects-table"><thead><tr><th>المشروع</th><th>العميل / المنتج</th><th>المدير</th><th>الحالة</th><th>التقدم</th><th>الميزانية</th><th>النهاية المخططة</th><th /></tr></thead><tbody>{filtered.length ? filtered.map((project) => <tr key={project.id} onClick={() => navigate(`/projects/${project.id}`)}><td><div className="project-cell"><span className={`project-symbol symbol-${project.accent}`}><Icon name="folder" size={17} /></span><div><strong>{project.name}</strong><small>{project.code}</small></div></div></td><td><div className="client-cell"><strong>{project.client}</strong><span>{project.product}</span></div></td><td><div className="person-cell"><Avatar initials={project.manager.split(' ').map((part) => part[0]).join('').slice(0, 2)} color={project.accent} /><span>{project.manager}</span></div></td><td><StatusBadge status={project.status} /><small className="priority-label"><span className={`priority-dot priority-${project.priority}`} /> أولوية {project.priority}</small></td><td><ProgressBar value={project.progress} /></td><td><strong className="budget-cell">{formatCurrency(project.budget, project.currency)}</strong><small className="spent-cell">صُرف {formatCurrency(project.spent, project.currency)}</small></td><td><div className="date-cell"><Icon name="calendar" size={15} /><span>{formatDate(project.plannedEndDate)}</span></div></td><td><button className="row-more" onClick={(event) => event.stopPropagation()} aria-label={`خيارات ${project.name}`}><Icon name="more" size={18} /></button></td></tr>) : <tr><td colSpan={8}><EmptyState onReset={() => { setQuery(''); setStatus('الكل') }} /></td></tr>}</tbody></table></div></section>
    <div className="table-footer"><span>عرض {filtered.length} من {projects.length} مشاريع تجريبية</span><div><button className="pagination-button" disabled>السابق</button><button className="pagination-current">1</button><button className="pagination-button" disabled>التالي</button></div></div>
    {openForm && <ProjectForm onClose={() => { setOpenForm(false); window.history.replaceState({}, '', '/projects') }} onSave={(project) => { onCreate(project); setOpenForm(false); window.history.replaceState({}, '', '/projects') }} />}
  </div>
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name="search" size={22} /></div><strong>لم نجد مشاريع مطابقة</strong><span>جرّب تعديل كلمة البحث أو الفلاتر المستخدمة.</span><button className="text-button" onClick={onReset}>إعادة ضبط البحث</button></div>
}

function ProjectForm({ onClose, onSave, initial }: { onClose: () => void; onSave: (project: Project) => void; initial?: Project }) {
  const [form, setForm] = useState({ name: initial?.name || '', code: initial?.code || 'PRJ-025', description: initial?.description || '', client: initial?.client || '', product: initial?.product || '', manager: initial?.manager || '', status: initial?.status || 'مخطط' as ProjectStatus, priority: initial?.priority || 'متوسطة' as ProjectPriority, startDate: initial?.startDate || '2026-12-10', plannedEndDate: initial?.plannedEndDate || '2027-03-31', currency: initial?.currency || 'ر.س' })
  const [error, setError] = useState('')
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }))
  const submit = (event: FormEvent) => { event.preventDefault(); if (!form.name.trim() || !form.manager.trim()) { setError('أدخل اسم المشروع ومديره قبل الحفظ.'); return } onSave({ id: `project-${Date.now()}`, ...form, progress: 0, budget: 0, spent: 0, teamSize: 0, milestones: 0, openTasks: 0, risks: 0, accent: 'teal' }) }
  return <div className="modal-backdrop" role="presentation"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="project-form-title"><div className="modal-head"><div><span className="section-kicker">نموذج تجريبي</span><h2 id="project-form-title">إنشاء مشروع جديد</h2><p>الحقول المعروضة مبنية على الكيانات المدعومة في تحليل IOMSTO.</p></div><button className="icon-button" onClick={onClose} aria-label="إغلاق النموذج"><Icon name="close" /></button></div><form onSubmit={submit}><div className="form-grid"><label className="form-field form-field-wide"><span>اسم المشروع <i>*</i></span><input autoFocus value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="مثال: منصة الخدمات الداخلية" /></label><label className="form-field"><span>رمز المشروع</span><input value={form.code} onChange={(event) => update('code', event.target.value)} /></label><label className="form-field"><span>مدير المشروع <i>*</i></span><input value={form.manager} onChange={(event) => update('manager', event.target.value)} placeholder="اختر من الموظفين" /></label><label className="form-field"><span>العميل</span><input value={form.client} onChange={(event) => update('client', event.target.value)} placeholder="عند توفر البيانات" /></label><label className="form-field"><span>المنتج / الخدمة</span><input value={form.product} onChange={(event) => update('product', event.target.value)} /></label><label className="form-field"><span>الحالة</span><select value={form.status} onChange={(event) => update('status', event.target.value)}><option>مخطط</option><option>قيد التنفيذ</option><option>متوقف مؤقتًا</option><option>مكتمل</option></select></label><label className="form-field"><span>الأولوية</span><select value={form.priority} onChange={(event) => update('priority', event.target.value)}><option>عالية</option><option>متوسطة</option><option>منخفضة</option></select></label><label className="form-field"><span>تاريخ البداية</span><input type="date" value={form.startDate} onChange={(event) => update('startDate', event.target.value)} /></label><label className="form-field"><span>النهاية المخططة</span><input type="date" value={form.plannedEndDate} onChange={(event) => update('plannedEndDate', event.target.value)} /></label><label className="form-field"><span>العملة</span><select value={form.currency} onChange={(event) => update('currency', event.target.value)}><option>ر.س</option><option>دولار</option><option>يورو</option></select></label><label className="form-field form-field-wide"><span>الوصف</span><textarea value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="الهدف أو نطاق المشروع باختصار" rows={3} /></label></div>{error && <div className="form-error"><Icon name="alert" size={17} />{error}</div>}<div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary"><Icon name="check" size={17} /> حفظ المشروع التجريبي</button></div></form></div></div>
}

function ProjectDetail({ projects }: { projects: Project[] }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const project = projects.find((item) => item.id === id) || projects[0]
  const [activeTab, setActiveTab] = useState('overview')
  const [showForm, setShowForm] = useState(false)
  const tabs = [{ id: 'overview', label: 'نظرة عامة' }, { id: 'plan', label: 'المراحل والمهام' }, { id: 'team', label: 'الفريق' }, { id: 'finance', label: 'الميزانية' }, { id: 'files', label: 'الملفات والنشاط' }]
  return <div className="page project-detail-page"><button className="back-link" onClick={() => navigate('/projects')}><Icon name="arrow" size={17} /> العودة إلى المشاريع</button><div className="detail-hero"><div className={`detail-symbol symbol-${project.accent}`}><Icon name="folder" size={25} /></div><div className="detail-title"><div className="detail-meta"><span>{project.code}</span><span className="dot-separator">•</span><span>{project.product}</span><StatusBadge status={project.status} /></div><h1>{project.name}</h1><p>{project.description}</p></div><div className="detail-actions"><button className="button button-ghost" onClick={() => setShowForm(true)}><Icon name="edit" size={17} /> تعديل</button><button className="icon-button bordered-button" aria-label="المزيد"><Icon name="more" /></button></div></div><div className="detail-meta-grid"><div><span>مدير المشروع</span><div className="person-cell"><Avatar initials={project.manager.split(' ').map((part) => part[0]).join('').slice(0, 2)} color={project.accent} /><strong>{project.manager}</strong></div></div><div><span>الفترة المخططة</span><strong><Icon name="calendar" size={15} /> {formatDate(project.startDate)} — {formatDate(project.plannedEndDate)}</strong></div><div><span>الأولوية</span><strong><span className={`priority-dot priority-${project.priority}`} />{project.priority}</strong></div><div><span>نسبة الإنجاز</span><strong>{project.progress}%</strong></div></div><div className="detail-tabs" role="tablist">{tabs.map((tab) => <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? 'detail-tab-active' : ''} onClick={() => setActiveTab(tab.id)}>{tab.label}{tab.id === 'plan' && <em>4</em>}</button>)}</div>{activeTab === 'overview' && <div className="detail-grid"><section className="surface detail-progress-card"><div className="section-head"><div><span className="section-kicker">ملخص التقدم</span><h2>مسار المشروع</h2></div><span className="ghost-label">محدث تجريبيًا اليوم</span></div><div className="big-progress"><div className="progress-ring"><span>{project.progress}<small>%</small></span></div><div><strong>المشروع يسير وفق الخطة</strong><p>تقدم العمل المحسوب هنا تجريبي للمعاينة، وسيأتي لاحقًا من سجلات المراحل والمهام.</p><ProgressBar value={project.progress} /></div></div><div className="milestone-strip"><div><span>المراحل</span><strong>{project.milestones}</strong></div><div><span>المهام المفتوحة</span><strong>{project.openTasks}</strong></div><div><span>المخاطر المفتوحة</span><strong>{project.risks}</strong></div><div><span>أعضاء الفريق</span><strong>{project.teamSize}</strong></div></div></section><section className="surface detail-budget-card"><div className="section-head"><div><span className="section-kicker">النطاق المالي</span><h2>الميزانية</h2></div><button className="row-more" aria-label="خيارات الميزانية"><Icon name="more" size={18} /></button></div><div className="budget-number"><strong>{formatCurrency(project.budget, project.currency)}</strong><span>الميزانية المعتمدة <i>تجريبية</i></span></div><div className="budget-bar"><span style={{ width: `${Math.round((project.spent / project.budget) * 100)}%` }} /></div><div className="budget-foot"><span>المصروف <strong>{formatCurrency(project.spent, project.currency)}</strong></span><span>المتبقي <strong>{formatCurrency(project.budget - project.spent, project.currency)}</strong></span></div></section><section className="surface detail-tasks-card"><div className="section-head"><div><span className="section-kicker">التنفيذ</span><h2>المهام الأخيرة</h2></div><button className="text-button" onClick={() => setActiveTab('plan')}>كل المهام <Icon name="arrow" size={15} /></button></div><div className="task-list">{projectTasks.slice(0, 3).map((task) => <div className="task-row" key={task.id}><span className={`task-state ${task.status === 'منجز' ? 'task-state-done' : ''}`}>{task.status === 'منجز' ? <Icon name="check" size={15} /> : <span />}</span><div><strong>{task.title}</strong><span>{task.owner} <i>•</i> {task.date}</span></div><StatusBadge status={task.status} /></div>)}</div></section><section className="surface detail-team-card"><div className="section-head"><div><span className="section-kicker">المسؤوليات</span><h2>فريق المشروع</h2></div><button className="text-button" onClick={() => setActiveTab('team')}>إدارة الفريق <Icon name="arrow" size={15} /></button></div><div className="team-stack">{teamMembers.slice(0, 4).map((member) => <div className="team-row" key={member.name}><Avatar initials={member.initials} color={member.color} /><div><strong>{member.name}</strong><span>{member.role}</span></div><button className="row-more" aria-label={`خيارات ${member.name}`}><Icon name="more" size={18} /></button></div>)}</div><div className="team-total"><span>+{project.teamSize - 4} أعضاء آخرون</span><button className="text-button" onClick={() => setActiveTab('team')}>عرض الفريق</button></div></section></div>}{activeTab === 'plan' && <PlanPanel />}{activeTab === 'team' && <TeamPanel project={project} />}{activeTab === 'finance' && <FinancePanel project={project} />}{activeTab === 'files' && <FilesPanel />}{showForm && <ProjectForm initial={project} onClose={() => setShowForm(false)} onSave={() => setShowForm(false)} />}</div>
}

function PlanPanel() { return <div className="detail-grid single-column"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">الخطة التنفيذية</span><h2>المراحل والمهام</h2></div><button className="button button-primary"><Icon name="plus" size={17} /> مهمة جديدة</button></div><div className="timeline"><div className="timeline-item timeline-done"><span className="timeline-dot"><Icon name="check" size={14} /></span><div><strong>التحليل وتثبيت النطاق</strong><span>مكتملة · ٠٦ ديسمبر ٢٠٢٦</span><ProgressBar value={100} /></div></div><div className="timeline-item timeline-active"><span className="timeline-dot">٢</span><div><strong>تصميم تجربة المستخدم</strong><span>قيد التنفيذ · الموعد ١٨ ديسمبر ٢٠٢٦</span><ProgressBar value={74} /></div></div><div className="timeline-item"><span className="timeline-dot">٣</span><div><strong>تجهيز التكامل والاختبارات</strong><span>لم تبدأ · الموعد ٢٥ يناير ٢٠٢٧</span><ProgressBar value={18} /></div></div></div></section></div> }
function TeamPanel({ project }: { project: Project }) { return <div className="detail-grid single-column"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">العضوية والأدوار</span><h2>فريق {project.name}</h2></div><button className="button button-primary"><Icon name="plus" size={17} /> إضافة عضو</button></div><div className="team-grid">{teamMembers.map((member) => <div className="team-card" key={member.name}><Avatar initials={member.initials} color={member.color} /><div><strong>{member.name}</strong><span>{member.role}</span></div><StatusBadge status="نشط" /></div>)}</div></section></div> }
function FinancePanel({ project }: { project: Project }) { return <div className="detail-grid single-column"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">المالية والتكلفة</span><h2>مراقبة ميزانية المشروع</h2></div><span className="ghost-label">بيانات تجريبية</span></div><div className="finance-stat-grid"><div><span>الميزانية</span><strong>{formatCurrency(project.budget, project.currency)}</strong></div><div><span>المصروف حتى الآن</span><strong>{formatCurrency(project.spent, project.currency)}</strong></div><div><span>نسبة الاستخدام</span><strong>{Math.round((project.spent / project.budget) * 100)}%</strong></div></div><div className="table-wrap"><table><thead><tr><th>البند</th><th>النوع</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody><tr><td>تكلفة الفريق</td><td>تكلفة عمالة</td><td>{formatCurrency(31800, project.currency)}</td><td><StatusBadge status="مسجل" /></td></tr><tr><td>خدمات التكامل</td><td>مصروف تشغيلي</td><td>{formatCurrency(12900, project.currency)}</td><td><StatusBadge status="مسجل" /></td></tr></tbody></table></div></section></div> }
function FilesPanel() { return <div className="detail-grid"><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">المستندات</span><h2>ملفات المشروع</h2></div><button className="button button-primary"><Icon name="plus" size={17} /> رفع ملف</button></div><div className="file-list"><div className="file-row"><span className="file-icon"><Icon name="file" size={18} /></span><div><strong>وثيقة نطاق المشروع.pdf</strong><span>الإصدار ٢ · أضيفت اليوم</span></div><button className="row-more"><Icon name="download" size={17} /></button></div><div className="file-row"><span className="file-icon"><Icon name="file" size={18} /></span><div><strong>خطة التنفيذ الأولية.xlsx</strong><span>الإصدار ١ · أضيفت أمس</span></div><button className="row-more"><Icon name="download" size={17} /></button></div></div></section><section className="surface panel-card"><div className="section-head"><div><span className="section-kicker">التدقيق</span><h2>آخر النشاط</h2></div></div><div className="activity-list compact"><div className="activity-item"><span className="activity-icon activity-teal"><Icon name="edit" size={16} /></span><div><strong>تم تحديث وصف المشروع</strong><span>بواسطة هشام الأديب</span><small>منذ ساعتين</small></div></div><div className="activity-item"><span className="activity-icon activity-amber"><Icon name="inbox" size={16} /></span><div><strong>أُرسل طلب اعتماد الميزانية</strong><span>إلى الإدارة التنفيذية</span><small>أمس، 16:45</small></div></div></div></section></div> }

function PlaceholderPage({ title, icon }: { title: string; icon: IconName }) { return <div className="page"><PageHeader eyebrow="وحدة ضمن النطاق" title={title} description="هذه المساحة ستُبنى ضمن مرحلة الوحدات التالية بعد اعتماد نظام التصميم." /><section className="surface placeholder-page"><div className="placeholder-icon"><Icon name={icon} size={28} /></div><h2>الواجهة قيد البناء</h2><p>تم حجز هذه الوحدة في التنقل الرئيسي، دون اختلاق بيانات أو وظائف غير موثقة في هذه المرحلة.</p><button className="button button-ghost" onClick={() => window.history.back()}><Icon name="arrow" size={17} /> العودة</button></section></div> }

function App() {
  const [projects, setProjects] = useState<Project[]>(demoProjects)
  const addProject = (project: Project) => setProjects((current) => [project, ...current])
  return <Layout><Routes><Route path="/" element={<Dashboard projects={projects} />} /><Route path="/projects" element={<ProjectsPage projects={projects} onCreate={addProject} />} /><Route path="/projects/:id" element={<ProjectDetail projects={projects} />} /><Route path="/people" element={<PlaceholderPage title="الموظفون" icon="users" />} /><Route path="/tasks" element={<PlaceholderPage title="المهام والوقت" icon="clipboard" />} /><Route path="/requests" element={<PlaceholderPage title="الطلبات والموافقات" icon="inbox" />} /><Route path="/reports" element={<PlaceholderPage title="التقارير" icon="bar" />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes></Layout>
}

function formatCurrency(amount: number, currency: string) { return `${new Intl.NumberFormat('ar-SA').format(amount)} ${currency}` }
function formatDate(value: string) { return new Intl.DateTimeFormat('ar-SA', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`)) }

export default App
