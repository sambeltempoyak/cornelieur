"""Send the "little grace" (morning or night) as a notification to every phone in config/push-subscriptions.json.

Runs from the workflow's "grace" job. Six crons call it: winter (GMT) and summer (BST) versions of an early morning
run (~08:00), a late-morning run (~09:30, which only sends on day-off mornings) and a night run (~23:00); the script
sends only when the cron that fired matches the season (see CRONS). A manual run ("Run workflow", grace = morning/night)
always sends, at once. The little random wait that makes the time vary lives here (after the season check, so the
off-season cron exits at once instead of sleeping): night 0-45 min, late morning 0-25 min.

What the lock screen shows is the item's `push` {title, body, silent?} in data/daily-grace.json: the bold first line is
the message itself. Old items without `push` still work: derive() makes a title and body from `line`.
Needs the GitHub secret VAPID_PRIVATE_KEY (base64url, 32 bytes): the private half of
the key whose public half is VAPID_PUBLIC in js/grace.js. That one key does two jobs:
  1. it opens the sealed subscriptions (the app seals each one with ECDH P-256 -> SHA-256 -> AES-GCM; see seal() in js/grace.js);
  2. it signs the push (VAPID), which Apple and Google require.
Without the secret, or with no subscriptions yet, it says so and exits quietly (never fails the run).

Test without sending:  python3 scripts/send_grace.py --dry-run [--slot morning|night] [--date YYYY-MM-DD] [--no-wait]
Pretend it is another moment (London time, tests only):  GRACE_NOW=2026-12-08T00:20 GRACE_CRON='57 22 * * *' python3 scripts/send_grace.py --dry-run
"""
import base64, datetime, hashlib, json, os, random, re, sys, time
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GRACE = os.path.join(ROOT, 'data', 'daily-grace.json')
SUBS = os.path.join(ROOT, 'config', 'push-subscriptions.json')
APP = 'https://sambeltempoyak.github.io/cornelieur/'
DAY = 86400
# The grace arrives without a sound and waits on the lock screen; set False to bring the sound back.
DEFAULT_SILENT = True
# cron string -> (slot, season, late). Keep in step with the 'schedule' list in the workflow.
# late = the ~09:30 run, which sends only on day-off mornings (the early run sends on all the others).
CRONS = {'52 7 * * *': ('morning', 'winter', False), '52 6 * * *': ('morning', 'summer', False),
         '57 22 * * *': ('night', 'winter', False), '57 21 * * *': ('night', 'summer', False),
         '32 9 * * *': ('morning', 'winter', True), '32 8 * * *': ('morning', 'summer', True)}
MAX_WAIT = {'night': 45 * 60, 'late': 25 * 60}   # seconds: the random delay per kind of run
TTL = {'morning': 4 * 3600, 'night': 3 * 3600}   # a night grace must never turn up the next morning
TITLE_MAX, BODY_MAX = 40, 150                    # hard caps; longer is cut with an ellipsis
TITLE_SOFT, BODY_SOFT = 32, 110                  # targets; longer only earns a note in the log
FALLBACK_TITLES = {'morning': ['A little grace for today', 'Something gentle for today', 'For your morning'],
                   'night': ['A little grace for tonight', 'Something gentle for tonight', 'For your night']}


def unb64u(s):
    return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


LONDON = ZoneInfo('Europe/London')


def london_now():
    """Now in London; GRACE_NOW (e.g. 2026-12-08T00:20, London time) fakes it for tests."""
    fake = os.environ.get('GRACE_NOW', '').strip()
    if fake:
        return datetime.datetime.fromisoformat(fake).replace(tzinfo=LONDON)
    return datetime.datetime.now(LONDON)


def slot_date(now, slot):
    """The date a run is for. A night cron that fires late, after midnight, must still send that night's item, not tomorrow's."""
    if slot == 'night' and now.hour < 5:
        return (now.date() - datetime.timedelta(days=1)).isoformat()
    return now.date().isoformat()


