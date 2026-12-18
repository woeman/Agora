// Every 3D creature by id, with its clips and the size the web game gives it. Built by the menu item Agora/Build view assets.
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Agora.View
{
    public sealed class ModelCatalog : ScriptableObject
    {
        public Material Tile, Trim, Glow, Ring;

        readonly Dictionary<string, ChampionModel> loadedModels = new Dictionary<string, ChampionModel>();
        public ChampionModel Find(string id)
        {
            if (!loadedModels.TryGetValue(id, out var x) || x == null) loadedModels[id] = x = Resources.Load<ChampionModel>("AgoraModels/" + id);
            return x;
        }
        /// <summary>The model a creature wears at this many stars; its plain one if it has no other.</summary>
        public ChampionModel Find(string id, int star, bool echo = false)
        {
            for (int s = star; s >= 1; s--) if (CreatureLooks.Of(id, s) is RankLook r) { var m = echo && !string.IsNullOrEmpty(r.echo) ? Find(CreatureLooks.Asset(r.echo)) : null; if (!m) m = Find(CreatureLooks.Asset(r.model)); if (m) return m; }
            return Find(id);
        }
        public GameObject Arena(string name) => Find(name)?.Model;
        /// <summary>Let go of every creature not on screen, between matches.</summary>
        public void Release() { loadedModels.Clear(); Resources.UnloadUnusedAssets(); }

        static ModelCatalog loaded;
        public static ModelCatalog Get() => loaded != null ? loaded : loaded = Resources.Load<ModelCatalog>("AgoraCatalog");
    }

    /// <summary>The floor's frame: one tile is one unit, the player's rows are nearest the camera (negative z).</summary>
    public static class Cells
    {
        public const int Cols = 7, Rows = 8, Half = 4;
        public static Vector3 At(int c, int r) => new Vector3(c - 3f, 0, -(r - 3.5f + (r >= Half ? .25f : -.25f)));

        public static bool From(Vector3 p, out int c, out int r)
        {
            c = Mathf.RoundToInt(p.x + 3); r = -1; float best = .62f;
            for (int i = 0; i < Rows; i++) { float d = Mathf.Abs(At(0, i).z - p.z); if (d < best) { best = d; r = i; } }
            return r >= 0 && c >= 0 && c < Cols && Mathf.Abs(p.x - (c - 3)) < .56f;
        }
    }
}
