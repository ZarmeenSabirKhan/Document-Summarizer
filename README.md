# Document Summarizer Chatbot

An AI-powered document summarization chatbot that supports PDF, DOCX, and text files. Built with FastAPI backend and vanilla JavaScript frontend.

## Features

- 📄 Upload PDF, DOCX, TXT, MD, CSV, JSON files
- 💬 Chat with your documents using AI
- 🌙 Dark/light mode toggle
- 📎 Multiple file uploads
- 💾 Chat history saved in browser
- ✨ Markdown rendering for responses
- 🌍 Multilingual support

## Tech Stack

- **Backend:** Python, FastAPI, Groq API (Llama 3.1)
- **Frontend:** HTML, CSS, JavaScript
- **Libraries:** pypdf, python-docx, marked.js

## Setup

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file in the backend folder:
Run the server:
```bash
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
python -m http.server 3000
```

Open `http://localhost:3000` in your browser.

## Author

Built by Zarmeen