def slot_of(x):
    return 'night' if x.get('slot') == 'night' else 'morning'


def pick_for(items, date, slot='morning'):
    """Same rule as pickFor() in js/grace.js: this date's item for the slot, else rotate through earlier ones of that slot."""
    items = sorted([x for x in items if x.get('date') and x.get('line') and slot_of(x) == slot], key=lambda x: x['date'])
    for x in items:
        if x['date'] == date:
            return x
    past = [x for x in items if x['date'] < date] or items
    if not past:
        return None
    n = int(datetime.datetime.fromisoformat(date).replace(tzinfo=datetime.timezone.utc).timestamp()) // DAY
    return past[n % len(past)]


def season_now(now):
    off = now.utcoffset()
    return 'summer' if off and off.total_seconds() else 'winter'


def private_key(raw_b64u):
    from cryptography.hazmat.primitives.asymmetric import ec
    return ec.derive_private_key(int.from_bytes(unb64u(raw_b64u), 'big'), ec.SECP256R1())


def open_sealed(sealed, priv):
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    epk = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), unb64u(sealed['epk']))
    key = hashlib.sha256(priv.exchange(ec.ECDH(), epk)).digest()
    return json.loads(AESGCM(key).decrypt(unb64u(sealed['iv']), unb64u(sealed['ct']), None))


def day_number(date):
    return int(datetime.datetime.fromisoformat(date).replace(tzinfo=datetime.timezone.utc).timestamp()) // DAY


def derive(g, slot, date):
    """Title and body for an item without `push`, made from its `line`. Never a greeting, never a bare verse reference."""
    line, verse = g['line'].strip(), g.get('verse') or {}
    for m in re.finditer(r'; |: | — ', line):
        left, right = line[:m.start()], line[m.end():].strip()
        if 8 <= len(left) <= 40 and right:
            title = left.rstrip(' ,;:—')
            return (title if title[-1:] in '.!?…' else title + '.'), right[0].upper() + right[1:]
    if len(line) <= 40:
        quote = f"“{verse.get('text', '')}” — {verse.get('ref', '')}"
        return line, quote if verse.get('text') and len(quote) <= 140 else ''
    titles = FALLBACK_TITLES[slot]
    return titles[day_number(date) % len(titles)], line


def cap(text, n, what):
    """Collapse whitespace; hard-cut at the last space before n with an ellipsis (and warn)."""
    text = ' '.join(text.split())
    if len(text) <= n:
        return text
    print(f'WARNING: {what} is {len(text)} chars (hard cap {n}); cut.')
    return text[:n - 1].rsplit(' ', 1)[0].rstrip(' ,;:—') + '…'


def message(g, slot, date):
    p = g.get('push') if isinstance(g.get('push'), dict) else {}
    d_title, d_body = derive(g, slot, date)
    title = cap(p.get('title') or g.get('title') or d_title, TITLE_MAX, 'title')
    body = cap(p.get('body') or d_body, BODY_MAX, 'body')
    if len(title) > TITLE_SOFT: print(f'Note: title is {len(title)} chars (target {TITLE_SOFT}).')
    if len(body) > BODY_SOFT: print(f'Note: body is {len(body)} chars (target {BODY_SOFT}).')
    silent = p['silent'] if isinstance(p.get('silent'), bool) else DEFAULT_SILENT
    return {'title': title, 'body': body, 'url': APP + '#/home', 'tag': 'grace', 'silent': silent}


def is_day_off(items, date, rhythm):
    """The item's own kind wins; with no morning item for that date, fall back on the weekly rhythm (Tue/Thu)."""
    for x in items:
        if x.get('date') == date and slot_of(x) == 'morning':
            return x.get('kind') == 'dayoff'
    wd = datetime.date.fromisoformat(date).strftime('%a').lower()
    return wd in [d.lower() for d in rhythm.get('daysOff', ['tue', 'thu'])]


