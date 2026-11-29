"""AGORA audio toolkit (see docs/DEVLOG.md, "A new score"). Tiny orchestral composer: notes in beats -> per-stem MuseScore General renders -> EQ, shared hall, master -> mp3."""
import mido, subprocess, wave, numpy as np, os, random

SF2 = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
SR = 44100
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def P(s):
    if not isinstance(s, str): return s
    n = NAMES[s[0]]; i = 1
    while i < len(s) and s[i] in '#b':
        n += 1 if s[i] == '#' else -1; i += 1
    return n + 12 * (int(s[i:]) + 1)


# (bank, program)
GM = dict(harpsichord=(8, 6), glock=(0, 9), celesta=(0, 8), bells=(0, 14), organ=(0, 19),
          violin=(17, 40), viola=(17, 41), cello=(17, 42), bass=(17, 43),
          vlnfast=(20, 48), vln2fast=(25, 48), vlafast=(30, 48), celfast=(40, 48), cbfast=(50, 48),
          vlnslow=(21, 49), vlaslow=(31, 49), celslow=(41, 49), cbslow=(51, 49),
          vlntrem=(21, 44), celtrem=(41, 44),
          vlnpizz=(20, 45), vlapizz=(30, 45), celpizz=(40, 45), cbpizz=(50, 45), pizz=(0, 45),
          strings=(17, 48), slow=(17, 49), harp=(0, 46), timp=(0, 47), bdrum=(8, 116),
          choir=(17, 52), ooh=(17, 53), trumpet=(17, 56), trombone=(17, 57), tuba=(17, 58), mtrumpet=(17, 59),
          horn=(17, 60), brass=(17, 61), oboe=(17, 68), ehorn=(17, 69), bassoon=(17, 70), clarinet=(17, 71),
          piccolo=(17, 72), flute=(17, 73), castanets=(8, 115))
KIT = dict(orch=48, march=56, standard=0)
EXPR_BANKS = {17, 18, 21, 26, 31, 41, 51}


class Song:
    def __init__(s, bpm, bpb=4, seed=1, swing=0.0):
        s.bpm, s.bpb, s.ch, s.ev = bpm, bpb, {}, []
        s.rnd = random.Random(seed)

    def inst(s, name, ins, ch, vol=100, pan=64, stem='orch', drum=False, jit=.008, swell=0.0):
        """ins: key of GM, (bank, prog), or kit name when drum"""
        if drum: bank, prog = 0, KIT[ins] if isinstance(ins, str) else ins
        else: bank, prog = GM[ins] if isinstance(ins, str) else ins
        s.ch[name] = dict(bank=bank, prog=prog, ch=ch, vol=vol, pan=pan, stem=stem, drum=drum, jit=jit, swell=swell)

    def n(s, name, beat, dur, pitch, vel=90, hum=True):
        if isinstance(pitch, (list, tuple)):
            for p in pitch: s.n(name, beat, dur, p, vel, hum)
            return
        c = s.ch[name]
        j = s.rnd.gauss(0, c['jit']) * s.bpm / 60 if hum else 0  # seconds -> beats
        v = vel + (s.rnd.gauss(0, 7) if hum else 0)
        s.ev.append((max(0, beat + j), dur, name, int(P(pitch)), max(1, min(127, int(v)))))

    def seq(s, name, beat, items, vel=90, leg=1.0, phrase=0):
        """items: [(pitch|None, dur)]; phrase>0 adds a gentle arch of +-phrase velocity across the line"""
        tot = sum(d for _, d in items) or 1; b0 = beat
        for p, d in items:
            if p is not None:
                arch = phrase * np.sin(np.pi * (beat - b0) / tot) if phrase else 0
                s.n(name, beat, d * leg, p, vel + arch)
            beat += d
        return beat

    def cc(s, name, beat, ctrl, val):
        s.ev.append((beat, None, name, ctrl, int(max(0, min(127, val)))))

    def ramp(s, name, b0, b1, v0, v1, ctrl=2, steps=12):
        for i in range(steps + 1):
            s.cc(name, b0 + (b1 - b0) * i / steps, ctrl, v0 + (v1 - v0) * i / steps)

    def midi(s, path, stem=None, repeats=1, length=None, tail=8):
        tpb = 480
        mf = mido.MidiFile(ticks_per_beat=tpb); tr = mido.MidiTrack(); mf.tracks.append(tr)
        tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(s.bpm)))
        msgs = []
        names = [n for n, c in s.ch.items() if stem is None or c['stem'] == stem]
        for name in names:
            c = s.ch[name]; ch = c['ch']
            if not c['drum']:
                msgs.append((0, 0, mido.Message('control_change', channel=ch, control=0, value=c['bank'])))
            msgs.append((0, 0, mido.Message('program_change', channel=ch, program=c['prog'])))
            for ctl, v in ((7, c['vol']), (10, c['pan']), (91, 0), (93, 0), (11, 112), (2, 96)):
                msgs.append((0, 0, mido.Message('control_change', channel=ch, control=ctl, value=v)))
        L = length or 0
        sel = set(names)
        for r in range(repeats):
            off = r * L
            for b, d, name, p, v in s.ev:
                if name not in sel: continue
                c = s.ch[name]; ch = c['ch']
                t = int(round((b + off) * tpb))
                if d is None:
                    msgs.append((t, 1, mido.Message('control_change', channel=ch, control=p, value=v))); continue
                e = int(round((b + off + d) * tpb)) - 2
                if c['swell'] and d >= 1.0 and not c['drum']:   # automatic swell on long notes (expression presets)
                    k = 8
                    for i in range(k + 1):
                        tt = t + int((e - t) * i / k); x = i / k
                        val = 70 + c['swell'] * 57 * np.sin(np.pi * min(1, x * 1.25)) ** .8
                        msgs.append((tt, 1, mido.Message('control_change', channel=ch, control=2, value=int(min(127, val)))))
                msgs.append((t, 2, mido.Message('note_on', channel=ch, note=p, velocity=v)))
                msgs.append((max(t + 1, e), 0, mido.Message('note_off', channel=ch, note=p, velocity=0)))
        msgs.sort(key=lambda m: (m[0], m[1]))
        last = 0
        for t, _, m in msgs:
            m.time = t - last; last = t; tr.append(m)
        tr.append(mido.MetaMessage('end_of_track', time=int(tail * tpb)))
        mf.save(path)
        return len(names)

    def sec(s, beats):
        return beats * 60.0 / s.bpm


