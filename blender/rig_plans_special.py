# Wings, serpents and many-legged insects for rig-creature.py, which reads this file in after its own skeleton and shares every
# name with it (so this is not a script by itself). Settings and how to use them: blender/creatures/README.md, "Unusual bodies".
#   "insect"   any number of jointed legs that stand out sideways, two-bone reach for each, and forelegs that may hold something rigid
#   "serpent"  a body laid along the ground as a curve that a wave travels down, the front third held upright
#   "winged"   two legs, and wings of several bones (feathers or bat skin) that spread, beat and fold
SPECIAL, ROLL = {'insect', 'serpent', 'winged'}, {}
LIMBS, WINGS, PINNED, SMOOTH = {}, {}, {}, []

if PLAN in SPECIAL:
    for k, c in SET.get('limbs', {}).items(): LIMBS[k] = (chain(k, c.get('parent', 'root'), c['points']), c)     # hip, knee, ankle, tip
    for k, c in SET.get('held', {}).items(): bone(k, c['parent'], *c['points'])      # a rigid thing between two forelegs: it hangs from one claw, and both are steered to it
    for k, c in SET.get('wings', {}).items():                                                                    # shoulder, elbow, wrist, and on to the tip; fingers and feather fans hang from it
        WINGS[k] = chain(k, c.get('parent', CHEST), c['points'])
        for b in WINGS[k]: ROLL[b] = (1, 0, 0)
    for k, c in SET.get('fans', {}).items():
        WINGS[k] = chain(k, c['parent'], c['points'])
        for b in WINGS[k]: ROLL[b] = (1, 0, 0)
    for names in SET.get('smooth', []): SMOOTH.append([(n, p[0] == '-') for p in ([names] if isinstance(names, str) else names) for n in (ORDER[::-1] if p[0] == '-' else ORDER) if n == p.lstrip('-') or n.startswith(p.lstrip('-') + '_')])     # "-tail" runs from its tip

# ------------------------------------------------------------------ wing cases: cut free along a line, with a back under them and hind wings folded inside
def wing_cases(c):
    import bmesh
    global REST
    me = OB.data; me.corner_normals; nrm = np.array([n.vector for n in me.corner_normals]); P = coords(OB)
    F = [tuple(p.vertices) for p in me.polygons]; mid = np.array([P[list(f)].mean(0) for f in F]); ex, ez = np.array(c['edge'], float).T
    up = (mid[:, 0] < c['front']) & (mid[:, 2] > np.interp(-mid[:, 0], -ex, ez))
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table(); part = bm.verts.layers.int.new('part'); nl = bm.loops.layers.float_vector.new('keep'); uvl = bm.loops.layers.uv.active
    i = 0
    for f in bm.faces:
        for l in f.loops: l[nl] = Vector(nrm[i]); i += 1
    for v in {v for f, u in zip(F, up) if u for v in f} & {v for f, u in zip(F, up) if not u for v in f}:      # a clean edge: the cut follows the line, not the triangles
        q = bm.verts[v].co; z = float(np.interp(-q.x, -ex, ez)); dz, dx = z - q.z, c['front'] - q.x
        if abs(dz) < abs(dx): q.z += max(-.014, min(.014, dz))
        else: q.x += max(-.014, min(.014, dx))
    bm.verts.ensure_lookup_table(); P = np.array([v.co for v in bm.verts])
    cx, cz = c.get('centre', [-.3, .85]); case = [f for f, u in zip(bm.faces, up) if u]
    rim = P[sorted({v for f, u in zip(F, up) if u for v in f} & {v for f, u in zip(F, up) if not u for v in f})]
    # the back underneath: the same surface drawn a little inward, except along the cut
    dup = bmesh.ops.duplicate(bm, geom=case); new = [g for g in dup['geom'] if isinstance(g, bmesh.types.BMFace)]; bmesh.ops.remove_doubles(bm, verts=list({v for f in new for v in f.verts}), dist=1e-6); new = [f for f in new if f.is_valid]
    for v in {v for f in new for v in f.verts}:
        p = np.array(v.co); d = np.linalg.norm(rim - p, axis=1).min(); k = 1 - c.get('inset', .06) * ease(d / .10); q = V(cx, 0, cz) + (p - V(cx, 0, cz)) * k; v.co = Vector(q); v[part] = 1
    soft = [v for f in new for v in f.verts if np.linalg.norm(rim - np.array(v.co), axis=1).min() > 1e-6]; soft = list(set(soft))
    for _ in range(40): bmesh.ops.smooth_vert(bm, verts=soft, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bu, bv = c.get('back_uv', [.5, .5])
    for f in new:
        for l in f.loops: l[uvl].uv = (bu + .02 * l.vert.co.x, bv + .02 * l.vert.co.y)
    # split the two cases from the body and from each other
    for s, n in ((1, 2), (-1, 3)):
        half = [f for f in case if f.calc_center_median().y * s > 0]; r = bmesh.ops.split(bm, geom=half)
        half = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]; case = [f for f in case if f.is_valid] 
        for v in {v for f in half for v in f.verts}: v[part] = n; v.co.z += 4e-5 * n
    # hind wings: a thin gold sheet laid just under each case, with raised veins
    if 'wing' in c:
        from mathutils.bvhtree import BVHTree
        tree = BVHTree.FromPolygons([Vector(p) for p in P], F); w = c['wing']; nu, nv = 34, 13; gu, gv = w['uv']
        for s, n in ((1, 4), (-1, 5)):
            grid = []
            for a in range(nu + 1):
                u = a / nu; x = w['front'] + (w['back'] - w['front']) * u; lo_, hi_ = .035, .035 + w['width'] * (math.sin(math.pi * min(1, .12 + .80 * u)) ** .6); row = []
                for b in range(nv + 1):
                    v_ = b / nv; y = lo_ + (hi_ - lo_) * v_; hit = tree.ray_cast(Vector((x, s * y, 3)), Vector((0, 0, -1)))[0]; z = (hit.z if hit else cz + .2)
                    top = V(x, s * y, z); d = top - V(cx, 0, cz); vein = .5 + .5 * math.cos(TAU * v_ * 4 + 2.5 * u)
                    q = bm.verts.new(Vector(V(cx, 0, cz) + d * (1 - w.get('deep', .035) + .008 * vein))); q[part] = n; row.append((q, vein, u, v_))
                grid.append(row)
            for a in range(nu):
                for b in range(nv):
                    qs = [grid[a][b], grid[a + 1][b], grid[a + 1][b + 1], grid[a][b + 1]]; qs = qs if s < 0 else qs[::-1]
                    f = bm.faces.new([q[0] for q in qs]); f.smooth = True
                    for l, q in zip(f.loops, qs): l[uvl].uv = (gu + w.get('spread', .02) * (q[2] - .5), gv + w.get('spread', .02) * (q[3] - .5) + .004 * q[1])
    bm.normal_update()
    for f in bm.faces:
        if any(v[part] in (1, 4, 5) for v in f.verts):
            for l in f.loops: l[nl] = l.vert.normal
    bm.to_mesh(me); bm.free()
    keep = np.empty(len(me.loops) * 3); me.attributes['keep'].data.foreach_get('vector', keep); tag = np.empty(len(me.vertices), int); me.attributes['part'].data.foreach_get('value', tag)
    me.attributes.remove(me.attributes['keep']); me.attributes.remove(me.attributes['part']); bmesh.ops; me.normals_split_custom_set([tuple(n) for n in keep.reshape(-1, 3)])
    for n, b in enumerate(('back', 'case_L', 'case_R', 'hind_L', 'hind_R'), 1): PINNED[c.get('body', 'spine_01') if b == 'back' else b] = np.where(tag == n)[0]
    REST = coords(OB); print('CLIP wing cases cut:', int(up.sum()), 'triangles;', len(me.polygons), 'in all')
if PLAN in SPECIAL and 'cases' in SET: wing_cases(SET['cases'])

