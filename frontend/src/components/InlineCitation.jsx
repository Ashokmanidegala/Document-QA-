import { Button } from '@/components/ui/button'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'

// A citation is a source pointer, so the blue role token is used here and
// nowhere else in the interface.
export function InlineCitation({ source }) {
  if (!source) return null

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={10}
        closeDelay={120}
        render={
          <Button
            variant="secondary"
            size="xs"
            className="h-5 gap-1 rounded-md bg-cite-soft px-1.5 align-baseline font-medium text-cite hover:bg-cite-soft/80"
          />
        }
      >
        <span className="tabular-nums">
          {source.page != null ? `p.${source.page}` : 'source'}
        </span>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="start" className="w-72">
        <p className="type-label text-muted-foreground">
          {source.documentName || 'Document'}
        </p>
        {source.excerpt ? (
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            {source.excerpt}
          </p>
        ) : null}
        {source.page != null ? (
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            Page {source.page}
            {source.totalPages ? ` of ${source.totalPages}` : ''}
          </p>
        ) : null}
      </HoverCardContent>
    </HoverCard>
  )
}
