"""Renders the creatures' sounds:  python3 tools/audio/creatures/build.py [creature ...] [--reel out.wav] [--sheet out.png] [--dry]
One mp3 per creature in bestiary/sounds/, all its parts one after another with silence between, and one index
(bestiary/js/creature-sounds.js) that says where each part begins. Needs numpy, scipy and ffmpeg (libmp3lame).

A creature is a class in flying.py, beasts.py, spirits.py, jinn.py, nile.py or south.py with methods strike(r,v), hit(r,v), cast(r), death(r).
  strike  its blow at the moment it lands (two versions, v=0 and 1): starts on the impact
  hit     how it takes a blow (two versions): its own body and voice
  cast    its spell. CAST[id] seconds in, the spell lands; put the release exactly there
  death   starts when it falls; the figure is through the floor after about 1.2 s"""
import sys, os, json, subprocess, wave, importlib, zlib
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
OUT = os.path.join(ROOT, 'bestiary/sounds'); INDEX = os.path.join(ROOT, 'bestiary/js/creature-sounds.js')
# When each spell lands, seconds after it begins (nocturne-combat.js, `spells`).
CAST = dict(anzu=.6, apep=.6, bahamut=.55, djinn=.48, fafnir=.58, falak=.6, garuda=.6, ghoul=.47, girtablilu=.6, huma=.6,
            humbaba=.5, ifrit=.54, jormungandr=.6, karkadann=.55, kraken=.33, kusarikku=.4, lamassu=.54, manticore=.47,
            marid=.54, mushussu=.43, nasnas=.6, pazuzu=.6, peri=.4, roc=.91, simurgh=.6, tiamat=.6, whitediv=.53, zahhak=.58,
            ammit=.52, anansi=.55, banshee=.56, bennu=.6, buffalo=.62, draugr=.5, fenrir=.5, grootslang=.6, ijapa=.52, jackal=.58,
            kholumolumo=.58, mummy=.5, ninki=.62, sasabonsam=.6, scarab=.66, sleipnir=.6, sobek=.55, sphinx=.6)
CAST['hai-uri'] = .52     # its class is hai_uri: Python allows no dash in a name
PARTS = ['strike0', 'strike1', 'hit0', 'hit1', 'cast', 'death']
LIMIT = dict(strike=.75, hit=.55, cast=2.1, death=2.1)      # seconds
LEVEL = dict(strike=-17., hit=-20., cast=-17., death=-16.)  # loudness (dB, K-weighted, loudest 200 ms)
GAP = .09


def books():
    out = {}
    for m in ('flying', 'beasts', 'spirits', 'jinn', 'nile', 'south'):
        try: mod = importlib.import_module(m)
        except ModuleNotFoundError as e:
            if e.name != m: raise
            continue
        out.update({k.replace('_', '-'): v for k, v in vars(mod).items() if isinstance(v, type) and k.replace('_', '-') in CAST})
    return out


def kweigh(x): return hp(x, 60) + .58 * hp(x, 1700)
def loud(x):
    k = kweigh(x) ** 2; w = min(len(k), n_(.2))
    c = np.cumsum(np.concatenate([[0], k])); return 10 * np.log10(np.max(c[w:] - c[:-w]) / n_(.2) + 1e-12)


