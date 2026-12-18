using Agora.Core;

namespace Agora
{
    public static class Sample
    {
        /// <summary>Two small armies from the Middle East, as the web game's formation tests use.</summary>
        public static Battle Fight(GameData g, uint seed) => new Battle(g,
            new[] { new UnitSpec("humbaba", 2, 3, 4), new UnitSpec("roc", 1, 3, 6), new UnitSpec("anzu", 1, 2, 6), new UnitSpec("mushussu", 1, 4, 4) },
            new[] { new UnitSpec("lamassu", 2, 3, 3), new UnitSpec("kusarikku", 1, 2, 3), new UnitSpec("ifrit", 1, 3, 1), new UnitSpec("djinn", 1, 5, 2) },
            seed).Run();
    }
}
