// Loads Agora.Core's game data from Resources/AgoraData (the JSON written by unity/tools/export-data.mjs).
// Works the same in the editor, on desktop and on phones, since Resources are packed into every build.
using Agora.Core;
using UnityEngine;

namespace Agora
{
    public static class AgoraData
    {
        static GameData cached;

        /// <summary>The game data, loaded once.</summary>
        public static GameData Get() => cached ??= Load();

        public static GameData Load()
        {
            return GameData.Load(name =>
            {
                var path = "AgoraData/" + System.IO.Path.GetFileNameWithoutExtension(name);
                var asset = Resources.Load<TextAsset>(path);
                if (asset == null) throw new System.IO.FileNotFoundException("Missing Resources/" + path + ".json. Run: node unity/tools/export-data.mjs");
                return asset.text;
            });
        }
    }
}
