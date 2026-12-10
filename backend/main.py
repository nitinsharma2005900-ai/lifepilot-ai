"""LifePilot optional guest sync API. Standard library, isolated tokens, SQLite."""
from contextlib import contextmanager
import hashlib
import json
import math
import os
from pathlib import Path
import re
import secrets
import sqlite3
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

os.umask(0o077)
ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get('DATA_DIR', ROOT / '.local-data')).resolve()
DB = DATA / 'lifepilot.sqlite'
ORIGINS = {'https://lifepilot-ai-studio.embarko.app', 'http://127.0.0.1:4173', 'http://localhost:4173'}
MAX_BODY = 2_000_000
SKILLS = {'logic','html','js','react','python','sql','api','dsa','design','communication','ml','systems'}
ROLES = {'frontend','fullstack','data','product'}
LIMITS = defaultdict(deque)
LOCK = threading.Lock()


def now():
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def connect():
    db = sqlite3.connect(DB, timeout=10, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    db.execute('PRAGMA busy_timeout=10000')
    db.execute('PRAGMA journal_mode=WAL')
    db.execute('PRAGMA wal_autocheckpoint=256')
    db.execute('PRAGMA max_page_count=16384')
    try:
        yield db
    finally:
        if db.in_transaction:
            db.rollback()
        db.close()


def migrate():
    DATA.mkdir(parents=True, exist_ok=True)
    with connect() as db:
        db.execute('CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)')
        for file in sorted((ROOT / 'migrations').glob('*.sql')):
            version = int(file.name.split('_')[0])
            if db.execute('SELECT 1 FROM schema_migrations WHERE version=?', (version,)).fetchone():
                continue
            # Committed, additive migrations only. Never diff or drop host bookkeeping tables.
            if DB.exists() and db.execute('SELECT COUNT(*) FROM schema_migrations').fetchone()[0]:
                backup = DATA / 'before-migration.sqlite'
                with sqlite3.connect(backup) as copy:
                    db.backup(copy)
            db.executescript('BEGIN IMMEDIATE;\n' + file.read_text(encoding='utf-8') +
                             '\nINSERT INTO schema_migrations VALUES (%d, datetime(\'now\'));\nCOMMIT;' % version)


def validate_state(state):
    if not isinstance(state, dict) or type(state.get('version')) is not int or state['version'] != 1:
        raise ValueError('A LifePilot version 1 workspace is required.')
    profile = state.get('profile')
    if not isinstance(profile, dict) or profile.get('role') not in ROLES:
        raise ValueError('Choose a supported career destination.')
    if not isinstance(profile.get('name'), str) or not profile['name'].strip() or len(profile['name']) > 60:
        raise ValueError('A profile name of 1–60 characters is required.')
    values = state.get('skills')
    if not isinstance(values, dict) or set(values) != SKILLS:
        raise ValueError('The workspace must contain the twelve supported skills.')
    for value in values.values():
        if type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= 100:
            raise ValueError('Skill proficiency must be between 0 and 100.')
    for field, limit in [('tasks',1000),('events',5000),('attempts',1000)]:
        if not isinstance(state.get(field), list) or len(state[field]) > limit:
            raise ValueError('Invalid or oversized ' + field + ' collection.')
    portfolio = state.get('portfolio', {})
    if not isinstance(portfolio, dict) or not isinstance(portfolio.get('projects', []), list) or len(portfolio.get('projects', [])) > 20:
        raise ValueError('A maximum of twenty portfolio projects is supported.')
    nodes = 0

    def walk(value):
        nonlocal nodes
        nodes += 1
        if nodes > 100000:
            raise ValueError('The workspace contains too many values.')
        if isinstance(value, dict):
            for key, child in value.items():
                if len(key) > 150 or key in {'__proto__','prototype','constructor'}:
                    raise ValueError('Unsupported object key.')
                walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)
        elif isinstance(value, str) and len(value) > 50000:
            raise ValueError('A text field exceeds the supported size.')
        elif isinstance(value, float) and not math.isfinite(value):
            raise ValueError('Non-finite numbers are unsupported.')

    walk(state)
    # Defense in depth: private drafts are never retained by this progress service.
    if 'resume' in state: state['resume'] = {'text':'','jd':'','result':None}
    if 'hrDraft' in state: state['hrDraft'] = ''
    for field in ['hrDrafts','codeDrafts']:
        if field in state: state[field] = {}
    if 'quiz' in state: state['quiz'] = None
    if 'email' in portfolio: portfolio['email'] = ''
    return state


