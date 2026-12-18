// The clocks of the fall (6.85 s) and the grasp (10.8 s), and where the camera is at each moment.
// Ported from bestiary/js/sundering: arena.js, gate.js, plunge.js and shrine.js. Everything here is in web
// coordinates (x right, y up, z towards the player); SunderingCourt mirrors z when it hands the result to Unity.
using UnityEngine;
using static UnityEngine.Mathf;

namespace Agora.View
{
    /// <summary>A camera or a moving body. Rotations are right-handed, as three.js has them.</summary>
    public struct SunderingPose
    {
        public Vector3 P; public Quaternion R; public float Fov;
        public static SunderingPose Lerp(SunderingPose a, SunderingPose b, float k) => new SunderingPose { P = Vector3.Lerp(a.P, b.P, k), R = Quaternion.Slerp(a.R, b.R, k), Fov = Mathf.Lerp(a.Fov, b.Fov, k) };
    }

    /// <summary>One instant of the grasp: how far the hand has risen, closed and dragged the court down.</summary>
    public struct SunderingGrip { public float U, Rise, Cloak, Dark, Glint, Squeeze, Velocity, Depth, Yaw, Hook, Snatch, Crush; public bool Reverse; }

    public static class SunderingDive
    {
        public const float Impact = 3.72f, FallSeconds = 6.85f, GraspSeconds = 10.8f;
        /// <summary>The gate was sculpted at about half the board's size, round this point.</summary>
        public const float GateScale = .5372f;
        public static readonly Vector3 GateCentre = new Vector3(4.91f, .836f, -1.27f);

        public static float S(float a, float b, float x) { x = Clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }
        public static float Bell(float u, float c, float w) => Mathf.Exp(-(u - c) * (u - c) / (w * w));
        public static Quaternion Q(Vector3 axis, float a) { float s = Sin(a / 2); return new Quaternion(axis.x * s, axis.y * s, axis.z * s, Cos(a / 2)); }
        public static Quaternion Rx(float a) => Q(Vector3.right, a);
        public static Quaternion Ry(float a) => Q(Vector3.up, a);
        public static Quaternion Rz(float a) => Q(Vector3.forward, a);
        /// <summary>Web to Unity and back: the mirror in z is its own inverse.</summary>
        public static Vector3 Flip(Vector3 v) => new Vector3(v.x, v.y, -v.z);
        public static Quaternion Flip(Quaternion q) => new Quaternion(-q.x, -q.y, q.z, q.w);
        static Quaternion Look(Vector3 from, Vector3 to) { var d = Flip(to - from); return d.sqrMagnitude < 1e-8f ? Quaternion.identity : Flip(Quaternion.LookRotation(d, Vector3.up)); }

        /// <summary>Where the court is while it falls, in board units from its resting place, and the camera chasing it (same frame).</summary>
        public static SunderingPose Fall(float t, float aspect, out Vector3 courtP, out Quaternion courtR)
        {
            Vector3 eye = new Vector3(4.91f, 4.406f, 4.306f), court = GateCentre; courtR = Quaternion.identity;
            float fov = 2 * Atan(Max(.431f, .559f / aspect)) * Rad2Deg;
            if (t <= 0) { courtP = Vector3.zero; return new SunderingPose { P = ToBoard(eye), R = Look(eye, new Vector3(4.91f, .836f, 0)), Fov = fov }; }
            float y = Max(0, t - 1.12f), a = Clamp01(y / 2.6f), drop = 43 * (.09f * a + .91f * a * a), v = S(.85f, 1.74f, t), r = S(1.12f, 1.8f, t);
            float Quake(float u, float amp) => t < u ? 0 : amp * Mathf.Exp(-7.8f * (t - u));
            float knock = Quake(.58f, .91f) + Quake(.876f, .79f) + Quake(1.122f, 2.87f) + Quake(1.46f, 1.13f) + Quake(2.09f, .7f) + Quake(3.16f, 1.17f);
            float shake = .03f * S(0, .5f, t) + knock + .24f * v + .57f * S(2.97f, 3.64f, t);
            float yaw = r * (.149f + .277f * Sin(4.2f * y) - y * .28f), lean = -.17f * Sin(5.2f * y) * r;
            courtR = Rx(r * (.056f + .073f * Cos(6.93f * y)) + .008f * shake * Sin(t * 47)) * Ry(yaw) * Rz(lean - .018f * shake * Cos(t * 31) - .052f * S(.62f, 1.1f, t));
            court.x += r * .47f * Sin(y * 4.1f) + .038f * shake * Cos(33 * t);
            court.y += -drop - .178f * S(.84f, 1.12f, t) + .042f * shake * Sin(t * 51);
            court.z += r * .28f * Cos(3.17f * y);
            float back = S(.05f, 1.28f, t), pitch = S(1.43f, 2.15f, t), down = S(2.58f, 3.62f, t), tail = v * (.24f + .65f * y) * Mathf.Exp(-.51f * y);
            float spin = .32f * back + .63f * r * Sin(y * 2.03f) + .24f * down, boom = 5.576f + .908f * back + .23f * v - 1.38f * down;
            float height = 3.57f + .706f * back + 1.27f * pitch + 1.48f * down + .428f * knock;
            float Jitter(float i) => .65f * Sin(t * (57 + i) + i * 3.2f) + .35f * Sin(t * (93 - i * 1.7f) + 4.7f * i);
            eye = new Vector3(4.91f + boom * Sin(spin) + .126f * shake * Jitter(2), .836f - drop + height + tail + .147f * shake * Jitter(7), -1.27f + boom * Cos(spin) + .092f * shake * Jitter(4));
            var at = court; at.y += .12f * back + .36f * v + .21f * Sin(5.17f * y) * v + .082f * shake * Jitter(12); at.x += .109f * shake * Jitter(15);
            var rot = Look(eye, at) * Rz(-.043f * back + v * (.137f * Sin(4.44f * y) - .112f * Cos(2.721f * y)) + .024f * shake * Jitter(6));
            fov += back * (7.3f - 11.5f * (1 - S(.73f, 1.35f, aspect))) + Sin(y * 6) * v * 2.75f + knock * 1.47f;
            courtP = ToBoard(court); return new SunderingPose { P = ToBoard(eye), R = rot, Fov = fov };
        }
        static Vector3 ToBoard(Vector3 w) => (w - GateCentre) / GateScale;