def finish(x, kind):
    x = hp(np.nan_to_num(x), 35); x = x - .5 * lp(x, 130, 1)     # the music owns the deepest octave
    x = x[:n_(LIMIT[kind])]
    big = np.flatnonzero(np.abs(x) > np.max(np.abs(x)) * .004); x = x[:big[-1] + 1]     # drop a silent tail
    f = min(len(x) // 3, n_(.12 if kind in ('cast', 'death') else .05)); x[-f:] *= np.linspace(1, 0, f) ** 1.5
    a = n_(.0015); x[:a] *= np.linspace(0, 1, a)
    x = x / (np.max(np.abs(x)) + 1e-9)
    for _ in range(4):                       # up to its loudness, rounding off only the very tips
        x = x * 10 ** ((LEVEL[kind] - loud(x)) / 20)
        if np.max(np.abs(x)) > .9: x = np.tanh(x / .9) * .9
    return x


def render(cid, cls):
    o = cls(); parts = {}
    for p in PARTS:
        kind = p.rstrip('01'); r = np.random.default_rng(zlib.crc32((cid + p).encode()))
        parts[p] = finish(getattr(o, kind)(r, int(p[-1])) if kind in ('strike', 'hit') else getattr(o, kind)(r), kind)
    return parts


BANDS = np.geomspace(80, 14000, 19)
def print_of(x):
    """A sound's fingerprint: its spectrum in 18 bands over 5 slices of time, in dB."""
    x = fit(x, max(len(x) / SR, .2)); rows = []
    for s in np.array_split(x, 5):
        S = np.abs(np.fft.rfft(s * np.hanning(len(s)), 4096 if len(s) < 4096 else None)) ** 2; f = np.fft.rfftfreq(4096 if len(s) < 4096 else len(s), 1 / SR)
        rows.append([10 * np.log10(S[(f >= a) & (f < b)].sum() + 1e-7) for a, b in zip(BANDS, BANDS[1:])])
    v = np.array(rows); return np.maximum(v, v.max() - 45) - v.max()
def apart(a, b): return float(np.sqrt(np.mean((a - b) ** 2)))


def wav(path, x):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


def sheet(path, made):
    """Spectrograms, one row per creature, low notes at the bottom. The white line in a spell is its landing."""
    from PIL import Image, ImageDraw
    W, H = 330, 150; im = Image.new('RGB', (W * len(PARTS), H * len(made)), (12, 12, 16)); dr = ImageDraw.Draw(im)
    for j, (cid, parts) in enumerate(made.items()):
        for i, p in enumerate(PARTS):
            x = parts[p]; hop = int(SR * 2.1 / (W - 8)); q = np.pad(x, (512, 1024))
            S = np.array([np.abs(np.fft.rfft(q[k:k + 1024] * np.hanning(1024))) for k in range(0, len(q) - 1024, hop)]).T
            y = np.geomspace(60, 14000, H - 16)[::-1] / (SR / 2) * 512
            g = np.clip(20 * np.log10(S[y.astype(int)] / (S.max() + 1e-9) + 1e-6) + 60, 0, 60) / 60 * 255
            im.paste(Image.fromarray(g.astype(np.uint8)[:, :W - 8]), (i * W, j * H + 14)); dr.text((i * W + 3, j * H + 1), f'{cid} {p}', fill=(255, 210, 120))
            if p == 'cast': u = i * W + int(CAST[cid] * SR / hop); dr.line((u, j * H + 14, u, j * H + H - 3), fill=(255, 255, 255))
    im.save(path)


def main():
    args = sys.argv[1:]; reel = args[args.index('--reel') + 1] if '--reel' in args else None; dry = '--dry' in args
    pic = args[args.index('--sheet') + 1] if '--sheet' in args else None
    who = [a for a in args if not a.startswith('--') and a not in (reel, pic)]
    all_ = books(); bad = [w for w in who if w not in all_]
    if bad: sys.exit('No sounds written for ' + ', '.join(bad))
    os.makedirs(OUT, exist_ok=True)
    index = {}
    if os.path.exists(INDEX): index = json.loads(open(INDEX).read().split('SOUNDS=')[1].rstrip().rstrip(';'))
    made = {}; track = []; clock = 0; warn = []
    print(f'{"":12}{"":8} secs peak@  Hz   >300Hz  nearest')
    others = {c: render(c, k) for c, k in all_.items()}
    prints = {c: {p: print_of(x) for p, x in ps.items()} for c, ps in others.items()}
    for cid in who or sorted(all_):
        parts = others[cid]; made[cid] = parts
        at = .05; line = [np.zeros(n_(at))]; entry = {}
        for p, x in parts.items():
            S = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR)
            mid = S[f > 300].sum() / S.sum(); hz = (S * f).sum() / S.sum()
            e = np.convolve(x ** 2, np.ones(n_(.02)), 'same'); top = np.argmax(e) / SR
            kind = p.rstrip('01')
            near = min(((apart(prints[cid][p], prints[c][q]), c) for c in prints if c != cid for q in prints[c] if q.rstrip('01') == kind), default=(99, '-'))
            note = []
            if mid < .25: note.append('TOO LOW for a phone speaker')
            if near[0] < 6: note.append('TOO LIKE ' + near[1])
            if kind == 'cast' and abs(top - CAST[cid]) > .17: note.append(f'loudest at {top:.2f}, spell lands at {CAST[cid]}')
            if kind in ('strike', 'hit') and top > .12: note.append('impact comes late')
            if note: warn.append(f'{cid} {p}: ' + '; '.join(note))
            print(f'{cid:12}{p:8}{len(x)/SR:5.2f} {top:4.2f} {hz:6.0f} {mid*100:5.0f}%  {near[0]:4.1f} {near[1]:12}{"  <-- " + "; ".join(note) if note else ""}')
            entry[p] = [round(at, 4), round(len(x) / SR, 4)]
            line += [x, np.zeros(n_(GAP))]; at = sum(map(len, line)) / SR
            track += [x, np.zeros(n_(.45))]
        entry['lands'] = CAST[cid]; index[cid] = entry; track.append(np.zeros(n_(.6)))
        if not dry:
            tmp = f'/tmp/{cid}-{os.getpid()}.wav'; wav(tmp, np.concatenate(line))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '64k', '-ac', '1', '-map_metadata', '-1', f'{OUT}/{cid}.mp3'], check=True); os.remove(tmp)
    if not dry:
        body = ',\n'.join(f'"{c}":{json.dumps(index[c], separators=(",", ":"))}' for c in sorted(index))
        open(INDEX, 'w').write('// Written by tools/audio/creatures/build.py: where each sound begins in bestiary/sounds/<creature>.mp3, and how long it\n'
                               '// lasts, in seconds. `lands` is the moment in the spell when it reaches its victim. Do not edit by hand.\n'
                               'export const SOUNDS={\n' + body + '\n};\n')
    if reel: wav(reel, np.concatenate(track))
    if pic: sheet(pic, made)
    print('\n' + ('\n'.join(warn) if warn else 'Nothing to complain about.'))


main()
