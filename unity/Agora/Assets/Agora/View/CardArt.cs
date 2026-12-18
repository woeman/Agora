// One immutable assignment per portrait. A reroll creates new frames, so a late disk read
// has no opportunity to change a different champion's art.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;

namespace Agora.View
{
    static class CardArt
    {
        [Serializable] sealed class Catalogue { public Entry[] champions = Array.Empty<Entry>(); }
        [Serializable] sealed class Entry { public string id = ""; public Painting[] ranks = Array.Empty<Painting>(); }

        [Serializable] sealed class Painting
        {
            public string path = "";
            public float x = 50, y = 45, ratio = 1, zoom = 1, limit = 1;
            [NonSerialized] Texture2D texture;
            [NonSerialized] ResourceRequest pending;
            [NonSerialized] Action ready;

            // One request per painting, even for duplicate offers. Detached cards stop listening.
            public void Bind(VisualElement frame)
            {
                if (texture) { Show(frame); return; }
                void Paint()
                {
                    frame.UnregisterCallback<AttachToPanelEvent>(Attach);
                    frame.UnregisterCallback<DetachFromPanelEvent>(Detach);
                    Show(frame);
                }
                void Detach(DetachFromPanelEvent _) => ready -= Paint;
                void Attach(AttachToPanelEvent _)
                {
                    if (texture) { Paint(); return; }
                    ready += Paint;
                    if (pending != null) return;
                    pending = Resources.LoadAsync<Texture2D>("AgoraArt/" + path);
                    pending.completed += Finish;
                }
                frame.RegisterCallback<AttachToPanelEvent>(Attach);
                frame.RegisterCallback<DetachFromPanelEvent>(Detach);
            }

            void Finish(AsyncOperation operation)
            {
                texture = pending.asset as Texture2D;
                pending = null;
                Action listeners = ready;
                ready = null;
                if (texture) listeners?.Invoke(); // Missing art keeps the compass back.
            }

            void Show(VisualElement frame)
            {
                frame.Clear();
                var image = new Image { image = texture, scaleMode = ScaleMode.StretchToFill, pickingMode = PickingMode.Ignore };
                image.style.position = Position.Absolute;
                image.style.top = 0;
                frame.Add(image);
                void Fit()
                {
                    var bounds = frame.contentRect;
                    if (!(bounds.width > 0 && bounds.height > 0)) return;
                    // Match the browser's constrained cover crop, then convert top-down y to Unity UVs.
                    float width = Mathf.Min(bounds.width, bounds.height * limit);
                    float aspect = width / bounds.height;
                    float w = Mathf.Min(1, aspect / ratio) / zoom;
                    float h = Mathf.Min(1, ratio / aspect) / zoom;
                    float left = Mathf.Clamp(x * .01f - w * .5f, 0, 1 - w);
                    float top = Mathf.Clamp(y * .01f - h * .45f, 0, 1 - h);
                    image.uv = new Rect(left, 1 - h - top, w, h);
                    image.style.left = (bounds.width - width) * .5f;
                    image.style.width = width;
                    image.style.height = bounds.height;
                }
                frame.RegisterCallback<GeometryChangedEvent>(_ => Fit());
                Fit();
            }
        }

        static Dictionary<string, Painting[]> catalogue;

        // Also reset the small in-memory cache when entering Play with domain reload disabled.
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        static void Reset() => catalogue = null;

        static Painting[] Lookup(string id)
        {
            if (catalogue == null)
            {
                catalogue = new Dictionary<string, Painting[]>();
                var json = Resources.Load<TextAsset>("AgoraArt/portraits");
                if (json)
                    foreach (var entry in JsonUtility.FromJson<Catalogue>(json.text).champions)
                        catalogue[entry.id] = entry.ranks;
            }
            return catalogue.TryGetValue(id, out var ranks) ? ranks : null;
        }

        public static bool HasRanks(string id) => Lookup(id)?.Length == 3;

        public static VisualElement Portrait(string id, int star, string[] classes)
        {
            var frame = Kit.Box(classes).Untouched();
            frame.AddToClassList("portrait-art");
            frame.Add(Kit.Box("card-back").Untouched());
            var ranks = Lookup(id);
            if (ranks != null && star >= 1 && star <= 3 && (ranks.Length == 1 || ranks.Length == 3))
                ranks[ranks.Length == 1 ? 0 : star - 1].Bind(frame);
            return frame;
        }
    }
}
