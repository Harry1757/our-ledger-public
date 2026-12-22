"""Loan interest has a clear category without rewriting saved household data."""
import copy
import unittest
from unittest.mock import patch

import debts as D
import ledger as L


class InterestCategoryTests(unittest.TestCase):
    def setUp(self):
        clock = patch('ledger.now', return_value='2026-11-17T12:00:00+09:00')
        clock.start()
        self.addCleanup(clock.stop)
        self.s = L.new_household('이자 분류 합성', '본인', 'separate')
        self.a = self.s['members'][0]['id']
        self.b = L.add_member(self.s, '배우자')['id']
        self.loan = D.add_debt(self.s, self.a, dict(
            id='credit', name='생활비 마통', type='overdraft', scope='shared',
            borrower=self.b, openingBalance=1000, openingDay='2026-11-01', limit=5000))

    def interest_category(self, view):
        category = next((c for c in view['categories'] if c['name'] == '이자'), None)
        self.assertIsNotNone(category, '이자를 미분류와 구분해서 볼 수 있어야 함')
        return category

    def event(self, **changes):
        payload = dict(id=L.uid(), kind='interest', amount=100, interest=0,
                       member=self.a, day='2026-11-17', note='', purpose='general',
                       revision=D.debt_view(self.s['debts'][0])['revision'])
        payload.update(changes)
        return D.add_event(self.s, self.a, 'credit', payload), payload

    def test_interest_category_is_stable_and_does_not_write_on_read(self):
        before = copy.deepcopy(self.s)
        first = self.interest_category(L.snapshot(self.s, self.a, '2026-11'))
        second = self.interest_category(L.snapshot(self.s, self.b, '2026-11'))
        self.assertEqual(first['id'], second['id'])
        self.assertEqual(first['keywords'], [])
        self.assertEqual(self.s, before)
        effective = L.effective_categories(self.s)
        self.assertEqual(effective, L.effective_categories({**self.s, 'categories': effective}))

    def test_new_interest_and_legacy_combined_repayment_use_interest_category(self):
        self.event()
        self.event(kind='repay', amount=200, interest=50)
        view = L.snapshot(self.s, self.a, '2026-11')
        category = self.interest_category(view)
        self.assertEqual({e['category'] for e in view['entries']}, {category['id']})
        self.assertEqual(next(c['amount'] for c in view['stats']['byCategory'] if c['id'] == category['id']), 150)
        self.assertEqual(view['debts'][0]['balance'], 800)
        self.assertEqual(view['settlement']['amount'], 75)
        self.assertEqual(self.s['rules'], {})

    def test_old_generated_uncategorized_interest_is_projected_without_migration(self):
        self.event()
        other = next(c['id'] for c in self.s['categories'] if c['name'] == '미분류')
        self.s['entries'][0]['category'] = other
        before = copy.deepcopy(self.s)
        view = L.snapshot(self.s, self.a, '2026-11')
        category = self.interest_category(view)
        self.assertEqual(view['entries'][0]['category'], category['id'])
        self.assertEqual(next(c['amount'] for c in view['stats']['byCategory'] if c['id'] == category['id']), 100)
        self.assertEqual(self.s, before)

    def test_manual_category_and_non_debt_transactions_are_preserved(self):
        self.event()
        food = next(c['id'] for c in self.s['categories'] if c['name'] == '식비')
        self.s['entries'][0]['category'] = food
        ordinary = L.add_entry(self.s, self.a, dict(scope='shared', amount=500,
            note='대출 이자라고 메모한 일반 거래', day='2026-11-17'))
        view = L.snapshot(self.s, self.a, '2026-11')
        entries = {e['id']: e for e in view['entries']}
        self.assertEqual(entries[self.s['entries'][0]['id']]['category'], food)
        self.assertEqual(entries[ordinary['id']]['category'], ordinary['category'])
        self.assertEqual(next(c['name'] for c in view['categories'] if c['id'] == ordinary['category']), '미분류')

    def test_private_interest_and_void_preserve_visibility_and_money(self):
        item = self.s['debts'][0]
        item.update(scope='personal', borrower=self.a)
        loan, request = self.event()
        own = L.snapshot(self.s, self.a, '2026-11')
        category = self.interest_category(own)
        self.assertEqual(next(c['amount'] for c in own['personalStats']['byCategory'] if c['id'] == category['id']), 100)
        self.assertEqual(L.snapshot(self.s, self.b, '2026-11')['entries'], [])
        self.assertEqual(D.add_event(self.s, self.a, 'credit', request), loan)
        self.assertEqual(len(self.s['entries']), 1)
        D.void_event(self.s, self.a, 'credit', request['id'], dict(revision=loan['revision']))
        self.assertEqual(L.snapshot(self.s, self.a, '2026-11')['personalStats']['total'], 0)

    def test_existing_interest_category_id_is_reused(self):
        existing = dict(id='custom-interest', name='이 자', keywords=[])
        self.s['categories'].append(existing)
        self.event()
        view = L.snapshot(self.s, self.a, '2026-11')
        self.assertEqual(view['entries'][0]['category'], existing['id'])
        self.assertEqual(sum(L.normal(c['name']) == '이자' for c in view['categories']), 1)
