"""Real HTTP + SQLite tests, including process restart persistence."""
from contextlib import closing
import copy
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
SKILLS=['logic','html','js','react','python','sql','api','dsa','design','communication','ml','systems']


class PersistenceAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory(prefix='lifepilot-api-test-')
        cls.folder=Path(cls.temp.name)
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0));cls.port=sock.getsockname()[1]
        cls.base='http://127.0.0.1:'+str(cls.port)
        cls.start()

    @classmethod
    def start(cls):
        env={**os.environ,'PORT':str(cls.port),'DATA_DIR':str(cls.folder)}
        cls.process=subprocess.Popen([sys.executable,str(ROOT/'backend/main.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                if urllib.request.urlopen(cls.base+'/api/health',timeout=1).status==200:return
            except (OSError,urllib.error.URLError):time.sleep(.05)
        raise RuntimeError('API did not become healthy')

    @classmethod
    def tearDownClass(cls):
        cls.process.terminate();cls.process.wait(timeout=10);cls.temp.cleanup()

    def call(self,path,method='GET',data=None,token=None,headers=None):
        head=dict(headers or {})
        if token:head['Authorization']='Bearer '+token
        raw=None
        if data is not None:raw=json.dumps(data).encode();head['Content-Type']='application/json'
        request=urllib.request.Request(self.base+path,data=raw,headers=head,method=method)
        try:
            with urllib.request.urlopen(request,timeout=15) as r:return r.status,json.loads(r.read()),dict(r.headers)
        except urllib.error.HTTPError as r:return r.code,json.loads(r.read()),dict(r.headers)

    def guest(self):
        status,data,_=self.call('/api/workspaces','POST',{});self.assertEqual(status,201);return data['token']

    def payload(self):
        return {'version':1,'profile':{'name':'API test explorer','role':'frontend','hours':2},'skills':dict.fromkeys(SKILLS,50),'tasks':[{'id':'t1','title':'Practice a concept','minutes':25}],'events':[],'attempts':[],'portfolio':{'projects':[{'id':'p1','name':'Evidence','description':'An original example project with a complete description.'}]}}

    def test_01_auth_isolation_and_cors(self):
        a,b=self.guest(),self.guest()
        self.assertEqual(self.call('/api/workspace')[0],401)
        self.assertEqual(self.call('/api/workspace',token='0'*64)[0],401)
        self.assertEqual(self.call('/api/workspace',token="' OR 1=1 --")[0],401)
        self.assertEqual(self.call('/api/workspace','PUT',{'state':self.payload(),'expectedRevision':0},a)[0],200)
        self.assertIsNone(self.call('/api/workspace',token=b)[1]['state'])
        self.assertEqual(self.call('/api/workspace?workspace=someone-else',token=b)[0],404)
        bad=self.call('/api/workspace',token=a,headers={'Origin':'https://evil.example'})
        self.assertEqual(bad[0],403);self.assertNotIn('Access-Control-Allow-Origin',bad[2])
        allowed=self.call('/api/workspace',token=a,headers={'Origin':'https://lifepilot-ai-studio.embarko.app'})
        self.assertEqual(allowed[2]['Access-Control-Allow-Origin'],'https://lifepilot-ai-studio.embarko.app')

    def test_02_transactions_validation_and_sql_safety(self):
        token=self.guest();state=self.payload();state['profile']['name']="Robert'); DROP TABLE profiles; --"
        self.assertEqual(self.call('/api/workspace','PUT',{'state':state,'expectedRevision':0},token)[0],200)
        self.assertEqual(self.call('/api/workspace','PUT',{'state':state,'expectedRevision':0},token)[0],409)
        for change in [('role','constructor'),('role','__proto__')]:
            invalid=copy.deepcopy(state);invalid['profile'][change[0]]=change[1]
            self.assertEqual(self.call('/api/workspace','PUT',{'state':invalid,'expectedRevision':1},token)[0],400)
        invalid=copy.deepcopy(state);invalid['skills']['js']=float('nan')
        self.assertEqual(self.call('/api/workspace','PUT',{'state':invalid,'expectedRevision':1},token)[0],400)
        invalid=copy.deepcopy(state);invalid['__proto__']={}
        self.assertEqual(self.call('/api/workspace','PUT',{'state':invalid,'expectedRevision':1},token)[0],400)
        saved=self.call('/api/workspace',token=token)[1]
        self.assertEqual(saved['revision'],1);self.assertEqual(saved['state']['profile']['name'],state['profile']['name'])
        with closing(sqlite3.connect(self.folder/'lifepilot.sqlite')) as db:
            self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(),[])
            self.assertEqual(db.execute('SELECT version FROM schema_migrations').fetchall(),[(1,)])
            self.assertIsNotNone(db.execute("SELECT name FROM sqlite_master WHERE name='records_order'").fetchone())
            self.assertGreaterEqual(db.execute('SELECT COUNT(*) FROM skills').fetchone()[0],12)

    def test_03_restart_retains_data_and_migration_is_idempotent(self):
        token=self.guest();state=self.payload()
        self.assertEqual(self.call('/api/workspace','PUT',{'state':state,'expectedRevision':0},token)[0],200)
        self.process.terminate();self.process.wait(timeout=10);type(self).start()
        actual=self.call('/api/workspace',token=token)
        self.assertEqual(actual[0],200);self.assertEqual(actual[1]['state'],state);self.assertEqual(actual[1]['revision'],1)
        self.assertTrue(self.call('/api/health')[1]['persistent'])

    def test_04_authorized_backups_snapshots_and_delete(self):
        token=self.guest();state=self.payload()
        for revision in range(5):
            state['profile']['name']='Revision '+str(revision)
            self.assertEqual(self.call('/api/workspace','PUT',{'state':state,'expectedRevision':revision},token)[0],200)
        backup=self.call('/api/backup',token=token)
        self.assertEqual(backup[0],200);self.assertEqual(backup[1]['state'],state);self.assertEqual(backup[2]['Cache-Control'],'no-store');self.assertIn('attachment',backup[2]['Content-Disposition'])
        self.assertEqual(self.call('/api/backup')[0],401)
        self.assertEqual(self.call('/api/workspace','DELETE',token=token)[0],400)
        self.assertEqual(self.call('/api/workspace','DELETE',token=token,headers={'X-Confirm-Delete':'delete'})[0],200)
        self.assertEqual(self.call('/api/workspace',token=token)[0],401)
        with closing(sqlite3.connect(self.folder/'lifepilot.sqlite')) as db:
            self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(),[])
            self.assertLessEqual(db.execute('SELECT MAX(c) FROM (SELECT COUNT(*) c FROM snapshots GROUP BY workspace_id)').fetchone()[0] or 0,3)

    def test_05_bad_bodies_and_routes_do_not_crash_service(self):
        token=self.guest()
        self.assertEqual(self.call('/api/workspaces','POST',[])[0],400)
        self.assertEqual(self.call('/api/workspace','PUT',{'expectedRevision':'0'},token)[0],400)
        huge=self.payload();huge['profile']['goal']='x'*50001
        self.assertEqual(self.call('/api/workspace','PUT',{'state':huge,'expectedRevision':0},token)[0],400)
        self.assertEqual(self.call('/../../etc/passwd')[0],404)
        self.assertEqual(self.call('/api/health')[0],200)

    def test_06_server_redacts_private_drafts(self):
        token=self.guest();state=self.payload()
        state.update(resume={'text':'private','jd':'private'},hrDraft='private',hrDrafts={'0':'private'},codeDrafts={'0':'private'},quiz={'private':'private'})
        state['portfolio']['email']='private@example.com'
        self.assertEqual(self.call('/api/workspace','PUT',{'state':state,'expectedRevision':0},token)[0],200)
        saved=self.call('/api/backup',token=token)[1]['state']
        self.assertEqual(saved['resume']['text'],'');self.assertEqual(saved['hrDraft'],'');self.assertEqual(saved['codeDrafts'],{});self.assertEqual(saved['portfolio']['email'],'')


if __name__=='__main__':unittest.main(verbosity=2)