def render(mid, wav, gain=0.45):
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', str(gain), '-r', str(SR),
                    '-o', 'synth.reverb.active=0', '-o', 'synth.chorus.active=0', '-o', 'synth.polyphony=768',
                    '-F', wav, SF2, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def readwav(p):
    with wave.open(p) as w:
        n, c = w.getnframes(), w.getnchannels()
        x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
    return x.reshape(-1, c).astype(np.float64)


def writewav(p, x, sr=SR):
    x = np.clip(x, -1, 1)
    if x.ndim == 1: x = np.stack([x, x], 1)
    with wave.open(p, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def eq(x, bands):
    """zero-phase FFT EQ. bands: list of (kind, f, gain_db[, width_oct]) kind in peak/lowshelf/highshelf/hp/lp"""
    if not bands: return x
    N = len(x); X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(N, 1 / SR) + 1e-3
    g = np.zeros_like(f)
    for b in bands:
        k, fc, db = b[0], b[1], b[2]; w = b[3] if len(b) > 3 else 1.0
        lf = np.log2(f / fc)
        if k == 'peak': g += db * np.exp(-.5 * (lf / (w / 2)) ** 2)
        elif k == 'lowshelf': g += db / (1 + np.exp(lf * 4 / w))
        elif k == 'highshelf': g += db / (1 + np.exp(-lf * 4 / w))
        elif k == 'hp': g += np.minimum(0, 24 * lf)
        elif k == 'lp': g += np.minimum(0, -24 * lf)
    X *= (10 ** (g / 20))[:, None]
    return np.fft.irfft(X, n=N, axis=0)


_IR = {}


def hall_ir(rt=2.4, pre=.022, seed=3):
    key = (rt, pre)
    if key in _IR: return _IR[key]
    r = np.random.default_rng(seed); n = int((rt * 1.3) * SR); t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    for c in range(2):
        w = r.standard_normal(n)
        lo = eq(w[:, None], [('lp', 1800, 0)])[:, 0]; hi = w - lo
        dec_lo = np.exp(-6.9 * t / rt); dec_hi = np.exp(-6.9 * t / (rt * .45))
        e = lo * dec_lo + hi * dec_hi * .55
        e *= np.minimum(1, t / .06) ** 1.5  # diffuse build-up
        ir[:, c] = e
    # sparse early reflections
    for dl, g, c in ((.013, .5, 0), (.017, .45, 1), (.024, .38, 0), (.031, .35, 1), (.042, .3, 0), (.047, .28, 1), (.061, .22, 0), (.069, .2, 1)):
        ir[int(dl * SR), c] += g * 6
    ir = np.concatenate([np.zeros((int(pre * SR), 2)), ir])
    ir = eq(ir, [('hp', 120, 0), ('highshelf', 6000, -6)])
    ir /= np.sqrt(np.sum(ir ** 2) / 2)
    _IR[key] = ir
    return ir


def convolve(x, ir):
    N = len(x) + len(ir) - 1; n = 1 << (N - 1).bit_length()
    out = np.zeros((N, 2))
    for c in range(2):
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c], n) * np.fft.rfft(ir[:, c], n), n)[:N]
    return out


