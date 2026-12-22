import copy
import unittest
from unittest.mock import patch
import ledger as L
import debts as D


class DebtTests(unittest.TestCase):
    def setUp(self):
        clock = patch('ledger.now', return_value='2026-11-16T12:00:00+09:00')
        clock.start(); self.addCleanup(clock.stop)
        self.s = L.new_household('합성 대출 검증', '가', 'separate')
        self.a = self.s['members'][0]['id']
        self.b = L.add_member(self.s, '나')['id']

    def create(self, **kw):
        return D.add_debt(self.s, self.a, dict(id='loan-1', name='생활비 마통', type='overdraft',
            scope='shared', borrower=self.b, openingBalance=1000000, openingDay='2026-11-01', limit=10000000, **kw))

    def event(self, kind, amount, actor=None, **kw):
        loan = D.debt_view(self.s['debts'][0])
        p = dict(id=L.uid(), kind=kind, amount=amount, interest=0, day='2026-11-10',
                 member=self.a, purpose='general', note='', revision=loan['revision'])
        p.update(kw)
        return D.add_event(self.s, actor or self.a, loan['id'], p)

    def test_wife_draw_transfer_purchase_and_repay_without_double_count(self):
        loan = self.create()
        self.assertEqual(loan['borrower'], self.b)
        self.event('draw', 500000, member=self.a)
        self.event('transfer', 300000, member=self.a, purpose='card_bill')
        L.add_entry(self.s, self.a, dict(amount=200000, note='장보기', day='2026-11-10',
            scope='shared', payer=self.a, funding='debt', loanID=loan['id']))
        view = self.event('repay', 100000, member=self.b, interest=10000)
        self.assertEqual((view['balance'], view['available']), (1400000, 8600000))
        snap = L.snapshot(self.s, self.a, '2026-11')
        self.assertEqual(snap['stats']['total'], 210000)
        self.assertEqual(snap['stats']['incomeTotal'], 0)
        self.assertEqual(snap['settlement']['amount'], 5000)
        self.assertEqual(snap['settlement']['count'], 1)
        self.assertEqual(snap['stats']['fundBalance'], 0)

    def test_privacy_and_foreign_ids(self):
        loan = D.add_debt(self.s, self.a, dict(id='private', name='개인 빚', type='loan', scope='personal',
            borrower=self.a, openingBalance=100, openingDay='2026-11-01', limit=0))
        self.assertEqual(L.snapshot(self.s, self.b, '2026-11')['debts'], [])
        for fn in [lambda: D.get_debt(self.s, self.b, 'private'),
                   lambda: D.update_debt(self.s, self.b, 'private', {'revision': loan['revision'], 'name':'악의 변경'}),
                   lambda: D.add_event(self.s, self.b, 'private', {}),
                   lambda: L.add_entry(self.s, self.b, dict(scope='shared', amount=10, note='누출', day='2026-11-02', funding='debt', loanID='private'))]:
            before = copy.deepcopy(self.s)
            with self.assertRaises(L.LedgerError): fn()
            self.assertEqual(self.s, before)
        with self.assertRaises(L.LedgerError):
            L.add_entry(self.s, self.a, dict(scope='shared', amount=10, note='누출', day='2026-11-02', funding='debt', loanID='private'))

    def test_idempotency_stale_revision_and_wrong_payload(self):
        loan = self.create()
        p = dict(id='event-1', kind='draw', amount=100, day='2026-11-10', member=self.a, revision=loan['revision'])
        one = D.add_event(self.s, self.a, loan['id'], p)
        self.assertEqual(D.add_event(self.s, self.a, loan['id'], p), one)
        for q in ({**p, 'amount':101}, {**p, 'id':'another'}):
            with self.assertRaises(L.LedgerError): D.add_event(self.s, self.a, loan['id'], q)
        with self.assertRaises(L.LedgerError): D.add_event(self.s, self.b, loan['id'], p)
        self.assertEqual(len(self.s['debts'][0]['events']), 1)
        self.assertEqual(D.add_debt(self.s, self.a, dict(id='loan-1', name='생활비 마통', type='overdraft', scope='shared', borrower=self.b, openingBalance=1000000, openingDay='2026-11-01', limit=10000000))['id'], 'loan-1')

    def test_invalid_events_do_not_write_interest_or_change_balance(self):
        self.create()
        for kw in [dict(amount=True), dict(amount=0), dict(amount=-1), dict(amount=100000000001),
                   dict(member='foreign'), dict(day='2026-10-31'), dict(day='2026-11-17'),
                   dict(amount=1000001), dict(interest=-1), dict(interest=True)]:
            before = copy.deepcopy(self.s)
            with self.assertRaises(L.LedgerError): self.event('repay', 100, **kw) if 'amount' not in kw else self.event('repay', **kw)
            self.assertEqual(self.s, before)

    def test_backdated_and_voided_draw_cannot_make_historical_negative(self):
        self.create()
        draw = self.event('draw', 500000, day='2026-11-10')['events'][-1]
        self.event('repay', 1300000, day='2026-11-11')
        before = copy.deepcopy(self.s)
        with self.assertRaises(L.LedgerError): self.event('repay', 400000, day='2026-11-09')
        with self.assertRaises(L.LedgerError): D.void_event(self.s, self.a, 'loan-1', draw['id'], {'revision': D.debt_view(self.s['debts'][0])['revision']})
        self.assertEqual(self.s, before)

    def test_interest_locked_and_void_atomic(self):
        self.create()
        result = self.event('repay', 100000, interest=5000)
        event = result['events'][-1]
        entry = next(e for e in self.s['entries'] if e['id'] == event['entryID'])
        for body in ({'amount': 1}, {'voided': True}):
            with self.assertRaises(L.LedgerError): L.update_entry(self.s, self.a, entry['id'], body)
        with self.assertRaises(L.LedgerError): D.void_event(self.s, self.b, 'loan-1', event['id'], {'revision':result['revision']})
        final = D.void_event(self.s, self.a, 'loan-1', event['id'], {'revision':result['revision']})
        self.assertEqual(final['balance'], 1000000)
        self.assertTrue(self.s['entries'][0]['voided'])
        self.assertEqual(L.snapshot(self.s,self.a,'2026-11')['stats']['total'], 0)
        self.assertEqual(D.void_event(self.s,self.a,'loan-1',event['id'],{'revision':result['revision']}), final)

    def test_limit_change_personal_links_and_metadata_lock(self):
        loan = self.create()
        L.add_entry(self.s, self.a, dict(scope='personal', amount=100, note='비공개 구매', day='2026-11-10', funding='debt', loanID=loan['id']))
        other = L.snapshot(self.s,self.b,'2026-11')
        self.assertNotIn('비공개 구매', str(other))
        self.assertEqual(other['debts'][0]['balance'], 1000000)
        with self.assertRaises(L.LedgerError): D.update_debt(self.s,self.a,loan['id'],dict(revision=loan['revision'],scope='personal'))
        with self.assertRaises(L.LedgerError): D.update_debt(self.s,self.a,loan['id'],dict(revision=loan['revision'],limit=999999))
        with self.assertRaises(L.LedgerError): D.delete_debt(self.s,self.a,loan['id'],dict(revision=loan['revision']))

    def test_delete_retry_no_resurrection_and_legacy_snapshot(self):
        self.assertNotIn('debts', self.s)
        before=copy.deepcopy(self.s)
        self.assertEqual(L.snapshot(self.s,self.a,'2026-11')['debts'], [])
        self.assertEqual(self.s,before)
        loan=self.create()
        D.delete_debt(self.s,self.a,loan['id'],dict(revision=loan['revision']))
        self.assertEqual(L.snapshot(self.s,self.a,'2026-11')['debts'],[])
        with self.assertRaises(L.LedgerError): self.create()

    def test_debt_refund_inherits_funding_and_stays_out_of_settlement(self):
        loan=self.create()
        e=L.add_entry(self.s,self.a,dict(scope='shared',amount=300,note='구매',day='2026-11-10',funding='debt',loanID=loan['id']))
        r=L.add_entry(self.s,self.a,dict(scope='shared',kind='refund',amount=100,note='환불',day='2026-11-11',funding='debt',refundOf=e['id']))
        self.assertEqual(r['loanID'],loan['id'])
        snap=L.snapshot(self.s,self.a,'2026-11')
        self.assertEqual(snap['stats']['total'],200)
        self.assertEqual(snap['settlement']['count'],0)
        self.assertEqual(snap['pendingSettlements'],[])

    def test_pool_debt_expense_does_not_change_cash_or_reimbursement(self):
        self.s['mode']='pool'
        loan=self.create()
        L.add_entry(self.s,self.a,dict(scope='shared',amount=300,note='빵',day='2026-11-10',funding='debt',loanID=loan['id']))
        self.event('draw',500)
        self.event('transfer',300,purpose='card_bill')
        self.event('interest',20)
        snap=L.snapshot(self.s,self.a,'2026-11')
        self.assertEqual(snap['stats']['total'],320)
        self.assertEqual(snap['stats']['fundBalance'],0)
        self.assertEqual(sum(m['amount'] for m in snap['settlement']['memberAmounts']),20)
        self.assertEqual(snap['settlement']['count'],1)

    def test_creation_validation_limit_and_historical_limit(self):
        base=dict(id='x',name='합성',type='overdraft',scope='shared',borrower=self.a,
                  openingBalance=10,openingDay='2026-11-01',limit=100)
        for changes in [dict(openingBalance=True),dict(openingBalance=-1),dict(limit=0),dict(limit=9),
                        dict(openingDay='2026-11-17'),dict(borrower='unknown'),dict(scope='personal',borrower=self.b),
                        dict(name=''),dict(id='../x')]:
            before=copy.deepcopy(self.s)
            with self.assertRaises(L.LedgerError): D.add_debt(self.s,self.a,{**base,**changes})
            self.assertEqual(self.s,before)
        loan=D.add_debt(self.s,self.a,base)
        self.event('draw',80,day='2026-11-03')
        self.event('repay',50,day='2026-11-04')
        current=D.debt_view(self.s['debts'][0])
        with self.assertRaises(L.LedgerError):
            D.update_debt(self.s,self.a,'x',dict(limit=60,revision=current['revision']))
        self.assertEqual(current['balance'],40)

    def test_settled_interest_cannot_be_voided(self):
        self.create()
        result=self.event('interest',20)
        snap=L.snapshot(self.s,self.a,'2026-11')
        L.settle(self.s,self.a,'2026-11',expected_revision=snap['settlement']['revision'],request_id=L.uid())
        before=copy.deepcopy(self.s)
        with self.assertRaises(L.LedgerError):
            D.void_event(self.s,self.a,'loan-1',result['events'][0]['id'],dict(revision=result['revision']))
        self.assertEqual(self.s,before)

    def test_refund_omitted_funding_inherits_original_debt(self):
        loan=self.create()
        original=L.add_entry(self.s,self.a,dict(id='purchase',scope='shared',amount=300,note='구매',day='2026-11-10',funding='debt',loanID=loan['id']))
        refund=L.add_entry(self.s,self.b,dict(id='refund',scope='shared',kind='refund',amount=100,note='환불',day='2026-11-11',refundOf=original['id']))
        self.assertEqual((refund['funding'],refund['loanID'],refund['payer']),('debt',loan['id'],self.a))
        self.assertEqual(L.snapshot(self.s,self.b,'2026-11')['settlement']['count'],0)

    def test_metadata_retry_with_old_revision_is_noop_only_when_values_match(self):
        loan=self.create()
        body=dict(revision=loan['revision'],name='바꾼 이름')
        changed=D.update_debt(self.s,self.a,loan['id'],body)
        self.assertEqual(D.update_debt(self.s,self.a,loan['id'],body),changed)
        with self.assertRaises(L.LedgerError):
            D.update_debt(self.s,self.a,loan['id'],dict(body,name='다시 다른 이름'))
        self.assertEqual(self.s['debts'][0]['name'],'바꾼 이름')
