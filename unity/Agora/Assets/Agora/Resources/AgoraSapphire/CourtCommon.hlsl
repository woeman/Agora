// Shared by every Sapphire court shader. "web" positions use the web game's axes, so the ported
// patterns keep their original numbers; only z differs from Unity's.
#ifndef AGORA_COURT_COMMON
#define AGORA_COURT_COMMON
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

float4x4 _CourtToWeb;                    // world -> web
float _CourtTime, _CourtCover, _CourtPhase, _CourtNight;
float4 _CourtEcho, _CourtFogColour, _CourtFogRange, _CourtSkyLight, _CourtGroundLight;
float4 _CourtFires[6];                   // web position, heat
float4 _CourtFlame[6];                   // heat, stretch, lean
TEXTURE2D(_CourtCrag);  SAMPLER(sampler_CourtCrag);
TEXTURE2D(_CourtField); SAMPLER(sampler_CourtField);

float3 Flip(float3 p) { return float3(p.x, p.y, -p.z); }
float3 ToWeb(float3 ws) { return mul(_CourtToWeb, float4(ws, 1)).xyz; }
float3 EyeWeb() { return ToWeb(_WorldSpaceCameraPos); }
float4 ClipFromWeb(float3 web) { return TransformObjectToHClip(Flip(web)); }
float Crag(float2 p) { return SAMPLE_TEXTURE2D(_CourtCrag, sampler_CourtCrag, p).g; }
float Field(float2 p) { return SAMPLE_TEXTURE2D(_CourtField, sampler_CourtField, p).r; }
// The court draws its own distance haze, so a player build cannot strip it.
float3 CourtFog(float3 c, float3 web, float amount)
{
    float d = distance(web, EyeWeb());
    return lerp(c, _CourtFogColour.rgb, saturate((d - _CourtFogRange.x) / (_CourtFogRange.y - _CourtFogRange.x)) * amount);
}
float Hash2(float2 p)
{
    float3 a = frac(p.xyx * float3(.1031, .103, .0973)); a += dot(a, a.yzx + 33.33); return frac((a.x + a.y) * a.z);
}
float Noise2(float2 p)
{
    float2 i = floor(p), f = frac(p); f = f * f * (3 - 2 * f);
    return lerp(lerp(Hash2(i), Hash2(i + float2(1, 0)), f.x), lerp(Hash2(i + float2(0, 1)), Hash2(i + 1), f.x), f.y);
}
float CloudNoise(float2 p)
{
    float sum = 0, w = .55;
    for (int i = 0; i < 4; i++) { sum += w * Noise2(p); p = float2(p.x * 1.73 + p.y * .31 + 2.4, p.y * 1.83 - p.x * .29 - 1.7); w *= .5; }
    return sum;
}
// GLSL's mod, which differs from fmod below zero.
float Mod(float x, float y) { return x - y * floor(x / y); }
struct CourtIn { float4 positionOS : POSITION; float3 normalOS : NORMAL; float4 colour : COLOR; float4 a : TEXCOORD0; float4 b : TEXCOORD1; };
// A quad turned to the camera.
float4 Billboard(float3 web, float2 corner, float size)
{
    float3 ws = TransformObjectToWorld(Flip(web));
    ws += (UNITY_MATRIX_I_V._m00_m10_m20 * corner.x + UNITY_MATRIX_I_V._m01_m11_m21 * corner.y) * size;
    return TransformWorldToHClip(ws);
}
#endif
