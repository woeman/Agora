// Full-screen curtain. _Sec >= 0 is the foam that hides the cut at 3.72 s of the fall; otherwise it is the dark closing round the grasp.
Shader "Agora/Sundering Veil"
{
    Properties { _Sec ("Fall seconds", Float) = -1 _Pall ("cloak, glint, u", Vector) = (0,0,0,0) _Night ("Night", Float) = 0 _Shut ("Shut", Float) = 0 }
    SubShader
    {
        Tags { "RenderType"="Transparent" "RenderPipeline"="UniversalPipeline" "Queue"="Overlay" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" } Cull Off ZWrite Off ZTest Always Blend SrcAlpha OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Sundering.hlsl"
            CBUFFER_START(UnityPerMaterial)
            float4 _Pall; float _Sec, _Night, _Shut;
            CBUFFER_END
            struct V { float4 h : SV_POSITION; float2 v : TEXCOORD0; };
            V vert(float4 p : POSITION) { V o; o.h = float4(p.xy, UNITY_NEAR_CLIP_VALUE, 1); o.v = p.xy * .5; o.v.y *= _ProjectionParams.x < 0 ? -1 : 1; return o; }
            float H(float2 p) { float3 c = frac(p.xyx * float3(.1021, .11311, .1078)); c += dot(c, c.zyx + 31.761); return frac((c.x + c.y) * c.z); }
            float N(float2 p) { float2 a = floor(p), b = frac(p); b = b * b * (3 - 2 * b); return lerp(lerp(H(a), H(a + float2(1,0)), b.x), lerp(H(a + float2(0,1)), H(a + 1), b.x), b.y); }
            float Mist(float2 p) { float f = 0, w = .53; for (int i = 0; i < 5; i++) { f += w * N(p); p = float2(1.61 * p.x - 1.19 * p.y, 1.19 * p.x + 1.61 * p.y) + float2(1.44, -.41); w *= .51; } return f; }
            float4 Foam(float2 v)
            {
                float2 p = v * float2(_ScreenParams.x / _ScreenParams.y, 1); float t = _Sec - 3.72, edge = length(v);
                float spray = SdStep(-.287, -.03, t) * (1 - SdStep(.072, 1.31, t)), flow = SdStep(-2.66, -1.58, t) * (1 - SdStep(.04, 1.42, t)), front = SdStep(-.069, -.014, t) * (1 - SdStep(.106, .618, t));
                float2 P = p * .98 + float2(0, -t * (t < 0 ? 1.32 : .53)) + 40;
                P += .273 * float2(N(P * 4.86 + float2(.71, 3.78 * t)), N(3.84 * P + float2(2.17 * t, .29)));
                float fog = Mist(P * 6.32 + float2(Mist(3 * P - t * .8), .91 * Mist(5.41 * P))), curl = Mist(P * 38.41 + 4.53 * fog + .23 * t), strain = SdStep(.24, .84, edge);
                float a = max(front, max(0, spray + (fog - .5) * 1.41 + strain * .31) * min(spray * 2.44, 1)); a = saturate(a + flow * strain * (.096 + .3 * curl));
                float foam = SdStep(.23, .91, .78 * fog + .39 * curl);
                float3 ink = lerp(float3(.002, .014, .021), float3(.219, .415, .43), foam * foam) + float3(.19, .27, .27) * SdStep(.71, .91, curl) * (.2 + foam);
                ink *= .64 + .78 * exp(-44 * t * t); float glint = 0;
                for (int i = 0; i < 3; i++)
                {
                    float k = i; float2 uv = p * float2(12 + k * 12, 10 + k * 15); uv.y -= t * (t < 0 ? 23 : 12) * (1 + 1.24 * k); uv.x += .38 * sin(uv.y * 1.34 + t); uv += 200;
                    float2 j = floor(uv); float h = H(j + 54); float2 z = frac(uv) - .5 - .54 * (float2(h, H(j)) - .5); z.y *= .88; float d = length(z) / (.021 + .158 * h * h);
                    glint += step(.6, h) * (.47 * exp(-61 * (d - .83) * (d - .83)) + .16 * exp(-d * d)) * (1 + z.y * 2);
                }
                glint *= saturate(.83 * spray + flow * (.073 + strain));
                return float4(ink + float3(.54, .73, .82) * glint, saturate(max(glint, a)));
            }
            float4 frag(V i) : SV_Target
            {
                if (_Sec >= 0) return Foam(i.v);
                float2 at = i.v; float r = length(at * float2(1.82, 1.65)), mouth = SdStep(.47, 1.128, r + .541 * _Shut + .041 * sin(4 * at.x - 8 * at.y + 9 * _Pall.z));
                float x = at.x - .28 * at.y + .41 * sin(17.7 * _Pall.z) + .031 * sin(22 * _Pall.z - 17 * at.y), pool = 1 - SdStep(.13, .58, r);
                float light = .074 + .89 * pool + (.43 + .91 * exp(-8.41 * x * x)) * _Pall.y * (1 - .78 * pool);
                float dim = (1 - SdStep(.707, 1, _Night)) * (1 - _Night * .71) * (1 - (.63 + .359 * _Shut) * mouth) * lerp(1, light, _Pall.x);
                float crossing = SdStep(.786, .805, _Pall.z) * (1 - SdStep(.891, .932, _Pall.z)), foam = SdStep(.769, .785, _Pall.z) * (1 - SdStep(.789, .806, _Pall.z));
                dim = lerp(dim, .02 + .44 * (1 - SdStep(.17, .97, r)), crossing);
                float wash = .89 + .21 * sin(21 * at.x + 13 * at.y + 410 * _Pall.z);
                return float4(float3(.063, .097, .113) * wash * foam, saturate(1 - dim * (1 - foam)));
            }
            ENDHLSL
        }
    }
}
