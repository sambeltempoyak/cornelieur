"""Lint the little-grace queue (data/daily-grace.json): what the lock screen will show, not just the data shape.

Run by the weekly scout before it commits, and by the workflow's grace job (log only).
Usage: python3 scripts/check_grace.py [--from YYYY-MM-DD] [--strict]
Checks items dated on/after --from (default: today in London). Exit 1 on any ERROR (with --strict, warnings too).
"""
import datetime, json, os, re, sys
from collections import Counter
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GRACE = os.path.join(ROOT, 'data', 'daily-grace.json')
VOICES = {'verse', 'writer', 'saint', 'saying', 'affirm', 'soothe', 'encourage', 'blessing', 'smile'}
BAD_STARTS = ['good morning', 'good night', 'good evening', 'hi ', 'hey', 'day off', "don't forget", 'remember to',
              'time to', 'you should', 'you must']
BAD_WORDS = r'applications?|apply|applying|interviews?|rejections?|rejected|phd|visa|deadlines?|cv|salary|jobs?|gym|calories?|diet'
SOFT_WORDS = r'weight|money|productive|hustle'
EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿]')
word = lambda w, text: re.search(rf'\b(?:{w})\b', text, re.I)
norm = lambda t: re.sub(r'^[\W_]+', '', t.lower())
first2 = lambda t: ' '.join(re.sub(r'[^\w\s]', '', t.lower()).split()[:2])
order = lambda x: (x['date'], x.get('slot') == 'night')
push = lambda x: x['push'] if isinstance(x.get('push'), dict) else {}
days = lambda x, y: (datetime.date.fromisoformat(x['date']) - datetime.date.fromisoformat(y['date'])).days
ptext = lambda x: (push(x).get('title') or '') + ' ' + (push(x).get('body') or '')


def check(items, start):
    items = sorted([x for x in items if x.get('date')], key=order)
    mine = [x for x in items if x['date'] >= start]
    out = []
    add = lambda x, level, msg: out.append((order(x), f"{x['date']} {x.get('slot', 'morning')}: {level} {msg}"))
    refs = Counter((x.get('verse') or {}).get('ref') for x in items)
    you = sum(norm(push(x).get('title') or '').startswith('you') for x in mine)
    if mine and you * 3 > len(mine):
        add(mine[0], 'WARNING', f'{you} of {len(mine)} titles start with "you" (more than a third)')
    for x in mine:
        i = items.index(x)
        p = push(x)
        title, body, voice = (p.get('title') or '').strip(), (p.get('body') or '').strip(), x.get('voice')
        err = lambda m: add(x, 'ERROR', m)
        warn = lambda m: add(x, 'WARNING', m)
        text = title + ' ' + body
        for k in ('title', 'body'):
            if not p.get(k): err(f'missing push.{k}')
        if not p: err('missing push')
        if len(title) > 40: err(f'title is {len(title)} chars (max 40)')
        elif len(title) > 32: warn(f'title is {len(title)} chars (target 32)')
        if len(body) > 150: err(f'body is {len(body)} chars (max 150)')
        elif len(body) > 110: warn(f'body is {len(body)} chars (target 110)')
        if voice not in VOICES: err(f'voice {voice!r} missing or not allowed')
        if i and voice and items[i - 1].get('voice') == voice: err(f'same voice ({voice}) as the slot before')
        if any(norm(title).startswith(b) for b in BAD_STARTS): err('title starts like a greeting or an order')
        if '!' in title: err('"!" in the title')
        m = word(BAD_WORDS, text)
        if m: err(f'avoid the word "{m.group(0)}" (the pressures of her search and work)')
        if word('should|must', title): err('"should"/"must" in the title')
        ref = (x.get('verse') or {}).get('ref')
        if voice == 'verse' and ref and ref not in body: err(f'voice verse but the body lacks the ref {ref}')
        if ref and refs[ref] > 1: err(f'verse {ref} is used by another item too')
        if title and any(y is not x and first2(push(y).get('title') or '') == first2(title) and abs(days(x, y)) <= 14 for y in items):
            warn(f'title starts like another within 14 days ("{first2(title)}")')
        if voice == 'saying':
            week = lambda y: datetime.date.fromisoformat(y['date']).isocalendar()[:2]
            wk = [y for y in items if y.get('voice') == 'saying' and week(y) == week(x)]
            if len(wk) > 1 and x is wk[0]: warn(f'{len(wk)} "saying" items in one Monday-Sunday week')
            if not word('saying|proverb', text): warn('voice saying, but neither "saying" nor "proverb" appears')
        if EMOJI.search(title): warn('emoji in the title')
        if word('should|must', body): warn('"should"/"must" in the body')
        m = word(SOFT_WORDS, text)
        if m: warn(f'the word "{m.group(0)}" (judging or hustling)')
        if voice in ('writer', 'saint'):
            by = ((x.get('quote') or {}).get('by') or '').split()
            if not by or not word(re.escape(by[-1]), text): warn(f'voice {voice}: the quoted name is not in the title or body')
        # the 2nd, 3rd... "Ocha" within any 7 days
        if 'ocha' in text.lower() and sum(1 for y in items if order(y) <= order(x) and 0 <= days(x, y) < 7 and 'ocha' in ptext(y).lower()) > 1:
            warn('"Ocha" appears more than once within 7 days')
    return [line for _, line in sorted(out, key=lambda t: t[0])], len(mine)


def main():
    a = sys.argv[1:]
    start = a[a.index('--from') + 1] if '--from' in a else datetime.datetime.now(ZoneInfo('Europe/London')).date().isoformat()
    lines, n = check(json.load(open(GRACE, encoding='utf-8')).get('items', []), start)
    for l in lines: print(l)
    e, w = sum(' ERROR ' in l for l in lines), sum(' WARNING ' in l for l in lines)
    print(f'Checked {n} items from {start}: {e} errors, {w} warnings.')
    sys.exit(1 if e or (w and '--strict' in a) else 0)


if __name__ == '__main__':
    main()
