// What a creature looks like at each star: its model, its title and how it stands. Written by Tools/export-ranks.sh from the web game.
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Agora.View
{
    [Serializable] public sealed class RankLook
    {
        public string title, model, echo, fit = "box", colour;
        public float scale = 1, lift; public bool turn = true; public float[] at = new float[0];
    }
    [Serializable] public sealed class CreatureLook { public string id; public float yaw, head; public RankLook[] ranks = new RankLook[0]; }

    public static class CreatureLooks
    {
        [Serializable] sealed class File { public CreatureLook[] creatures; }
        static Dictionary<string, CreatureLook> all;
        public static Dictionary<string, CreatureLook> All
        {
            get
            {
                if (all != null) return all; all = new Dictionary<string, CreatureLook>(); var t = Resources.Load<TextAsset>("AgoraLooks");
                if (t) foreach (var c in JsonUtility.FromJson<File>(t.text).creatures) all[c.id] = c; return all;
            }
        }
        public static void Reload() => all = null;
        public static RankLook Of(string id, int star) => All.TryGetValue(id, out var c) && star >= 1 && star <= c.ranks.Length ? c.ranks[star - 1] : null;
        /// <summary>The name of a model's own asset: "ranks/peri-2" is kept as "peri-2".</summary>
        public static string Asset(string model) => model.StartsWith("ranks/") ? model.Substring(6) : model;
        /// <summary>"The Borrowed Face", or null for a creature that only grows.</summary>
        public static string Title(string id, int star) => Of(id, star)?.title;
    }
}
