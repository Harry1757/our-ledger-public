"""User-confirmed debt records. Transfers never create income or expenses."""
import copy
import hashlib
import json
import re
import ledger as L


def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', value):
        raise L.LedgerError('기록 식별자를 확인해 주세요.')
    return value


def member(state, value):
    if not any(m['id'] == value for m in state['members']):
        raise L.LedgerError('가계부에 참여한 사람을 선택해 주세요.')
    return value


def get_debt(state, actor, debt_id):
    item = next((d for d in state.get('debts', []) if d['id'] == debt_id and not d.get('deleted')
                 and (d['scope'] == 'shared' or d['owner'] == actor)), None)
    if not item:
        raise L.LedgerError('확인할 수 없는 대출이에요. 새로고침해 주세요.')
    return item


def balance(item):
    current = item['openingBalance']
    L.money(current, allow_zero=True)
    for e in [None, *sorted((e for e in item['events'] if not e['voided']), key=lambda e: e['day'])]:
        if e:
            if e['day'] < item['openingDay']:
                raise L.LedgerError('기준일 이전의 기록이 있어 기준일을 바꿀 수 없어요.')
            current += e['amount'] if e['kind'] == 'draw' else -e['amount'] if e['kind'] == 'repay' else 0
        if current < 0 or current > 100_000_000_000:
            raise L.LedgerError('상환 원금이 남은 원금보다 많거나 금액 범위를 벗어나요. 날짜별 기록을 확인해 주세요.')
        if item['type'] == 'overdraft' and current > item['limit']:
            raise L.LedgerError('마이너스통장 한도를 넘어요. 한도와 날짜별 기록을 확인해 주세요.')
    return current


