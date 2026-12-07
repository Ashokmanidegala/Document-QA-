import { CircleCheckIcon, FileTextIcon, Trash2Icon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

function formatBytes(bytes) {
  if (!bytes) return ''
  return `${new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 1,
  }).format(bytes / 1024 / 1024)} MB`
}

function DocumentRow({ document, onRemove }) {
  const detail =
    document.chunks != null
      ? `${document.chunks} chunks indexed`
      : formatBytes(document.size)

  return (
    <li className="flex items-start gap-2.5 px-4 py-3">
      <FileTextIcon
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={document.name}>
          {document.name}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge
            variant="outline"
            className="gap-1.5 border-transparent px-1.5 text-success"
          >
            <CircleCheckIcon />
            Ready
          </Badge>
          {detail ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {detail}
            </span>
          ) : null}
        </div>
      </div>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Remove ${document.name}`}
              onClick={() => onRemove(document.id)}
            />
          }
        >
          <Trash2Icon />
        </TooltipTrigger>
        <TooltipContent>Remove document</TooltipContent>
      </Tooltip>
    </li>
  )
}

export function DocumentPanel({ documents, onRemove }) {
  return (
    <aside className="flex h-full w-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <h2 className="type-label text-muted-foreground">Documents</h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {documents.length} indexed
        </span>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {documents.length === 0 ? (
          <p className="px-4 py-6 text-sm leading-relaxed text-muted-foreground">
            No documents in this session yet.
          </p>
        ) : (
          <ul className="divide-y">
            {documents.map((document) => (
              <DocumentRow
                key={document.id}
                document={document}
                onRemove={onRemove}
              />
            ))}
          </ul>
        )}
      </ScrollArea>
    </aside>
  )
}
