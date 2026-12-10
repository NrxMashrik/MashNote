
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from tkinter import Tk, filedialog

from Database import init_db, get_db

# =====================================
# MashNote Backend 1.0.0 Alpha
# =====================================

app = FastAPI(
    title="MashNote API",
    description="MashNote document and ink services",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://192.168.0.221:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Initialize SQLite
init_db()


# =====================================
# Request Models
# =====================================

class DocumentCreate(BaseModel):
    title: str = "Untitled"
    content: str = ""


class DocumentUpdate(BaseModel):
    title: str | None = None
    content: str | None = None


# =====================================
# Health Check
# =====================================

@app.get("/health")
def health_check():
    return {
        "status": "online",
        "application": "MashNote",
        "version": "1.0.0"
    }


# =====================================
# Document CRUD API
# =====================================

@app.get("/documents")
def get_documents():

    with get_db() as db:
        rows = db.execute("""
            SELECT * FROM documents
            ORDER BY updated_at DESC, id DESC
        """).fetchall()

    return [dict(row) for row in rows]


@app.post("/documents", status_code=201)
def create_document(data: DocumentCreate):

    with get_db() as db:
        cursor = db.execute("""
            INSERT INTO documents (title, content)
            VALUES (?, ?)
        """, (data.title, data.content))

        document_id = cursor.lastrowid

        row = db.execute(
            "SELECT * FROM documents WHERE id = ?",
            (document_id,)
        ).fetchone()

    return dict(row)


@app.get("/documents/{document_id}")
def read_document(document_id: int):

    with get_db() as db:
        row = db.execute(
            "SELECT * FROM documents WHERE id = ?",
            (document_id,)
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    return dict(row)


@app.put("/documents/{document_id}")
def update_document(document_id: int, data: DocumentUpdate):

    updates = data.model_dump(exclude_unset=True)

    updates = {
        key: value
        for key, value in updates.items()
        if value is not None
    }

    with get_db() as db:

        existing = db.execute(
            "SELECT id FROM documents WHERE id = ?",
            (document_id,)
        ).fetchone()

        if existing is None:
            raise HTTPException(
                status_code=404,
                detail="Document not found"
            )

        if updates:
            fields = []
            values = []

            for key, value in updates.items():
                fields.append(f"{key} = ?")
                values.append(value)

            fields.append("updated_at = CURRENT_TIMESTAMP")
            values.append(document_id)

            db.execute(
                f"""
                UPDATE documents
                SET {", ".join(fields)}
                WHERE id = ?
                """,
                values
            )

        row = db.execute(
            "SELECT * FROM documents WHERE id = ?",
            (document_id,)
        ).fetchone()

    return dict(row)


@app.delete("/documents/{document_id}")
def delete_document(document_id: int):

    with get_db() as db:

        cursor = db.execute(
            "DELETE FROM documents WHERE id = ?",
            (document_id,)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Document not found"
            )

    return {
        "status": "deleted",
        "id": document_id
    }


# =====================================
# Save Document to Windows
# =====================================

@app.post("/save")
def save_document(data: DocumentCreate):

    root = None

    try:
        root = Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        root.update()

        file_path = filedialog.asksaveasfilename(
            title="Save MashNote Document",
            initialfile=data.title or "Untitled",
            defaultextension=".txt",
            filetypes=[
                ("Text Documents", "*.txt"),
                ("Markdown Documents", "*.md")
            ]
        )

        if not file_path:
            return {"status": "cancelled"}

        with open(file_path, "w", encoding="utf-8") as file:
            file.write(data.content)

        return {
            "status": "success",
            "filename": file_path
        }

    except Exception as error:
        return JSONResponse(
            status_code=500,
            content={"error": str(error)}
        )

    finally:
        if root is not None:
            try:
                root.destroy()
            except Exception:
                pass
