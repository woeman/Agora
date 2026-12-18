// The 7 x 8 drowned slate and the channel between the ranks. uv: place on the slab (-.5 to .5); uv1: the slab's board centre.
Shader "Agora/Sundering Slate"
{
    Properties
    {
        _Lo ("Low", Color) = (.043,.082,.094,1)
        _Hi ("High", Color) = (.333,.373,.369,1)
        _Metal ("Inlay", Color) = (.765,.647,.443,1)
        _Flare ("Channel light", Color) = (.408,.82,.745,1)
        _Strip ("Is the channel", Float) = 0
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }
        HLSLINCLUDE
        #include "Sundering.hlsl"
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
        CBUFFER_START(UnityPerMaterial)
        float4 _Lo, _Hi, _Metal, _Flare; float _Strip;
        CBUFFER_END
        struct A { float4 p : POSITION; float3 n : NORMAL; float2 uv : TEXCOORD0; float2 cell : TEXCOORD1; };
        struct V { float4 h : SV_POSITION; float3 w : TEXCOORD0; float3 n : TEXCOORD1; float4 uv : TEXCOORD2; };
        V vert(A i) { V o; o.w = TransformObjectToWorld(i.p.xyz); o.h = TransformWorldToHClip(o.w); o.n = TransformObjectToWorldNormal(i.n); o.uv = float4(i.uv, i.cell); return o; }
        ENDHLSL
        Pass
        {
            Name "Slate" Tags { "LightMode"="UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            float Line(float d, float w) { float e = max(fwidth(d), .0001); return 1 - smoothstep(w, w + e * 1.5, abs(d)); }
            float4 frag(V i) : SV_Target
            {
                float2 q = i.uv.xy, board = i.uv.zw + q; float3 v = normalize(_WorldSpaceCameraPos - i.w), n = normalize(i.n);
                float seed = SdHash(float3(i.uv.zw * 7.3, 2.1)); float3 s = float3(board * 1.9, seed * 9);
                float a = SdCloud(s), b = SdNoise(s * 6.1 + a * 2), bed = SdNoise(float3(board.x * 3.1 + a, board.y * 21, seed * 5));
                float3 stone = lerp(_Lo.rgb, _Hi.rgb, saturate(.12 + .5 * a + .26 * bed * b + .13 * (seed - .5)));
                // One astrolabe is cut across all fifty-six slabs.
                float r = length(board), ang = atan2(board.y, board.x);
                float brass = max(Line(r - 1.62, .011), max(Line(r - 2.94, .016), Line(r - 3.06, .006)));
                brass = max(brass, Line(frac(ang * 36 / TWO_PI + .5) - .5, .022) * step(2.94, r) * step(r, 3.06));
                float2 e = abs(q); brass = max(brass, Line(max(e.x, e.y) - .435, .0045) * .75);
                brass *= SdStep(.17, .47, b * .6 + a * .5) * step(.5, n.y);
                float silt = SdStep(.52, .8, a + .25 * b) * .5;
                stone = lerp(stone, float3(.16, .17, .13), silt);
                float3 c = lerp(stone, _Metal.rgb * .62, brass);
                c *= lerp(.5, 1, SdStep(.5, .455, max(e.x, e.y)));
                float3 m = normalize(n + float3(b - .5, 0, bed - .5) * .16 * (1 - brass));
                float wet = lerp(.38, .85, brass) * (1 - silt);
                if (_Strip > .5)
                {
                    float run = SdNoise(float3(board.x * 2.3 - _SdFlow.x * .31, board.y * 9, _SdFlow.x * .23));
                    float vein = pow(saturate(1 - abs(q.y * 4 + .5 * sin(board.x * 2.1 + _SdFlow.x * .4) * run)), 3);
                    c = lerp(_Lo.rgb * .5, _Lo.rgb, run); wet = .9;
                    c += 0; m = normalize(n + float3(run - .5, 0, .2 * (run - .5)) * .5);
                    float3 k = SdLight(i.w, m, v, c, wet) + _Flare.rgb * (.05 + .34 * vein * (.4 + run)) * (.8 + .2 * sin(_SdFlow.x * .9));
                    return float4(SdHaze(k, i.w), 1);
                }
                float shade = 1;
                #if defined(_MAIN_LIGHT_SHADOWS) || defined(_MAIN_LIGHT_SHADOWS_CASCADE) || defined(_MAIN_LIGHT_SHADOWS_SCREEN)
                    #if defined(_MAIN_LIGHT_SHADOWS_SCREEN)
                        float4 sc = ComputeScreenPos(TransformWorldToHClip(i.w));
                    #else
                        float4 sc = TransformWorldToShadowCoord(i.w);
                    #endif
                    shade = MainLightRealtimeShadow(sc);
                #endif
                float3 lit = SdLight(i.w, m, v, c, wet) * lerp(.53, 1, shade);
                lit += _Flare.rgb * .05 * exp(-3.2 * abs(board.y));
                return float4(SdHaze(lit, i.w), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly" Tags { "LightMode"="DepthOnly" } ColorMask R
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            float4 frag(V i) : SV_Target { return i.h.z; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthNormals" Tags { "LightMode"="DepthNormals" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            float4 frag(V i) : SV_Target { return float4(normalize(i.n), 0); }
            ENDHLSL
        }
    }
}