def glue(x, thr_db=-15, ratio=1.7, att=.02, rel=.25):
    """simple RMS bus compressor"""
    lvl = np.sqrt(np.mean(x ** 2, 1) + 1e-12)
    a, r = np.exp(-1 / (att * SR)), np.exp(-1 / (rel * SR))
    env = np.zeros_like(lvl); e = 0
    blk = 64
    for i in range(0, len(lvl), blk):
        v = lvl[i:i + blk].max(); c = a if v > e else r
        e = c * e + (1 - c) * v; env[i:i + blk] = e
    db = 20 * np.log10(env + 1e-9); over = np.maximum(0, db - thr_db)
    gain = 10 ** (-over * (1 - 1 / ratio) / 20)
    return x * gain[:, None]


def finish(x, rms=.15, peak=.9):
    x = glue(x)
    x = x * (rms / (np.sqrt(np.mean(x ** 2)) + 1e-9))
    x = np.tanh(x * .9) / np.tanh(.9)
    return x * (peak / (np.max(np.abs(x)) + 1e-9))


def enc(wav, out, kbps=112):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', out], check=True)


DEFAULT_STEMS = dict(orch=dict(db=0, send=.32, eq=[]))


def mixdown(song, name, tmp, repeats, length, tail, stems, rt=2.4):
    used = {c['stem'] for c in song.ch.values()}
    dry = None; wet = None
    for st in used:
        cfg = stems.get(st, DEFAULT_STEMS['orch'])
        mid = f'{tmp}/{name}_{st}.mid'; wavp = f'{tmp}/{name}_{st}.wav'
        song.midi(mid, stem=st, repeats=repeats, length=length, tail=tail)
        render(mid, wavp)
        x = eq(readwav(wavp), cfg.get('eq', [])) * 10 ** (cfg.get('db', 0) / 20)
        if dry is None: dry = np.zeros((0, 2)); wet = np.zeros((0, 2))
        n = max(len(dry), len(x))
        dry = np.pad(dry, ((0, n - len(dry)), (0, 0))); wet = np.pad(wet, ((0, n - len(wet)), (0, 0)))
        dry[:len(x)] += x; wet[:len(x)] += x * cfg.get('send', .3)
    rv = convolve(wet, hall_ir(rt))
    out = np.zeros((len(rv), 2)); out[:len(dry)] += dry; out += rv * .55
    return out


def make_loop(song, name, outdir, bars, tmp, overlap=0.5, kbps=112, stems=None, rms=.15, rt=2.4):
    L = bars * song.bpb
    x = mixdown(song, name, tmp, 2, L, 8, stems or DEFAULT_STEMS, rt)
    a = int(round(song.sec(L) * SR))
    seg = finish(x[a:2 * a + int(overlap * SR)], rms)
    o = f'{tmp}/{name}.wav'; writewav(o, seg)
    enc(o, f'{outdir}/{name}.mp3', kbps)
    return song.sec(L)


def make_sting(song, name, outdir, beats, tmp, fade=0.6, kbps=112, rms=0.14, stems=None, rt=2.2, tail_s=1.6):
    x = mixdown(song, name, tmp, 1, beats, 6, stems or DEFAULT_STEMS, rt)
    nz = np.where(np.max(np.abs(x), 1) > 1e-3)[0]
    st = max(0, nz[0] - 50) if len(nz) else 0
    end = min(len(x), st + int((song.sec(beats) + tail_s) * SR))
    x = x[st:end]
    f = int(fade * SR); x[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    x = finish(x, rms)
    o = f'{tmp}/{name}.wav'; writewav(o, x)
    enc(o, f'{outdir}/{name}.mp3', kbps)
    return len(x) / SR