def main():
    args = sys.argv[1:]
    dry = '--dry-run' in args
    now = london_now()   # once, before any waiting
    cron = os.environ.get('GRACE_CRON', '').strip()
    slot = args[args.index('--slot') + 1] if '--slot' in args else os.environ.get('GRACE_SLOT', '').strip()
    late, wait = False, 0
    if cron:
        if cron not in CRONS:
            print(f'Cron "{cron}" is not a grace cron; nothing to do.'); return
        slot, season, late = CRONS[cron]
        if season != season_now(now):
            print(f'{slot}: this is the {season}-time cron and London is on {season_now(now)} time; the other cron sends.'); return
        wait = random.randint(0, MAX_WAIT['night' if slot == 'night' else 'late']) if (slot == 'night' or late) else 0
    if slot not in ('morning', 'night'):
        slot = 'night' if now.hour >= 17 or now.hour < 5 else 'morning'
    date = args[args.index('--date') + 1] if '--date' in args else slot_date(now, slot)
    data = json.load(open(GRACE, encoding='utf-8'))
    items = data.get('items', [])
    if cron and slot == 'morning':
        off = is_day_off(items, date, data.get('rhythm', {}))
        if not late and off:
            print(f'{date} morning: day off, the late-morning run sends (~09:30).'); return
        if late and not off:
            print(f'{date} morning: not a day off; the 08:00 run sent it.'); return
    if '--no-wait' in args or dry:
        wait_note, wait = f'Would have waited {wait}s before sending.' if wait else '', 0
    else:
        wait_note = ''
    g = pick_for(items, date, slot)
    if not g:
        print('No grace items at all; nothing to send.'); return
    msg = message(g, slot, date)
    print(f"{date} {slot}: voice {g.get('voice', '-')} · title ({len(msg['title'])}) {msg['title']!r} · body ({len(msg['body'])}) {msg['body']!r}")
    if g['date'] != date:
        print('  (no item dated today: rotated an earlier one. The weekly scout should refill data/daily-grace.json.)')
    if wait_note: print(wait_note)
    subs = []
    if os.path.exists(SUBS):
        subs = [s for s in json.load(open(SUBS, encoding='utf-8')).get('subs', []) if s.get('sealed')]
    key = os.environ.get('VAPID_PRIVATE_KEY', '').strip()
    if dry:
        print('Dry run, would send:', json.dumps(msg, ensure_ascii=False), f'to {len(subs)} device(s)'); return
    if not key:
        print('VAPID_PRIVATE_KEY secret is not set yet: nothing sent (see README, "Morning grace").'); return
    if not subs:
        print('No phones in config/push-subscriptions.json yet: nothing sent.'); return
    if wait:
        print(f'Waiting {wait}s before sending'); sys.stdout.flush(); time.sleep(wait)
    from pywebpush import webpush, WebPushException
    from py_vapid import Vapid02
    priv = private_key(key)
    vapid = Vapid02(private_key=priv)
    sent = 0
    for s in subs:
        label = f"{s.get('device', 'device')} added {s.get('added', '?')}"
        try:
            sub = open_sealed(s['sealed'], priv)
        except Exception as e:
            print(f'  {label}: could not open (sealed with another key?): {e}'); continue
        try:
            webpush(sub, json.dumps(msg, ensure_ascii=False), vapid_private_key=vapid,
                    vapid_claims={'sub': 'https://sambeltempoyak.github.io'}, ttl=TTL[slot], headers={'Urgency': 'normal'})
            sent += 1; print(f'  {label}: sent')
        except WebPushException as e:
            code = e.response.status_code if e.response is not None else '?'
            hint = ' (gone: she turned it off or reinstalled; the app re-saves a new one when she next opens Today)' if code in (404, 410) else ''
            print(f'  {label}: push refused, HTTP {code}{hint}')
        except Exception as e:
            print(f'  {label}: error {e}')
    print(f'Sent to {sent} of {len(subs)} device(s).')


if __name__ == '__main__':
    main()
