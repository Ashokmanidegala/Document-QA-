
import fitz


def extract_text_from_pdf(file_path):
    document = fitz.open(file_path)

    pages = []

    for page_number, page in enumerate(document):
        text = page.get_text("text")

        if text.strip():
            pages.append({
                "text": text,
                "page": page_number + 1,
            })

    document.close()

    return pages


def split_text(text, chunk_size=1000, overlap=200):
    chunks = []

    start = 0

    while start < len(text):
        end = start + chunk_size

        chunk = text[start:end]

        if chunk.strip():
            chunks.append(chunk)

        start += chunk_size - overlap

    return chunks


def process_document(file_path, filename):
    pages = extract_text_from_pdf(file_path)

    documents = []

    for page in pages:
        chunks = split_text(page["text"])

        for chunk in chunks:
            documents.append({
                "text": chunk,
                "page": page["page"],
                "filename": filename,
            })

    return documents