# ------------------------------------------------------------------ skin weights: every bone is a rounded rod of its own thickness, and neighbours blend where rods meet
def special_skin():
    T, _ = triangles(OB); uniq, inv = np.unique(np.round(REST, 5), axis=0, return_inverse=True); inv = inv.ravel(); P = uniq; Tq = inv[T]
    h = float((P.max(0) - P.min(0)).max()) / style('voxels', 150); grid, lo = solid(P, Tq, h)
    idx = -np.ones(grid.shape, int); cells = np.argwhere(grid); idx[tuple(cells.T)] = np.arange(len(cells)); rows, cols, val = [], [], []
    for d in [(1,0,0),(0,1,0),(0,0,1),(1,1,0),(1,-1,0),(1,0,1),(1,0,-1),(0,1,1),(0,1,-1),(1,1,1),(1,1,-1),(1,-1,1),(1,-1,-1)]:
        q = cells + d; ok = ((q >= 0) & (q < grid.shape)).all(1); j = np.full(len(cells), -1); j[ok] = idx[tuple(q[ok].T)]; m = j >= 0
        rows.append(np.where(m)[0]); cols.append(j[m]); val.append(np.full(m.sum(), h * math.sqrt(sum(c * c for c in d))))
    G = sparse.coo_matrix((np.concatenate(val), (np.concatenate(rows), np.concatenate(cols))), shape=(len(cells),) * 2).tocsr(); centres = cells * h + lo
    at = idx[tuple(((P - lo) / h).round().astype(int).T)]; names = [n for n in ORDER if n != 'root']; D = np.full((len(P), len(names)), 9.)
    for k, n in enumerate(names):
        a, b = BONES[n].head, BONES[n].tail; line = a + np.linspace(0.02, .98, max(2, int(np.linalg.norm(b - a) / h) + 1))[:, None] * (b - a); seeds = set()
        for p in line: d = np.linalg.norm(centres - p, axis=1); i = int(d.argmin()); seeds.add(i) if d[i] < 5 * h else None
        ld = np.linalg.norm(P - (a + np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a)), axis=1)
        if not seeds: D[:, k] = ld + .3; continue      # a bone outside the body: only what is pinned to it moves with it
        dist = csgraph.dijkstra(G, directed=False, indices=sorted(seeds), min_only=True)[at]; near = np.isfinite(dist); D[near, k] = np.maximum(dist[near] - h, ld[near]); D[~near, k] = ld[~near] + .02
    allow = np.ones_like(D, bool); pin = np.full(len(P), -1)
    for r in SET.get('regions', []):
        where = in_region(P, r); hit = np.array([any(n == b or n.startswith(b + '_') for b in r['bones']) for n in names])
        if r.get('not'): allow[np.ix_(where, hit)] = False
        else: allow[np.ix_(where, ~hit)] = False
        if r.get('only'): allow[np.ix_(~where, hit)] = False      # and these bones nowhere else
        if r.get('rigid'): pin[where] = names.index(r['bones'][0])
    for b in PINNED: allow[:, names.index(b)] &= b.startswith('spine')     # only its own cut piece moves with a wing case
    for b, v in PINNED.items(): pin[inv[v]] = names.index(b)
    allow[np.arange(len(P))[pin >= 0], pin[pin >= 0]] = True
    D[~allow] = 99.; given = SET.get('radius', {}); R = np.array([next((given[g] for g in (n, n.rsplit('_', 1)[0]) if g in given), -1.) for n in names]); auto = R < 0; R[auto] = .03
    for lap in range(6):      # how thick each rod is: the middle distance of the skin it ends up owning
        own = (D - R).argmin(1)
        for k in np.where(auto)[0]:
            mine = D[(own == k) & (pin < 0), k]
            if len(mine) > 20: R[k] = .5 * R[k] + .5 * float(np.median(mine))
    for k, n in enumerate(names):      # a leg can't own skin much further out than it is thick
        if n.rsplit('_', 1)[0] in LIMBS: far = D[:, k] > style('leg_reach', 2.2) * R[k] + .015; D[far, k] = 99.; allow[far, k] &= pin[far] == k
    E = D - R; own = E.argmin(1); blend = SET.get('blend', {}); soft = np.array([next((blend[g] for g in (n, n.rsplit('_', 1)[0]) if g in blend), style('blend', .025)) for n in names])
    par = {n: BONES[n].parent for n in names}; near = np.zeros((len(names),) * 2, bool)       # a bone only shares skin with its own relations, so a leg can't pull at a belly it brushes
    up = lambda n: [n] + (up(par[n]) if par.get(n) else [])
    for i, a in enumerate(names):
        for j, b in enumerate(names):
            A, B = up(a), up(b); common = next((x for x in A if x in B), None); dist = (A.index(common) if common else len(A)) + (B.index(common) if common else len(B)); near[i, j] = dist <= style('kin', 2)
    W = np.exp(-np.minimum(60, (E - E.min(1, keepdims=True)) / np.sqrt(soft[None] * soft[own][:, None]))) * near[own] * allow
    for run in SMOOTH:      # long tubes: every point bends with the three nearest segments, so there is never a crease
        ks = [names.index(b) for b, _ in run]; A = np.array([BONES[b].tail if back else BONES[b].head for b, back in run]); B = np.array([BONES[b].head if back else BONES[b].tail for b, back in run]); n = len(run); mine = np.isin(own, ks); o = np.array([ks.index(q) if q in ks else 0 for q in own]); best = np.full(len(P), 9.); u = np.zeros(len(P))
        for i in range(n):
            t = np.clip(((P - A[i]) @ (B[i] - A[i])) / ((B[i] - A[i]) @ (B[i] - A[i])), 0, 1); d = np.linalg.norm(P - (A[i] + t[:, None] * (B[i] - A[i])), axis=1); ok = (np.abs(o - i) <= 1) & (d < best); best[ok] = d[ok]; u[ok] = i + t[ok]
        S = np.zeros((len(P), n))
        for j in range(-1, n + 1):
            x = np.abs(u - (j + .5)); S[:, min(n - 1, max(0, j))] += np.where(x < .5, .75 - x * x, np.where(x < 1.5, .5 * (1.5 - x) ** 2, 0))
        mass = W[:, ks].sum(1); W[np.ix_(mine, ks)] = (S * mass[:, None])[mine]
    def top(W): keep = np.argsort(-W, 1)[:, :4]; M = np.zeros_like(W); np.put_along_axis(M, keep, np.take_along_axis(W, keep, 1), 1); return M / np.maximum(1e-12, M.sum(1, keepdims=True))
    W = top(W); one = pin >= 0; W[one] = 0; W[one, pin[one]] = 1; fixed = W[one].copy()
    e = np.concatenate([Tq[:, [0, 1]], Tq[:, [1, 2]], Tq[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); N = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2).tocsr(); N.data[:] = 1
    N = sparse.diags(1 / np.maximum(1, np.asarray(N.sum(1)).ravel())) @ N
    for _ in range(style('smooth', 6)): W = .5 * W + .5 * (N @ W); W[one] = fixed
    W = top(W); W[W < .01] = 0; W /= W.sum(1, keepdims=True)
    if len(ARGS) > 5: weight_picture(P, Tq, names, W, ARGS[5] + '.weights.png')
    return names, inv, Tq, P, W, N
def weight_picture(P, T, names, W, out, size=900):      # which bone moves what, in colours
    import colorsys
    C = np.array([colorsys.hsv_to_rgb((i * .381966) % 1, .55 + .4 * (i % 2), .95 - .25 * (i % 3) / 2) for i in range(len(names))]) * 255; col = (W[T].mean(1) @ C); O = Image.new('RGB', (2 * size, 2 * size))
    for q, (r, u, n) in enumerate([((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((-.6, .75, 0), (.2, .15, .95), (.75, .6, -.25)), ((0, 1, 0), (0, 0, 1), (1, 0, 0)), ((0, 1, 0), (-1, 0, 0), (0, 0, 1))]):
        X, Y, Z = [P @ np.array(v, float) for v in (r, u, n)]; k = size * .94 / max(np.ptp(X), np.ptp(Y)); I = Image.new('RGB', (size, size), (30, 32, 38)); d = ImageDraw.Draw(I); sx, sy = (X - X.min()) * k + size * .03, (Y.max() - Y) * k + size * .03
        A, B, E = [np.stack([X, Y, Z], 1)[T[:, i]] for i in range(3)]; nn = np.cross(B - A, E - A); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12; sh = .5 + .5 * np.abs(nn @ V(.3, .4, .86))
        for t in np.argsort(Z[T].mean(1)): d.polygon([(sx[i], sy[i]) for i in T[t]], fill=tuple(int(v * sh[t]) for v in col[t]))
        O.paste(I, ((q % 2) * size, (q // 2) * size))
    O.save(out)

# ------------------------------------------------------------------ after the bake: what lies down lies on the floor
def special_settle(baked):
    for c in baked:
        k = getattr(PLANNER, 'SETTLE', {}).get(c['name'])
        if k is None: continue
        low = np.array([skinned(c, i)[:, 2].min() for i in range(c['n'] + 1)]); want = np.array([k(i / c['n']) for i in range(c['n'] + 1)])
        c['root'] = [r - V(0, 0, l * (w if l > 0 else 1)) for r, l, w in zip(c['root'], low, want)]; c['frames'] = [(G, {**p, 'root': r}) for (G, p), r in zip(c['frames'], c['root'])]

# ------------------------------------------------------------------ posing for insects and serpents
class Limb:      # hip, knee, ankle, tip: the knee stays in the leg's own upright plane, wherever the body goes
    def __init__(s, name, bones, c):
        s.name, s.bones = name, bones; s.J = [BONES[b].head for b in bones] + [BONES[bones[-1]].tail]; s.tip = s.J[3].copy(); s.side = 1 if s.J[1][1] > 0 else -1; s.hold = c.get('hold')
        s.a, s.b = s.J[1] - s.J[0], s.J[2] - s.J[1]; s.t = s.J[2] - s.J[0]; n = np.cross(s.t, s.a); s.n = n / np.linalg.norm(n); s.la, s.lb = np.linalg.norm(s.a), np.linalg.norm(s.b)
        s.stand = s.tip.copy(); s.stand[:2] += V(*c.get('step', (0, 0))); s.ground = not s.hold
    def solve(s, up, hip, tip, foot):
        ankle = tip + foot @ (s.J[2] - s.J[3]); t = ankle - hip; d = np.linalg.norm(t); r = min(max(d, abs(s.la - s.lb) + .004), (s.la + s.lb) * .9995); t = t / max(d, 1e-9); t0 = up @ s.t; H = between(t0, t); n = H @ up @ s.n
        ca = (s.la ** 2 + r * r - s.lb ** 2) / (2 * s.la * r); A = axis_rot(n, math.acos(max(-1, min(1, ca)))) @ t * s.la; B = t * r - A
        def frame(d_, n_): d_ = d_ / np.linalg.norm(d_); return np.stack([d_, n_, np.cross(d_, n_)], 1)
        return [frame(A, n) @ frame(s.a, s.n).T, frame(B, n) @ frame(s.b, s.n).T, foot], abs(d - r)
class SPose:
    def __init__(s): s.move, s.body, s.chains, s.extra, s.limbs = (0, 0, 0), (0, 0, 0), {}, {}, {}
    def limb(s, k, d=(0, 0, 0), droop=0, free=0, at=None): s.limbs[k] = (d, droop, free, at); return s
def special_solve(ps, drop=0., raw=False):
    L = {n: np.eye(3) for n in ORDER}; L['root'] = ps.body if isinstance(ps.body, np.ndarray) else pyr(*ps.body)
    for k, fn in ps.chains.items():
        for i, n in enumerate(CHAINS[k][0]): L[n] = pyr(*fn(i, len(CHAINS[k][0])))
    for n, a in ps.extra.items(): L[n] = L[n] @ (a if isinstance(a, np.ndarray) else pyr(*a))
    G, pos, miss, aim = {}, {}, 0., getattr(ps, 'aim', {})
    for n in ORDER:
        b = BONES[n]
        if b.parent is None: G[n] = L[n]; pos[n] = b.head + V(*ps.move)
        elif n in getattr(ps, 'world', {}): G[n] = ps.world[n]; pos[n] = pos[b.parent] + G[b.parent] @ (b.head - BONES[b.parent].head)
        elif n in aim:      # pointed somewhere in the world, carrying the turn of the segment before it along without twisting
            up = G[b.parent]; d = b.tail - b.head; G[n] = between(up @ d, V(*aim[n])) @ up @ L[n]; pos[n] = pos[b.parent] + up @ (b.head - BONES[b.parent].head)
        elif n in G and n not in pos: pos[n] = pos[b.parent] + G[b.parent] @ (b.head - BONES[b.parent].head)
        elif n not in G:
            G[n] = G[b.parent] @ L[n]; pos[n] = pos[b.parent] + G[b.parent] @ (b.head - BONES[b.parent].head)
        if n in LIMB_ROOT:
            m = LIMB[LIMB_ROOT[n]]; d, droop, free, at = ps.limbs.get(m.name, ((0, 0, 0), 0, 0, None)); up = G[b.parent]
            if m.hold:      # the thing is placed from the body, and the claws are brought to it
                H = BONES[m.hold]; r = BONES['root']; foot = G[m.hold] = G['root'] @ L[m.hold]; tip = pos['root'] + G['root'] @ (H.head - r.head + V(*getattr(ps, 'shift', {}).get(m.hold, (0, 0, 0)))) + foot @ (m.tip - H.head)
            else:
                fold = axis_rot(m.n, droop); body = pos[n] + up @ ((V(*at) if at is not None else m.stand + V(*d)) - b.head); tip = (m.stand + V(*d)) * (1 - free) + body * free; foot = slerp(fold, up @ fold, free) if free > 0 else fold
            turns, err = m.solve(up, pos[n], tip, foot)
            if m.hold or (free < .02 and d[2] < .01 * S_): miss = max(miss, err)
            for q, (bn, g) in enumerate(zip(m.bones, turns)):
                G[bn] = g
                if q: pos[bn] = pos[m.bones[q - 1]] + G[m.bones[q - 1]] @ (BONES[bn].head - BONES[m.bones[q - 1]].head)
    if raw: return G, pos, 0.
    return G, pos, miss

def spin(t, n, r=1.): return math.sin(TAU * n * t) * r

def insect_plan():
    K = sorted(k for k, l in LIMB.items() if l.ground); held = next((l.hold for l in LIMB.values() if l.hold), None); foot = lambda k: LIMB[k]
    left = sorted([k for k in K if foot(k).side > 0], key=lambda k: -foot(k).tip[0]); right = sorted([k for k in K if foot(k).side < 0], key=lambda k: -foot(k).tip[0])
    # opposite groups: L1 R2 L3 R4 against R1 L2 R3 L4, each side stepping from the back forward by a hair
    PH = {**{k: (.5 * (i % 2) - style('ripple', .04) * i) % 1 for i, k in enumerate(left)}, **{k: (.5 * ((i + 1) % 2) - style('ripple', .04) * i) % 1 for i, k in enumerate(right)}}
    BODY = style('ride', 0.) * S_
    class Insect:
        SETTLE = {'death': lambda t: ease(t / .3)}
        def feelers(s, p, t, amp=1, n=2, up=0, back=0):       # antennae and palps, each with its own small rhythm
            for i, (k, side) in enumerate((k, 1 if k.endswith('L') else -1) for k in ORDER if k.startswith('feeler') and not k[-1].isdigit()):
                p.extra[k] = (amp * (.12 * spin(t + .13 * i, n) + .06 * spin(t + .31 * i, 2 * n + 1)) + up, side * (amp * .14 * spin(t + .37 * i, n) + back), 0)
            for i, k in enumerate(k for k in ORDER if k.startswith('palp')):
                side = 1 if '_L' in k else -1; j = int(k[-1]) if k[-1].isdigit() else 1; q = t + (.5 if side < 0 else 0)
                p.extra[k] = ((.16 if j == 1 else .28) * amp * spin(q - .08 * j, n) + up * .5, side * .05 * amp * spin(q + .2, n), 0)
            for k, side in (('jaw_L', 1), ('jaw_R', -1)):
                if k in BONES: p.extra[k] = (0, side * (.10 * amp * max(0, spin(t, n)) + .5 * getattr(p, 'gape', 0)), 0)
        def hold(s, p, d=(0, 0, 0), turn=(0, 0, 0)):
            if held: p.shift = {held: d}; p.extra[held] = turn if isinstance(turn, np.ndarray) else pyr(*turn)
        def cases(s, p, k, beat=0, t=0):      # wing cases swing up and out, then the hind wings unfold from under them
            if 'case_L' not in BONES: return
            a, b = ease(k / .6), ease((k - .35) / .65); fl = beat * b * math.sin(TAU * t)
            for q, m in (('L', 1), ('R', -1)):
                p.extra['case_' + q] = yaw(-m * .80 * a) @ pitch(-.80 * a) @ roll(m * -.18 * a)
                p.extra['hind_' + q] = axis_rot((1, 0, 0), m * (.26 * b + .30 * fl)) @ yaw(-m * 1.42 * b) @ pitch(-.16 * a * (1 - b) - .10 * b)
        def base(s, t, k=1.):
            p = SPose(); p.move = (0, 0, BODY); return p
        def finish(s, p, t, amp=1, turns=1, lift=0): return tails(p, t, amp, turns, lift)
        def idle(s, t):
            p = s.base(t); w = TAU * t; br = math.sin(2 * w); sw = math.sin(w); a = style('sway', 1.)
            p.move = (.006 * S_ * math.sin(w + 1) * a, .010 * S_ * sw * a, BODY + (.007 * br - .004) * S_); p.body = (.014 * br, .022 * math.sin(w + .5) * a, .014 * sw)
            if 'neck_01' in BONES: p.extra['neck_01'] = (.02 * math.sin(2 * w - .6), .03 * math.sin(w + .2), 0)
            p.extra['head'] = (.05 * math.sin(2 * w - 1.1), .09 * math.sin(w - .4), .04 * math.sin(w))
            s.feelers(p, t, 1, 3); s.hold(p, (.0, .0, (.010 + .008 * math.sin(2 * w - .8)) * S_), (.03 * math.sin(2 * w), .05 * math.sin(w - .3), .05 * math.sin(w))); s.cases(p, .06 * (.5 + .5 * math.sin(2 * w - .5)))
            if style('tap', 0): k = left[0]; u = bump(t, .52, .60) + bump(t, .62, .70); p.limb(k, (0, 0, .07 * S_ * u), .1 * u)
            return s.finish(p, t, 1, 2)
        def walk(s, t):
            p = s.base(t); st = style('stride', .34) * S_; duty = style('duty', .56); lift = style('lift', .11) * S_; w = TAU * t
            for k in K:
                q = (t + PH[k]) % 1.
                if q < duty: p.limb(k, (st * (.5 - q / duty), 0, 0))
                else: q = (q - duty) / (1 - duty); u = math.sin(math.pi * q) ** .85; p.limb(k, (st * (ease(q) - .5), foot(k).side * .02 * S_ * u, lift * u), style('droop', .35) * math.sin(math.pi * q))
            p.move = (.008 * S_ * math.sin(2 * w), .010 * S_ * math.sin(w), BODY + (.010 * math.cos(2 * w + .4) - .004) * S_); p.body = (.016 * math.sin(2 * w + .9), .035 * math.sin(w + .4), .022 * math.sin(w))
            if 'neck_01' in BONES: p.extra['neck_01'] = (.015 * math.sin(2 * w), -.03 * math.sin(w + .4), 0)
            p.extra['head'] = (.03 * math.sin(2 * w - .5), -.03 * math.sin(w), 0); s.feelers(p, t, 1.1, 1); s.hold(p, (.01 * S_, 0, (.028 + .010 * math.sin(2 * w - .5)) * S_), (.05 * math.sin(2 * w), .03 * math.sin(w), .09 * math.sin(w))); s.cases(p, .05)
            return s.finish(p, t, 1.2, 1)
        def watch(s, t):
            p = s.base(t); y = keys(t, (0, 0), (.18, 1), (.4, 1), (.6, -1), (.82, -1), (1, 0)); p.body = (.03 * abs(y), .20 * y, -.03 * y); p.move = (0, .02 * S_ * y, BODY - .01 * S_ * abs(y))
            if 'neck_01' in BONES: p.extra['neck_01'] = (0, .10 * y, 0)
            p.extra['head'] = (.05, .22 * y, -.10 * y); s.feelers(p, t, 1.4, 4, .1); s.hold(p, (0, .02 * y * S_, .03 * S_), (0, .10 * y, .10 * y)); return s.finish(p, t, 1.1, 2)
        def raise_front(s, p, r, t, n=1, high=.42, paw=0., out=.10, fwd=.12):   # the first n pairs of legs go up and feel the air
            for row in range(n):
                for k in (left[row], right[row]):
                    m = foot(k); q = r[0 if m.side > 0 else 1] if isinstance(r, tuple) else r; u = ease(q * 1.4); wv = paw * math.sin(TAU * (3 * t + (.5 if m.side < 0 else 0) + .25 * row)) * q
                    p.limb(k, ((fwd - .05 * row) * S_ * q + .06 * S_ * wv, m.side * (out - .03 * row) * S_ * q, (high - .12 * row + .10 * wv) * S_ * u), -.5 * q, .15 * u)
        def taunt(s, t):
            p = s.base(t); c = bump(t, 0, .28); r = keys(t, (0, 0), (.14, 0), (.34, 1), (.76, 1), (1, 0)); sh = spin(t, 7, r)
            p.body = (-.05 * c + style('rear', .26) * r, .03 * sh, .03 * sh); p.move = (-.03 * S_ * r, 0, BODY + (-.06 * c + .04 * r) * S_); p.gape = r
            p.extra['head'] = (.16 * r, .06 * sh, 0); s.feelers(p, t, 1.4, 5, .25 * r)
            if held: s.hold(p, (.02 * S_ * r, 0, (.16 * r + .08 * c) * S_), (.15 * r, 0, .18 * sh)); s.cases(p, .75 * r, .6, 9 * t)
            else: s.raise_front(p, r, t, 1, .50, 1.)
            return s.finish(p, t, 1 + 2 * r, 5, .25 * r)
        def display(s, t):
            p = s.base(t); r = keys(t, (0, 0), (.25, 1), (.72, 1), (1, 0)); w = math.sin(TAU * 2 * t) * r
            if held:      # lifts the sun and shows it, wings half open
                p.body = (.20 * r, .06 * w, 0); p.move = (-.02 * S_ * r, 0, BODY + .03 * S_ * r); s.hold(p, (0, 0, .24 * S_ * r), (.35 * r, .10 * w, .45 * w)); s.cases(p, r, .25, 5 * t); p.extra['head'] = (.12 * r, .05 * w, 0); s.feelers(p, t, 1.3, 4, .15 * r)
            else:         # the trickster's dance: hips up, side to side, tapping
                p.body = (-.14 * r, .16 * w, .12 * w); p.move = (0, .05 * S_ * w, BODY + (-.02 + .05 * abs(w)) * S_ * r); p.extra['head'] = (.12 * r, -.1 * w, 0); s.feelers(p, t, 2., 6, .2 * r); s.raise_front(p, (max(0, w), max(0, -w)), t, 1, .36, 0)
            return s.finish(p, t, 1 + 1.6 * r, 4, .30 * r)
        def salute(s, t):
            p = s.base(t); r = keys(t, (0, 0), (.36, 1), (.62, 1), (1, 0)); p.body = (-.20 * r, 0, 0); p.move = (-.01 * S_ * r, 0, BODY - .07 * S_ * r); p.extra['head'] = (-.14 * r, 0, 0); s.feelers(p, t, .6, 3, -.2 * r)
            s.hold(p, (.03 * S_ * r, 0, .19 * S_ * r), (.05 * r, 0, 0))
            if not held: k = right[0]; p.limb(k, (-.10 * S_ * r, .26 * S_ * r, .10 * S_ * r), .4 * r)
            return s.finish(p, t, 1, 2, .2 * r)
        def lunge(s, t, a=.22, b=.38):      # drawn back, then through, then home
            return keys(t, (0, 0), (a, 1), (b, 0), (1, 0)), keys(t, (0, 0), (a, 0), (b, 1), (b + .16, .92), (1, 0))
        def steps(s, p, t, g, reach, b=.38):   # the feet hop forward after the body, one group then the other, so nothing slides
            for i, k in enumerate(K):
                e = .05 * ((PH[k] + .25) % 1 > .5); go = keys(t, (0, 0), (b - .16 + e, 0), (b + e, 1), (.70 + e, 1), (.92 + e, 0), (1, 0)); p.limb(k, (reach * go, 0, .06 * S_ * (bump(t, b - .16 + e, b + e) + bump(t, .70 + e, min(1, .92 + e)))))
        def ram(s, t):          # the shield of the sun driven forward
            p = s.base(t); u, g = s.lunge(t); s.steps(p, t, g, .17 * S_); p.move = ((-.10 * u + .26 * g) * S_, 0, BODY + (-.05 * u - .01 * g) * S_); p.body = (.15 * u - .10 * g, 0, 0); p.extra['head'] = (-.12 * u + .10 * g, 0, 0); p.gape = g
            p.extra['neck_01'] = (.06 * u - .06 * g, 0, 0); s.feelers(p, t, 1, 3, -.3 * g); s.hold(p, ((-.07 * u + .10 * g) * S_, 0, (.08 * u + .14 * g) * S_), (.25 * u - .30 * g, 0, 0)); s.cases(p, .25 * u); return s.finish(p, t, 1.2, 2)
        def toss(s, t):         # horns down under, then thrown up
            p = s.base(t); u, g = s.lunge(t, .26, .40); s.steps(p, t, g, .08 * S_, .40); p.move = ((-.03 * u + .12 * g) * S_, 0, BODY + (-.08 * u + .05 * g) * S_); p.body = (-.17 * u + .26 * g, 0, 0); p.extra['neck_01'] = (-.10 * u + .12 * g, 0, 0); p.extra['head'] = (-.30 * u + .42 * g, 0, 0); p.gape = u
            s.feelers(p, t, 1, 3, .3 * g); s.hold(p, ((-.02 * u + .02 * g) * S_, 0, (.17 * u + .15 * g) * S_), (.10 * u + .25 * g, 0, 0)); s.cases(p, .3 * g); return s.finish(p, t, 1.2, 2)
        def smash(s, t):        # the sun lifted overhead and brought down
            p = s.base(t); u, g = s.lunge(t, .32, .46); s.steps(p, t, g, .07 * S_, .46); p.move = ((-.05 * u + .10 * g) * S_, 0, BODY + (.05 * u - .05 * g) * S_); p.body = (.32 * u - .10 * g, 0, 0); p.extra['neck_01'] = (.12 * u - .05 * g, 0, 0); p.extra['head'] = (.16 * u - .14 * g, 0, 0); p.gape = u
            s.feelers(p, t, 1, 3, .3 * u - .3 * g); s.hold(p, ((.02 * u + .04 * g) * S_, 0, (.22 * u + .095 * g) * S_), (.45 * u - .15 * g, 0, 0)); s.cases(p, .8 * u, .5, 8 * t); return s.finish(p, t, 1.3, 2)
        def sweep(s, t):        # swung round from one side to the other
            p = s.base(t); u, g = s.lunge(t); s.steps(p, t, g, .05 * S_); p.move = ((-.03 * u + .08 * g) * S_, 0, BODY - .02 * S_ * max(u, g)); p.body = (.05 * u, .30 * u - .32 * g, .08 * u - .08 * g); p.extra['neck_01'] = (0, .10 * u - .12 * g, 0); p.extra['head'] = (0, .12 * u - .14 * g, 0); p.gape = g
            s.feelers(p, t, 1, 3); s.hold(p, (.03 * S_ * g, (.06 * u - .07 * g) * S_, (.10 * u + .08 * g) * S_), (0, .25 * u - .30 * g, .5 * u - .6 * g)); s.cases(p, .25 * u); return s.finish(p, t, 1.3, 2)
        def sunrise(s, t):      # Khepri lifts the sun: the cases open, the wings blaze out and it rises
            p = s.base(t); c = bump(t, 0, .26); r = keys(t, (0, 0), (.12, 0), (.44, 1), (.74, 1), (1, 0)); o = keys(t, (0, 0), (.08, 0), (.40, 1), (.76, 1), (.98, 0), (1, 0)); q = bump(t, .38, .80)
            p.body = (-.06 * c + .36 * r, 0, 0); p.move = (-.04 * S_ * r, 0, BODY + (-.05 * c + .09 * r) * S_); p.extra['neck_01'] = (.14 * r, 0, 0); p.extra['head'] = (-.10 * c + .20 * r, 0, 0); p.gape = r
            s.feelers(p, t, 1.4, 6, .35 * r); s.hold(p, ((-.02 * c + .11 * r) * S_, 0, (.08 * c + .41 * r) * S_), pitch(.30 * r) @ axis_rot((1, 0, 0), .30 * math.sin(TAU * 2 * t) * q)); s.cases(p, o, 1., 14 * t); return s.finish(p, t, 1.5, 3)
        def stab(s, t, legs):   # forelegs thrown up, then driven down into the target
            p = s.base(t); u, g = s.lunge(t, .26, .40); both = len(legs) > 1; p.gape = u; m = 0 if both else foot(legs[0]).side
            p.move = ((-.09 * u + .17 * g) * S_, 0, BODY + (.03 * u - .03 * g) * S_); p.body = ((.28 if both else .16) * u - .10 * g, m * (.10 * u - .16 * g), m * -.08 * u); p.extra['head'] = (.10 * u - .06 * g, 0, 0); s.steps(p, t, g, .10 * S_, .40); s.feelers(p, t, 1.6, 4, .4 * u)
            for k in legs:
                q = foot(k); p.limb(k, ((.02 * u + .30 * g) * S_, -q.side * (-.10 * u + (.24 if both else .34) * g) * S_, (.62 * u + .10 * g + .04 * bump(t, .7, .98)) * S_), -.6 * u + .3 * g, 0)
            return s.finish(p, t, 1.6, 3, .25 * u)
        def stab_both(s, t): return s.stab(t, [left[0], right[0]])
        def stab_r(s, t): return s.stab(t, [right[0]])
        def stab_l(s, t): return s.stab(t, [left[0]])
        def pounce(s, t):       # crouch, leap, all eight feet down together, bite
            p = s.base(t); c = keys(t, (0, 0), (.24, 1), (.34, 0), (1, 0)); f = keys(t, (0, 0), (.26, 0), (.46, 1), (.66, 1), (.92, 0), (1, 0)); air = 1.3 * bump(t, .28, .50); back = bump(t, .66, .92); land = bump(t, .44, .66)
            p.move = ((-.06 * c + .30 * f) * S_, 0, BODY + (-.13 * c + .26 * air + .06 * back - .08 * land) * S_); p.body = (.10 * c + .16 * air - .14 * land, 0, 0); p.extra['head'] = (-.16 * land, 0, 0); p.gape = air + land; s.feelers(p, t, 1.5, 3, .3 * air - .3 * land)
            for k in K: m = foot(k); p.limb(k, (.30 * S_ * f, -m.side * .05 * S_ * air, (.20 * air + .05 * back) * S_), .4 * air)
            return s.finish(p, t, 1.8, 3, .3 * air)
        def weave(s, t):        # sits back and spins the web out of the air with four legs
            p = s.base(t); c = bump(t, 0, .22); r = keys(t, (0, 0), (.10, 0), (.34, 1), (.60, 1), (.70, .75), (1, 0)); g = bump(t, .56, .84); w = TAU * 3 * t
            p.body = (-.05 * c + .30 * r - .16 * g, .05 * math.sin(w) * r, 0); p.move = ((-.06 * r + .12 * g) * S_, 0, BODY + (-.05 * c + .05 * r) * S_); p.extra['head'] = (.10 * r - .08 * g, 0, 0); p.gape = g; s.feelers(p, t, 2.4, 5, .3 * r)
            for row in (0, 1):
                for k in (left[row], right[row]):
                    m = foot(k); f = w + math.pi * row + (0 if m.side > 0 else math.pi * .5)
                    p.limb(k, ((.10 + .10 * row + .10 * math.cos(f) + .16 * g) * S_ * r, -m.side * (.12 + .12 * row + .09 * math.sin(f) - .10 * g) * S_ * r, (.60 - .20 * row + .10 * math.sin(f) - .12 * g) * S_ * ease(r * 1.3)), -.4 * r, .1 * r)
            return s.finish(p, t, 2.2, 5, .35 * r)
        def flinch(s, t, side=0.):
            p = s.base(t); k = keys(t, (0, 0), (.25, 1), (1, 0)); p.move = (-.08 * S_ * k, -side * .04 * S_ * k, BODY - .06 * S_ * k); p.body = (.10 * k, side * .16 * k, side * .10 * k); p.extra['head'] = (.16 * k, side * .16 * k, side * -.1 * k); p.gape = k; s.feelers(p, t, 1, 2, .35 * k)
            s.hold(p, (-.03 * S_ * k, 0, .10 * S_ * k), (.20 * k, 0, .15 * side * k)); s.cases(p, .22 * k)
            for q in left[:1] + right[:1]: p.limb(q, (-.05 * S_ * k, 0, .12 * S_ * k), .3 * k)
            return s.finish(p, t, 1.8, 2, .2 * k)
        def hit(s, t): return s.flinch(t, .5)
        def hit2(s, t): return s.flinch(t, -1.5)
        def death(s, t):        # staggers, goes over onto its back, kicks, and the legs draw in and stay
            p = s.base(t); a = keys(t, (0, 0), (.16, 1), (1, 1)); o = keys(t, (0, 0), (.12, 0), (.50, 1.06), (.58, .97), (.66, 1), (1, 1)); f = keys(t, (0, 0), (.16, 0), (.42, .45), (1, .45)); c = keys(t, (0, 0), (.50, 0), (.86, 1), (1, 1)); kick = math.sin(TAU * 7 * t) * bump(t, .40, .82)
            p.body = axis_rot((1, 0, 0), -math.pi * o) @ pitch(.10 * a * (1 - o) + style('back_tilt', 0.) * o); p.move = (-.04 * S_ * a, .22 * S_ * o, BODY); p.extra['head'] = (.12 * f - .20 * c, 0, 0); p.gape = .5 * c; s.feelers(p, t, 1 - c, 3, -.5 * c)
            for i, k in enumerate(K):
                m = foot(k); q = max(0, min(1, f + (1 - .45) * c)); e = ease((o - .05) / .35); h = m.J[0]; rows = left if m.side > 0 else right; n = rows.index(k); cx = style('curl_out', .22); tip = V(h[0] * (.67 - cx) + m.tip[0] * cx + style('curl_x', 0.), m.side * (style('curl_in', .045) + .05 * (n % 2)), h[2] - style('curl', .30) * (1 + .12 * (n % 2)) * S_)
                if style('fold_shins', 0):      # thighs stay flat along the belly and only the shins fold across it
                    v = V(.25 - .5 * n / max(1, len(rows) - 1), -m.side * .80, -.62 - .10 * (n % 2)); tip = m.J[1] + V(0, -m.side * .03, -.02) + m.lb * v / np.linalg.norm(v) + axis_rot(m.n, .7 * c) @ (m.J[3] - m.J[2])
                loose = V(h[0] * .4 + m.tip[0] * .6, m.tip[1] * .95, h[2] - .42 * S_); at = loose + (tip - loose) * c + V(.05 * S_ * kick * (1 if i % 2 else -1), 0, .05 * S_ * kick * (1 if n % 2 else -1)); at = m.stand + (at - m.stand) * ease((o - .02) / .4); p.limb(k, (0, 0, .001), .7 * c, e, tuple(at))
            if held: x, y_, z = style('clutch', [-.30, 0, .08]); s.hold(p, tuple(V(x, y_, z) * (.35 * f / .45 + .65 * c) + V(0, 0, .02 * S_ * kick)), (style('clutch_tilt', -1.2) * (.3 * f / .45 + .7 * c), 0, 0)); s.cases(p, .10 * bump(t, .1, .7))
            return s.finish(p, t, 1 - c, 2)
        A = ({'attack': ('ram', .95), 'attack2': ('toss', 1.), 'attack3': ('smash', 1.15), 'attack4': ('sweep', 1.), 'cast': ('sunrise', 1.6)} if held else
             {'attack': ('stab_both', .95), 'attack2': ('stab_r', .85), 'attack3': ('pounce', 1.1), 'attack4': ('stab_l', .85), 'cast': ('weave', 1.6)})
        CLIPS = {'idle': ('idle', 4.), 'walk': ('walk', .6), 'watch': ('watch', 2.7), 'taunt': ('taunt', 1.8), 'display': ('display', 2.6), 'salute': ('salute', 1.9), **A, 'hit': ('hit', .45), 'hit2': ('hit2', .53), 'death': ('death', 1.7)}
    return Insect()

def serpent_plan():
    TAIL = CHAINS['tail'][0]; FRONT = SPINE + NECK; TRUNK = CHAINS['trunk'][0] if 'trunk' in CHAINS else []
    size = lambda bs: np.array([np.linalg.norm(BONES[b].tail - BONES[b].head) for b in bs]); LT = size(TAIL); ST = np.concatenate([[0], np.cumsum(LT)]); MID = (ST[:-1] + ST[1:]) / 2; ALL = ST[-1]
    girth = []      # how thick the body is at each segment, measured on the skin, so that it lies on the floor and not in it
    for b in TAIL:
        a, d = BONES[b].head, BONES[b].tail - BONES[b].head; q = UNIQ[MAIN == b]; k = np.clip(((q - a) @ d) / (d @ d), 0, 1); girth.append(float(np.percentile(np.linalg.norm(q - (a + k[:, None] * d), axis=1), 88)) if len(q) > 9 else .05)
    girth = ndimage.gaussian_filter1d(np.array(girth), .8, mode='nearest'); taper = lambda q: float(np.interp(q, MID, girth)); BASE = BONES['root'].head[2]
    d0 = BONES[TAIL[0]].tail - BONES[TAIL[0]].head; BEND0 = math.atan2(d0[1], -d0[0])      # how the first segment leaves the root, as sculpted
    REST_A, REST_L, REST_P = math.radians(style('coil', 60)), style('coil_length', 1.9), math.radians(style('coil_phase', 130))
    WALK_A, WALK_L = math.radians(style('wave', 42)), style('wave_length', 1.5)
    still = lambda amp=REST_A, breath=0.: (lambda q: amp * (1 + breath * q) * math.cos(TAU * q / REST_L + REST_P))
    span = lambda heading: float((np.cos([heading(q) for q in MID]) * LT).sum())
    class Serpent:
        SETTLE = {'death': lambda t: 0.}
        def ground(s, p, heading, share=.5):        # lays the body along the floor behind the root, following a line of headings
            z = np.array([taper(q) for q in ST]); z[0] = BASE + p.move[2]; p.aim = getattr(p, 'aim', {})
            for i, b in enumerate(TAIL):
                a = heading(MID[i]); dz = max(-.6, min(.6, (z[i + 1] - z[i]) / LT[i])); c = math.sqrt(1 - dz * dz); p.aim[b] = (-c * math.cos(a), c * math.sin(a), dz)
            turn = -(heading(0) - BEND0) * share; p.body = (0, turn, 0); s.front(p, 0, -turn * .8, 0, low=1.6); return p
        def held(s, p, back=0.):      # the tail tip stays where it lies: the coils open as the body goes forward and close as it draws back
            want = span(still()) + p.move[0]; lo_, hi_ = .12, REST_A * 1.22
            for _ in range(18):
                m = (lo_ + hi_) / 2
                if span(still(m)) > want: lo_ = m
                else: hi_ = m
            return s.ground(p, still(lo_))
        def front(s, p, up=0., side=0., lean=0., low=.6, high=1.4):   # bends the upright part, shared out from the floor to the skull
            n = len(FRONT); w = np.array([low + (high - low) * (i / (n - 1)) for i in range(1, n)]); w /= w.sum()
            for b, k in zip(FRONT[1:], w): p.extra[b] = add(p.extra.get(b, (0, 0, 0)), (up * k, side * k, lean * k))
            return p
        def skull(s, p, up=0., side=0., lean=0.): p.extra['head'] = add(p.extra.get('head', (0, 0, 0)), (up, side, lean)); return p
        def ears(s, p, t, flare=0., beat=1., n=2):    # + flares them out, and they fan by themselves
            for k, m in (('ear_L', 1), ('ear_R', -1)):
                for i, b in enumerate(CHAINS[k][0] if k in CHAINS else []): q = .5 + .5 * math.sin(TAU * (n * t + (.07 if m < 0 else 0)) - .9 * i); p.extra[b] = (0, m * ((.34 if i == 0 else .30) * beat * q ** 2 - (.55 if i == 0 else .22) * flare), 0)
            return p
        def trunk(s, p, t, curl=0., sway=1., n=2, tip=0., side=0.):     # curl lifts it forward and round, tip curls the end alone
            for i, b in enumerate(TRUNK):
                k = i / max(1, len(TRUNK) - 1); p.extra[b] = (curl * (.5 + k) / len(TRUNK) + tip * k * k * .55 + .05 * sway * math.sin(TAU * n * t - 1.0 * i), side * (.3 + k) / len(TRUNK) + .02 * sway * math.sin(TAU * t - .6 * i), .09 * sway * (.4 + k) * math.sin(TAU * t - .8 * i + .7))
            return p
        def idle(s, t):
            p = SPose(); w = TAU * t; br = math.sin(2 * w); p.move = (0, .006 * S_ * math.sin(w), .003 * S_ * br); s.ground(p, lambda q: still()(q) + .07 * (q / ALL) * math.sin(w - 2.2 * q))
            n = len(FRONT)
            for i, b in enumerate(FRONT[1:], 1): p.extra[b] = add(p.extra[b], (.012 * math.sin(2 * w - .5 * i), .024 * math.sin(w - .45 * i), .020 * math.sin(w - .45 * i + .5)))
            s.skull(p, .045 * math.sin(2 * w - 2.6), .07 * math.sin(w - 2.6), .035 * math.sin(w - 2.2)); s.ears(p, t, .0, 1., 3); return s.trunk(p, t, .10 * math.sin(w), 1.2, 2, .35 + .35 * math.sin(w - 1))
        def walk(s, t):     # every point of the belly follows the one before it along the same line, so nothing slips sideways
            p = SPose(); w = TAU * t; line = lambda q: WALK_A * math.cos(TAU * (q / WALK_L - t)); N = 240; h = WALK_L / N; X = np.zeros((N + 1, 2))
            for i in range(N): a = WALK_A * math.cos(TAU * (i + .5) / N); X[i + 1] = X[i] + h * V(math.cos(a), -math.sin(a))      # the line on the floor, walked from the head end forward
            i = t % 1 * N; j = int(i); at = X[j] + (X[min(N, j + 1)] - X[j]) * (i - j); drift = X[N][0] * (t % 1); y = -X[:, 1].mean()
            p.move = (at[0] - drift, at[1] + y, 0); s.ground(p, line)
            for i, b in enumerate(FRONT[1:], 1): p.extra[b] = add(p.extra[b], (.012 * math.sin(2 * w - .5 * i), -.030 * math.sin(w - .5 * i), .034 * math.sin(w - .5 * i + .4)))
            s.front(p, -.16, 0, 0); s.skull(p, .12 + .03 * math.sin(2 * w), .05 * math.sin(w - 1), -.05 * math.sin(w - 1.4)); s.ears(p, t, .25, .8, 1); return s.trunk(p, t, .25, 1.5, 1, .5)
        def watch(s, t):
            p = SPose(); y = keys(t, (0, 0), (.18, 1), (.4, 1), (.6, -1), (.82, -1), (1, 0)); s.held(p); s.front(p, .05 * abs(y), .42 * y, -.10 * y); s.skull(p, .06 * abs(y), .30 * y, -.08 * y); s.ears(p, t, .5 * abs(y), .6, 3); return s.trunk(p, t, .2 * abs(y), 1.2, 2, .6 * abs(y), .3 * y)
        def taunt(s, t):    # ears wide, head shaken, a trumpet
            p = SPose(); c = bump(t, 0, .28); r = keys(t, (0, 0), (.14, 0), (.36, 1), (.76, 1), (1, 0)); sh = spin(t, 4, r); p.move = ((-.03 * c - .02 * r) * S_, 0, 0); s.held(p); s.front(p, -.12 * c + .20 * r, .10 * sh, 0); s.skull(p, -.15 * c + .14 * r, .14 * sh, .12 * sh); s.ears(p, t, 1.1 * r, .5, 5); return s.trunk(p, t, -.3 * c + 2.1 * r, 1 + r, 4, .7 * r)
        def display(s, t):  # draws itself up to its full height and holds the trunk high, swaying
            p = SPose(); r = keys(t, (0, 0), (.28, 1), (.70, 1), (1, 0)); w = math.sin(TAU * 2 * t) * r; p.move = (.02 * S_ * r, 0, 0); s.held(p); s.front(p, .12 * r, .16 * w, .10 * w); s.skull(p, .10 * r, -.08 * w, -.10 * w); s.ears(p, t, .7 * r, 1., 4); return s.trunk(p, t, 2.6 * r, 1.4, 2, 1.1 * r)
        def salute(s, t):
            p = SPose(); r = keys(t, (0, 0), (.36, 1), (.62, 1), (1, 0)); p.move = (-.04 * S_ * r, 0, 0); s.held(p); s.front(p, -.42 * r, 0, 0); s.skull(p, -.06 * r, 0, 0); s.ears(p, t, .3 * r, .5, 2); return s.trunk(p, t, -.5 * r, 1, 2, -.8 * r)
        def strike(s, t, side=0.):      # the neck drawn back in its curve, then thrown forward, tusks up through the target
            p = SPose(); u = keys(t, (0, 0), (.25, 1), (.39, 0), (1, 0)); g = keys(t, (0, 0), (.25, 0), (.39, 1), (.54, .94), (1, 0)); h = keys(t, (0, 0), (.33, 0), (.46, 1), (.62, .8), (1, 0))
            p.move = ((-.08 * u + .20 * g) * S_, 0, 0); s.held(p); s.front(p, .34 * u - .96 * g, side * (.42 * u - .46 * g), side * (.10 * u - .20 * g)); s.skull(p, -.34 * u + .56 * g + .30 * h, side * (.20 * u - .34 * h), side * (.12 * u - .30 * h)); s.ears(p, t, .9 * u - .35 * g, .3, 2); return s.trunk(p, t, 1.2 * u + 1.5 * g, .8, 1, 1.6 * u + 1.2 * g, side * .5 * g)
        def gore(s, t): return s.strike(t)
        def hook_l(s, t): return s.strike(t, 1.)
        def hook_r(s, t): return s.strike(t, -1.)
        def lash(s, t):         # the trunk thrown up and back, then whipped down
            p = SPose(); u = keys(t, (0, 0), (.30, 1), (.42, 0), (1, 0)); g = keys(t, (0, 0), (.30, 0), (.44, 1), (.60, .9), (1, 0)); p.move = ((-.05 * u + .13 * g) * S_, 0, 0); s.held(p); s.front(p, .26 * u - .52 * g, 0, 0); s.skull(p, .24 * u + .10 * g, 0, 0); s.ears(p, t, .9 * u, .4, 2)
            s.trunk(p, t, 0, .5, 1); late = lambda k: keys(t - .05 * k, (0, 0), (.28, 1), (.41, 0), (1, 0)); hit = lambda k: keys(t - .05 * k, (0, 0), (.28, 0), (.42, 1), (.58, .8), (.95, 0))
            for i, b in enumerate(TRUNK): k = i / max(1, len(TRUNK) - 1); p.extra[b] = add(p.extra[b], ((.62 - .1 * k) * late(k) + (.42 if i == 0 else .10 - .22 * k) * hit(k), 0, 0))
            return p
        def cast(s, t):         # coils tighten, it rises, trunk to the sky, and the whole body shudders
            p = SPose(); c = keys(t, (0, 0), (.18, 1), (.34, 0), (1, 0)); r = keys(t, (0, 0), (.18, 0), (.44, 1), (.74, 1), (1, 0)); sh = math.sin(TAU * 8 * t) * bump(t, .38, .82); p.move = ((-.06 * c + .03 * r) * S_, 0, 0); s.held(p)
            for i, b in enumerate(TAIL): p.extra[b] = (0, .035 * sh * math.sin(1.3 * i), 0)
            s.front(p, -.40 * c + .30 * r, .03 * sh, 0); s.skull(p, -.16 * c + .24 * r, .03 * sh, .02 * sh); s.ears(p, t, 1.2 * r - .3 * c, .5, 6); return s.trunk(p, t, -.7 * c + 2.9 * r, 1, 5, -.8 * c + .5 * r)
        def flinch(s, t, side=0.):
            p = SPose(); k = keys(t, (0, 0), (.25, 1), (1, 0)); p.move = (-.05 * S_ * k, 0, 0); s.held(p); s.front(p, .24 * k, side * .26 * k, side * .10 * k); s.skull(p, .16 * k, side * .22 * k, side * -.16 * k); s.ears(p, t, .7 * k, .3, 1); return s.trunk(p, t, .7 * k, 1.5, 2, .8 * k)
        def hit(s, t): return s.flinch(t, .5)
        def hit2(s, t): return s.flinch(t, -1.4)
        def death(s, t):        # rears, sways, and the upright part comes down in a curve, head last, onto its side
            p = SPose(); a = bump(t, 0, .34); f = keys(t, (0, 0), (.20, 0), (.62, 1.0), (1, 1)); late = lambda q: keys(t, (0, 0), (.20 + .06 * q, 0), (.52 + .14 * q, 1), (1, 1)) ** 1.35; bounce = bump(t, .64, .80); lim = keys(t, (0, 0), (.55, 0), (.95, 1), (1, 1))
            p.move = (-.10 * S_ * a - style('fall_back', .30) * S_ * f, 0, 0); s.held(p); spread = still()
            s.ground(p, lambda q: (1 - .30 * lim) * spread(q) * (1 + .05 * a)); L_ = size(FRONT); q0 = np.cumsum(L_) - L_ / 2; full = L_.sum(); side = math.radians(style('fall_turn', 75)); G0 = [BONES[b].tail - BONES[b].head for b in FRONT]
            def lie(b, yaw_, rho, e, sway):      # from standing to lying: pointed along the floor, its back turned over sideways by rho
                t0 = BONES[b].tail - BONES[b].head; t0 = t0 / np.linalg.norm(t0); u0 = V(-t0[2], 0, t0[0]); u0 -= t0 * (u0 @ t0); u0 /= np.linalg.norm(u0)
                t1 = V(math.cos(yaw_), math.sin(yaw_), .06 * bounce); t1 /= np.linalg.norm(t1); r = np.cross(t1, V(0, 0, 1)); r /= np.linalg.norm(r); u1 = np.cross(r, t1) * math.cos(rho) + r * math.sin(rho)
                return slerp(pyr(.40 * a * sway, 0, .12 * a * sway), np.stack([t1, u1, np.cross(t1, u1)], 1) @ np.stack([t0, u0, np.cross(t0, u0)], 1).T, e)
            p.world, p.body = {}, (0, p.body[1] * (1 - f), 0)
            for i, b in enumerate(FRONT):
                k = q0[i] / full; yaw_ = -BEND0 * (1 - k * 2.2) if k < .45 else side * (k - .45) / .55; p.extra.pop(b, None); p.world[b] = lie(b, yaw_, math.radians(style('fall_roll', 88)) * ease((k - .25) / .75), late(k), k)
            p.world['head'] = lie('head', side * 1.1, math.radians(style('fall_roll', 88)), late(1.), 1.)
            s.ears(p, t, .8 * a, .4 * (1 - f), 2); s.trunk(p, t, .8 * a, 1 - f, 2, .5 * a)
            for k, m in (('ear_L', 1.25), ('ear_R', -1)):
                for b in (CHAINS[k][0] if k in CHAINS else []): p.extra[b] = add(p.extra[b], (0, m * style('ear_fold', .55) * f, 0))
            for i, b in enumerate(TRUNK): p.extra[b] = add(p.extra[b], (style('trunk_limp', .16) * lim, 0, style('trunk_droop', .28) * (1 if i == 0 else 0 if i < 3 else -.5) * lim))
            return p
        CLIPS = {'idle': ('idle', 5.), 'walk': ('walk', 1.2), 'watch': ('watch', 2.8), 'taunt': ('taunt', 1.9), 'display': ('display', 2.8), 'salute': ('salute', 2.), 'attack': ('gore', 1.05), 'attack2': ('hook_l', 1.1), 'attack3': ('lash', 1.1), 'attack4': ('hook_r', 1.1), 'cast': ('cast', 1.7), 'hit': ('hit', .47), 'hit2': ('hit2', .53), 'death': ('death', 1.8)}
    return Serpent()
def winged_plan():
    POSE = {k: [math.radians(a) for a in v] for k, v in SET.get('spread', {}).items()}      # how far each wing bone turns outward to open the wing fully, from its sculpted fold
    BEAT = SET.get('beat', {}); GROUPS = sorted({k[:-2] for k in WINGS if k.endswith('_L')}, key=lambda g: g != 'wing')
    H = S_
    class Winged(Biped):
        SETTLE = {'death': lambda t: ease((t - .15) / .3)}
        def wings(s, p, open=0., flap=0., lag=.06, sweep=0., tuck=0., one=None):
            """open 0 to 1; flap is an angle, or a function of the delay down the wing; sweep + brings the wings forward; tuck folds the hand in; one: (left, right) shares"""
            p.extra = getattr(p, 'extra', {}); f = flap if callable(flap) else (lambda d: flap)
            for g in GROUPS:
                for side, m in (('L', 1), ('R', -1)):
                    k = 1 if one is None else one[0 if m > 0 else 1]
                    for i, b in enumerate(WINGS.get(g + '_' + side, [])):
                        o = POSE.get(g, [0] * 9); o = o[min(i, len(o) - 1)]; w = BEAT.get(g, [1, .45, .3, .25, .2] if g == 'wing' else [.12]); w = w[min(i, len(w) - 1)]; d = (i if g == 'wing' else i + 1.5) * lag
                        a = (open * o + f(d) * w) * k; fold = -tuck * (.5 if g == 'wing' and i >= 2 else 0); p.extra[b] = axis_rot((1, 0, 0), m * (a + fold)) @ yaw(-m * (sweep * k if g == 'wing' and i == 0 else .35 * sweep * k if g == 'wing' and i == 2 else 0))
            return p
        def add_(s, p, bones, *a):
            p.extra = getattr(p, 'extra', {})
            for b, v in zip(bones, a):
                e = p.extra.get(b, (0, 0, 0)); p.extra[b] = add(e, v)
            return p
        def beat(s, t, n, amp=1., k=1.):       # a stroke quicker down than up
            def f(d): q = TAU * (n * t - d); return amp * k * (math.sin(q) + .22 * math.sin(2 * q))
            return f
    class Heron(Winged):
        def neck_s(s, p, reach=0., droop=0., side=0.):   # reach + straightens the S of the neck into a spear, - gathers it; droop bends the whole of it down
            n = len(NECK); S = style('neck_reach', [.0, -.75, -.10, .55, .55]); H_ = style('head_reach', -.35)
            s.add_(p, NECK, *[(reach * S[min(i, len(S) - 1)] - droop / n, side / n, 0) for i in range(n)]); s.add_(p, ['head'], (reach * H_, 0, 0)); return p
        def lay(s, p, k):        # the neck and head brought to lie along the ground, whatever the body does: (nod, turn) of each neck bone in the world, then the head on its cheek
            if k <= 0: return p
            G0 = solve(Pose(), raw=True)[0]; G = solve(p, raw=True)[0]; N = NECK + ['head']; way = style('fall_way', [[-40, 0], [-34, 10], [-14, 22], [-2, 36], [0, 46], [0, 50]]); R_ = math.radians(style('fall_roll', -80)); new = dict(G)
            for i, n in enumerate(N):
                a, b = (math.radians(v) for v in way[min(i, len(way) - 1)]); d = yaw(b) @ pitch(a) @ V(1, 0, 0)
                if n == 'head': T = yaw(b) @ pitch(a) @ roll(R_) @ G0[n]
                else: T = axis_rot(d, -R_ * (i + 1) / len(N)) @ between(G0[n] @ (BONES[n].tail - BONES[n].head), d) @ G0[n]
                q = BONES[n].parent; e = p.extra.get(n, (0, 0, 0)); e = e if isinstance(e, np.ndarray) else pyr(*e); base = G[q].T @ G[n] @ e.T
                new[n] = slerp(G[n], T, k); p.extra[n] = base.T @ new[q].T @ new[n]
            return p
        def idle(s, t):
            p = Pose(); w = TAU * t; br = math.sin(2 * w); sw = math.sin(w); p.move = (0, .008 * H * sw, -.006 * H + .003 * H * br); p.body = (.01 * br, .02 * sw, .012 * sw); p.spine = (.02 * br, .02 * sw, 0)
            look = keys(t, (0, 0), (.10, 1), (.34, 1), (.42, -.7), (.66, -.7), (.76, .15), (.94, 0), (1, 0)); p.head = (.04 * math.sin(2 * w - 1), .28 * look, .10 * look); s.neck_s(p, .06 * math.sin(2 * w - .6) + .10 * abs(look), 0, .16 * look)
            ruffle = bump(t, .44, .62); return s.wings(tails(p, t, 1 + ruffle, 2), .03 + .03 * br + .05 * ruffle, lambda d: .035 * math.sin(2 * w - TAU * d - .4) + .05 * ruffle * math.sin(TAU * (9 * t - d)), .10)
        def walk(s, t):         # a wader: the foot drawn up folded, held, then slid forward into the water; the neck goes ahead and the body catches it up
            p = Pose(); w = TAU * t; st = style('stride', .26) * H; duty = style('duty', .62); lift = style('lift', .13) * H
            for k, ph in (('leg_L', 0.), ('leg_R', .5)):
                q = (t + ph) % 1.
                if q < duty: e = q / duty; p.foot(k, (st * (.5 - e), 0, 0), -.55 * ease((e - .78) / .22), 0, 0, 'home')
                else: e = (q - duty) / (1 - duty); u = math.sin(math.pi * e ** .85) ** .9; p.foot(k, (st * (-.5 + ease(ease(e))), 0, lift * u), -.55 * (1 - ease(e / .25)) - .75 * math.sin(math.pi * min(1, e * 1.05)) + .10 * bump(e, .75, 1), .75 * math.sin(math.pi * min(1, e / .92)), 0, 'home')
            sw = math.sin(w - .5); p.move = (.012 * H * math.sin(2 * w + .6), .020 * H * sw, -.022 * H + .010 * H * math.cos(2 * w - 2.2)); p.body = (.03 + .02 * math.sin(2 * w), -.06 * math.cos(w - .4), .045 * sw); p.spine = (.02 * math.sin(2 * w + .5), .06 * math.cos(w - .4), -.03 * sw); p.steady = 1.
            bob = math.sin(2 * w + .5) + .25 * math.sin(4 * w + .8); s.neck_s(p, .10 + .15 * bob, 0, 0); p.head = (-.02 * bob, 0, 0)
            return s.wings(tails(p, t, 1.2, 1, .1), .02, lambda d: .05 * math.sin(2 * w - TAU * d - .8), .08)
        def watch(s, t):
            p = Pose(); y = keys(t, (0, 0), (.14, 1), (.42, 1), (.54, -1), (.84, -1), (1, 0)); p.spine = (.04, .08 * y, 0); p.move = (0, .012 * H * y, -.004 * H); p.head = (.05, .40 * y, -.12 * y); s.neck_s(p, .30 * abs(y), 0, .34 * y); return s.wings(tails(p, t, 1, 2), .05 * abs(y), 0)
        def taunt(s, t):        # wings mantled forward, head low, a rattle of the beak
            p = Pose(); r = keys(t, (0, 0), (.22, 1), (.74, 1), (1, 0)); sh = spin(t, 7, r); p.body = (-.16 * r, .03 * sh, 0); p.move = (-.02 * H * r, 0, -.05 * H * r); p.spine = (-.10 * r, .03 * sh, 0); s.neck_s(p, -.30 * r, .25 * r, 0); p.head = (.25 * r, .06 * sh, .05 * sh)
            return s.wings(tails(p, t, 1.3, 3, .3 * r), .62 * r, lambda d: .10 * math.sin(TAU * (6 * t - d)) * r, .05, .45 * r)
        def display(s, t):      # opens slowly to its full span and holds the sun up
            p = Pose(); r = keys(t, (0, 0), (.32, 1), (.70, 1), (1, 0)); p.body = (.12 * r, 0, 0); p.spine = (.14 * r, .05 * spin(t, 1, r), 0); p.move = (0, 0, .004 * H * r); s.neck_s(p, .55 * r, -.10 * r, 0); p.head = (.05 * r, .10 * spin(t, 1, r), 0)
            return s.wings(tails(p, t, 1.1, 1, .2 * r), 1. * r, lambda d: .30 * r + .07 * math.sin(TAU * (2 * t - d)) * r, .10, .10 * r)
        def salute(s, t):
            p = Pose(); r = keys(t, (0, 0), (.36, 1), (.62, 1), (1, 0)); p.body = (-.26 * r, 0, 0); p.spine = (-.18 * r, 0, 0); p.move = (-.04 * H * r, 0, -.05 * H * r); s.neck_s(p, -.10 * r, .55 * r, 0); p.head = (-.10 * r, 0, 0); p.foot('leg_R', (-.09 * H * r, 0, .02 * H * (bump(t, .02, .3) + bump(t, .7, .98)))); return s.wings(tails(p, t, 1, 1), .40 * r, .08 * r, .06, -.15 * r)
        def spear(s, t, side=0.):       # the neck cocked like a bow, then the beak straight through
            p = Pose(); u = keys(t, (0, 0), (.26, 1), (.36, 0), (1, 0)); g = keys(t, (0, 0), (.27, 0), (.36, 1), (.50, .94), (.92, 0), (1, 0)); p.move = ((-.05 * u + .10 * g) * H, 0, (-.02 * u - .04 * g) * H); p.body = (.10 * u - .20 * g, side * (.14 * u - .10 * g), 0); p.spine = (.10 * u - .18 * g, side * (.12 * u - .12 * g), 0)
            s.neck_s(p, -.42 * u + 1.05 * g, .10 * g, side * (.30 * u - .24 * g)); p.head = (.10 * u + .56 * g, side * (.05 * u - .10 * g), 0); k = 'leg_R' if side > 0 else 'leg_L'; o = 'leg_L' if side > 0 else 'leg_R'
            p.foot(k, (.16 * H * g, 0, .07 * H * bump(t, .18, .36) + .05 * H * bump(t, .58, .95)), 0, .4 * bump(t, .18, .36)); p.foot(o, (0, 0, 0), -.25 * g); return s.wings(tails(p, t, 1.3, 1.5, .3 * g), .55 * u + .75 * g, lambda d: .55 * keys(t - .6 * d, (0, 0), (.24, 1), (.38, -.55), (.60, .1), (1, 0)), .07, -.35 * g)
        def stab(s, t): return s.spear(t)
        def stab2(s, t): return s.spear(t, 1.)
        def buffet(s, t):       # one great beat of both wings thrown forward
            p = Pose(); u = keys(t, (0, 0), (.30, 1), (.44, 0), (1, 0)); g = keys(t, (0, 0), (.30, 0), (.45, 1), (.58, .8), (1, 0)); hop = bump(t, .34, .60); p.move = ((-.04 * u + .05 * g) * H, 0, (-.05 * u + .10 * hop) * H); p.body = (.20 * u - .10 * g, 0, 0); p.spine = (.14 * u - .12 * g, 0, 0); s.neck_s(p, -.15 * u + .35 * g, 0, 0); p.head = (.12 * g, 0, 0)
            for k in LEG: p.foot(k, (.04 * H * hop, 0, .10 * H * hop), -.5 * hop, .5 * hop)
            return s.wings(tails(p, t, 1.4, 1.5, .4 * u), .75 * u + 1.05 * g, lambda d: keys(t - .7 * d, (0, 0), (.30, .85), (.46, -.62), (.62, -.2), (1, 0)), .07, -.30 * u + .55 * g)
        def talons(s, t):       # up on a wingbeat, both feet thrown forward, and down
            p = Pose(); c = keys(t, (0, 0), (.16, 1), (.26, 0), (1, 0)); up = keys(t, (0, 0), (.16, 0), (.38, 1), (.52, .9), (.72, 0), (1, 0)); g = keys(t, (0, 0), (.28, 0), (.46, 1), (.56, .9), (.74, 0), (1, 0)); land = bump(t, .68, .90)
            p.move = ((.10 * g - .02 * c) * H, 0, (-.08 * c + .22 * up - .05 * land) * H); p.body = (-.08 * c + .42 * up, 0, 0); p.spine = (.10 * up, 0, 0); s.neck_s(p, -.30 * up + .25 * land, .30 * up, 0); p.head = (-.10 * up, 0, 0)
            for k, d in (('leg_L', .02), ('leg_R', -.03)): q = max(0, g + d * up); p.foot(k, ((.26 + d) * H * g, 0, (.20 * up + .08 * g) * H), .55 * g - .5 * up * (1 - g), .35 * up * (1 - g), 0)
            return s.wings(tails(p, t, 1.5, 2, .5 * up), .2 * c + 1.05 * max(up, .6 * land), lambda d: keys(t - .7 * d, (0, 0), (.16, .85), (.32, -.60), (.46, .75), (.62, -.45), (.80, .25), (1, 0)), .07, .15 * up)
        def cast(s, t):         # Bennu at sunrise: wings flung wide and high, the disc lifted, three slow strokes of light
            p = Pose(); c = keys(t, (0, 0), (.16, 1), (.30, 0), (1, 0)); r = keys(t, (0, 0), (.16, 0), (.38, 1), (.78, 1), (1, 0)); p.move = (0, 0, (-.07 * c + .035 * r + .035 * r * math.sin(TAU * 3 * t - 1.9)) * H); p.body = (-.14 * c + .20 * r, 0, 0); p.spine = (-.12 * c + .20 * r, 0, 0); s.neck_s(p, -.30 * c + .60 * r, .30 * c - .25 * r, 0); p.head = (-.10 * c + .22 * r, 0, 0)
            for k in LEG: p.foot(k, (0, 0, max(0, .035 + .035 * math.sin(TAU * 3 * t - 1.9)) * H * r), -.55 * r)
            return s.wings(tails(p, t, 1.5, 3, .3 * r), -.05 * c + 1.1 * r, lambda d: .20 * r + .55 * r * math.sin(TAU * (3 * t - d)) - .10 * c, .07, .12 * r)
        def flinch(s, t, side=0.):
            p = Pose(); k = keys(t, (0, 0), (.25, 1), (1, 0)); p.move = (-.04 * H * k, 0, -.03 * H * k); p.body = (.12 * k, 0, side * .05 * k); p.spine = (.12 * k, side * .16 * k, 0); s.neck_s(p, -.30 * k, 0, side * .25 * k); p.head = (.12 * k, side * .2 * k, side * -.12 * k); p.foot('leg_R', (-.05 * H * k, 0, .03 * H * bump(t, 0, .3))); return s.wings(tails(p, t, 1.5, 1, .3 * k), .50 * k, lambda d: .45 * keys(t - d, (0, 0), (.25, 1), (.6, -.25), (1, 0)), .08)
        def death(s, t):        # one last beat, the legs give, and it settles on its breast with the wings fallen open and the neck laid down
            p = Pose(); a = bump(t, 0, .34); f = keys(t, (0, 0), (.20, 0), (.60, 1), (1, 1)); n = keys(t, (0, 0), (.42, 0), (.88, 1), (1, 1)); l = keys(t, (0, 0), (.30, 0), (.80, 1), (1, 1))
            p.move = ((-.02 * a + .02 * f) * H, 0, (.02 * a - style('fall_drop', .33) * f) * H); p.body = (.14 * a - style('fall_pitch', .30) * f, 0, .03 * n); p.spine = (.10 * a - .06 * f, 0, 0); s.neck_s(p, .25 * a - .15 * f, .45 * f - .15 * a, 0)
            for k in LEG: m = 1 if k.endswith('L') else -1; p.foot(k, (style('fall_foot', .02) * H * f, m * .04 * H * f, style('fall_lift', 0) * H * f), -style('fall_point', 0) * f, 0, 0)
            return s.lay(s.wings(tails(p, t, 1 - f, 1), .55 * a + style('fall_open', 1.05) * l, lambda d: .45 * a * math.cos(TAU * (2 * t - d)) + style('fall_wing', -.05) * l, .08, style('fall_sweep', .15) * l), n)
        CLIPS = {**Biped.CLIPS, 'idle': ('idle', 5.), 'walk': ('walk', 1.1), 'taunt': ('taunt', 1.8), 'display': ('display', 3.), 'attack': ('stab', .93), 'attack2': ('buffet', 1.07), 'attack3': ('talons', 1.2), 'attack4': ('stab2', 1.), 'cast': ('cast', 1.63), 'death': ('death', 1.8)}
    class Vampire(Winged):
        def idle(s, t):
            w = TAU * t; p = super().idle(t); br = math.sin(2 * w); s.arm(p, 'R', .10 + .05 * br, .05 + .02 * br, .05, .18 + .05 * math.sin(2 * w - .6), .08 * math.sin(2 * w - 1)); s.arm(p, 'L', .06 + .05 * math.sin(2 * w + .5), .05 + .02 * br, .05, .20 + .06 * math.sin(2 * w), .08 * math.sin(2 * w - .5)); tw = bump(t, .30, .36) + bump(t, .38, .44)
            p.head = add(p.head, (.02, .14 * tw, .16 * tw)); return s.wings(p, .10 + .05 * br, lambda d: .05 * math.sin(2 * w - TAU * d - .5) + .05 * bump(t, .55, .75) * math.sin(TAU * (8 * t - d)), .10)
        def walk(s, t):
            p = Pose(); w = TAU * t; st = style('stride', .30) * H; duty = style('duty', .60); lift = style('lift', .08) * H
            for k, ph in (('leg_L', 0.), ('leg_R', .5)):
                q = (t + ph) % 1.
                if q < duty: e = q / duty; p.foot(k, (st * (.5 - e), 0, 0), 0, 0, 0, 'home')
                else: e = (q - duty) / (1 - duty); u = math.sin(math.pi * e) ** .9; p.foot(k, (st * (ease(e) - .5), 0, lift * u), -.50 * math.sin(math.pi * e), .35 * math.sin(math.pi * e), 0, 'home')
            sw = math.cos(w - .5); p.move = (0, .022 * H * math.sin(w - .3), -.030 * H + .012 * H * math.cos(2 * w - 2.4)); p.body = (-.10, -.12 * sw, .05 * math.sin(w - .3)); p.spine = (-.08 + .03 * math.sin(2 * w), .24 * sw, -.06 * math.sin(w - .3)); p.steady = .8; p.head = (.10 + .03 * math.sin(2 * w), 0, .05 * math.sin(w))
            s.arm(p, 'L', .12 - .42 * sw, .08, .05, .40 - .15 * sw, .10 * math.sin(w - 1)); s.arm(p, 'R', .12 + .42 * sw, .08, .05, .40 + .15 * sw, -.10 * math.sin(w - 1)); return s.wings(p, .06, lambda d: .08 * math.sin(2 * w - TAU * d - .9), .09)
        def watch(s, t): p = super().watch(t); y = bump(t, .1, .9); return s.wings(p, .12 + .15 * y, .04 * spin(t, 2))
        def taunt(s, t):        # wings snapped open, arms wide, a hiss
            p = super().taunt(t); r = keys(t, (0, 0), (.18, 0), (.34, 1), (.76, 1), (1, 0)); c = bump(t, 0, .3); return s.wings(p, .10 - .10 * c + 1.0 * r, lambda d: .16 * math.sin(TAU * (5 * t - d)) * r, .05, .20 * r)
        def display(s, t):      # draws the wings round itself like a cloak, then throws them open
            p = Pose(); c = keys(t, (0, 0), (.22, 1), (.42, 1), (.54, 0), (1, 0)); r = keys(t, (0, 0), (.42, 0), (.56, 1), (.78, 1), (1, 0)); p.move = (0, 0, (-.05 * c - .01 * r) * H); p.spine = (-.16 * c + .14 * r, 0, 0); p.head = (-.18 * c + .18 * r, 0, 0)
            s.arm(p, 'R', .75 * c + .10 * r, -.05 * c + .65 * r, .55 * c, 1.1 * c + .35 * r); s.arm(p, 'L', .65 * c + .10 * r, -.05 * c + .65 * r, .55 * c, 1.2 * c + .35 * r); return s.wings(tails(p, t, 1, 1), .10 + 1.0 * r - .05 * c, lambda d: .14 * math.sin(TAU * (3 * t - d)) * r, .06, .75 * c + .1 * r)
        def salute(s, t): p = super().salute(t); r = keys(t, (0, 0), (.3, 1), (.65, 1), (1, 0)); return s.wings(p, .10 + .55 * r, -.05 * r, .06, .20 * r)
        def rip(s, t, side):    # a long arm drawn back behind the ear and raked down across
            p = Pose(); m = 1 if side == 'L' else -1; o = 'R' if side == 'L' else 'L'; u = keys(t, (0, 0), (.24, 1), (.38, 0), (1, 0)); g = keys(t, (0, 0), (.24, 0), (.39, 1), (.56, .92), (1, 0)); p.move = ((-.05 * u + .11 * g) * H, 0, (-.01 * u - .05 * g) * H); p.body = (.04 * u - .12 * g, m * (.14 * u - .14 * g), 0); p.spine = (.12 * u - .24 * g, m * (.38 * u - .42 * g), 0); p.steady = .7; p.head = (.06 * u + .08 * g, 0, 0)
            s.arm(p, side, 1.9 * u + 1.05 * g, .55 * u, .55 * g, 1.25 * u + .10 * g, -.4 * u + .5 * g); s.arm(p, o, .15 * u - .5 * g, .25, 0, .6); lead = 'leg_' + side; p.foot(lead, (.16 * H * g, 0, .06 * H * bump(t, .16, .38) + .04 * H * bump(t, .60, .98)), 0, .3 * bump(t, .16, .38)); p.foot('leg_' + o, (0, 0, 0), -.15 * g)
            return s.wings(p, .10 + .55 * u + .35 * g, lambda d: .55 * keys(t - .6 * d, (0, 0), (.24, 1), (.40, -.5), (.62, .1), (1, 0)), .07, .10 * g)
        def rip_r(s, t): return s.rip(t, 'R')
        def rip_l(s, t): return s.rip(t, 'L')
        def drop_(s, t):        # leaps on a beat of the wings and falls on the prey with both hands
            p = Pose(); c = keys(t, (0, 0), (.18, 1), (.28, 0), (1, 0)); up = keys(t, (0, 0), (.18, 0), (.38, 1), (.50, 0), (1, 0)); g = keys(t, (0, 0), (.32, 0), (.50, 1), (.66, .95), (1, 0)); fw = keys(t, (0, 0), (.20, 0), (.50, 1), (.68, 1), (.95, 0), (1, 0)); back = bump(t, .68, .95)
            p.move = ((-.03 * c + .20 * fw) * H, 0, (-.10 * c + .20 * up - .09 * g * (1 - up) + .04 * back) * H); p.body = (-.10 * c + .22 * up - .24 * g, 0, 0); p.spine = (-.08 * c + .16 * up - .30 * g, 0, 0); p.steady = .8; p.head = (.10 * up + .10 * g, 0, 0)
            for q in 'LR': s.arm(p, q, -.35 * c + 2.1 * up + 1.15 * g, .30 * up + .10 * g, .35 * g, .4 * c + .9 * up + .15 * g, -.35 * up + .45 * g)
            for k, d in (('leg_L', .05), ('leg_R', -.04)): p.foot(k, ((.20 * fw + d * g) * H, 0, (.20 * up + .05 * back) * H), -.35 * up, .45 * up)
            return s.wings(p, .10 + 1.0 * max(up, .55 * g, .3 * c), lambda d: .8 * keys(t - .7 * d, (0, 0), (.18, .5), (.34, -.6), (.46, .7), (.62, -.2), (1, 0)), .07, .15 * up)
        def kick(s, t):         # up on the wings, and an iron hook swung through
            p = Pose(); c = keys(t, (0, 0), (.18, 1), (.30, 0), (1, 0)); r = keys(t, (0, 0), (.16, 0), (.36, 1), (.56, .9), (.86, 0), (1, 0)); u = keys(t, (0, 0), (.14, 0), (.28, 1), (.40, 0), (1, 0)); g = keys(t, (0, 0), (.28, 0), (.43, 1), (.55, .9), (.84, 0), (1, 0))
            p.move = ((-.03 * c + .02 * g) * H, .04 * H * r, (-.06 * c - .01 * r) * H); p.body = (-.06 * c + .26 * g - .05 * u, .25 * u - .30 * g, -.05 * r); p.spine = (-.02 * u + .04 * g, .20 * g - .10 * u, 0); p.steady = .7; p.head = (-.10 * g, 0, 0); p.foot('leg_R', ((-.16 * u + .42 * g) * H, .05 * H * g, (.16 * u + .40 * g) * H), -.55 * u + .75 * g, .55 * u, .15 * r)
            s.arm(p, 'L', .5 * u - .2 * g, .35 * r, 0, .7 * r); s.arm(p, 'R', .2 * u - .55 * g, .45 * r, 0, .6 * r); return s.wings(p, .10 + .95 * r, lambda d: .5 * keys(t - .6 * d, (0, 0), (.20, 1), (.38, -.5), (.60, .4), (.85, 0), (1, 0)), .07)
        def cast(s, t):         # wings thrown open, chest out; then both hands close on the life in front of it and drag it in
            p = Pose(); c = keys(t, (0, 0), (.14, 1), (.28, 0), (1, 0)); r = keys(t, (0, 0), (.14, 0), (.34, 1), (.50, 1), (.62, 0), (1, 0)); g = keys(t, (0, 0), (.48, 0), (.62, 1), (.72, 1), (.86, 0), (1, 0)); h = keys(t, (0, 0), (.70, 0), (.84, 1), (1, 0)); sh = math.sin(TAU * 9 * t) * bump(t, .3, .85) * .03
            p.move = ((-.02 * r + .07 * g) * H, 0, (-.06 * c - .01 * r - .04 * g) * H); p.body = (-.06 * c + .08 * r - .08 * g, 0, 0); p.spine = (-.12 * c + .20 * r - .20 * g + .14 * h, 0, 0); p.steady = .6; p.head = (-.10 * c + .26 * r + .10 * h, sh, sh)
            for q in 'LR': s.arm(p, q, .3 * c + .35 * r + 1.35 * g + .7 * h, .80 * r + .10 * g, .30 * g + .25 * h, .5 * c + .45 * r + .10 * g + 1.45 * h, -.35 * r + .45 * g + 2 * sh)
            p.foot('leg_L', (.10 * H * max(g, .8 * h), 0, .04 * H * bump(t, .46, .62) + .03 * H * bump(t, .84, 1))); return s.wings(p, .10 - .08 * c + 1.05 * r + .75 * max(g, h), lambda d: .22 * r + .16 * math.sin(TAU * (6 * t - d)) * max(r, g) - .18 * g, .05, .10 * r + .45 * g)
        def flinch(s, t, side=0.): p = super().flinch(t, side); k = keys(t, (0, 0), (.25, 1), (1, 0)); return s.wings(p, .10 + .45 * k, lambda d: .35 * keys(t - d, (0, 0), (.25, 1), (.6, -.25), (1, 0)), .08)
        def death(s, t):        # the wings fail, the knees go, and it pitches onto its face under them
            p = Pose(); a = bump(t, 0, .36); k = keys(t, (0, 0), (.18, 0), (.46, 1), (1, 1)); f = keys(t, (0, 0), (.40, 0), (.74, 1.03), (.82, .99), (1, 1)); l = keys(t, (0, 0), (.50, 0), (.92, 1), (1, 1))
            p.move = ((-.04 * a - .10 * k - .02 * f) * H, 0, (-.24 * k - .16 * f) * H); p.body = (.10 * a - .06 * k - style('fall_pitch', 1.28) * f, 0, .06 * l); p.spine = (.14 * a - .14 * k + .16 * f, .06 * l, 0); p.neck = (.10 * a - .15 * k + .30 * f, 0, 0); p.head = (.20 * a - .20 * k + .25 * f, .45 * l, .10 * l)
            s.arm(p, 'R', .45 * a + .20 * k + 1.55 * f, .30 * a + .15 * f, 0, .5 * a + .3 * k + .35 * l, .2 * f); s.arm(p, 'L', .50 * a + .10 * k + style('fall_arm', -.25) * f, .30 * a + .45 * f, 0, .5 * a + .4 * k * (1 - .8 * f) + .10 * l, -.1 * f)
            for q in LEG: m = 1 if q.endswith('L') else -1; e = ease((k + f) / 1.6); p.foot(q, ((-.10 * k - style('fall_legs', .16) * f) * H, m * .02 * H * f, (.0 * k + style('fall_lift', .12) * f) * H), -.9 * k - .5 * f, 0, max(0, min(1, f)))
            return s.wings(p, .10 + .8 * a * (1 - k) + style('fall_open', .55) * f, lambda d: .4 * a * math.sin(TAU * (3 * t - d)) + style('fall_wing', .10) * l, .08, style('fall_sweep', 0.) * f)
        CLIPS = {**Biped.CLIPS, 'idle': ('idle', 4.), 'walk': ('walk', .95), 'attack': ('rip_r', .93), 'attack2': ('rip_l', 1.), 'attack3': ('drop_', 1.15), 'attack4': ('kick', 1.1), 'cast': ('cast', 1.6), 'death': ('death', 1.7)}
    return {'heron': Heron, 'vampire': Vampire}[style('kind', 'heron')]()

def special_plan():
    global solve, LIMB, LIMB_ROOT
    if PLAN in ('insect', 'serpent'): solve = special_solve
    LIMB = {k: Limb(k, b, c) for k, (b, c) in LIMBS.items()}; LIMB_ROOT = {b[0]: k for k, (b, c) in LIMBS.items()}
    return {'insect': insect_plan, 'serpent': serpent_plan, 'winged': winged_plan}[PLAN]()
