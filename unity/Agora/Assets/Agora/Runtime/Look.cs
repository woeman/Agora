// Materials, colours and simple shapes made in code, so the game needs no hand-made assets to run.
// Works in the built-in pipeline and in URP: each helper looks for the URP shader first, then the built-in one.
using System.Collections.Generic;
using UnityEngine;

namespace Agora
{
    public static class Look
    {
        static readonly Dictionary<string, Texture2D> dots = new Dictionary<string, Texture2D>();
        static Shader lit, unlit, sprite;

        static Shader LitShader => lit != null ? lit : lit = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard") ?? Shader.Find("Diffuse");
        static Shader UnlitShader => unlit != null ? unlit : unlit = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color") ?? Shader.Find("Sprites/Default");
        /// <summary>Unlit, see-through, tinted by vertex colour, drawn on both sides. Present in every pipeline.</summary>
        static Shader SpriteShader => sprite != null ? sprite : sprite = Shader.Find("Sprites/Default") ?? Shader.Find("UI/Default");

        public static Color Hex(string hex, float a = 1)
        {
            if (!string.IsNullOrEmpty(hex) && ColorUtility.TryParseHtmlString(hex.StartsWith("#") ? hex : "#" + hex, out var c)) { c.a = a; return c; }
            return new Color(.6f, .6f, .65f, a);
        }

        public static Material Lit(Color c, float smooth = .25f, Color? glow = null)
        {
            var m = new Material(LitShader);
            SetColour(m, c);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smooth);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", smooth);
            if (glow.HasValue) { m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor", glow.Value); m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive; }
            return m;
        }

        public static Material Unlit(Color c) { var m = new Material(UnlitShader); SetColour(m, c); return m; }

        /// <summary>A see-through unlit material (glows, rings, sky, markers). Colour includes alpha.</summary>
        public static Material Glow(Color c, Texture tex = null)
        {
            var m = new Material(SpriteShader) { color = c };
            if (tex != null) m.mainTexture = tex;
            m.renderQueue = 3000;
            return m;
        }

        public static void SetColour(Material m, Color c)
        {
            if (m == null) return;
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", c);
            if (m.HasProperty("_Color")) m.SetColor("_Color", c);
        }

        /// <summary>A soft round dot texture, for flames, bursts and projectiles.</summary>
        public static Texture2D Dot(int size = 64, bool ring = false)
        {
            string key = size + (ring ? "r" : "d");
            if (dots.TryGetValue(key, out var t) && t != null) return t;
            t = new Texture2D(size, size, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, hideFlags = HideFlags.HideAndDontSave };
            var px = new Color32[size * size]; float h = (size - 1) / 2f;
            for (int y = 0; y < size; y++) for (int x = 0; x < size; x++)
            {
                float d = Mathf.Sqrt((x - h) * (x - h) + (y - h) * (y - h)) / h;
                float a = ring ? Mathf.Clamp01(1 - Mathf.Abs(d - .8f) / .18f) : Mathf.Clamp01(1 - d); a *= a;
                px[y * size + x] = new Color(1, 1, 1, a);
            }
            t.SetPixels32(px); t.Apply();
            return dots[key] = t;
        }

        public static GameObject Shape(PrimitiveType type, Transform parent, Vector3 pos, Vector3 scale, Material mat, string name = null)
        {
            var g = GameObject.CreatePrimitive(type);
            var col = g.GetComponent<Collider>(); if (col != null) Object.Destroy(col);
            g.name = name ?? type.ToString(); g.transform.SetParent(parent, false); g.transform.localPosition = pos; g.transform.localScale = scale;
            g.GetComponent<Renderer>().sharedMaterial = mat;
            return g;
        }

        /// <summary>A flat quad lying on the ground (facing up), for rings, shadows and markers.</summary>
        public static GameObject Decal(Transform parent, Vector3 pos, float size, Material mat, string name = "decal")
        {
            var g = Shape(PrimitiveType.Quad, parent, pos, new Vector3(size, size, 1), mat, name);
            g.transform.localRotation = Quaternion.Euler(90, 0, 0);
            var r = g.GetComponent<Renderer>(); r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows = false;
            return g;
        }
    }

    /// <summary>
    /// Where things stand. The floor is 7 by 8, as in the web game: side A (you) holds rows 4 to 7, nearest the camera.
    /// Unity space matches how glTFast brings the web arenas in (web x is mirrored), so cell (c, r) is at (3 - c, 0, r - 3.5 ± .25)
    /// and the camera sits on +z looking toward -z.
    /// </summary>
    public static class Floor
    {
        public const int Cols = 7, Rows = 8, Half = 4, BenchSlots = 8;
        public const float BenchZ = 5.35f;

        public static Vector3 Cell(int c, int r) => new Vector3((Cols - 1) / 2f - c, 0, r - (Rows - 1) / 2f + .25f * (r >= Half ? 1 : -1));
        public static Vector3 Bench(int i) => new Vector3((BenchSlots - 1) / 2f - i, 0, BenchZ);

        /// <summary>The cell under a point on the ground, if any.</summary>
        public static bool CellAt(Vector3 p, out int c, out int r)
        {
            c = Mathf.RoundToInt((Cols - 1) / 2f - p.x); r = -1; float best = .62f;
            for (int k = 0; k < Rows; k++) { float d = Mathf.Abs(Cell(0, k).z - p.z); if (d < best) { best = d; r = k; } }
            return r >= 0 && c >= 0 && c < Cols;
        }

        public static bool BenchAt(Vector3 p, out int i)
        {
            i = Mathf.RoundToInt((BenchSlots - 1) / 2f - p.x);
            return Mathf.Abs(p.z - BenchZ) < .7f && i >= 0 && i < BenchSlots;
        }
    }
}