def load_state(db, workspace_id):
    row = db.execute('SELECT payload FROM profiles WHERE workspace_id=?', (workspace_id,)).fetchone()
    return json.loads(row['payload']) if row else None


class API(BaseHTTPRequestHandler):
    server_version = 'LifePilot'
    sys_version = ''

    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def log_message(self, *_):
        # Never put bearer credentials, personal state, or query strings in logs.
        pass

    def reply(self, status, data, download=False):
        body = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
        self.send_response(status)
        origin = self.headers.get('Origin')
        if origin in ORIGINS:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Robots-Tag', 'noindex')
        if download:
            self.send_header('Content-Disposition', 'attachment; filename="lifepilot-cloud-backup.json"')
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
            raise ValueError('Content-Type must be application/json.')
        size = int(self.headers.get('Content-Length', '-1'))
        if not 0 <= size <= MAX_BODY:
            raise ValueError('Request body must be smaller than 2 MB.')
        raw = self.rfile.read(size)
        if len(raw) != size:
            raise ValueError('Incomplete request body.')
        return json.loads(raw, parse_constant=lambda _: (_ for _ in ()).throw(ValueError('Non-finite numbers are unsupported.')))

    def allowed(self):
        origin = self.headers.get('Origin')
        if origin and origin not in ORIGINS:
            self.reply(403, {'error':'This origin is not allowed.'})
            return False
        with LOCK:
            key = (self.client_address[0], self.path == '/api/workspaces')
            bucket = LIMITS[key]
            current = time.monotonic()
            while bucket and bucket[0] < current - 60:
                bucket.popleft()
            if len(bucket) >= (12 if key[1] else 180):
                self.reply(429, {'error':'Too many requests. Try again in a minute.'})
                return False
            bucket.append(current)
            if len(LIMITS) > 4096:
                for old in list(LIMITS)[:2048]:
                    if not LIMITS[old] or LIMITS[old][-1] < current - 60:
                        LIMITS.pop(old, None)
        return True

    def identity(self, db):
        value = self.headers.get('Authorization', '')
        if not re.fullmatch(r'Bearer [0-9a-f]{64}', value):
            return None
        digest = hashlib.sha256(value[7:].encode()).hexdigest()
        return db.execute('SELECT id, revision FROM workspaces WHERE token_hash=?', (digest,)).fetchone()

    def do_OPTIONS(self):
        if not self.allowed():
            return
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin', ''))
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Confirm-Delete')
        self.send_header('Access-Control-Max-Age', '600')
        self.send_header('Vary', 'Origin')
        self.send_header('Content-Length', '0')
        self.end_headers()

    def dispatch(self, method):
        if not self.allowed():
            return
        try:
            if method == 'GET' and self.path in {'/','/api/health'}:
                self.reply(200, {'ok':True,'schema':1,'storage':'sqlite','persistent':bool(os.environ.get('DATA_DIR')),'ai':'deterministic','version':os.environ.get('APP_VERSION','local')})
                return
            with connect() as db:
                if method == 'POST' and self.path == '/api/workspaces':
                    if self.body() != {}:
                        raise ValueError('Create a guest workspace with an empty object.')
                    if db.execute('SELECT COUNT(*) FROM workspaces').fetchone()[0] >= 512:
                        self.reply(503, {'error':'Guest capacity reached. Your local workspace is still available.'})
                        return
                    token, workspace_id = secrets.token_hex(32), secrets.token_hex(16)
                    db.execute('INSERT INTO workspaces VALUES (?,?,0,?,?)', (workspace_id,hashlib.sha256(token.encode()).hexdigest(),now(),now()))
                    self.reply(201, {'token':token,'revision':0})
                    return
                if self.path not in {'/api/workspace','/api/backup'}:
                    self.reply(404, {'error':'Unknown API route.'})
                    return
                user = self.identity(db)
                if not user:
                    self.reply(401, {'error':'A valid private workspace credential is required.'})
                    return
                if method == 'GET':
                    self.reply(200, {'format':'lifepilot-workspace-v1','revision':user['revision'],'state':load_state(db,user['id'])}, self.path == '/api/backup')
                    return
                if method == 'DELETE' and self.path == '/api/workspace':
                    if self.headers.get('X-Confirm-Delete') != 'delete':
                        self.reply(400, {'error':'Explicit deletion confirmation is required.'})
                        return
                    db.execute('DELETE FROM workspaces WHERE id=?', (user['id'],))
                    self.reply(200, {'deleted':True})
                    return
                if method == 'PUT' and self.path == '/api/workspace':
                    data = self.body()
                    if not isinstance(data, dict) or type(data.get('expectedRevision')) is not int:
                        raise ValueError('An integer expectedRevision is required.')
                    state = validate_state(data.get('state'))
                    payload = json.dumps(state, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
                    db.execute('BEGIN IMMEDIATE')
                    current = db.execute('SELECT revision FROM workspaces WHERE id=?', (user['id'],)).fetchone()
                    if not current or current['revision'] != data['expectedRevision']:
                        db.rollback()
                        self.reply(409, {'error':'The cloud copy changed. Download it before replacing it.'})
                        return
                    previous = db.execute('SELECT payload FROM profiles WHERE workspace_id=?', (user['id'],)).fetchone()
                    if previous:
                        db.execute('INSERT OR REPLACE INTO snapshots VALUES (?,?,?,?)', (user['id'],current['revision'],previous['payload'],now()))
                        db.execute('DELETE FROM snapshots WHERE workspace_id=? AND revision NOT IN (SELECT revision FROM snapshots WHERE workspace_id=? ORDER BY revision DESC LIMIT 3)',(user['id'],user['id']))
                    db.execute('INSERT OR REPLACE INTO profiles VALUES (?,?)', (user['id'],payload))
                    db.execute('DELETE FROM skills WHERE workspace_id=?', (user['id'],))
                    db.executemany('INSERT INTO skills VALUES (?,?,?)',[(user['id'],key,value) for key,value in state['skills'].items()])
                    db.execute('DELETE FROM records WHERE workspace_id=?', (user['id'],))
                    collections = {key:state[key] for key in ['tasks','events','attempts']}
                    collections['projects'] = state.get('portfolio',{}).get('projects',[])
                    for collection, records in collections.items():
                        db.executemany('INSERT INTO records VALUES (?,?,?,?,?)', [(user['id'],collection,str(i),i,json.dumps(record,ensure_ascii=False)) for i,record in enumerate(records)])
                    revision = current['revision'] + 1
                    db.execute('UPDATE workspaces SET revision=?,updated_at=? WHERE id=?', (revision,now(),user['id']))
                    db.commit()
                    self.reply(200, {'revision':revision,'saved':True})
                    return
                self.reply(405, {'error':'Method not supported on this route.'})
        except (ValueError, TypeError, RecursionError, UnicodeError) as error:
            self.reply(400, {'error':str(error)[:180]})
        except sqlite3.Error:
            self.reply(503, {'error':'Storage is temporarily unavailable or full. Your local copy is unchanged.'})
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            pass

    def do_GET(self): self.dispatch('GET')
    def do_POST(self): self.dispatch('POST')
    def do_PUT(self): self.dispatch('PUT')
    def do_DELETE(self): self.dispatch('DELETE')


class BoundedServer(ThreadingHTTPServer):
    slots = threading.BoundedSemaphore(4)

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            try:
                request.sendall(b'HTTP/1.0 503 Service Unavailable\r\nContent-Length: 0\r\nRetry-After: 2\r\n\r\n')
            finally:
                self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()


if __name__ == '__main__':
    migrate()
    BoundedServer(('0.0.0.0', int(os.environ.get('PORT','4174'))), API).serve_forever()
