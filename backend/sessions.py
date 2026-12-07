import uuid
from datetime import datetime, timezone

from vector_store import VectorStore


def now():
    return datetime.now(timezone.utc).isoformat()


class Session:
    """One workspace: a set of PDFs and their own vector index."""

    def __init__(self, title=None):
        self.id = uuid.uuid4().hex[:12]
        self.title = title or "Untitled"
        self.created_at = now()
        self.updated_at = self.created_at
        self.documents = []
        self.store = VectorStore()

    def info(self):
        return {
            "id": self.id,
            "title": self.title,
            "createdAt": self.created_at,
            "updatedAt": self.updated_at,
            "documents": [
                {
                    "id": document["id"],
                    "filename": document["filename"],
                    "size": document["size"],
                    "chunks": len(document["chunks"]),
                }
                for document in self.documents
            ],
        }

    def add_document(self, filename, chunks, size):
        document = {
            "id": uuid.uuid4().hex[:12],
            "filename": filename,
            "size": size,
            "chunks": chunks,
        }
        self.store.add_documents(chunks)
        self.documents.append(document)
        self.updated_at = now()
        return document

    def remove_document(self, document_id):
        remaining = [
            document
            for document in self.documents
            if document["id"] != document_id
        ]
        if len(remaining) == len(self.documents):
            return None

        self.documents = remaining
        # Rebuild the index from the documents that remain.
        self.store = VectorStore()
        for document in remaining:
            self.store.add_documents(document["chunks"])
        self.updated_at = now()
        return True


class SessionRegistry:
    """In-memory session store. Sessions do not survive a backend restart."""

    def __init__(self):
        self.sessions = {}

    def create(self, title=None):
        session = Session(title)
        self.sessions[session.id] = session
        return session

    def get(self, session_id):
        return self.sessions.get(session_id)

    def list(self):
        return [
            session.info()
            for session in sorted(
                self.sessions.values(),
                key=lambda item: item.updated_at,
                reverse=True,
            )
        ]

    def delete(self, session_id):
        return self.sessions.pop(session_id, None)


registry = SessionRegistry()
