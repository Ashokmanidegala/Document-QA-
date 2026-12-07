import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcwIcon } from 'lucide-react'

import { BrandMark } from '@/components/BrandMark'
import { Conversation } from '@/components/Conversation'
import { DocumentPanel } from '@/components/DocumentPanel'
import { SessionsPanel } from '@/components/SessionsPanel'
import { ThemeToggle } from '@/components/ThemeToggle'
import { UploadMenu } from '@/components/UploadMenu'
import { Button } from '@/components/ui/button'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useMediaQuery } from '@/hooks/use-media-query'
import {
  askQuestion,
  createSession,
  deleteDocument,
  deleteSession,
  listSessions,
  renameSession,
  uploadDocument,
} from '@/lib/api'

const STORAGE_KEY = 'margin.conversations.v1'
const LAYOUT_KEY = 'margin.layout.v1'
const MAX_BYTES = 20 * 1024 * 1024

let counter = 0
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`

const documentTitle = (filename) => filename.replace(/\.[^.]+$/, '')
const isDefaultTitle = (title) => title === 'New session' || title === 'Untitled'

function loadConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function loadLayout() {
  try {
    const value = JSON.parse(localStorage.getItem(LAYOUT_KEY))
    if (
      value &&
      typeof value.sessions === 'number' &&
      typeof value.documents === 'number' &&
      typeof value.chat === 'number'
    ) {
      return value
    }
  } catch {
    // Fall back to the defaults below.
  }
  return null
}

export default function App() {
  const [sessions, setSessions] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [conversations, setConversations] = useState(loadConversations)
  const [uploads, setUploads] = useState([])
  const [askingSessionId, setAskingSessionId] = useState(null)
  const [error, setError] = useState(null)
  const [layout, setLayout] = useState(loadLayout)
  const initialLayout = useRef(layout).current
  const isDesktop = useMediaQuery('(min-width: 768px)')

  useEffect(() => {
    if (!layout) return
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
    } catch {
      // Panel sizes still work for this view.
    }
  }, [layout])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        let items = await listSessions()
        if (items.length === 0) items = [await createSession()]
        if (!active) return
        setSessions(items)
        setActiveId(items[0].id)
      } catch (cause) {
        if (active) setError(`Could not load sessions: ${cause.message}`)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
    } catch {
      // Storage may be unavailable; conversations still work for this tab.
    }
  }, [conversations])

  const setMessagesFor = useCallback((sessionId, updater) => {
    setConversations((current) => ({
      ...current,
      [sessionId]: updater(current[sessionId] || []),
    }))
  }, [])

  async function handleNewSession() {
    try {
      const session = await createSession()
      setSessions((current) => [session, ...current])
      setActiveId(session.id)
      setError(null)
    } catch (cause) {
      setError(`Could not create session: ${cause.message}`)
    }
  }

  async function handleRename(id, title) {
    try {
      const updated = await renameSession(id, title)
      setSessions((current) =>
        current.map((session) => (session.id === id ? updated : session))
      )
    } catch (cause) {
      setError(`Could not rename session: ${cause.message}`)
    }
  }

  async function handleDeleteSession(id) {
    try {
      await deleteSession(id)
      const remaining = sessions.filter((session) => session.id !== id)
      setSessions(remaining)
      setConversations((current) => {
        const next = { ...current }
        delete next[id]
        return next
      })
      setUploads((current) => current.filter((upload) => upload.sessionId !== id))
      if (activeId === id) {
        if (remaining.length === 0) {
          const session = await createSession()
          setSessions([session])
          setActiveId(session.id)
        } else {
          setActiveId(remaining[0].id)
        }
      }
    } catch (cause) {
      setError(`Could not delete session: ${cause.message}`)
    }
  }

  async function handleUpload(fileList) {
    const sessionId = activeId
    if (!sessionId) {
      setError('Create a session first.')
      return
    }

    let localDocuments = sessions.find((item) => item.id === sessionId)?.documents || []
    let localTitle = sessions.find((item) => item.id === sessionId)?.title || 'Untitled'

    for (const file of Array.from(fileList)) {
      if (!/\.pdf$/i.test(file.name)) {
        setError('Only PDF files are supported.')
        continue
      }
      if (file.size === 0) {
        setError('That file is empty. Choose a different PDF.')
        continue
      }
      if (file.size > MAX_BYTES) {
        setError('PDF must be smaller than 20 MB.')
        continue
      }
      setError(null)

      const uploadId = uid('upload')
      setUploads((current) => [
        {
          id: uploadId,
          sessionId,
          name: file.name,
          status: 'uploading',
          progress: 0,
        },
        ...current,
      ].slice(0, 8))

      try {
        const saved = await uploadDocument(sessionId, file, (status) =>
          setUploads((current) =>
            current.map((upload) =>
              upload.id === uploadId ? { ...upload, ...status } : upload
            )
          )
        )

        localDocuments = [...localDocuments, saved]
        let nextTitle = localTitle
        if (isDefaultTitle(localTitle)) {
          nextTitle = documentTitle(localDocuments[0].name)
          try {
            await renameSession(sessionId, nextTitle)
            localTitle = nextTitle
          } catch {
            nextTitle = localTitle
            setError('Could not rename the session from the document name.')
          }
        }

        setSessions((current) =>
          current.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  title: nextTitle,
                  documents: localDocuments,
                  updatedAt: new Date().toISOString(),
                }
              : session
          )
        )
        setUploads((current) =>
          current.map((upload) =>
            upload.id === uploadId ? { ...upload, status: 'ready' } : upload
          )
        )
      } catch (cause) {
        setUploads((current) =>
          current.map((upload) =>
            upload.id === uploadId
              ? { ...upload, status: 'error', error: cause.message }
              : upload
          )
        )
        setError(`Upload failed: ${cause.message}`)
      }
    }
  }

  async function handleRemoveDocument(documentId) {
    const sessionId = activeId
    if (!sessionId) return
    try {
      await deleteDocument(sessionId, documentId)
      setSessions((current) =>
        current.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                documents: session.documents.filter(
                  (document) => document.id !== documentId
                ),
              }
            : session
        )
      )
    } catch (cause) {
      setError(`Could not remove document: ${cause.message}`)
    }
  }

  async function handleAsk(question) {
    const sessionId = activeId
    if (!sessionId) return

    setError(null)
    setMessagesFor(sessionId, (list) => [
      ...list,
      { id: uid('question'), role: 'user', text: question },
    ])
    setAskingSessionId(sessionId)

    try {
      const result = await askQuestion(sessionId, question)
      setMessagesFor(sessionId, (list) => [
        ...list,
        {
          id: uid('answer'),
          role: 'assistant',
          answer: result.answer,
          sources: result.sources,
        },
      ])
    } catch (cause) {
      setError(`Could not answer that question: ${cause.message}`)
    } finally {
      setAskingSessionId(null)
    }
  }

  const activeSession = sessions.find((session) => session.id === activeId)
  const documents = activeSession?.documents || []
  const messages = conversations[activeId] || []
  const readyCount = documents.filter(
    (document) => document.status === 'ready'
  ).length

  const sessionsNode = (
    <SessionsPanel
      sessions={sessions}
      activeId={activeId}
      busySessionId={askingSessionId}
      onSelect={setActiveId}
      onNew={handleNewSession}
      onRename={handleRename}
      onDelete={handleDeleteSession}
    />
  )
  const documentsNode = (
    <DocumentPanel documents={documents} onRemove={handleRemoveDocument} />
  )
  const conversationNode = (
    <Conversation
      messages={messages}
      isAsking={askingSessionId === activeId}
      error={error}
      readyCount={readyCount}
      onAsk={handleAsk}
      onClear={() => setMessagesFor(activeId, () => [])}
    />
  )
  // Stable across renders: changing defaultSize mid-drag reinitialises the
  // panels and makes the handle feel stuck.
  const sizes = [
    `${initialLayout?.sessions ?? 23}%`,
    `${initialLayout?.documents ?? 24}%`,
    `${initialLayout?.chat ?? 53}%`,
  ]

  return (
    <TooltipProvider>
      <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-background">
        <header className="app-header flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <BrandMark className="size-6 text-white" />
          <div className="flex flex-col leading-tight">
            <span className="font-heading text-sm font-semibold tracking-tight text-white">
              Margin
            </span>
            <span className="type-label text-white/60">
              Document Q&amp;A
            </span>
          </div>
          {activeSession && !isDefaultTitle(activeSession.title) ? (
            <>
              <Separator orientation="vertical" className="mx-1 h-5" />
              <span className="min-w-0 max-w-52 truncate text-sm text-white/60">
                {activeSession.title}
              </span>
            </>
          ) : null}

          <div className="ml-auto flex items-center gap-2.5">
            <UploadMenu
              uploads={uploads}
              onUpload={handleUpload}
              disabled={!activeId}
            />
            <ThemeToggle />
            <Separator orientation="vertical" className="h-4" />
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Clear conversation"
                    className="text-white"
                    onClick={() => setMessagesFor(activeId, () => [])}
                    disabled={!activeId || askingSessionId === activeId || messages.length === 0}
                  />
                }
              >
                <RotateCcwIcon />
              </TooltipTrigger>
              <TooltipContent>Clear conversation</TooltipContent>
            </Tooltip>
          </div>
        </header>

        {isDesktop ? (
          <ResizablePanelGroup
            orientation="horizontal"
            className="min-h-0 flex-1"
            defaultLayout={initialLayout ?? undefined}
            onLayoutChanged={setLayout}
          >
            <ResizablePanel
              id="sessions"
              defaultSize={sizes[0]}
              minSize="15%"
              maxSize="35%"
            >
              {sessionsNode}
            </ResizablePanel>
            <ResizableHandle
              withHandle
              className="cursor-col-resize after:w-3 hover:bg-sage"
            />
            <ResizablePanel
              id="documents"
              defaultSize={sizes[1]}
              minSize="16%"
              maxSize="38%"
            >
              {documentsNode}
            </ResizablePanel>
            <ResizableHandle
              withHandle
              className="cursor-col-resize after:w-3 hover:bg-sage"
            />
            <ResizablePanel id="chat" defaultSize={sizes[2]} minSize="35%">
              {conversationNode}
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <div className="max-h-56 shrink-0">{sessionsNode}</div>
            <div className="max-h-80 shrink-0 border-t">{documentsNode}</div>
            <div className="min-h-[65svh] border-t">{conversationNode}</div>
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}
