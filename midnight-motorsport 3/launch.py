"""Serve the offline game on localhost and open it in the default browser."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

root = Path(__file__).resolve().parent
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
for port in range(8765, 8790):
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), handler)
        break
    except OSError:
        continue
else:
    raise SystemExit("No available local port in the range 8765–8789.")

url = f"http://127.0.0.1:{port}/"
print(f"MIDNIGHT MOTORSPORT is running at {url}", flush=True)
print("Keep this window open while playing. Press Ctrl+C to stop.", flush=True)
webbrowser.open(url)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
