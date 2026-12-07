import { useState } from 'react'
import {
  CircleAlertIcon,
  CircleCheckIcon,
  FileUpIcon,
  UploadIcon,
} from 'lucide-react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'

function StatusIcon({ status }) {
  if (status === 'ready') {
    return <CircleCheckIcon className="mt-0.5 size-4 text-success" />
  }
  if (status === 'error') {
    return <CircleAlertIcon className="mt-0.5 size-4 text-destructive" />
  }
  return <Spinner className="mt-0.5 size-4" />
}

function statusLabel(upload) {
  if (upload.status === 'uploading') return `Uploading ${upload.progress}%`
  if (upload.status === 'processing') return 'Indexing…'
  if (upload.status === 'ready') return 'Indexed · ready to search'
  return upload.error || 'Upload failed'
}

export function UploadMenu({ uploads, onUpload, disabled }) {
  const [open, setOpen] = useState(false)
  const [dragging, setDragging] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            className="gap-1.5"
          />
        }
      >
        <UploadIcon data-icon="inline-start" />
        Upload
      </PopoverTrigger>

      <PopoverContent align="end" side="bottom" className="w-80">
        <label
          htmlFor="upload-menu-input"
          onDragEnter={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={(event) => {
            event.preventDefault()
            setDragging(false)
          }}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            onUpload(event.dataTransfer.files)
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors',
            dragging
              ? 'border-cite bg-cite-soft'
              : 'border-border bg-muted/30 hover:border-foreground/25 hover:bg-muted/60'
          )}
        >
          <input
            id="upload-menu-input"
            type="file"
            multiple
            accept=".pdf"
            className="sr-only"
            onChange={(event) => {
              onUpload(event.target.files)
              event.target.value = ''
            }}
          />
          <FileUpIcon className="size-5 text-muted-foreground" aria-hidden="true" />
          <span className="text-sm font-medium">Drop PDFs here</span>
          <span className="text-xs text-muted-foreground">
            or click to browse · max 20 MB each
          </span>
        </label>

        {uploads.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-3 border-t pt-3">
            {uploads.map((upload) => (
              <li key={upload.id} className="flex items-start gap-2.5">
                <StatusIcon status={upload.status} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={upload.name}>
                    {upload.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {statusLabel(upload)}
                  </p>
                  {upload.status === 'uploading' ? (
                    <Progress
                      value={upload.progress}
                      className="mt-2"
                      aria-label={`Upload progress for ${upload.name}`}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
