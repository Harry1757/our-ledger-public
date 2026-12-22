from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import tempfile
import threading
import unittest
import urllib.request
import urllib.error
import app
from firestore_store import _encode, _decode


class DebtAPITests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = app.Store(Path(self.tmp.name) / 'test.sqlite')
        self.server = app.make_server('127.0.0.1', 0, self.store)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = f'http://127.0.0.1:{self.server.server_port}'
        _, self.auth = self.call('/households', dict(name='합성 검수', memberName='첫째', mode='separate'))
        self.token = self.auth['token']
        _, invite = self.call('/invite', {}, self.token)
        _, self.other = self.call('/join', dict(invite=invite['invite'], memberName='둘째'))

    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join(); self.tmp.cleanup()

    def call(self, path, body=None, token=None, method=None):
        headers={'Content-Type':'application/json'}
        if token: headers['Authorization']='Bearer '+token
        req=urllib.request.Request(self.url+path, data=json.dumps(body).encode() if body is not None else None,
                                   headers=headers,method=method)
        try:
            with urllib.request.urlopen(req,timeout=5) as response:
                return response.status,json.load(response)
        except urllib.error.HTTPError as error:
            return error.code,json.load(error)

    def loan(self, scope='shared'):
        p=dict(id='http-debt', name='합성 마통', type='overdraft', scope=scope,
               borrower=self.auth['memberID'], openingBalance=1000, openingDay='2026-01-01', limit=10000)
        self.assertEqual(self.call('/debts',p)[0],401)
        status,loan=self.call('/debts',p,self.token)
        self.assertEqual(status,200)
        return loan

    def test_principal_and_interest_settlement(self):
        # The HTTP contract uses separate principal and interest amounts in won.
        loan = dict(id='shared-loan', name='예시 대출', type='loan', scope='shared',
                    borrower=self.auth['memberID'], openingBalance=1_000_000,
                    openingDay='2026-01-01')
        status, created = self.call('/debts', loan, self.token)
        self.assertEqual(status, 200)
        event = dict(id='repayment', kind='repay', amount=100_000, interest=10_000,
                     day='2026-01-02', member=self.other['memberID'], revision=created['revision'])
        for _ in range(2):  # A retried request must not debit the principal twice.
            status, result = self.call('/debts/shared-loan/events', event, self.other['token'])
            self.assertEqual(status, 200)
            self.assertEqual(result['balance'], 900_000)
        for session in (self.auth, self.other):
            status, state = self.call('/state?month=2026-01', token=session['token'])
            self.assertEqual(status, 200)
            self.assertEqual(state['debts'][0]['balance'], 900_000)
            self.assertEqual([entry['amount'] for entry in state['entries']], [10_000])
            self.assertEqual(state['stats']['total'], 10_000)
            self.assertEqual(state['settlement']['amount'], 5_000)

    def test_concurrent_repayments_serialize_and_retry_persist(self):
        loan=self.loan()
        base=dict(kind='repay',amount=700,interest=10,day='2026-01-02',member=self.auth['memberID'],revision=loan['revision'])
        payloads=[dict(base,id='repay-'+str(n)) for n in range(2)]
        with ThreadPoolExecutor(max_workers=2) as executor:
            results=list(executor.map(lambda p:self.call('/debts/http-debt/events',p,self.token),payloads))
        self.assertEqual(sorted(s for s,_ in results),[200,400])
        succeeded=next(p for p,r in zip(payloads,results) if r[0]==200)
        self.assertEqual(self.call('/debts/http-debt/events',succeeded,self.token)[0],200)
        snap=self.call('/state?month=2026-01',token=self.token)[1]
        self.assertEqual(snap['debts'][0]['balance'],300)
        self.assertEqual(len(snap['entries']),1)
        self.assertEqual(snap['stats']['total'],10)
        state=self.store.run(self.token,lambda s,a:s)
        self.assertEqual(_decode(_encode(state)),state)
        self.assertEqual(app.Store(self.store.path).run(self.token,lambda s,a:s['debts'][0]['events']),state['debts'][0]['events'])

    def test_private_routes_and_mutations_are_owner_only(self):
        loan=self.loan('personal')
        token=self.other['token']
        self.assertEqual(self.call('/state?month=2026-01',token=token)[1]['debts'],[])
        for method,path,p in [('PATCH','/debts/http-debt',dict(revision=loan['revision'],name='변경')),
                              ('DELETE','/debts/http-debt',dict(revision=loan['revision'])),
                              ('POST','/debts/http-debt/events',{})]:
            self.assertEqual(self.call(path,p,token,method)[0],400)
        code,changed=self.call('/debts/http-debt',dict(revision=loan['revision'],name='개인 마통'),self.token,'PATCH')
        self.assertEqual(code,200)
        self.assertEqual(changed['name'],'개인 마통')
        self.assertEqual(self.call('/debts/http-debt',dict(revision=changed['revision']),self.token,'DELETE')[0],200)

    def test_shared_partner_records_then_voids_interest_without_legacy_edit(self):
        loan=self.loan()
        token=self.other['token']
        payload=dict(id='interest',kind='interest',amount=33,day='2026-01-02',member=self.other['memberID'],revision=loan['revision'])
        code,record=self.call('/debts/http-debt/events',payload,token)
        self.assertEqual(code,200)
        eid=record['events'][0]['entryID']
        self.assertEqual(self.call('/entries/'+eid,{},token,'DELETE')[0],400)
        self.assertEqual(self.call('/debts/http-debt/events/interest/void',dict(revision=record['revision']),self.token)[0],400)
        self.assertEqual(self.call('/debts/http-debt/events/interest/void',dict(revision=record['revision']),token)[0],200)
        self.assertEqual(self.call('/state?month=2026-01',token=self.token)[1]['entries'],[])
