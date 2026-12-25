#!/usr/bin/env python3
"""Cuts passages out of recorded human performances and writes bestiary/js/gestures-data.js, which oratory.js plays on
the philosophers.

    python3 tools/gestures/bake.py <folder of .bvh files>

The recordings are from the Carnegie Mellon University motion capture database (mocap.cs.cmu.edu, made with funding from
NSF EIA-0196217, free to use), in Bruce Hahne's BVH conversion: github.com/una-dinosauria/cmu-mocap, data/<subject>/.

Kept for each frame: how far each joint has turned, in the body's own frame, from standing with the arms straight out,
and how the hips sway. Walking about and slow turning are taken out, so that a passage can be played standing at a lectern.
"""
import base64, json, os, sys
import numpy as np

FPS = 30
JOINTS = ['Hips', 'LowerBack', 'Spine', 'Spine1', 'Neck1', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
          'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']
# name: recording, from, to (seconds), and `beat`, the moment the arm is flung out, for those that carry a spell.
# In a `beat` passage the right hand leads; oratory.js mirrors a passage for the left-handed.
CLIPS = {
    'listen':   ('18_08', .2, 9.8),
    'listen2':  ('142_15', 2, 10),
    # talking
    'explain':  ('19_08', .5, 4.95), 'insist': ('19_08', 4.9, 9.95), 'weigh': ('19_08', 10, 13.4),
    'open':     ('18_08', 9.9, 11.8), 'open2': ('18_08', 12.2, 13.8),
    'reason':   ('14_24', 5.6, 8.9), 'survey': ('14_24', 9.9, 15.2), 'lecture': ('14_24', 18.9, 23.4),
    'point':    ('14_25', 5.2, 9.9), 'count': ('14_25', 10.2, 14.6), 'beckon': ('14_25', 20.4, 24.2),
    'order':    ('13_26', 11, 15), 'accuse': ('13_26', 17.0, 20.6), 'wide': ('13_26', 8.6, 11.4),
    'quarrel':  ('19_10', .2, 3.8), 'quarrel2': ('18_10', .8, 3.9), 'dismiss': ('18_10', 3.6, 5.8), 'appeal': ('19_10', 5.2, 6.8),
    'argue':    ('80_48', 1.2, 8.3),
    'laugh':    ('79_70', .8, 5.9), 'guffaw': ('13_14', 9.0, 12.0),
    'conduct':  ('120_04', 10.8, 17.2), 'conduct2': ('120_04', 5.4, 9.4), 'adagio': ('120_04', 17.4, 21.8),
    # casting
    'summon':   ('14_25', .5, 3.3, 'beat'), 'hurl': ('13_27', 15.0, 17.3, 'beat'), 'heave': ('13_27', 3.7, 5.4, 'beat'),
    'sweep':    ('120_04', 2.0, 5.0, 'beat'), 'crescendo': ('120_04', 47.6, 50.2, 'beat'), 'slash': ('13_26', 3.2, 5.2, 'beat'),
    'allegro':  ('120_04', 40.8, 43.4, 'beat'), 'conjure': ('120_03', 1.9, 4.9, 'beat'),
    # the end of a fight
    'triumph':  ('13_27', 19.2, 23.3), 'triumph2': ('14_25', 16.4, 20.6), 'triumph3': ('120_04', 32.2, 35.4),
    'despair':  ('79_71', 1.0, 8.6),
}


def load(path):
    head, motion = open(path).read().split('MOTION')
    names, parent, offset, channels, stack = [], [], [], [], []
    for line in head.splitlines():
        w = line.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'):
            names.append(w[1]); parent.append(stack[-1] if stack else -1); stack.append(len(names) - 1); offset.append(None); channels.append(None)
        elif w[0] == 'End': stack.append(-2)
        elif w[0] == 'OFFSET' and stack[-1] != -2: offset[stack[-1]] = [float(x) for x in w[1:4]]
        elif w[0] == 'CHANNELS': channels[stack[-1]] = w[2:]
        elif w[0] == '}': stack.pop()
    rows = motion.strip().splitlines()
    return names, parent, np.array(offset), channels, np.array([r.split() for r in rows[2:]], float), float(rows[1].split()[-1])


def turn(axis, degrees):
    a = np.radians(degrees); c, s = np.cos(a), np.sin(a); o = np.zeros_like(a); i = o + 1
    m = {'X': [[i, o, o], [o, c, -s], [o, s, c]], 'Y': [[c, o, s], [o, i, o], [-s, o, c]], 'Z': [[c, -s, o], [s, c, o], [o, o, i]]}[axis]
    return np.array(m).transpose(2, 0, 1)


