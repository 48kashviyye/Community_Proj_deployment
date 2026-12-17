"""Local-only server for the prebuilt React frontend; no extra Python libraries.
It serves dist/ and forwards only /api requests to the existing local Flask API.
"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import urlsplit
import json
import threading
import webbrowser
import argparse

ROOT = Path(__file__).resolve().parent / "dist"
MAX_BODY = 1024 * 1024


class FrontendHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def is_api(self):
        path = urlsplit(self.path).path
        return path == "/api" or path.startswith("/api/")

    def json_error(self, status, message):
        payload = json.dumps({"error": message}).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def proxy(self):
        if not self.is_api():
            return self.json_error(404, "Not found.")
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 <= length <= MAX_BODY:
                return self.json_error(413, "Request too large.")
        except ValueError:
            return self.json_error(400, "Invalid request length.")
        if self.headers.get("Transfer-Encoding"):
            return self.json_error(400, "Unsupported transfer encoding.")
        body = self.rfile.read(length) if length else None
        headers = {k: self.headers[k] for k in ("Authorization", "Content-Type", "Accept") if k in self.headers}
        # Destination is deliberately fixed to the backend on your own computer.
        connection = HTTPConnection("127.0.0.1", self.server.backend_port, timeout=25)
        try:
            connection.request(self.command, self.path, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read()
            self.send_response(response.status)
            for header in ("Content-Type", "Content-Disposition"):
                if response.getheader(header):
                    self.send_header(header, response.getheader(header))
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(payload)
        except (OSError, TimeoutError):
            self.json_error(503, "Cannot reach the Flask backend. Start app.py on port 5000.")
        finally:
            connection.close()

    def do_GET(self):
        if self.is_api():
            self.proxy()
        else:
            super().do_GET()

    def do_HEAD(self):
        if self.is_api():
            self.proxy()
        else:
            super().do_HEAD()

    def end_headers(self):
        if urlsplit(self.path).path in ("/", "/index.html", "/sw.js"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404, "Not found")
        return None

    do_POST = proxy
    do_PATCH = proxy
    do_PUT = proxy
    do_DELETE = proxy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=5173)
    parser.add_argument("--backend-port", type=int, default=5000)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    if not (ROOT / "index.html").is_file():
        raise SystemExit("dist/index.html is missing. Extract the entire ZIP or run npm run build.")
    server = ThreadingHTTPServer(("127.0.0.1", args.port), FrontendHandler)
    server.backend_port = args.backend_port
    url = f"http://127.0.0.1:{args.port}"
    print(f"React frontend: {url}", flush=True)
    print(f"Forwarding /api to http://127.0.0.1:{args.backend_port}", flush=True)
    print("Keep your Flask terminal and this terminal open. Press Ctrl+C to stop.", flush=True)
    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nFrontend stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
