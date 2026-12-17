// Carved stone, brass and coral. Vertex colour carries the paint; noise in object space carries the weathering.
Shader "Agora/Sundering Stone"
{
    Properties
    {
        _Base ("Base", Color) = (1,1,1,1)
        _Glow ("Glow", Color) = (0,0,0,0)
        _Gloss ("Gloss", Range(0,1)) = .2
        _Detail ("Weathering", Range(0,1)) = .5
        _Scale ("Weathering scale", Float) = 1
        _Painted ("Uses vertex colour", Float) = 1
        _Unlit ("Unlit", Float) = 0
        _Rim ("Rim", Float) = 0
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }
        Cull Off
        HLSLINCLUDE
        #include "Sundering.hlsl"
        CBUFFER_START(UnityPerMaterial)
        float4 _Base, _Glow; float _Gloss, _Detail, _Scale, _Painted, _Unlit, _Rim;
        CBUFFER_END
        struct A { float4 p : POSITION; float3 n : NORMAL; float4 c : COLOR; UNITY_VERTEX_INPUT_INSTANCE_ID };
        struct V { float4 h : SV_POSITION; float3 w : TEXCOORD0; float3 n : TEXCOORD1; float3 l : TEXCOORD2; float4 c : COLOR; };
        V vert(A i)
        {
            UNITY_SETUP_INSTANCE_ID(i); V o; o.w = TransformObjectToWorld(i.p.xyz); o.h = TransformWorldToHClip(o.w); o.n = TransformObjectToWorldNormal(i.n);
            o.l = i.p.xyz; o.c = lerp(float4(1,1,1,1), i.c, _Painted); return o;
        }
        ENDHLSL
        Pass
        {
            Name "Stone" Tags { "LightMode"="UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            float4 frag(V i) : SV_Target
            {
                float3 base = i.c.rgb * _Base.rgb, v = normalize(_WorldSpaceCameraPos - i.w), n = normalize(i.n);
                if (dot(n, v) < 0) n = -n;
                float crisp = saturate(1 - distance(i.w, _WorldSpaceCameraPos) / (60 * _Scale));
                float a = SdNoise(i.l * 1.27 / _Scale), b = SdNoise(i.l * 5.6 / _Scale + a), c = SdNoise(i.l * float3(13,4,15) / _Scale);
                float3 m = normalize(n + (float3(c, b, a) - .5) * .5 * _Detail * crisp);
                float wear = lerp(1, (.66 + .5 * a + .3 * (b - .5)) * (1 - .34 * (1 - SdStep(.02, .09, abs(b - .38 + .15 * (a - .5))))), _Detail);
                float3 lit = SdLight(i.w, m, v, base * wear, _Gloss * (.5 + c));
                lit += _Rim * pow(1 - saturate(dot(n, v)), 2.6) * float3(.06, .13, .16) * (.4 + a);
                lit = lerp(lit, base, _Unlit) + _Glow.rgb;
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
            #pragma multi_compile_instancing
            float4 frag(V i) : SV_Target { return i.h.z; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthNormals" Tags { "LightMode"="DepthNormals" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            float4 frag(V i, bool front : SV_IsFrontFace) : SV_Target { return float4(normalize(i.n) * (front ? 1 : -1), 0); }
            ENDHLSL
        }
    }
}
