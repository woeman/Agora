// Shared light, fog and noise for the Sundering. The globals are set by SunderingCourt.cs, so the stone is lit
// the way the web game lights it and does not depend on the scene lights that light the champions.
#ifndef AGORA_SUNDERING
#define AGORA_SUNDERING
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
float4 _SdTop, _SdLow, _SdFog, _SdFogRange, _SdFlow;      // fog: rgb + density; range: near, far, linear?, gain; flow: time, caustics, pull, 0
float4 _SdDir[3], _SdDirCol[3], _SdPt[2], _SdPtCol[2];

float SdHash(float3 p) { p = frac(p * .1031); p += dot(p, p.yzx + 33.33); return frac((p.x + p.y) * p.z); }
float SdNoise(float3 a)
{
    float3 p = floor(a), t = frac(a); t = t * t * (3 - 2 * t);
    return lerp(lerp(lerp(SdHash(p), SdHash(p + float3(1,0,0)), t.x), lerp(SdHash(p + float3(0,1,0)), SdHash(p + float3(1,1,0)), t.x), t.y),
                lerp(lerp(SdHash(p + float3(0,0,1)), SdHash(p + float3(1,0,1)), t.x), lerp(SdHash(p + float3(0,1,1)), SdHash(p + 1), t.x), t.y), t.z);
}
float SdCloud(float3 p) { return .53 * SdNoise(p) + .28 * SdNoise(p * 2.07 + 4.1) + .14 * SdNoise(p * 4.31 + 1.7); }
float SdStep(float a, float b, float x) { x = saturate((x - a) / (b - a)); return x * x * (3 - 2 * x); }

// Light gathered by the moving surface, thrown down through the water.
float SdCaustic(float3 w)
{
    float2 p = (w.xz + w.y * float2(.42, -.31)) * .83; float t = _SdFlow.x * .53, sum = 0;
    for (int i = 0; i < 3; i++)
    {
        p += .37 * float2(sin(p.y * 1.9 + t + i * 1.7), cos(p.x * 1.7 - t * .81 + i));
        sum += 1 - abs(sin(p.x * 1.6 + p.y * 1.1 + i * 2.1 + t * .6));
    }
    return pow(saturate(sum / 3), 5.) * 2.6;
}
// Diffuse is divided by pi, as three.js does it; gloss is a cheap wet highlight.
float3 SdLight(float3 w, float3 n, float3 v, float3 albedo, float gloss)
{
    float3 e = lerp(_SdLow.rgb, _SdTop.rgb, n.y * .5 + .5), s = 0; float rough = lerp(12, 90, gloss);
    float ca = SdCaustic(w) * _SdFlow.y;
    for (int i = 0; i < 3; i++)
    {
        float d = saturate(dot(n, _SdDir[i].xyz)); float k = i == 0 ? d * (.72 + ca) : d;
        e += _SdDirCol[i].rgb * k;
        s += _SdDirCol[i].rgb * d * pow(saturate(dot(n, normalize(_SdDir[i].xyz + v))), rough);
    }
    for (int j = 0; j < 2; j++)
    {
        float3 q = _SdPt[j].xyz - w; float r = max(dot(q, q), .25); q /= sqrt(r);
        e += _SdPtCol[j].rgb * saturate(dot(n, q)) / r;
        s += _SdPtCol[j].rgb / r * pow(saturate(dot(n, normalize(q + v))), rough) * saturate(dot(n, q));
    }
    return (albedo * e * INV_PI + s * gloss * .34) * _SdFogRange.w;
}
float SdFogAmount(float3 w)
{
    float d = distance(w, _WorldSpaceCameraPos);
    return _SdFogRange.z > .5 ? SdStep(_SdFogRange.x, _SdFogRange.y, d) : 1 - exp(-_SdFog.a * _SdFog.a * d * d);
}
float3 SdHaze(float3 c, float3 w) { return lerp(c, _SdFog.rgb, SdFogAmount(w)); }
#endif
