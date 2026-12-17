// Music and sound effects, by name, from Resources/AgoraAudio. Each region plays its own songs, as in the web game.
using System.Collections.Generic;
using UnityEngine;

namespace Agora.View
{
    public sealed class Sound : MonoBehaviour
    {
        static Sound me;
        readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>(); readonly Dictionary<string, float> last = new Dictionary<string, float>();
        AudioSource music, fx; string[] list = { "title" }, home = { "title" }; int at; bool once;

        public static float MusicVolume { get => PlayerPrefs.GetFloat("music", .6f); set { PlayerPrefs.SetFloat("music", value); if (me) me.music.volume = value * .6f; } }
        public static float EffectVolume { get => PlayerPrefs.GetFloat("effects", .8f); set => PlayerPrefs.SetFloat("effects", value); }

        static readonly Dictionary<string, string[]> Songs = new Dictionary<string, string[]>
        {
            ["mideast"] = new[] { "mesopotamia", "arabia" }, ["europe"] = new[] { "olympus", "north" }, ["africa"] = new[] { "nile", "west" }, ["asia"] = new[] { "india", "japan" },
        };

        void Awake()
        {
            me = this; music = gameObject.AddComponent<AudioSource>(); fx = gameObject.AddComponent<AudioSource>(); music.playOnAwake = fx.playOnAwake = false;
            music.volume = MusicVolume * .6f; music.ignoreListenerPause = true;
        }
        AudioClip Clip(string path) { if (!clips.TryGetValue(path, out var c)) clips[path] = c = Resources.Load<AudioClip>("AgoraAudio/" + path); return c; }

        /// <summary>A sound effect; a trailing * picks one of its numbered takes. The same sound won't pile up on itself.</summary>
        public static void Play(string name, float volume = 1)
        {
            if (!me || EffectVolume <= 0) return;
            if (me.last.TryGetValue(name, out var t) && Time.unscaledTime - t < .06f) return; me.last[name] = Time.unscaledTime;
            var c = me.Clip("sfx/" + (name.EndsWith("*") ? name.TrimEnd('*') + Random.Range(0, name == "click*" ? 2 : 3) : name)); if (!c) return;
            me.fx.pitch = Random.Range(.96f, 1.04f); me.fx.PlayOneShot(c, volume * EffectVolume);
        }
        public static void Region(string region) { if (!me) return; me.home = region != null && Songs.TryGetValue(region, out var s) ? s : new[] { "title" }; me.Run(me.home, Random.Range(0, me.home.Length), false); }
        /// <summary>A moment's own song; with <paramref name="oneShot"/> the region's songs follow it.</summary>
        public static void Cue(string song, bool oneShot) { if (me) me.Run(new[] { song }, 0, oneShot); }
        public static void Resume() { if (me && me.list != me.home) me.Run(me.home, 0, false); }
        void Run(string[] songs, int i, bool one) { if (songs == list && music.isPlaying) return; list = songs; at = i; once = one; Next(); }
        void Next() { var c = Clip("music/" + list[at % list.Length]); if (!c) return; music.clip = c; music.Play(); }
        void Update()
        {
            if (music.clip == null || music.isPlaying || !Application.isFocused || music.time > 0 && music.time < music.clip.length - .1f) return;
            if (once) { once = false; list = home; at = 0; } else at++;
            Next();
        }
    }
}
