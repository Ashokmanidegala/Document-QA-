// Client for the FastAPI service in ../backend.
// Each session owns its own index and set of PDFs.

const API_URL =
  import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  const isForm = options.body instanceof FormData
  const cleanBase = API_URL.replace(/\/$/, '')
  const response = await fetch(`${cleanBase}${path}`, {
    ...options,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  })

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const body = await response.json()
      message = body.detail || body.message || message
    } catch {
      // Keep the status-based message.
    }
    throw new Error(message)
  }

  return response.status === 204 ? null : response.json()
}

function normalizeDocument(document) {
  return {
    id: document.id,
    name: document.filename,
    size: document.size ?? 0,
    status: 'ready',
    progress: 100,
    pages: null,
    chunks: document.chunks ?? null,
  }
}

function normalizeSession(session) {
  return {
    id: session.id,
    title: session.title,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    documents: (session.documents || []).map(normalizeDocument),
  }
}

function normalizeSources(sources = []) {
  return sources
    .map((source, index) => ({
      id: source.id || `s${index + 1}`,
      documentId: source.documentId ?? source.document_id ?? null,
      documentName: source.filename || source.documentName || 'Document',
      page: source.page ?? null,
      excerpt: source.excerpt || source.text || null,
      totalPages: source.totalPages ?? null,
    }))
    .filter(
      (source, index, all) =>
        all.findIndex(
          (other) =>
            other.documentName === source.documentName &&
            other.page === source.page
        ) === index
    )
}

export function listSessions() {
  return request('/sessions').then((items) => items.map(normalizeSession))
}

export function createSession() {
  return request('/sessions', { method: 'POST' }).then(normalizeSession)
}

export function renameSession(id, title) {
  return request(`/sessions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  }).then(normalizeSession)
}

export function deleteSession(id) {
  return request(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function uploadDocument(sessionId, file, onStatus) {
  let activeSessionId = sessionId
  let activeFile = file
  let activeOnStatus = onStatus

  if (sessionId instanceof File || (sessionId && typeof sessionId === 'object' && !file)) {
    activeFile = sessionId
    activeSessionId = null
    activeOnStatus = file
  }

  if (!activeFile) {
    alert("Please select a PDF")
    return
  }

  activeOnStatus?.({ status: 'uploading', progress: 25 })
  activeOnStatus?.({ status: 'processing', progress: 100 })

  const formData = new FormData()
  formData.append("file", activeFile)

  const cleanBase = API_URL.replace(/\/$/, '')
  const path = activeSessionId
    ? `/sessions/${encodeURIComponent(activeSessionId)}/upload`
    : '/upload'

  const response = await fetch(`${cleanBase}${path}`, {
    method: "POST",
    body: formData,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.detail || "Upload failed")
  }

  console.log(data)

  return data.document ? normalizeDocument(data.document) : data
}

export function deleteDocument(sessionId, documentId) {
  return request(
    `/sessions/${encodeURIComponent(sessionId)}/documents/${encodeURIComponent(documentId)}`,
    { method: 'DELETE' }
  )
}

export async function askQuestion(sessionId, question) {
  let activeSessionId = sessionId
  let activeQuestion = question

  if (question === undefined) {
    activeQuestion = sessionId
    activeSessionId = null
  }

  const cleanBase = API_URL.replace(/\/$/, '')
  const path = activeSessionId
    ? `/sessions/${encodeURIComponent(activeSessionId)}/chat`
    : '/chat'

  const response = await fetch(`${cleanBase}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: activeQuestion,
    }),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.detail || "Request failed")
  }

  console.log(data.answer)

  return {
    answer: data?.answer || '',
    sources: normalizeSources(data?.sources),
  }
}
