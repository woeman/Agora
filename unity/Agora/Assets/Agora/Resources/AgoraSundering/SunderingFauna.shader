// Silversides and glass bells, drawn as instances.
Shader "Agora/Sundering Fauna"
{
    Properties { _Bell ("Is a bell", Float) = 0 _Src ("Src", Float) = 1 _Dst ("Dst", Float) = 0 _Write ("Depth", Float) = 1 }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" } Cull Off Blend [_Src] [_Dst] ZWrite [_Write]
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Sundering.hlsl"
            CBUFFER_START(UnityPerMaterial)
            float _Bell, _Src, _Dst, _Write;
            CBUFFER_END
            struct A { float4 p : POSITION; float3 n : NORMAL; float4 c : COLOR; UNITY_VERTEX_INPUT_INSTANCE_ID };
            struct V { float4 h : SV_POSITION; float3 w : TEXCOORD0; float3 n : TEXCOORD1; float4 c : COLOR; };
            V vert(A i)
            {
                UNITY_SETUP_INSTANCE_ID(i); V o; float3 p = i.p.xyz; float3 at = TransformObjectToWorld(float3(0,0,0)); float ph = dot(at, float3(1.7, .0, 2.3)) * .2;
                if (_Bell > .5) { float beat = sin(_SdFlow.x * 1.7 + ph * 5), hang = saturate(-p.y); p.xz *= 1 + .11 * beat * SdStep(.6, -.2, p.y); p.x += hang * .16 * sin(_SdFlow.x * .9 - p.y * 2 + ph); p.z += hang * .13 * cos(_SdFlow.x * .7 - p.y * 2.4); p.y -= .05 * beat; }
                else { float tail = SdStep(.2, -.42, p.x); p.z += (.012 + .105 * tail) * sin(_SdFlow.x * 11 + ph * 20 + p.x * 7); }
                o.w = TransformObjectToWorld(p); o.h = TransformWorldToHClip(o.w); o.n = TransformObjectToWorldNormal(i.n); o.c = i.c; return o;
            }
            float4 frag(V i) : SV_Target
            {
                float3 v = normalize(_WorldSpaceCameraPos - i.w), n = normalize(i.n); if (dot(n, v) < 0) n = -n; float fog = SdFogAmount(i.w);
                if (_Bell > .5) { float rim = pow(1 - saturate(dot(n, v)), 2.2); float a = saturate(.07 + .62 * rim + i.c.a * .25) * (1 - fog); return float4((i.c.rgb * (.22 + 1.1 * rim)) * a, a * .55); }
                return float4(lerp(SdLight(i.w, n, v, i.c.rgb * float3(1.2, 1.35, 1.3), .8), _SdFog.rgb, fog), 1);
            }
            ENDHLSL
        }
    }
}
