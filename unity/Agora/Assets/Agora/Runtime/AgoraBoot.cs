// A first scene hook: drop this on any GameObject and press Play. It loads the data, starts a player's game
// and runs one formation fight, logging what happened. A stand-in until the Sapphire court scene exists.
using System.Linq;
using Agora.Core;
using UnityEngine;

namespace Agora
{
    public sealed class AgoraBoot : MonoBehaviour
    {
        [Tooltip("Region whose shop pool to use: europe, africa, mideast or asia")]
        public string region = "mideast";
        public uint seed = 1;

        void Start()
        {
            var g = AgoraData.Get();
            Debug.Log($"Agora data: {g.Champions.Count} champions ({g.Champions.Count(c => c.Dragon)} dragons), {g.Synergies.Count} synergies, {g.Items.Count} items");
            var player = new PlayerState(g, region, new Pool(g, g.PoolOf(region)), new Rng(seed));
            Debug.Log($"Shop: {string.Join(", ", player.Shop.Select(id => g[id].Name + " (" + g[id].Cost + ")"))}. Gold {player.Gold}, level {player.Level}.");
            var fight = Sample.Fight(g, seed);
            Debug.Log($"Sample fight on seed {seed}: winner {fight.Winner} after {fight.T:F1}s. " +
                      string.Join(", ", fight.Units.Select(u => $"{g[u.Cid].Name} {(u.Alive ? u.Hp + " hp" : "fell")}")));
        }
    }

    public static class Sample
    {
        /// <summary>Two small armies from the Middle East, as the web game's formation tests use.</summary>
        public static Battle Fight(GameData g, uint seed) => new Battle(g,
            new[] { new UnitSpec("humbaba", 2, 3, 4), new UnitSpec("roc", 1, 3, 6), new UnitSpec("anzu", 1, 2, 6), new UnitSpec("mushussu", 1, 4, 4) },
            new[] { new UnitSpec("lamassu", 2, 3, 3), new UnitSpec("kusarikku", 1, 2, 3), new UnitSpec("ifrit", 1, 3, 1), new UnitSpec("djinn", 1, 5, 2) },
            seed).Run();
    }
}
