// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  Activity,
  CalendarDays,
  FileText,
  Star,
  Settings,
  HelpCircle,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Search,
  Plus,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  Check,
  Building2,
  Sparkles,
  CheckCheck,
} from 'lucide-react'
import { NexusLogo } from '@/components/ui/NexusLogo'
import { Avatar, RoleBadge } from '@/components/ui/Display'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Textarea } from '@/components/ui/FormFields'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useToast } from '@/contexts/ToastContext'
import { teamService } from '@/services/teamService'
import { workspaceExtrasService, type GlobalSearchResults } from '@/services/workspaceExtrasService'
import { getSupabaseClient, getFriendlyErrorMessage, isSupabaseConfigured } from '@/lib/supabase'
import { cn, formatRelativeDate } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/my-tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/app/teams', label: 'Teams', icon: Users },
  { to: '/app/pulse', label: 'Nexus Pulse', icon: Activity },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/app/documents', label: 'Documents', icon: FileText },
  { to: '/app/favorites', label: 'Favorites', icon: Star },
]

const SECONDARY_NAV = [
  { to: '/app/settings', label: 'Settings', icon: Settings },
  { to: '/app/help', label: 'Help', icon: HelpCircle },
]

export function AppLayout() {
  const { user, profile, signOut } = useAuth()
  const { teams, activeTeam, activeTeamId, selectTeam, refreshTeams } = useWorkspace()
  const { theme, toggleTheme } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [newTeamModal, setNewTeamModal] = useState(false)
  const [newTeamName, setNewTeamName] = useState('')
  const [newTeamDesc, setNewTeamDesc] = useState('')
  const [creatingTeam, setCreatingTeam] = useState(false)

  // Notifications query
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => workspaceExtrasService.listNotifications(user!.id),
    enabled: Boolean(user && isSupabaseConfigured),
    staleTime: 30_000,
  })
  const unreadCount = notifications.filter((n) => !n.is_read).length

  // Real-time subscription for notifications & tasks
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    const supabase = getSupabaseClient()
    const channel = supabase
      .channel(`nexus-user-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] })
          const row = payload.new as { title?: string; body?: string }
          if (row?.title) {
            toast.info(row.title, row.body)
          }
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Keyboard shortcut Ctrl/Cmd+K for global search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Close mobile drawer and dropdowns when route changes
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMobileOpen(false)
    setWorkspaceOpen(false)
    setUserMenuOpen(false)
    setQuickCreateOpen(false)
  }

  const handleLogout = async () => {
    try {
      await signOut()
      toast.info('Signed out', 'See you soon.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error('Logout failed', getFriendlyErrorMessage(err))
    }
  }

  const handleMarkAllRead = async () => {
    if (!user) return
    try {
      await workspaceExtrasService.markAllNotificationsRead(user.id)
      await queryClient.invalidateQueries({ queryKey: ['notifications', user.id] })
    } catch (err) {
      toast.error('Could not update notifications', getFriendlyErrorMessage(err))
    }
  }

  const handleNotificationClick = async (id: string, linkUrl: string | null, isRead: boolean) => {
    if (!isRead && user) {
      await workspaceExtrasService.markNotificationRead(id).catch(() => {})
      void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] })
    }
    setNotifOpen(false)
    if (linkUrl) navigate(linkUrl)
  }

  const handleCreateTeam = async () => {
    if (newTeamName.trim().length < 2) {
      toast.error('Workspace name must be at least 2 characters.')
      return
    }
    setCreatingTeam(true)
    try {
      const team = await teamService.createTeam({
        name: newTeamName.trim(),
        description: newTeamDesc.trim() || null,
      })
      await refreshTeams()
      selectTeam(team.id)
      setNewTeamName('')
      setNewTeamDesc('')
      setNewTeamModal(false)
      toast.success('Workspace created', team.name)
    } catch (err) {
      toast.error('Could not create workspace', getFriendlyErrorMessage(err))
    } finally {
      setCreatingTeam(false)
    }
  }

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-nx-border px-4',
          !isMobile && collapsed ? 'justify-center px-2' : 'justify-between'
        )}
      >
        <Link to="/app" className="min-w-0">
          <NexusLogo size="sm" showWordmark={isMobile || !collapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-nx-muted hover:bg-nx-elevated hover:text-nx-text"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-lg p-1.5 text-nx-muted transition-colors hover:bg-nx-elevated hover:text-nx-text"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed */}
      {!isMobile && collapsed && (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-1.5 text-nx-muted transition-colors hover:bg-nx-elevated hover:text-nx-text"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Workspace selector */}
      <div className="relative px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => setWorkspaceOpen((p) => !p)}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-xl border border-nx-border bg-nx-bg-secondary p-2 text-left transition-colors hover:border-violet-500/40',
            !isMobile && collapsed && 'justify-center px-0'
          )}
          aria-expanded={workspaceOpen}
          aria-label="Switch workspace"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-xs font-bold text-white">
            {(activeTeam?.name || 'N').slice(0, 1).toUpperCase()}
          </span>
          {(isMobile || !collapsed) && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-nx-text">
                  {activeTeam?.name || 'No Workspace'}
                </span>
                <span className="block truncate text-[10px] capitalize text-nx-muted">
                  {activeTeam?.role || 'Create workspace'}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 text-nx-muted transition-transform',
                  workspaceOpen && 'rotate-180'
                )}
              />
            </>
          )}
        </button>

        <AnimatePresence>
          {workspaceOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className={cn(
                'nx-card-elevated absolute z-50 mt-1.5 rounded-xl p-1.5',
                !isMobile && collapsed ? 'left-full top-3 ml-2 w-60' : 'right-3 left-3'
              )}
            >
              <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-nx-muted uppercase">
                Workspaces
              </p>
              <div className="max-h-48 overflow-y-auto">
                {teams.length === 0 ? (
                  <p className="px-2.5 py-2 text-xs text-nx-muted">No workspaces yet</p>
                ) : (
                  teams.map((team) => (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => {
                        selectTeam(team.id)
                        setWorkspaceOpen(false)
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-nx-card"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-violet-500/20 text-[10px] font-bold text-violet-300">
                        {team.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-nx-text">
                        {team.name}
                      </span>
                      {team.id === activeTeamId && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                      )}
                    </button>
                  ))
                )}
              </div>
              <div className="my-1 border-t border-nx-border" />
              <button
                type="button"
                onClick={() => {
                  setWorkspaceOpen(false)
                  setNewTeamModal(true)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-violet-400 transition-colors hover:bg-violet-500/10"
              >
                <Plus className="h-3.5 w-3.5" />
                Create workspace
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={!isMobile && collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                !isMobile && collapsed && 'justify-center px-0',
                isActive ? 'text-nx-text' : 'text-nx-muted hover:bg-nx-elevated/70 hover:text-nx-text'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId={isMobile ? 'mobile-nav-pill' : 'sidebar-nav-pill'}
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-violet-500/30 bg-violet-500/14"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={cn(
                    'relative z-10 h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                    isActive && 'text-violet-400'
                  )}
                  aria-hidden="true"
                />
                {(isMobile || !collapsed) && (
                  <span className="relative z-10 truncate">{label}</span>
                )}
              </>
            )}
          </NavLink>
        ))}

        <div className="my-3 border-t border-nx-border" />

        {SECONDARY_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            title={!isMobile && collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                !isMobile && collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-violet-500/14 text-nx-text border border-violet-500/30'
                  : 'text-nx-muted hover:bg-nx-elevated/70 hover:text-nx-text'
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {(isMobile || !collapsed) && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Bottom logout */}
      <div className="border-t border-nx-border p-3">
        <button
          type="button"
          onClick={handleLogout}
          title={!isMobile && collapsed ? 'Log out' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-nx-muted transition-colors hover:bg-rose-500/10 hover:text-rose-400',
            !isMobile && collapsed && 'justify-center px-0'
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {(isMobile || !collapsed) && <span>Log out</span>}
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-nx-bg text-nx-text">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
        className="sticky top-0 hidden h-screen shrink-0 border-r border-nx-border bg-nx-bg-secondary lg:block"
      >
        {renderSidebarContent(false)}
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative h-full w-72 max-w-[85vw] border-r border-nx-border bg-nx-bg-secondary shadow-2xl"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="nx-glass sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-nx-border px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-muted hover:text-nx-text lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-full max-w-md items-center gap-2.5 rounded-xl border border-nx-border bg-nx-bg-secondary px-3 text-left text-xs text-nx-muted transition-colors hover:border-violet-500/40 hover:text-nx-text"
              aria-label="Open global search"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 truncate">Search projects, tasks, teams...</span>
              <kbd className="hidden rounded border border-nx-border bg-nx-card px-1.5 py-0.5 font-mono text-[10px] text-nx-muted sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Create */}
            <div className="relative">
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setQuickCreateOpen((p) => !p)}
                className="hidden sm:inline-flex"
              >
                Create
              </Button>
              <button
                type="button"
                onClick={() => setQuickCreateOpen((p) => !p)}
                className="nx-btn-primary inline-flex h-9 w-9 items-center justify-center rounded-xl sm:hidden"
                aria-label="Quick create"
              >
                <Plus className="h-4 w-4" />
              </button>

              <AnimatePresence>
                {quickCreateOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setQuickCreateOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      className="nx-card-elevated absolute right-0 z-50 mt-2 w-52 rounded-xl p-1.5"
                    >
                      {[
                        {
                          label: 'New Project',
                          icon: FolderKanban,
                          action: () => navigate('/app/projects?new=1'),
                        },
                        {
                          label: 'New Task',
                          icon: CheckSquare,
                          action: () => navigate('/app/my-tasks?new=1'),
                        },
                        {
                          label: 'Invite Member',
                          icon: Users,
                          action: () => navigate('/app/teams?invite=1'),
                        },
                        {
                          label: 'Upload Document',
                          icon: FileText,
                          action: () => navigate('/app/documents?upload=1'),
                        },
                        {
                          label: 'New Workspace',
                          icon: Building2,
                          action: () => setNewTeamModal(true),
                        },
                      ].map(({ label, icon: Icon, action }) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setQuickCreateOpen(false)
                            action()
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-nx-text transition-colors hover:bg-nx-card"
                        >
                          <Icon className="h-3.5 w-3.5 text-violet-400" />
                          {label}
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-muted transition-colors hover:border-violet-500/40 hover:text-nx-text"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-muted transition-colors hover:border-violet-500/40 hover:text-nx-text"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white"
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </motion.span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="nx-card-elevated absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl"
                    >
                      <div className="flex items-center justify-between border-b border-nx-border px-4 py-3">
                        <span className="text-xs font-semibold text-nx-text">
                          Notifications {unreadCount > 0 && `(${unreadCount})`}
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-400 hover:text-violet-300"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center">
                            <Sparkles className="mx-auto mb-2 h-5 w-5 text-nx-muted/70" />
                            <p className="text-xs font-medium text-nx-text">You&apos;re all caught up</p>
                            <p className="mt-0.5 text-[11px] text-nx-muted">
                              Real-time updates appear here as your team collaborates.
                            </p>
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => handleNotificationClick(n.id, n.link_url, n.is_read)}
                              className={cn(
                                'flex w-full items-start gap-2.5 border-b border-nx-border/60 px-4 py-3 text-left transition-colors hover:bg-nx-card',
                                !n.is_read && 'bg-violet-500/6'
                              )}
                            >
                              <span
                                className={cn(
                                  'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                                  n.is_read ? 'bg-transparent' : 'bg-violet-400'
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-nx-text">{n.title}</p>
                                {n.body && (
                                  <p className="mt-0.5 line-clamp-2 text-[11px] text-nx-muted">
                                    {n.body}
                                  </p>
                                )}
                                <p className="mt-1 text-[10px] text-nx-muted/80">
                                  {formatRelativeDate(n.created_at)}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Profile menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((p) => !p)}
                className="flex items-center gap-2 rounded-xl border border-nx-border bg-nx-card p-1 pr-2 transition-colors hover:border-violet-500/40"
                aria-label="User account menu"
              >
                <Avatar
                  src={profile?.avatar_url}
                  name={profile?.full_name}
                  email={user?.email}
                  id={user?.id || 'me'}
                  size="sm"
                />
                <ChevronDown className="hidden h-3.5 w-3.5 text-nx-muted sm:block" />
              </button>
              <AnimatePresence>
                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      className="nx-card-elevated absolute right-0 z-50 mt-2 w-60 rounded-xl p-2"
                    >
                      <div className="border-b border-nx-border px-2.5 pb-2.5 pt-1">
                        <p className="truncate text-sm font-semibold text-nx-text">
                          {profile?.full_name || 'Nexus User'}
                        </p>
                        <p className="truncate text-xs text-nx-muted">{user?.email}</p>
                        {activeTeam?.role && (
                          <div className="mt-2">
                            <RoleBadge role={activeTeam.role} />
                          </div>
                        )}
                      </div>
                      <div className="pt-1.5 space-y-0.5">
                        <Link
                          to="/app/settings"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-nx-text hover:bg-nx-card"
                        >
                          <Settings className="h-3.5 w-3.5 text-nx-muted" />
                          Settings
                        </Link>
                        <Link
                          to="/app/help"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-nx-text hover:bg-nx-card"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-nx-muted" />
                          Help & Setup Guide
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Log out
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Global Search Modal */}
      <GlobalSearchModal
        key={searchOpen ? 'search-open' : 'search-closed'}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        teamId={activeTeamId}
      />

      {/* Create Workspace Modal */}
      <Modal
        open={newTeamModal}
        onClose={() => setNewTeamModal(false)}
        title="Create a new workspace"
        description="Workspaces keep projects, tasks, files, and team members cleanly separated."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setNewTeamModal(false)}>
              Cancel
            </Button>
            <Button size="sm" loading={creatingTeam} onClick={handleCreateTeam}>
              Create workspace
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Workspace name" htmlFor="new-ws-name" required>
            <Input
              id="new-ws-name"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="e.g. Design Systems, Client Work"
              autoFocus
            />
          </Field>
          <Field label="Description (optional)" htmlFor="new-ws-desc">
            <Textarea
              id="new-ws-desc"
              value={newTeamDesc}
              onChange={(e) => setNewTeamDesc(e.target.value)}
              placeholder="Describe the purpose of this workspace..."
              rows={3}
            />
          </Field>
        </div>
      </Modal>
    </div>
  )
}

function GlobalSearchModal({
  open,
  onClose,
  teamId,
}: {
  open: boolean
  onClose: () => void
  teamId: string | null
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query), 240)
    return () => window.clearTimeout(id)
  }, [query])

  const { data, isFetching } = useQuery<GlobalSearchResults>({
    queryKey: ['global-search', debounced, teamId],
    queryFn: () => workspaceExtrasService.globalSearch(debounced, teamId),
    enabled: open && debounced.trim().length >= 2 && isSupabaseConfigured,
  })

  const totalResults =
    (data?.projects.length ?? 0) + (data?.tasks.length ?? 0) + (data?.teams.length ?? 0)

  const go = (url: string) => {
    onClose()
    navigate(url)
  }

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-nx-muted" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, tasks, or workspaces..."
            className="h-11 w-full rounded-xl border border-nx-border bg-nx-bg-secondary pl-10 pr-4 text-sm text-nx-text placeholder:text-nx-muted focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            aria-label="Global search"
          />
        </div>

        {debounced.trim().length < 2 ? (
          <div className="py-8 text-center text-xs text-nx-muted">
            Type at least 2 characters to search across your accessible projects, tasks, and teams.
          </div>
        ) : isFetching ? (
          <div className="py-8 text-center text-xs text-nx-muted">Searching workspace...</div>
        ) : totalResults === 0 ? (
          <div className="py-8 text-center text-xs text-nx-muted">
            No results found for &ldquo;{debounced}&rdquo;.
          </div>
        ) : (
          <div className="space-y-4">
            {data && data.projects.length > 0 && (
              <SearchGroup title="Projects">
                {data.projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go(`/app/projects/${p.id}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-nx-card"
                  >
                    <span className="flex items-center gap-2.5">
                      <FolderKanban className="h-4 w-4 text-violet-400" />
                      <span className="font-medium text-nx-text">{p.name}</span>
                    </span>
                    <span className="text-xs capitalize text-nx-muted">{p.status.replace('_', ' ')}</span>
                  </button>
                ))}
              </SearchGroup>
            )}
            {data && data.tasks.length > 0 && (
              <SearchGroup title="Tasks">
                {data.tasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => go(`/app/projects/${t.project_id}?tab=board&task=${t.id}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-nx-card"
                  >
                    <span className="flex items-center gap-2.5">
                      <CheckSquare className="h-4 w-4 text-emerald-400" />
                      <span className="font-medium text-nx-text">{t.title}</span>
                    </span>
                    <span className="text-xs capitalize text-nx-muted">{t.status.replace('_', ' ')}</span>
                  </button>
                ))}
              </SearchGroup>
            )}
            {data && data.teams.length > 0 && (
              <SearchGroup title="Workspaces">
                {data.teams.map((tm) => (
                  <button
                    key={tm.id}
                    type="button"
                    onClick={() => go('/app/teams')}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-nx-card"
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className="h-4 w-4 text-sky-400" />
                      <span className="font-medium text-nx-text">{tm.name}</span>
                    </span>
                  </button>
                ))}
              </SearchGroup>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

function SearchGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="px-3 text-[10px] font-semibold tracking-wider text-nx-muted uppercase">
        {title}
      </p>
      {children}
    </div>
  )
}
