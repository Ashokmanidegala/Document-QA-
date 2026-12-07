import { useRef, useState } from 'react'
import {
  EllipsisIcon,
  MessageSquareTextIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

function relativeLabel(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const sameDay = (a, b) => a.toDateString() === b.toDateString()
  if (sameDay(date, today)) return 'Today'
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  if (sameDay(date, yesterday)) return 'Yesterday'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

function SessionRow({
  session,
  active,
  busy,
  renaming,
  draftTitle,
  onDraftTitle,
  onSelect,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onRequestDelete,
}) {
  const count = session.documents.length
  const meta = `${count} ${count === 1 ? 'document' : 'documents'}`

  return (
    <li
      className={cn(
        'group/session flex items-center gap-0.5 rounded-md px-1.5 py-1',
        active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/70'
      )}
    >
      {renaming ? (
        <Input
          autoFocus
          aria-label="Session name"
          value={draftTitle}
          onChange={(event) => onDraftTitle(event.target.value)}
          onBlur={onCommitRename}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onCommitRename()
            if (event.key === 'Escape') onCancelRename()
          }}
          className="h-7 flex-1 px-2 text-sm"
        />
      ) : (
        <button
          type="button"
          aria-current={active ? 'page' : undefined}
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {busy ? (
            <Spinner className="size-4 shrink-0" />
          ) : (
            <MessageSquareTextIcon
              className="size-4 shrink-0 opacity-70"
              aria-hidden="true"
            />
          )}
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-medium">{session.title}</span>
            <span className="truncate text-xs text-muted-foreground tabular-nums">
              {meta} · {relativeLabel(session.updatedAt)}
            </span>
          </span>
        </button>
      )}

      {!renaming ? (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  aria-label={`Options for ${session.title}`}
                />
              }
            >
              <EllipsisIcon />
            </TooltipTrigger>
            <TooltipContent>Options</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" side="bottom">
            <DropdownMenuItem onClick={onStartRename}>
              <PencilIcon />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onRequestDelete}>
              <Trash2Icon />
              Delete session
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </li>
  )
}

export function SessionsPanel({
  sessions,
  activeId,
  busySessionId,
  onSelect,
  onNew,
  onRename,
  onDelete,
}) {
  const [renamingId, setRenamingId] = useState(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const renameCommitted = useRef(false)

  function commitRename() {
    if (!renamingId || renameCommitted.current) return
    renameCommitted.current = true
    const title = draftTitle.trim()
    if (title) onRename(renamingId, title)
    setRenamingId(null)
  }

  return (
    <aside className="flex h-full w-full min-h-0 flex-col bg-muted/20">
      <div className="flex h-14 shrink-0 items-center justify-between px-3">
        <h2 className="type-label text-muted-foreground">Sessions</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {sessions.length}
        </span>
      </div>

      <div className="shrink-0 px-3 pb-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onNew}
          className="w-full justify-start"
        >
          <PlusIcon />
          New session
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {sessions.length === 0 ? (
          <p className="px-3 py-6 text-sm leading-relaxed text-muted-foreground">
            No sessions yet. Start one to upload documents.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5 px-2 pb-3">
            {sessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                active={session.id === activeId}
                busy={session.id === busySessionId}
                renaming={session.id === renamingId}
                draftTitle={draftTitle}
                onDraftTitle={setDraftTitle}
                onSelect={() => onSelect(session.id)}
                onStartRename={() => {
                  renameCommitted.current = false
                  setDraftTitle(session.title)
                  setRenamingId(session.id)
                }}
                onCommitRename={commitRename}
                onCancelRename={() => {
                  renameCommitted.current = true
                  setRenamingId(null)
                }}
                onRequestDelete={() => setPendingDelete(session)}
              />
            ))}
          </ul>
        )}
      </ScrollArea>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete session?</AlertDialogTitle>
            <AlertDialogDescription>
              “{pendingDelete?.title}” and its indexed documents will be
              removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                onDelete(pendingDelete.id)
                setPendingDelete(null)
              }}
            >
              Delete session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}
