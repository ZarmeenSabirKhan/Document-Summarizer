from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from groq import Groq
from pypdf import PdfReader
from docx import Document
from dotenv import load_dotenv
from typing import List
import json, os, io

load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

client = Groq(api_key=os.environ.get("GROQ_API_KEY"))


def extract_file_content(filename: str, data: bytes) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(data))
        return "\n".join([page.extract_text() or "" for page in reader.pages])
    elif name.endswith(".docx"):
        doc = Document(io.BytesIO(data))
        return "\n".join([p.text for p in doc.paragraphs if p.text])
    else:
        return data.decode("utf-8", errors="ignore")


@app.post("/api/chat")
async def chat(
    message: str = Form(...),
    history: str = Form("[]"),
    files: List[UploadFile] = File(default=[]),
):
    messages = json.loads(history)
    messages = messages[-6:] if len(messages) > 6 else messages

    valid_files = [f for f in files if f.filename]
    if valid_files:
        parts = []
        for f in valid_files:
            data = await f.read()
            parts.append(f"=== File: {f.filename} ===\n{extract_file_content(f.filename, data)}")
        combined = "\n\n".join(parts)
        if len(combined) > 8000:
            combined = combined[:8000] + "\n\n[... content truncated to fit token limit ...]"
        user_message = combined + f"\n\nUser question: {message}"
    else:
        user_message = message

    messages.append({"role": "user", "content": user_message})
    full_messages = [
        {"role": "system", "content": "You are a helpful assistant that summarizes and discusses documents. Use markdown formatting (bold with **, lists, code blocks with ```, headings with #, tables) for clear, readable responses."}
    ] + messages

    def stream():
        completion = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=full_messages,
            max_tokens=2048,
            stream=True,
        )
        for chunk in completion:
            text = chunk.choices[0].delta.content
            if text:
                yield f"data: {json.dumps({'text': text})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")
