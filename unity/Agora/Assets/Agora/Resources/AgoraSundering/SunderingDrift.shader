// Every camera-facing speck. The quad's corner is in uv.xy and its kind in uv.z; seeds are in uv1.
// 0 marine snow, 1 bubbles torn up by the fall, 2 silt clouds, 3 grit, 4 light shafts (not turned), 5 lamp glow.
Shader "Agora/Sundering Drift"
{
    Properties { _Age ("Age", Float) = 0 _Rush ("Rush", Float) = 0 _Power ("Power", Float) = 1 }
    SubShader
    {
        Tags { "RenderType"="Transparent" "RenderPipeline"="UniversalPipeline" "Queue"="Transparent+10" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" } Cull Off ZWrite Off Blend One OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Sundering.hlsl"
            CBUFFER_START(UnityPerMaterial)
            float _Age, _Rush, _Power;
            CBUFFER_END
            struct A { float4 p : POSITION; float4 uv : TEXCOORD0; float4 seed : TEXCOORD1; float4 c : COLOR; };
            struct V { float4 h : SV_POSITION; float4 uv : TEXCOORD0; float4 seed : TEXCOORD1; float4 k : TEXCOORD2; float4 c : COLOR; };
            V vert(A i)
            {
                V o; float3 p = i.p.xyz; float4 s = i.seed; float kind = i.uv.z, t = _Age; float2 size = .02; float a = 1, stretch = 1;
                if (kind < .5)
                {
                    float n = s.x; p.y = fmod(p.y + 7 + 150 + _SdFlow.x * -.121 * (.4 + .61 * n) + _Rush * (.8 + .4 * n) + 15000, 15) - 7;
                    p.x += .315 * cos(_SdFlow.x * .42 + n * 20); p.z -= .326 * sin(1.2 * i.p.x + .37 * _SdFlow.x);
                    size = .009 + .019 * n * n; a = (.15 + .55 * s.y * s.y + .35 * SdStep(-4.5, 3.4, p.y)) * (.72 + .28 * sin(_SdFlow.x * .61 + i.p.x * 33)) * .62;
                    stretch = 1 + 9 * _Power; 
                }
                else if (kind < 1.5)
                {
                    p.y += t * (.11 + .87 * s.y); p.x += .18 * cos(p.y + .72 * t); p.z += .106 * sin(4 * s.x + t * 1.8);
                    size = .012 + .10 * pow(s.x, 6.); stretch = lerp(1, 6, _Rush * (1 - s.x)); a = SdStep(.65, 1.44, t);
                }
                else if (kind < 2.5)
                {
                    float ph = s.z * 6.2832, life = t / (4 + s.x * 2.3 + 1.3 * s.w), loft = (.78 + s.y * 1.44) * (.61 + .39 * s.w), rise = 1 - exp(-t * 3.8);
                    float w = (.52 + .94 * s.y) * (.6 + .51 * rise + .087 * t);
                    p += float3(.53 * sin(ph + t * .61) * rise + .108 * t, .065 + loft * rise * (1 - SdStep(.07, .97, life)), .43 * cos(t * .56 + ph) * rise);
                    size = float2(w, w * (.57 + .22 * s.z) * (1 - .78 * SdStep(.17, .96, life)));
                    a = (.22 + .35 * s.w) * SdStep(.04, .32, t) * (1 - SdStep(.19, 1, life));
                }
                else if (kind < 3.5)
                {
                    float k = s.x, z = frac(k * 125.31), big = step(.73, k), f = t / (2.91 + 4.57 * z - 1.38 * big);
                    p += float3(.37 * sin(22 * z + t * .85) + t * .088, .023 + (.44 + 2.46 * frac(k * 18.57)) * (1 - exp(-5.8 * t)) * (1 - SdStep(.12, 1, f)), .23 * sin(t * 1.2 + 7 * k));
                    size = .010 + .016 * big; a = (.22 + .41 * k) * SdStep(.11, .67, t) * (1 - SdStep(.74, 1.04, f));
                }
                else if (kind > 4.5) size = s.x;
                float3 w = TransformObjectToWorld(p); float3 view = TransformWorldToView(w); float depth = -view.z;
                if (kind < 3.5 || kind > 4.5)
                {
                    if (kind < 1.5 || (kind > 2.5 && kind < 3.5)) size = max(size, depth * .0011);
                    view.xy += i.uv.xy * size * float2(1, stretch);
                    if (kind > 4.5) view.z += .25;
                }
                else a = s.y;
                a *= kind > 3.5 ? 1 : SdStep(.3, kind > 1.5 && kind < 2.5 ? 3.2 : 1.4, depth);
                if (kind < .5) a *= 1 - SdStep(12, 26, depth);
                if (kind > .5 && kind < 1.5) a *= 1 - SdStep(13, 35, depth);
                o.h = mul(UNITY_MATRIX_P, float4(view, 1)); o.uv = i.uv; o.seed = s; o.k = float4(a, p.y, depth, stretch); o.c = i.c; return o;
            }
            float4 frag(V i) : SV_Target
            {
                float2 p = i.uv.xy; float kind = i.uv.z, r = dot(p, p), a = i.k.x; float3 c = i.c.rgb;
                if (kind > 3.5 && kind < 4.5)
                {
                    float y = p.y * .5 + .5, edge = 1 - abs(p.x); float fine = SdNoise(float3(p.x * 5 + i.seed.x * 20, y * .7, _SdFlow.x * .13 + i.seed.z * 9));
                    a *= SdStep(0, .8, edge) * SdStep(0, .3, y) * (.35 + .65 * y) * (.3 + fine) * _Power; return float4(c * a, 0);
                }
                clip(1 - r);
                if (kind > 4.5) { float w = (1.51 * exp(-138 * r) + .194 * exp(-23 * r) + .057 * exp(-5.2 * r)) * (1 - SdStep(.49, 1, r)); return float4(c * w * (.85 + .15 * sin(_SdFlow.x * 5 + i.seed.z * 9)) * _Power, 0); }
                if (kind < .5) { a *= 1 - SdStep(.03, 1, r); return float4(c * a, 0); }
                if (kind < 1.5)
                {
                    float m = (.11 + .43 * i.seed.y) * (1 - r);
                    if (i.seed.x > .73) m = .08 + exp(-54 * (r - .73) * (r - .73)) * (.36 + .24 * cos(3 * p.y - p.x * 2)) + .51 * exp(-26 * dot(p - float2(.36, .44), p - float2(.36, .44)));
                    a *= m; return float4(c * a, a * .6);
                }
                if (kind < 2.5)
                {
                    float2 q = p * 1.89 + i.seed.z * 25 + float2(-.19, .13) * _Age; float b = SdNoise(float3(q * 1.4, .2 * _Age)), d = .54 * b + .31 * SdNoise(float3(q * 3.47 + b * 2, 1)) + .15 * SdNoise(float3(q * 10.7 + 3.7 * b, 2));
                    a *= (1 - SdStep(0, 1, r)) * (.21 + .88 * SdStep(.22, .75, d));
                    c = lerp(float3(.069, .123, .13), float3(.415, .338, .202), .64 * i.seed.z) * (.52 + .91 * d + .19 * p.y); c *= c; return float4(c * a, a);
                }
                a *= 1 - SdStep(.1, 1, r); return float4(c * a, a);
            }
            ENDHLSL
        }
    }
}
