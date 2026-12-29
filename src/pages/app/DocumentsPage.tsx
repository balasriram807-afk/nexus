// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useMemo, useState, type ChangeEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Card } from '@/components/ui/Display'
import { Field, Select } from '@/components/ui/FormFields'
import { EmptyState, ErrorState, PageTransition, Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { projectService } from '@/services/projectService'
import { workspaceExtrasService } from '@/services/workspaceExtrasService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { formatFileSize, formatRelativeDate } from '@/lib/utils'
import type { ProjectDocument } from '@/types/database'

function getFileIcon(mime: string, name: string) {
  if (mime.startsWith('image/')) return FileImage
  if (mime.includes('spreadsheet') || name.endsWith('.csv') || name.endsWith('.xlsx')) {
    return FileSpreadsheet
  }
  if (mime.includes('zip') || name.endsWith('.zip')) return FileArchive
  return FileText
}

export function DocumentsPage() {
  const { user } = useAuth()
  const { activeTeamId, isAdminOrOwner } = useWorkspace()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadProjectId, setUploadProjectId] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [deletingDoc, setDeletingDoc] = useState<ProjectDocument | null>(null)
  const [deleting, setDeleting] = useState(false)

  const projectsQuery = useQuery({
    queryKey: ['projects', activeTeamId, user?.id],
    queryFn: () => projectService.listProjects(activeTeamId!, user?.id),
    enabled: Boolean(activeTeamId),
  })

  const docsQuery = useQuery({
    queryKey: ['documents', activeTeamId],
    queryFn: () => workspaceExtrasService.listDocuments(activeTeamId!),
    enabled: Boolean(activeTeamId),
  })

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const activeUploadProjectId = uploadProjectId || projects[0]?.id || ''
  const isUploadOpen = uploadOpen || (searchParams.get('upload') === '1' && projects.length > 0)

  const closeUploadModal = () => {
    setUploadOpen(false)
    if (searchParams.get('upload') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('upload')
      setSearchParams(next, { replace: true })
    }
  }

  const filtered = useMemo(() => {
    let list = docsQuery.data ?? []
    if (projectFilter !== 'all') list = list.filter((d) => d.project_id === projectFilter)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(
        (d) => d.name.toLowerCase().includes(q) || (d.project?.name ?? '').toLowerCase().includes(q)
      )
    }
    return list
  }, [docsQuery.data, projectFilter, search])

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user || !activeTeamId || !activeUploadProjectId) return
    setUploading(true)
    setProgress(10)
    try {
      await workspaceExtrasService.uploadDocument({
        teamId: activeTeamId,
        projectId: activeUploadProjectId,
        userId: user.id,
        file,
        onProgress: setProgress,
      })
      void queryClient.invalidateQueries({ queryKey: ['documents', activeTeamId] })
      toast.success('Document uploaded', file.name)
      closeUploadModal()
    } catch (err) {
      toast.error('Upload failed', getFriendlyErrorMessage(err))
    } finally {
      setUploading(false)
      setProgress(0)
      e.target.value = ''
    }
  }

  const handleDelete = async () => {
    if (!deletingDoc || !user) return
    setDeleting(true)
    try {
      await workspaceExtrasService.deleteDocument(deletingDoc, user.id)
      setDeletingDoc(null)
      void queryClient.invalidateQueries({ queryKey: ['documents', activeTeamId] })
      toast.success('Document deleted')
    } catch (err) {
      toast.error('Delete failed', getFriendlyErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">Documents</h1>
          <p className="mt-1 text-sm text-nx-muted">
            Secure, team-scoped project files stored in Supabase Storage.
          </p>
        </div>
        <Button
          leftIcon={<Upload className="h-4 w-4" />}
          onClick={() => {
            if (projects.length === 0) {
              toast.info('Create a project first', 'Files are organized inside projects.')
              return
            }
            setUploadOpen(true)
          }}
        >
          Upload File
        </Button>
      </div>

      {/* Filters */}
      <div className="nx-card flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-nx-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="h-9 w-full rounded-xl border border-nx-border bg-nx-bg-secondary pl-9 pr-3 text-sm text-nx-text placeholder:text-nx-muted focus:border-violet-500 focus:outline-none"
          />
        </div>
        <Select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="h-9 w-48 text-xs"
          aria-label="Filter by project"
        >
          <option value="all">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>

      {docsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : docsQuery.isError ? (
        <ErrorState
          description={getFriendlyErrorMessage(docsQuery.error)}
          onRetry={() => void docsQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No documents found"
          description="Upload PDFs, images, spreadsheets, docs, or archives up to 25 MB."
          action={
            projects.length > 0 ? (
              <Button size="sm" leftIcon={<Upload className="h-3.5 w-3.5" />} onClick={() => setUploadOpen(true)}>
                Upload File
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-nx-border bg-nx-bg-secondary/70 text-[11px] font-semibold tracking-wider text-nx-muted uppercase">
              <tr>
                <th className="px-5 py-3">File</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Uploaded</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nx-border">
              {filtered.map((doc) => {
                const Icon = getFileIcon(doc.mime_type, doc.name)
                return (
                  <tr key={doc.id} className="hover:bg-nx-elevated/35">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-400">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-nx-text">{doc.name}</p>
                          <p className="text-[11px] text-nx-muted">
                            {doc.uploader?.full_name || 'Member'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-nx-muted">
                      {doc.project?.name || 'Project'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-nx-muted tabular-nums">
                      {formatFileSize(doc.size_bytes)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-nx-muted">
                      {formatRelativeDate(doc.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Download ${doc.name}`}
                          onClick={() =>
                            workspaceExtrasService
                              .downloadDocument(doc)
                              .catch((err) =>
                                toast.error('Download failed', getFriendlyErrorMessage(err))
                              )
                          }
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {(isAdminOrOwner || doc.uploaded_by === user?.id) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-rose-400 hover:bg-rose-500/10"
                            aria-label={`Delete ${doc.name}`}
                            onClick={() => setDeletingDoc(doc)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={isUploadOpen}
        onClose={() => !uploading && closeUploadModal()}
        title="Upload project file"
        description="Files are encrypted in transit and protected by Supabase Storage team policies."
      >
        <div className="space-y-4">
          <Field label="Target project" htmlFor="up-project" required>
            <Select
              id="up-project"
              value={activeUploadProjectId}
              onChange={(e) => setUploadProjectId(e.target.value)}
              disabled={uploading}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-nx-border bg-nx-bg-secondary/60 px-6 py-10 text-center transition-colors hover:border-violet-500/50">
            <Upload className="mb-3 h-7 w-7 text-violet-400" />
            <p className="text-sm font-medium text-nx-text">
              {uploading ? `Uploading... ${progress}%` : 'Choose a file to upload'}
            </p>
            <p className="mt-1 text-xs text-nx-muted">
              PDF, docs, spreadsheets, images, markdown, or ZIP (max 25 MB)
            </p>
            <input
              type="file"
              className="sr-only"
              disabled={uploading || !activeUploadProjectId}
              onChange={handleFileChange}
            />
          </label>

          {uploading && (
            <div className="h-1.5 overflow-hidden rounded-full bg-nx-elevated">
              <div
                className="h-full rounded-full bg-violet-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingDoc)}
        onClose={() => setDeletingDoc(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete document?"
        description={`"${deletingDoc?.name}" will be permanently removed from Supabase Storage.`}
        confirmLabel="Delete file"
      />
    </PageTransition>
  )
}
