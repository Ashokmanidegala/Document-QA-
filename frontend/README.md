# Margin — Document Q&A frontend

React + Vite + shadcn/ui (Base UI primitives, Tailwind v4). Users work in
sessions: each session owns its own indexed PDFs and its own conversation, and
sessions are listed in the rail on the left of the interface.

Use **Upload** in the top-right corner to add PDFs to the active session. The
dropzone opens in place and shows each file's progress directly beneath it. A
session still named "Untitled" takes its title from the first PDF's filename.

The conversation is a deep-green panel against the lighter session and document
rails. The header toggle switches between light and dark themes and remembers
the choice in `localStorage` (`margin.theme`).

On desktop, drag the two handles between the three panels to resize them; sizes
are saved in `localStorage` (`margin.layout.v1`). On narrow screens the panels
stack vertically and the handles are hidden.

## Run

```bash
npm.cmd install
npm.cmd run dev
```

Open **http://localhost:5173**. The backend CORS policy allows that exact
origin; using `127.0.0.1` instead of `localhost` will be blocked.

`VITE_API_URL` lives in `.env.local` and defaults to `http://localhost:8000`.

## Backend contract

The FastAPI service in `../backend` exposes session-scoped endpoints:

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| `GET` | `/sessions` | — | session objects with their document lists |
| `POST` | `/sessions` | — | new session |
| `PATCH` | `/sessions/{id}` | `{ title }` | renamed session |
| `DELETE` | `/sessions/{id}` | — | removal |
| `POST` | `/sessions/{id}/upload` | multipart `file` (PDF, ≤ 20 MB) | `{ document }` |
| `DELETE` | `/sessions/{id}/documents/{docId}` | — | removal |
| `POST` | `/sessions/{id}/chat` | `{ question }` | `{ answer, sources: [{ filename, page }] }` |

Legacy `/upload` and `/chat` still work against an implicit default session.

A session object looks like:

```json
{
  "id": "dc26f91407e6",
  "title": "Skin disease docs",
  "createdAt": "…",
  "updatedAt": "…",
  "documents": [
    { "id": "85e089b00523", "filename": "paper.pdf", "size": 884, "chunks": 1 }
  ]
}
```

Sessions and their vector indexes are held in backend memory; they do not
survive a backend restart. Conversations are stored per session in the
browser's `localStorage` and survive page reloads.

`answer` is plain prose. Citation markers in `[[s1]]`, `[[1]]`, `[Source 1]`,
or `[1]` form become hoverable page chips; unmatched markers stay visible.
Sources always appear under the collapsible "Used N pages" line.

## Verification

```bash
npm.cmd run build
npm.cmd run lint
```
