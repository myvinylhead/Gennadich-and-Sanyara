"""Локальный просмотр тестов. Только чтение файлов игры, без списка каталогов."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        if urlsplit(self.path).path in ('/', '/test.html'):
            self.path = '/ТЕСТ.html'
        path = Path(self.translate_path(self.path)).resolve()
        if path.is_file() and ROOT in path.parents:
            rel = path.relative_to(ROOT)
            if (str(rel) in ('ТЕСТ.html', 'УРОВНИ.html', 'index.html')
                    or (rel.parts[0] in ('js', 'vendor', 'media', 'Музыка', 'snaps', 'art_refs')
                        and path.suffix.lower() in ('.js', '.png', '.gif', '.jpg', '.webp', '.mp3', '.ogg', '.wav'))):
                return super().send_head()
        self.send_error(404)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 8766), Preview).serve_forever()
