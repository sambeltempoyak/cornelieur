"""Send the "little grace" (morning or night) as a notification to every phone in config/push-subscriptions.json.

Runs from the workflow's "grace" job. Four crons call it: two per slot, one for winter (GMT) and one for summer (BST),
so it always lands near 08:00 and 23:00 London time; the script sends only when the cron that fired matches the season
(see CRONS). A manual run ("Run workflow", grace = morning/night) always sends. Needs the GitHub secret VAPID_PRIVATE_KEY (base64url, 32 bytes): the private half of
the key whose public half is VAPID_PUBLIC in js/grace.js. That one key does two jobs:
  1. it opens the sealed subscriptions (the app seals each one with ECDH P-256 -> SHA-256 -> AES-GCM; see seal() in js/grace.js);
  2. it signs the push (VAPID), which Apple and Google require.
Without the secret, or with no subscriptions yet, it says so and exits quietly (never fails the run).

Test without sending:  python3 scripts/send_grace.py --dry-run [--slot morning|night] [--date YYYY-MM-DD]
"""
import base64, datetime, hashlib, json, os, sys
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GRACE = os.path.join(ROOT, 'data', 'daily-grace.json')
SUBS = os.path.join(ROOT, 'config', 'push-subscriptions.json')
APP = 'https://sambeltempoyak.github.io/cornelieur/'
DAY = 86400
# cron string -> (slot, season). Keep in step with the 'schedule' list in the workflow.
CRONS = {'52 7 * * *': ('morning', 'winter'), '52 6 * * *': ('morning', 'summer'),
         '57 22 * * *': ('night', 'winter'), '57 21 * * *': ('night', 'summer')}
TITLES = {'morning': 'Good morning, Ocha 🌸', 'night': 'Good night, Ocha 🌙'}


def unb64u(s):
    return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


def london_today():
    return datetime.datetime.now(ZoneInfo('Europe/London')).date().isoformat()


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


def season_now():
    off = datetime.datetime.now(ZoneInfo('Europe/London')).utcoffset()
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


def message(g, slot):
    ref = g['verse']['ref']
    return {'title': g.get('title') or TITLES[slot], 'body': f"{g['line']}\n— {ref}", 'url': APP + '#/home',
            'tag': f"grace-{g['date']}-{slot}"}


def main():
    args = sys.argv[1:]
    dry = '--dry-run' in args
    date = args[args.index('--date') + 1] if '--date' in args else london_today()
    cron = os.environ.get('GRACE_CRON', '').strip()
    slot = args[args.index('--slot') + 1] if '--slot' in args else os.environ.get('GRACE_SLOT', '').strip()
    if cron:
        if cron not in CRONS:
            print(f'Cron "{cron}" is not a grace cron; nothing to do.'); return
        slot, season = CRONS[cron]
        if season != season_now():
            print(f'{slot}: this is the {season}-time cron and London is on {season_now()} time; the other cron sends.'); return
    if slot not in ('morning', 'night'):
        slot = 'night' if datetime.datetime.now(ZoneInfo('Europe/London')).hour >= 17 else 'morning'
    items = json.load(open(GRACE, encoding='utf-8')).get('items', [])
    g = pick_for(items, date, slot)
    if not g:
        print('No grace items at all; nothing to send.'); return
    msg = message(g, slot)
    print(f"{date} {slot}: {g['date']} · {g['verse']['ref']} · {g['line']}")
    if g['date'] != date:
        print('  (no item dated today: rotated an earlier one. The weekly scout should refill data/daily-grace.json.)')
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
                    vapid_claims={'sub': 'https://sambeltempoyak.github.io'}, ttl=6 * 3600, headers={'Urgency': 'normal'})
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
