// Editor menu: Agora > Check game data. Loads the JSON and runs a sample fight without entering Play mode,
// so a fresh export can be checked at a glance (results go to the Console).
using System.Linq;
using UnityEditor;
using UnityEngine;

namespace Agora.EditorTools
{
    static class AgoraMenu
    {
        [MenuItem("Agora/Check game data")]
        static void Check()
        {
            var g = AgoraData.Load();
            var fight = Sample.Fight(g, 1);
            Debug.Log($"Agora data OK: {g.Champions.Count} champions, {g.Philosophers.Count} philosophers, {g.Synergies.Count} synergies, " +
                      $"{g.Items.Count} items, {g.Regions.Count} regions. Sample fight: {fight.Winner} wins in {fight.T:F1}s, " +
                      $"{fight.Events.Count(e => e.T == "sortie")} step-outs, {fight.Events.Count(e => e.T == "cast")} powers.");
        }
    }
}
