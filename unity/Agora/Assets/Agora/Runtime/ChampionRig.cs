// Plays a champion model's animation clips by name (idle, walk, attack, attack2, cast, hit, death, taunt...).
// The editor's prefab builder (Agora > Build model prefabs) puts this on each champion prefab and fills in the clips
// that glTFast imported. It plays whichever kind of clip it was given: legacy clips through an Animation component,
// the rest through a small playable graph, so no Animator Controller asset is needed.
using System;
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace Agora
{
    public sealed class ChampionRig : MonoBehaviour
    {
        public Transform model;          // the imported GLB root, a child of this object
        public AnimationClip[] clips = new AnimationClip[0];

        Animation legacy; Animator animator; PlayableGraph graph; AnimationPlayableOutput output; AnimationClipPlayable current;
        AnimationClip playing; bool looping, ready;
        public string Playing => playing != null ? playing.name : "";

        public AnimationClip Find(params string[] names)
        {
            foreach (var n in names) foreach (var c in clips) if (c != null && string.Equals(c.name, n, StringComparison.OrdinalIgnoreCase)) return c;
            return null;
        }

        void Prepare()
        {
            if (ready) return; ready = true;
            if (model == null || clips.Length == 0) return;
            if (Array.Exists(clips, c => c != null && c.legacy))
            {
                legacy = model.GetComponent<Animation>(); if (legacy == null) legacy = model.gameObject.AddComponent<Animation>();
                legacy.playAutomatically = false;
                foreach (var c in clips) if (c != null && c.legacy && legacy.GetClip(c.name) == null) legacy.AddClip(c, c.name);
            }
            else
            {
                animator = model.GetComponent<Animator>(); if (animator == null) animator = model.gameObject.AddComponent<Animator>();
                animator.applyRootMotion = false; animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                graph = PlayableGraph.Create("champion " + name);
                graph.SetTimeUpdateMode(DirectorUpdateMode.GameTime);
                output = AnimationPlayableOutput.Create(graph, "pose", animator);
                graph.Play();
            }
        }

        /// <summary>Play the first of these clips the model has. Returns its length, or 0 if it has none of them.</summary>
        public float Play(bool loop, float speed, params string[] names)
        {
            Prepare();
            var clip = Find(names); if (clip == null) return 0;
            playing = clip; looping = loop;
            if (legacy != null)
            {
                var st = legacy[clip.name]; if (st == null) return 0;
                st.wrapMode = loop ? WrapMode.Loop : WrapMode.ClampForever; st.speed = speed; st.time = 0;
                legacy.CrossFade(clip.name, .12f);
            }
            else if (graph.IsValid())
            {
                var next = AnimationClipPlayable.Create(graph, clip); next.SetSpeed(speed);
                output.SetSourcePlayable(next);
                if (current.IsValid()) current.Destroy();
                current = next;
            }
            return clip.length / Mathf.Max(.01f, speed);
        }

        public void Idle() { if (Play(true, 1, "idle", "watch", "walk") == 0) playing = null; }

        void Update()
        {
            if (playing == null) return;
            if (legacy != null)
            {
                if (!looping) { var st = legacy[playing.name]; if (st != null && st.time >= playing.length) Idle(); }
                return;
            }
            if (!current.IsValid()) return;
            double t = current.GetTime(), len = playing.length;
            if (len <= 0 || t < len) return;
            if (looping) current.SetTime(t % len); else Idle();
        }

        void OnDestroy() { if (graph.IsValid()) graph.Destroy(); }
    }
}
