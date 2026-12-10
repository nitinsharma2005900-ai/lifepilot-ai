"""Quiet local QA server; no packages or production credentials needed."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
SimpleHTTPRequestHandler.log_message=lambda *args:None
ThreadingHTTPServer(('127.0.0.1',4173),SimpleHTTPRequestHandler).serve_forever()
