
import { useRef, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import type { AuthSession } from '../auth/session'
import { NotificationCenter } from './NotificationCenter'
import { usePreferences } from '../preferences'

export type WorkspaceNavigationItem = {
  to: string
  label: string
  icon: ReactNode
  section?: string
  pinned?: boolean
  disabled?: boolean
  status?: string
}

type Props = {
  children: ReactNode
  navigation: WorkspaceNavigationItem[]
  breadcrumb: string
  currentUserName: string
  currentUserRole?: string
  onSignOut: () => void
  session?: AuthSession
  onUnauthorized?: () => void
  designSystemTo?: string
}

export function WorkspaceShell({
  children,
  navigation,
  breadcrumb,
  currentUserName,
  currentUserRole,
  onSignOut,
  session,
  onUnauthorized,
  designSystemTo,
}: Props) {
  const { t, lang, setLang, theme, setTheme } = usePreferences()
  const navigate = useNavigate()

  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)

  const searchInput = useRef<HTMLInputElement>(null)
  const initials = Array.from(currentUserName.trim())[0] || 'I'

  // Group navigation items by their section while preserving their order.
  const sections = navigation
    .filter(({ pinned }) => !pinned)
    .reduce<Array<{ label?: string; items: WorkspaceNavigationItem[] }>>(
      (result, item) => {
        const label = item.section
        let section = result.find((candidate) => candidate.label === label)

        if (!section) {
          section = { label, items: [] }
          result.push(section)
        }

        section.items.push(item)
        return result
      },
      [],
    )

  const searchResults = search.trim()
    ? navigation.filter(
      (item) =>
        !item.disabled &&
        item.label
          .toLocaleLowerCase(lang)
          .includes(search.trim().toLocaleLowerCase(lang)),
    )
    : []

  const openSearchResult = (to: string) => {
    navigate(to)
    setSearch('')
    setSearchOpen(false)
    setMobileNavOpen(false)
  }

  const toggleSearch = () => {
    const opening = !searchOpen
    setSearchOpen(opening)

    if (opening) {
      window.requestAnimationFrame(() => searchInput.current?.focus())
    } else {
      setSearch('')
    }
  }

  return (
    <div className="app-shell workspace-shell">
      <aside
        className={`sidebar workspace-sidebar${mobileNavOpen ? ' sidebar-open' : ''}`}
        id="workspace-navigation"
        aria-label={t('auth.workspaceNavigation')}
      >
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
              <path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
            </svg>
          </div>

          <div>
            <strong>IOMSTO</strong>
            <small>{t('nav.hr')}</small>
          </div>

          <button
            className="icon-button mobile-close"
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label={t('action.close')}
          >
            ×
          </button>
        </div>

        <nav
          className="backend-feature-nav"
          aria-label={t('auth.workspaceNavigation')}
        >
          <span className="nav-label">
            {navigation.find(({ pinned }) => pinned)?.section ??
              t('nav.sectionMain')}
          </span>

          {navigation
            .filter(({ pinned }) => pinned)
            .map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `backend-feature-nav-link nav-item sidebar-dashboard-link${isActive ? ' nav-item-active active' : ''
                  }`
                }
              >
                {icon}
                <span>{label}</span>
              </NavLink>
            ))}

          <div className="backend-feature-nav-links">
            {sections.map(({ label: sectionLabel, items }) => (
              <section
                className="workspace-nav-group"
                key={sectionLabel ?? 'main'}
              >
                {sectionLabel && (
                  <span className="nav-label">{sectionLabel}</span>
                )}

                {items.map(({ to, label, icon, disabled, status }) =>
                  disabled ? (
                    <button
                      className="backend-feature-nav-link nav-item nav-button nav-item-disabled"
                      key={to}
                      type="button"
                      disabled
                      title={status || label}
                    >
                      {icon}
                      <span className="nav-item-label">{label}</span>
                      {status && <span className="nav-soon">{status}</span>}
                    </button>
                  ) : (
                    <NavLink
                      key={to}
                      to={to}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        `backend-feature-nav-link nav-item${isActive ? ' nav-item-active active' : ''
                        }`
                      }
                    >
                      {icon}
                      <span className="nav-item-label">{label}</span>
                    </NavLink>
                  ),
                )}
              </section>
            ))}
          </div>

          {!designSystemTo && (
            <>
              <span className="nav-label nav-label-spaced">
                {t('nav.sectionAdmin')}
              </span>

              <button
                className="nav-item nav-button workspace-settings"
                type="button"
                disabled
              >
                <span className="nav-item-label">
                  {lang === 'ar' ? 'دليل المكونات' : 'Design system'}
                </span>
                <span className="nav-soon">
                  {lang === 'ar' ? 'قيد التطوير' : 'In development'}
                </span>
              </button>

              <button
                className="nav-item nav-button workspace-settings"
                type="button"
                disabled
              >
                <span className="nav-item-label">
                  {lang === 'ar' ? 'حالة تجريبية داخلية' : 'Internal demo'}
                </span>
                <span className="nav-soon">
                  {lang === 'ar' ? 'قيد التطوير' : 'In development'}
                </span>
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-mini workspace-profile">
            <span className="avatar avatar-teal" aria-hidden="true">
              {initials}
            </span>

            <div>
              <strong>{currentUserName}</strong>
              <span>{t('auth.verifiedUser')}</span>
            </div>

            <button
              className="backend-feature-signout"
              type="button"
              onClick={onSignOut}
            >
              {t('auth.signOut')}
            </button>
          </div>
        </div>
      </aside>

      {mobileNavOpen && (
        <button
          className="mobile-scrim"
          type="button"
          aria-label={t('action.close')}
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <main className="main-shell workspace-main">
        <header className="topbar workspace-header">
          <div className="topbar-start">
            <button
              className="icon-button mobile-menu"
              type="button"
              aria-controls="workspace-navigation"
              aria-expanded={mobileNavOpen}
              aria-label={t('auth.workspaceNavigation')}
              onClick={() => setMobileNavOpen(true)}
            >
              ☰
            </button>

            <div className="breadcrumb">
              <span>IOMSTO</span>
              <span aria-hidden="true">/</span>
              <strong>{breadcrumb}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div
              className={`workspace-search${searchOpen ? ' is-open' : ''}`}
            >
              <button
                type="button"
                className="workspace-search-button"
                onClick={toggleSearch}
                aria-expanded={searchOpen}
                aria-controls="workspace-search-input"
                aria-label={
                  searchOpen
                    ? lang === 'ar'
                      ? 'إغلاق البحث'
                      : 'Close search'
                    : lang === 'ar'
                      ? 'فتح البحث'
                      : 'Open search'
                }
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <circle cx="11" cy="11" r="6.7" />
                  <path d="m16 16 4.5 4.5" />
                </svg>
              </button>

              <input
                id="workspace-search-input"
                ref={searchInput}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setSearch('')
                    setSearchOpen(false)
                  }

                  if (event.key === 'Enter' && searchResults[0]) {
                    openSearchResult(searchResults[0].to)
                  }
                }}
                aria-label={
                  lang === 'ar'
                    ? 'البحث في الوحدات المتاحة'
                    : 'Search available modules'
                }
                aria-autocomplete="list"
                aria-expanded={search.trim().length > 0}
                aria-controls={
                  search.trim() ? 'workspace-search-results' : undefined
                }
                placeholder={
                  lang === 'ar' ? 'بحث في الوحدات...' : 'Search modules...'
                }
              />

              {search.trim() && (
                <div
                  className="workspace-search-results"
                  id="workspace-search-results"
                  role="listbox"
                >
                  {searchResults.length ? (
                    searchResults.map((item) => (
                      <button
                        key={item.to}
                        type="button"
                        role="option"
                        onClick={() => openSearchResult(item.to)}
                      >
                        {item.label}
                      </button>
                    ))
                  ) : (
                    <p role="status">
                      {lang === 'ar'
                        ? 'لا توجد وحدات مطابقة.'
                        : 'No matching modules.'}
                    </p>
                  )}
                </div>
              )}
            </div>

            {session && onUnauthorized && (
              <NotificationCenter
                session={session}
                onUnauthorized={onUnauthorized}
              />
            )}

            <button
              className="lang-switch"
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              aria-label={t('topbar.language')}
            >
              {t('topbar.language')}
            </button>

            <button
              className="icon-button workspace-theme-toggle"
              type="button"
              aria-label={t('topbar.theme')}
              title={t('topbar.theme')}
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              <span aria-hidden="true">{theme === 'dark' ? '☼' : '◐'}</span>
            </button>

            <div className="topbar-user">
              <span className="avatar avatar-teal" aria-hidden="true">
                {initials}
              </span>
              <div>
                <strong>{currentUserName}</strong>
                <span>{currentUserRole ?? t('auth.verifiedUser')}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="content-area">{children}</div>
      </main>
    </div>
  )
}