def debt_view(item):
    value = copy.deepcopy(item)
    value.pop('deleted', None)
    value['balance'] = balance(item)
    value['available'] = item['limit'] - value['balance'] if item['type'] == 'overdraft' else None
    value['annualRateBps'] = item.get('annualRateBps')
    value['originalPrincipal'] = item.get('originalPrincipal')
    rate = value['annualRateBps']
    value['estimatedInterest30Days'] = ((value['balance'] * rate * 30 + 1_825_000) // 3_650_000
                                      if rate is not None else None)
    value['revision'] = hashlib.sha256(json.dumps(item, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    return value


def check_revision(item, payload):
    if payload.get('revision') != debt_view(item)['revision']:
        raise L.LedgerError('다른 기록이 먼저 반영됐어요. 새로고침한 금액을 확인한 뒤 다시 저장해 주세요.')


def values(state, actor, payload):
    scope = payload.get('scope')
    kind = payload.get('type')
    if scope not in ('personal', 'shared') or kind not in ('loan', 'overdraft'):
        raise L.LedgerError('대출 종류와 보기 범위를 선택해 주세요.')
    borrower = member(state, payload.get('borrower'))
    if scope == 'personal' and borrower != actor:
        raise L.LedgerError('나만 보는 대출은 본인 명의로 기록해 주세요.')
    day = L.valid_day(payload.get('openingDay'))
    if day > L.now()[:10]:
        raise L.LedgerError('기준일은 오늘까지 선택할 수 있어요.')
    rate = payload.get('annualRateBps')
    if rate is not None and (type(rate) is not int or not 0 <= rate <= 10000):
        raise L.LedgerError('연 금리는 0~100% 범위에서 소수 둘째 자리까지 입력해 주세요.')
    original = payload.get('originalPrincipal')
    if original is not None:
        if kind != 'loan':
            raise L.LedgerError('처음 빌린 금액은 일반 대출에서 입력해 주세요.')
        original = L.money(original)
    return dict(name=L.text(payload.get('name'), '대출 이름', 60), type=kind, scope=scope, borrower=borrower,
                annualRateBps=rate, originalPrincipal=original,
                openingBalance=L.money(payload.get('openingBalance'), allow_zero=True), openingDay=day,
                limit=L.money(payload.get('limit'), allow_zero=kind == 'loan') if kind == 'overdraft' else 0)


def add_debt(state, actor, payload):
    member(state, actor)
    item = dict(id=identifier(payload.get('id')), owner=actor, **values(state, actor, payload), events=[])
    balance(item)
    existing = next((d for d in state.get('debts', []) if d['id'] == item['id']), None)
    if existing:
        if existing['owner'] != actor or existing.get('deleted') or any(existing.get(k) != v for k, v in item.items() if k != 'events'):
            raise L.LedgerError('다른 내용의 대출이 이미 있어요. 새로고침해 주세요.')
        return debt_view(existing)
    if len(state.get('debts', [])) >= 100:
        raise L.LedgerError('대출은 가계부당 100개까지 기록할 수 있어요.')
    state.setdefault('debts', []).append(item)
    return debt_view(item)


def has_records(state, item):
    return bool(item['events']) or any(e.get('loanID') == item['id'] for e in state['entries'])


def update_debt(state, actor, debt_id, payload):
    item = get_debt(state, actor, debt_id)
    if item['owner'] != actor:
        raise L.LedgerError('작성한 사람만 대출 정보를 바꿀 수 있어요.')
    changes = values(state, actor, {**item, **payload})
    # A lost successful PATCH response may be retried with its original revision.
    if all(item.get(k) == value for k, value in changes.items()):
        return debt_view(item)
    check_revision(item, payload)
    if has_records(state, item) and any(changes[k] != item[k] for k in ('scope','borrower','type','openingBalance','openingDay')):
        raise L.LedgerError('기록이 연결된 대출은 이름과 한도만 바꿀 수 있어요.')
    updated = {**item, **changes}
    balance(updated)
    item.update(changes)
    return debt_view(item)


def delete_debt(state, actor, debt_id, payload):
    item = get_debt(state, actor, debt_id)
    if item['owner'] != actor:
        raise L.LedgerError('작성한 사람만 대출을 삭제할 수 있어요.')
    check_revision(item, payload)
    if has_records(state, item):
        raise L.LedgerError('기록이 연결된 대출은 삭제할 수 없어요. 잘못된 기록은 먼저 취소해 주세요.')
    item['deleted'] = True
    return {}


def event_values(state, actor, item, payload):
    kind = payload.get('kind')
    if kind not in ('draw', 'transfer', 'repay', 'interest'):
        raise L.LedgerError('빌리기·돈 전달·상환·이자 중 선택해 주세요.')
    who = member(state, payload.get('member'))
    if item['scope'] == 'personal' and who != actor:
        raise L.LedgerError('나만 보는 대출은 본인의 기록만 남길 수 있어요.')
    day = L.valid_day(payload.get('day'))
    if not item['openingDay'] <= day <= L.now()[:10]:
        raise L.LedgerError('기준일부터 오늘까지의 날짜를 선택해 주세요.')
    interest = L.money(payload.get('interest', 0), allow_zero=True)
    if kind != 'repay' and interest:
        raise L.LedgerError('이자는 이자 기록 또는 상환 기록에서 입력해 주세요.')
    purpose = payload.get('purpose', 'general')
    note = payload.get('note', '')
    if purpose not in ('general','card_bill','living') or not isinstance(note, str) or len(note) > 200:
        raise L.LedgerError('사용 목적과 메모를 확인해 주세요.')
    return dict(id=identifier(payload.get('id')), owner=actor, kind=kind, amount=L.money(payload.get('amount')),
                interest=interest, day=day, member=who, purpose=purpose, note=note.strip())


def add_event(state, actor, debt_id, payload):
    item = get_debt(state, actor, debt_id)
    member(state, actor)
    event = event_values(state, actor, item, payload)
    if payload.get('importID') is not None or payload.get('linkExisting'):
        raise L.LedgerError('공개 서버는 대출에 알림을 연결하지 않아요.')
    existing = next((e for e in item['events'] if e['id'] == event['id']), None)
    if existing:
        if existing['voided'] or any(existing[k] != v for k, v in event.items()):
            raise L.LedgerError('다른 내용으로 이미 기록했거나 취소한 요청이에요. 새로 확인해 주세요.')
        return debt_view(item)
    check_revision(item, payload)
    event.update(entryID=None, voided=False)
    candidate = {**item, 'events': [*item['events'], event]}
    balance(candidate)
    interest = event['amount'] if event['kind'] == 'interest' else event['interest']
    if interest:
        trial = copy.deepcopy(state)
        expense = L.add_entry(trial, actor, dict(id=L.uid(), scope=item['scope'], payer=event['member'],
            kind='expense', funding='personal', amount=interest, note=item['name'] + ' · 이자', day=event['day'],
            category=next(c['id'] for c in L.effective_categories(state) if L.normal(c['name']) == '이자')))
        expense['debtEventID'] = event['id']
        event['entryID'] = expense['id']
    item['events'].append(event)
    if interest:
        state['entries'] = trial['entries']
    return debt_view(item)


def void_event(state, actor, debt_id, event_id, payload):
    item = get_debt(state, actor, debt_id)
    event = next((e for e in item['events'] if e['id'] == event_id and e['owner'] == actor), None)
    if not event:
        raise L.LedgerError('작성한 사람만 해당 기록을 취소할 수 있어요.')
    if event['voided']:
        return debt_view(item)
    check_revision(item, payload)
    trial = copy.deepcopy(item)
    next(e for e in trial['events'] if e['id'] == event_id)['voided'] = True
    balance(trial)
    expense = next((e for e in state['entries'] if e['id'] == event['entryID']), None)
    if expense and (expense.get('settlement') or any(e.get('refundOf') == expense['id'] and not e.get('voided') for e in state['entries'])):
        raise L.LedgerError('이미 정산했거나 환불이 연결된 이자는 취소할 수 없어요.')
    if expense:
        expense['voided'] = True
    event['voided'] = True
    return debt_view(item)
