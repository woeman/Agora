// The court's two cameras: planning (high, over your half's shoulder) and the fight (lower and closer). It always fits the
// whole floor into the part of the screen the panels leave free, on any shape of screen.
using UnityEngine;

namespace Agora.View
{
    [RequireComponent(typeof(Camera))]
    public sealed class CourtCamera : MonoBehaviour
    {
        /// <summary>The free part of the screen, 0 to 1, from the bottom left.</summary>
        public Rect Free = new Rect(0, 0, 1, 1);
        public bool Fighting;
        public Vector3 Shake;
        public System.Func<bool> Borrowed;
        Camera cam; float blend; Rect now = new Rect(0, 0, 1, 1); bool started; float angleNow, distNow; Vector3 lookNow;

        void Awake() { cam = GetComponent<Camera>(); cam.fieldOfView = 38; cam.nearClipPlane = .1f; cam.farClipPlane = 160; }

        void LateUpdate()
        {
            if (Borrowed != null && Borrowed()) { cam.ResetProjectionMatrix(); started = false; return; } // a cinematic has the camera
            float k = started ? 1 - Mathf.Exp(-Time.unscaledDeltaTime * 4.5f) : 1; started = true;
            blend = Mathf.Lerp(blend, Fighting ? 1 : 0, k);
            now = new Rect(Vector2.Lerp(now.position, Free.position, k), Vector2.Lerp(now.size, Free.size, k));
            bool tall = Screen.height > Screen.width;
            float angle = Mathf.Lerp(tall ? 1.1f : .98f, tall ? .98f : .74f, blend);
            var look = new Vector3(0, .3f, Mathf.Lerp(-.2f, 0, blend));
            float sin = Mathf.Sin(angle), cos = Mathf.Cos(angle), tan = Mathf.Tan(cam.fieldOfView * Mathf.PI / 360), aspect = (float)Screen.width / Screen.height;
            // furthest any corner needs the camera to be; the frame's middle is then shifted to the middle of the free part
            float d = 0, lo = 0, hi = 0;
            for (int pass = 0; pass < 6; pass++)
            {
                lo = 9; hi = -9; float need = 0;
                foreach (var p in Corners)
                {
                    float dy = p.y - look.y, dz = -(p.z - look.z); // towards the camera
                    float depth = Mathf.Max(.1f, (d < 4 ? 14 : d) - (dy * sin + dz * cos)), up = (dy * cos - dz * sin) / depth / tan, side = Mathf.Abs(p.x) / depth / tan / aspect;
                    lo = Mathf.Min(lo, up); hi = Mathf.Max(hi, up); need = Mathf.Max(need, side / now.width);
                }
                need = Mathf.Max(need, (hi - lo) / 2 / now.height); d = (d < 4 ? 14 : d) * Mathf.Lerp(1, need, .9f);
            }
            transform.position = look + new Vector3(0, sin, -cos) * d + Shake; transform.rotation = Quaternion.LookRotation(look + Shake * .5f - transform.position);
            cam.ResetProjectionMatrix(); var m = Matrix4x4.Perspective(cam.fieldOfView, aspect, cam.nearClipPlane, cam.farClipPlane);
            m.m02 = -(now.center.x * 2 - 1); m.m12 = -(now.center.y * 2 - 1 - (hi + lo) / 2); cam.projectionMatrix = m;
        }
        static readonly Vector3[] Corners = { new Vector3(-3.6f, 0, -4.35f), new Vector3(3.6f, 0, -4.35f), new Vector3(-3.6f, 0, 4.3f), new Vector3(3.6f, 0, 4.3f), new Vector3(-3.3f, 1.5f, 3.75f), new Vector3(3.3f, 1.5f, 3.75f) };
    }
}