def solve(data):
    """World turn and place of every joint; frame 0 of these files is the T-pose."""
    names, parent, offset, channels, D, _ = data
    n = len(D); R = []; P = []; col = 0
    for j in range(len(names)):
        r = np.tile(np.eye(3), (n, 1, 1)); t = np.tile(offset[j], (n, 1))
        for c in channels[j]:
            v = D[:, col]; col += 1
            if c.endswith('position'): t[:, 'XYZ'.index(c[0])] += v
            else: r = r @ turn(c[0], v)
        k = parent[j]
        R.append(r if k < 0 else R[k] @ r); P.append(t if k < 0 else P[k] + np.einsum('fij,fj->fi', R[k], t))
    return R, P


def smooth(x, seconds, dt):
    """Gaussian along time, the ends held."""
    s = seconds / dt; k = int(3 * s) + 1; w = np.exp(-.5 * (np.arange(-k, k + 1) / s) ** 2); w /= w.sum()
    pad = np.pad(x, ((k, k),) + ((0, 0),) * (x.ndim - 1), 'edge')
    return np.stack([np.convolve(c, w, 'valid') for c in pad.reshape(len(pad), -1).T], 1).reshape(x.shape)


def quaternion(m):
    q = np.empty((len(m), 4))
    for f, a in enumerate(m):
        k = np.array([[a[0, 0] - a[1, 1] - a[2, 2], 0, 0, 0], [a[0, 1] + a[1, 0], a[1, 1] - a[0, 0] - a[2, 2], 0, 0],
                      [a[0, 2] + a[2, 0], a[1, 2] + a[2, 1], a[2, 2] - a[0, 0] - a[1, 1], 0],
                      [a[2, 1] - a[1, 2], a[0, 2] - a[2, 0], a[1, 0] - a[0, 1], np.trace(a)]]) / 3
        w, v = np.linalg.eigh(k); q[f] = v[:, -1]
    return q * np.where(q[:, 3:] < 0, -1, 1)


def main(folder):
    solved, out, table, at = {}, [], {}, 0
    for name, (rec, t0, t1, *beat) in CLIPS.items():
        if rec not in solved:
            d = load(os.path.join(folder, rec + '.bvh')); solved[rec] = (d, *solve(d))
        (names, _, _, _, _, dt), R, P = solved[rec]
        i = names.index; hips, leg = P[0][1:], np.ptp([P[i('LeftUpLeg')][0, 1], P[i('LeftFoot')][0, 1]])
        across = smooth((P[i('LeftUpLeg')] - P[i('RightUpLeg')])[1:], .55, dt); yaw = np.arctan2(-across[:, 2], across[:, 0])
        ahead = turn('Y', np.degrees(yaw)); back = ahead.transpose(0, 2, 1)
        sway = np.einsum('fij,fj->fi', back, hips - smooth(hips, .8, dt)) / leg
        sway[:, 1] = np.minimum(0, hips[:, 1] - np.quantile(hips[:, 1], .9)) / leg
        frames = np.clip(np.round(np.arange(t0, t1, 1 / FPS) / dt).astype(int), 0, len(hips) - 1)
        cols = [quaternion((back @ R[i(j)][1:] @ R[i(j)][0].T)[frames])[:, :3] for j in JOINTS]
        clip = np.concatenate(cols + [np.clip(sway[frames], -.99, .99)], 1)
        row = {'at': at, 'n': len(frames)}
        if beat:  # the hand's fastest upward or outward moment, plus a little: where the arm arrives
            h = (P[i('RightHand')] - P[i('RightArm')])[1:][frames]; h = np.einsum('fij,fj->fi', back[frames], h); up = h[:, 1]
            row['beat'] = round(float(np.argmax(up > up.max() - .12 * np.ptp(up))) / FPS, 2)
        table[name] = row; at += len(frames); out.append(clip)
    data = np.round(np.concatenate(out) * 32767).astype('<i2')
    path = os.path.join(os.path.dirname(__file__), '../../bestiary/js/gestures-data.js')
    with open(path, 'w') as f:
        f.write('// Written by tools/gestures/bake.py; do not edit. Recorded human movement for the philosophers (oratory.js).\n'
                '// The recordings come from mocap.cs.cmu.edu, a database created with funding from NSF EIA-0196217.\n'
                f'export const FPS={FPS},WIDTH={data.shape[1]},CLIPS={json.dumps(table, separators=(",", ":"))};\n'
                f"export const DATA='{base64.b64encode(data.tobytes()).decode()}';\n")
    print(len(table), 'passages,', round(at / FPS), 'seconds,', os.path.getsize(path) // 1000, 'kB'); print({k: v['beat'] for k, v in table.items() if 'beat' in v})


main(sys.argv[1])
