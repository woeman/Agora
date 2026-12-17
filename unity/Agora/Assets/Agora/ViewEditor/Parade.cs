// Lines creatures up on the floor to compare size, facing and footing. Two creatures to a row, at one, two and three stars.
using System.Linq;
using Agora.View;
using UnityEngine;

namespace Agora.ViewEditor
{
    public static class Parade
    {
        /// <param name="side">'A' shows their backs, as you see your own; 'B' their fronts</param>
        public static string Show(int page, char side = 'B', string clip = null)
        {
            foreach (var v in Object.FindObjectsByType<CreatureView>()) Object.Destroy(v.gameObject); var g = AgoraData.Get(); var cat = ModelCatalog.Get();
            var ids = g.Champions.Where(c => c.Rigged).OrderBy(c => CreatureLooks.Of(c.Id, 2) == null).ThenBy(c => c.Id).Select(c => c.Id).Skip(page * 8).Take(8).ToList();
            for (int i = 0; i < ids.Count; i++) for (int s = 1; s <= 3; s++)
            { var v = CreatureView.Make(cat, ids[i], g[ids[i]].Cost, s, side, null); if (!v) continue; v.StandAt(Cells.At(i % 2 * 4 + s - 1, i / 2 * 2)); if (clip != null) v.Act(clip); }
            return string.Join(", ", ids.Select((x, i) => i % 2 == 0 ? x : x + " / "));
        }
    }
}
