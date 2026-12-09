
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import tkinter as tk
from tkinter import filedialog

HOST = "127.0.0.1"
PORT = 8765


class MashNoteHandler(BaseHTTPRequestHandler):

    def send_json(self, status, data):
        response = json.dumps(data).encode("utf-8")

        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "http://localhost:5173")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

        self.wfile.write(response)

    def do_OPTIONS(self):
        self.send_json(200, {"status": "ok"})

    def do_POST(self):

        if self.path != "/save":
            self.send_json(404, {"error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", 0))
            data = json.loads(self.rfile.read(length))

            root = tk.Tk()
            root.withdraw()
            root.attributes("-topmost", True)

            file_path = filedialog.asksaveasfilename(
                title="Save MashNote Document",
                defaultextension=".txt",
                filetypes=[
                    ("Text Documents", "*.txt"),
                    ("Markdown Documents", "*.md")
                ]
            )

            root.destroy()

            if not file_path:
                self.send_json(200, {"status": "cancelled"})
                return

            with open(file_path, "w", encoding="utf-8") as file:
                file.write(data.get("content", ""))

            self.send_json(200, {
                "status": "success",
                "filename": file_path
            })

        except Exception as error:
            self.send_json(500, {"error": str(error)})


if __name__ == "__main__":
    server = HTTPServer((HOST, PORT), MashNoteHandler)

    print(f"MashNote Python backend running at http://{HOST}:{PORT}")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nMashNote backend stopped.")
        server.server_close()