        /// <summary>The arrival in the shrine: a low look at the effigy, then back up to the player's seat.</summary>
        public static SunderingPose Land(float t, float aspect)
        {
            float u = Clamp01(t / 3), narrow = 1 - S(.65f, 1.22f, aspect), pitch = (27.5f + 11.5f * narrow) * Deg2Rad; const float r = 17.8f;
            float zT = r * Cos(pitch), yT = r * Sin(pitch), h0 = 4.36f * Sin(pitch) / (r - 4.36f * Cos(pitch));
            float h1 = (6.6f * Sin(pitch) + 2.44f * Cos(pitch)) / (r + 6.6f * Cos(pitch) - 2.44f * Sin(pitch));
            float fit = Max((h1 + h0) / 1.548f, 3.72f / (aspect * (r - 4.31f * Cos(pitch) - 1.17f * Sin(pitch)) * .953f)), centre = (h1 - h0) * .5f;
            float a = S(0, .276f, u), b = S(.214f, 1, u), c = S(.236f, 1, u);
            float M(float x, float y, float k) => x + (y - x) * k;
            var p = new Vector3(M(M(-1.17f, .46f, a), 0, b), M(M(9.01f, 1.82f, a), yT, b), M(M(6.74f, -.84f, a), zT, b));
            var rot = Look(p, new Vector3(0, M(M(.24f, 1.235f, a), 0, b), M(M(-1.37f, -6.5f, a), 0, b)));
            float kick = Mathf.Exp(-t * 4.3f);
            rot = rot * Rz(-.089f * (1 - a) + .026f * Sin(PI * b)) * Rz(.079f * kick * Sin(47 * t)) * Rx(Atan(centre) * c);   // the web shifts the lens; a small tilt frames the same
            p.x += kick * .29f * Sin(52 * t); p.y += kick * .33f * Cos(61 * t);
            float fov = 2 * Atan(M(M(Max(.529f, .51f / aspect), Max(.255f, .212f / aspect), a), fit, c)) * Rad2Deg;
            return new SunderingPose { P = p, R = rot, Fov = fov };
        }

        public static SunderingGrip Grip(float age)
        {
            float u = Clamp01(.24f + age / 14.5f);
            float hook = S(.68f, .696f, u), snatch = S(.89f, .909f, u), on = S(0, 1.55f, age);
            float first = S(.677f, .682f, u) * (1 - S(.692f, .722f, u)), last = S(.889f, .894f, u) * (1 - S(.901f, .932f, u));
            return new SunderingGrip
            {
                U = u, Rise = Min(1, 1.5f * u) * S(.24f, .407f, u), Hook = hook, Snatch = snatch, Reverse = u >= .787f, Crush = S(.698f, .791f, u),
                Depth = 106 * (.235f * hook + .253f * S(.687f, .781f, u) + .146f * S(.767f, .906f, u) + .219f * snatch + .147f * S(.899f, .945f, u)),
                Velocity = Min(1, first + .82f * Bell(u, .731f, .034f) + .49f * Bell(u, .782f, .014f) + last + .57f * Bell(u, .913f, .012f)),
                Squeeze = .12f * S(.692f, .772f, u) + .326f * S(.782f, .894f, u) + .554f * S(.887f, .942f, u),
                Yaw = -.17f * S(.516f, .68f, u) - .53f * hook - 2.10f * S(.684f, .792f, u) - .476f * S(.774f, .906f, u) - 1.025f * S(.89f, .942f, u),
                Dark = on * Min(1, .21f * S(.05f, .283f, u) + .308f * S(.282f, .53f, u) + .068f * S(.56f, .715f, u) + .048f * S(.717f, .797f, u) + .366f * S(.89f, .951f, u)),
                Cloak = on * S(.139f, .435f, u),
                Glint = on * (.30f * S(.386f, .679f, u) + .022f * Bell(u, .438f, .03f) + .59f * Bell(u, .701f, .025f) + .42f * Bell(u, .75f, .019f) - .28f * S(.758f, .787f, u)
                        + .19f * S(.787f, .816f, u) * (1 - S(.872f, .90f, u)) + .68f * Bell(u, .897f, .012f)),
            };
        }

