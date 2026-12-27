# Dev-сервер: раздаёт проект без кэша и сохраняет снимки GS.snap() (POST /__snap?name=X) в папку SNAPS.
# Запуск: python3 tools/devserver.py . snaps 8765
import base64, http.server, os, sys, urllib.parse

ROOT, SNAPS, PORT = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.makedirs(SNAPS, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path != '/__snap':
            self.send_error(404)
            return
        name = urllib.parse.parse_qs(u.query).get('name', ['snap'])[0]
        name = ''.join(c for c in name if c.isalnum() or c in '-_') or 'snap'
        body = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode()
        data = body.split(',', 1)[-1]
        with open(os.path.join(SNAPS, name + '.png'), 'wb') as f:
            f.write(base64.b64decode(data))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'ok')

    def log_message(self, *a):
        pass


http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
