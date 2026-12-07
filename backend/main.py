import os
import tempfile

from dotenv import load_dotenv

load_dotenv()

import boto3
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from document_processor import process_document
from rag_pipeline import answer_question
from sessions import registry, now


S3_BUCKET = os.getenv("S3_BUCKET")

s3_client = boto3.client(
    "s3",
    region_name=os.getenv("AWS_REGION"),
)


app = FastAPI(
    title="AI Document Q&A API",
    description="RAG-based document question answering with sessions",
    version="2.0.0",
)


allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


class ChatRequest(BaseModel):
    question: str


class RenameRequest(BaseModel):
    title: str


def get_session(session_id):
    session = registry.get(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def default_session():
    session = next(iter(registry.sessions.values()), None)
    if session is None:
        session = registry.create()
    return session


def validate_pdf(file, content):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty")
    if len(content) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="PDF must be smaller than 20 MB")


async def extract_chunks(file):
    content = await file.read()
    validate_pdf(file, content)

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=".pdf",
        ) as temp_file:
            temp_file.write(content)
            temp_path = temp_file.name

        if S3_BUCKET:
            s3_client.upload_file(
                temp_path,
                S3_BUCKET,
                file.filename,
            )

        chunks = process_document(temp_path, file.filename)
        if not chunks:
            raise HTTPException(
                status_code=400,
                detail="No readable text found in PDF",
            )
        return chunks, len(content)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@app.get("/")
def home():
    return {"message": "AI Document Q&A API is running"}


# --- Sessions -------------------------------------------------------------


@app.get("/sessions")
def list_sessions():
    return registry.list()


@app.post("/sessions")
def create_session():
    return registry.create().info()


@app.patch("/sessions/{session_id}")
def rename_session(session_id: str, request: RenameRequest):
    session = get_session(session_id)
    title = request.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title cannot be empty")
    session.title = title
    session.updated_at = now()
    return session.info()


@app.delete("/sessions/{session_id}")
def delete_session(session_id: str):
    if registry.delete(session_id) is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"message": "Session deleted"}


@app.post("/sessions/{session_id}/upload")
async def upload_to_session(session_id: str, file: UploadFile = File(...)):
    session = get_session(session_id)
    chunks, size = await extract_chunks(file)
    document = session.add_document(file.filename, chunks, size)
    return {
        "message": "Document processed successfully",
        "document": {
            "id": document["id"],
            "filename": document["filename"],
            "size": document["size"],
            "chunks": len(document["chunks"]),
        },
    }


@app.delete("/sessions/{session_id}/documents/{document_id}")
def delete_document(session_id: str, document_id: str):
    session = get_session(session_id)
    if not session.remove_document(document_id):
        raise HTTPException(status_code=404, detail="Document not found")
    return {"message": "Document removed"}


@app.post("/sessions/{session_id}/chat")
def chat_in_session(session_id: str, request: ChatRequest):
    session = get_session(session_id)
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    try:
        return answer_question(request.question, session.store)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# --- Legacy single-document endpoints -------------------------------------


@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    chunks, size = await extract_chunks(file)
    document = default_session().add_document(file.filename, chunks, size)
    return {
        "message": "Document processed successfully",
        "filename": file.filename,
        "chunks": len(document["chunks"]),
    }


@app.post("/chat")
def chat(request: ChatRequest):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    try:
        return answer_question(request.question, default_session().store)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