        static readonly Vector2[] Hits = { new Vector2(.437f, .78f), new Vector2(.68f, 6.9f), new Vector2(.7f, 4.2f), new Vector2(.726f, 2.65f), new Vector2(.753f, 2.8f), new Vector2(.782f, 3.4f), new Vector2(.89f, 6.4f), new Vector2(.906f, 5.5f) };

        /// <summary>The last camera, riding with the sinking court, so the court itself stays at the origin.</summary>
        public static SunderingPose Grasp(float age, float aspect, SunderingGrip v)
        {
            var from = Land(4, aspect); float s = v.U, ease = S(0, 1.95f, age), narrow = Clamp01((1.43f - aspect) / .98f);
            float k = S(.074f, .333f, s), back = S(.306f, .574f, s), crane = S(.512f, .728f, s), approach = S(.716f, .788f, s), drag = v.Hook * (1 - S(.697f, .726f, s));
            float x = 1.48f * (1 - k) - 1.42f * k + 2.4f * back - 5.55f * crane + 1.74f * approach;
            float y = 1.61f + 3.43f * k + 8.2f * back + 59.7f * crane - 11.3f * approach + 18.6f * drag;
            float z = -1.61f * (1 - k) + 12.2f * k + 16.9f * back - 4.12f * crane - 6.3f * approach + narrow * 1.32f * (1 - k);
            float a = .07f - .39f * k + .62f * back - .31f * crane, b = 1.32f + 2.14f * k + 1.17f * back - 1.47f * crane - 1.66f * approach + 13.6f * drag, c = -6.11f - .35f * k + 4.85f * back + 1.36f * crane;
            float f = (31.5f + 14 * narrow) * (1 - k) + (52 - 3.75f * back + 1.28f * crane - 3 * approach) * k;
            float fit = Clamp(1.1f / Max(.32f, aspect) - 1, 0, 1.96f), dolly = fit * .14f * k;
            x += (x - a) * dolly; y += (y - b) * dolly; z += (z - c) * dolly;
            f += k * (Atan(Tan(f * PI / 360) * (1 + fit * .586f) / (1 + dolly)) * 360 / PI - f);
            float roll = -v.Yaw - .064f * back + .187f * crane + .11f * drag + .72f * approach + .023f * v.Velocity * Sin(96 * s);
            if (v.Reverse)
            {
                float w = Min(1.2f, (s - .787f) / .103f), g = v.Snatch;
                float X = 1.73f * Cos(4.8f * w) - .53f + .9f * g, Y = 10.36f - 1.28f * Sin(w * 5.7f) + 1.3f * w - 5.8f * g, Z = 4.1f + 34.4f * w + 2.3f * w * w + 3.1f * g;
                float hx = -.157f + .20f * Sin(5.3f * w - .41f) + .086f * w, hy = -.199f + .355f * S(.02f, .47f, w) + .071f * Sin(8.1f * w) - .49f * g, C = Cos(.385f), N = Sin(.385f);
                x = 4.52f * (C * X - N * Z) - .17f; y = 4.52f * Y + (-10.892f + .56f * v.Squeeze) * (4.52f / 3.16f); z = 4.52f * (N * X + C * Z) - .4f;
                a = x + 18 * (C * hx - N); b = y + 18 * hy; c = z + 18 * (N * hx + C); f = 65 + 16 * narrow - 7 * S(.76f, .88f, s) + 13 * g;
                roll = -.295f + .535f * S(.78f, .852f, s) - .402f * S(.843f, .904f, s) - 1.16f * S(.887f, .939f, s);
            }
            x += v.Velocity * (.46f * Sin(131 * s) + .088f * Sin(269 * s));
            var p = Vector3.Lerp(from.P, new Vector3(x, y, z), ease);
            var rot = Look(p, new Vector3(a, b, c) * ease) * Rz(roll * ease);
            foreach (var h in Hits)
            {
                float q = (s - h.x) * 14.5f; if (q < 0 || q > 2.6f || (h.x < .787f && s > .803f)) continue;
                float n = h.y * S(0, .032f, q) * Mathf.Exp(-2.5f * q) * .79f;
                p += new Vector3(n * .102f * Sin(32 * q), n * (.158f * Sin(37 * q) + .092f * Sin(12 * q)), n * .197f * Sin(19 * q));
                rot = rot * Rz(.016f * n * Sin(22 * q)) * Rx(.009f * n * (Sin(31 * q) + .53f * Cos(56 * q))) * Ry(.007f * n * (Sin(40 * q) + .48f * Sin(23 * q)));
            }
            return new SunderingPose { P = p, R = rot, Fov = Mathf.Lerp(from.Fov, f, ease) };
        }
    }
}
