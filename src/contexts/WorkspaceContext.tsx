// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { teamService } from '@/services/teamService'
import { useAuth } from '@/contexts/AuthContext'
import type { TeamRole, TeamWithRole } from '@/types/database'

const ACTIVE_WORKSPACE_KEY = 'nexus-active-workspace-id'

interface WorkspaceContextValue {
  teams: TeamWithRole[]
  activeTeam: TeamWithRole | null
  activeTeamId: string | null
  activeRole: TeamRole | null
  isAdminOrOwner: boolean
  isOwner: boolean
  isLoading: boolean
  isError: boolean
  error: unknown
  selectTeam: (teamId: string) => void
  refreshTeams: () => Promise<void>
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, isConfigured } = useAuth()
  const queryClient = useQueryClient()
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_WORKSPACE_KEY)
    } catch {
      return null
    }
  })

  const teamsQuery = useQuery({
    queryKey: ['teams', user?.id],
    queryFn: () => teamService.listUserTeams(user!.id),
    enabled: Boolean(user && isConfigured),
    staleTime: 60_000,
  })

  const teams = useMemo(() => teamsQuery.data ?? [], [teamsQuery.data])

  const activeTeam = useMemo(() => {
    if (teams.length === 0) return null
    if (selectedTeamId) {
      const match = teams.find((t) => t.id === selectedTeamId)
      if (match) return match
    }
    return teams[0]
  }, [teams, selectedTeamId])

  useEffect(() => {
    if (activeTeam?.id) {
      try {
        localStorage.setItem(ACTIVE_WORKSPACE_KEY, activeTeam.id)
      } catch {
        // ignore
      }
    }
  }, [activeTeam?.id])

  const selectTeam = useCallback((teamId: string) => {
    setSelectedTeamId(teamId)
    try {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, teamId)
    } catch {
      // ignore
    }
  }, [])

  const refreshTeams = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['teams', user?.id] })
  }, [queryClient, user?.id])

  const activeRole = activeTeam?.role ?? null
  const isOwner = activeRole === 'owner'
  const isAdminOrOwner = activeRole === 'owner' || activeRole === 'admin'

  return (
    <WorkspaceContext.Provider
      value={{
        teams,
        activeTeam,
        activeTeamId: activeTeam?.id ?? null,
        activeRole,
        isAdminOrOwner,
        isOwner,
        isLoading: teamsQuery.isLoading,
        isError: teamsQuery.isError,
        error: teamsQuery.error,
        selectTeam,
        refreshTeams,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider')
  return ctx
}
