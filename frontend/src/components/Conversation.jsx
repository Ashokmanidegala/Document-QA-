import { useRef, useState } from 'react'
import { ArrowUpIcon, BookOpenTextIcon, FileTextIcon } from 'lucide-react'
import { cn } from 'cn'

import { InlineCitation } from '@/components/InlineCitation'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group'
import { Message, MessageAvatar, MessageContent, MessageHeader } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'

const SUGGESTIONS = [
  'Summarize the key findings',
  'What are the review steps?',
  'Which pages mention deadlines?',
]

// The backend returns plain prose today, but accept several marker spellings
// so a future citations-enabled response renders without losing text.
const CITATION_TOKEN = /(\[\[s?\d+\]\]|\[Source\s*\d+\]|\[\d+\])/gi

function tokenNumber(token) {
  const match =
    token.match(/^\[\[s?(\d+)\]\]$/i) ||
    token.match(/^\[Source\s*(\d+)\]$/i) ||
    token.match(/^\[(\d+)\]$/)
  return match ? Number(match[1]) : null
}

function AnswerText({ answer, sources = [] }) {
  const text = (answer || '').replace(/\s+([.,;:!?])/g, '$1')
  const parts = text.split(CITATION_TOKEN)

  return parts.map((part, index) => {
    const number = tokenNumber(part)
    if (number == null) return <span key={index}>{part}</span>

    const source =
      sources.find((item) => item.id === `s${number}`) || sources[number - 1]
    // Never silently drop a marker: an unmatched one stays visible as text.
    if (!source) {
      return (
        <span key={index} className="text-muted-foreground">
          {part}
        </span>
      )
    }
    return <InlineCitation key={index} source={source} />
  })
}

function SourcesTrace({ sources }) {
  if (!sources?.length) return null

  return (
    <Trace className="mt-1">
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <BookOpenTextIcon />
            </TraceIcon>
            <TraceTitle>
              Used {sources.length} {sources.length === 1 ? 'page' : 'pages'}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {sources.map((source) => (
              <TraceLine key={source.id}>
                <TraceIcon>
                  <FileTextIcon />
                </TraceIcon>
                <TraceTitle className="font-medium text-foreground">
                  {source.documentName}
                </TraceTitle>
                {source.page != null ? (
                  <TraceDescription className="tabular-nums">
                    p.{source.page}
                  </TraceDescription>
                ) : null}
                {source.excerpt ? (
                  <TraceDescription className="min-w-0 flex-1 truncate">
                    {source.excerpt}
                  </TraceDescription>
                ) : null}
              </TraceLine>
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

function MessageRow({ message }) {
  const isUser = message.role === 'user'

  return (
    <MessageScrollerItem messageId={message.id} scrollAnchor={isUser}>
      <Message align={isUser ? 'end' : 'start'}>
        <MessageAvatar>
          <Avatar>
            <AvatarFallback>{isUser ? 'YOU' : 'M'}</AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          {!isUser ? (
            <MessageHeader className="text-xs text-muted-foreground">
              Margin
            </MessageHeader>
          ) : null}
          <Bubble variant={isUser ? 'default' : 'ghost'}>
            <BubbleContent
              className={cn(
                'text-sm leading-relaxed whitespace-pre-wrap',
                !isUser && 'max-w-none'
              )}
            >
              {isUser ? (
                message.text
              ) : (
                <AnswerText answer={message.answer} sources={message.sources} />
              )}
            </BubbleContent>
          </Bubble>
          {!isUser ? <SourcesTrace sources={message.sources} /> : null}
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  )
}

function PendingRow() {
  return (
    <MessageScrollerItem messageId="pending">
      <Message>
        <MessageAvatar>
          <Avatar>
            <AvatarFallback>M</AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <Bubble variant="ghost">
            <BubbleContent className="flex w-full max-w-none flex-col gap-2">
              <Skeleton className="h-3 w-[85%]" />
              <Skeleton className="h-3 w-[68%]" />
              <Skeleton className="h-3 w-[74%]" />
              <span className="mt-1 text-xs text-muted-foreground" role="status">
                Reading your document…
              </span>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  )
}

export function Conversation({
  messages,
  isAsking,
  error,
  readyCount,
  onAsk,
  onClear,
}) {
  const [draft, setDraft] = useState('')
  const textareaRef = useRef(null)
  const canSend = draft.trim().length > 0 && !isAsking && readyCount > 0

  function submit(event) {
    event.preventDefault()
    if (!canSend) return
    const question = draft.trim()
    setDraft('')
    onAsk(question)
  }

  function applySuggestion(question) {
    setDraft(question)
    textareaRef.current?.focus()
  }

  return (
    <main className="chatboard flex h-full min-h-0 min-w-0 flex-col">
      <div className="chatboard-header flex h-14 shrink-0 items-center justify-between px-5">
        <div className="min-w-0">
          <h1 className="type-heading text-sm font-semibold">Ask your documents</h1>
          <p className="truncate text-xs text-muted-foreground">
            Grounded in the pages of your indexed PDFs
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {messages.length === 0 && !isAsking ? (
          <Empty className="h-full border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenTextIcon />
              </EmptyMedia>
              <EmptyTitle>Answers you can trace</EmptyTitle>
              <EmptyDescription>
                Add a PDF with Upload, then ask a question. Every answer shows
                the pages it came from.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => applySuggestion(suggestion)}
                  className="rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {suggestion}
                </button>
              ))}
            </EmptyContent>
          </Empty>
        ) : (
          <MessageScrollerProvider autoScroll scrollPreviousItemPeek={64}>
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent className="gap-8 px-5 py-6">
                  {messages.map((message) => (
                    <MessageRow key={message.id} message={message} />
                  ))}
                  {isAsking ? <PendingRow /> : null}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </MessageScrollerProvider>
        )}
      </div>

      <div className="composer shrink-0 px-5 pt-3 pb-4">
        {error ? (
          <Alert className="mb-2" variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <form onSubmit={submit}>
          <InputGroup className="p-2">
            <InputGroupTextarea
              ref={textareaRef}
              aria-label="Your question"
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
              placeholder="Ask about your document…"
              className="min-h-12 max-h-32 p-2"
            />
            <InputGroupAddon align="block-end">
              <span className="text-xs text-muted-foreground">
                Press{' '}
                <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-sans text-[0.7rem] text-[#e8f1ee]">
                  Enter
                </kbd>{' '}
                to send · Shift+Enter for a new line
              </span>
              <InputGroupButton
                type="submit"
                variant="default"
                size="icon"
                aria-keyshortcuts="Enter"
                disabled={!canSend}
                className="ml-auto size-9 rounded-full bg-[#a8c5bd] text-[#102622] ring-2 ring-[#a8c5bd]/25 hover:bg-[#c2d8d2] disabled:bg-[#2e544b] disabled:text-[#7c9a93] disabled:ring-0"
              >
                <ArrowUpIcon />
                <span className="sr-only">Send question</span>
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            disabled={isAsking}
            className="mt-2 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
          >
            Clear conversation
          </button>
        ) : null}
      </div>
    </main>
  )
}
