// Open water behind everything, drawn at the far plane whatever the camera's range.
Shader "Agora/Sundering Sky"
{
    Properties { _Dawn ("Horizon", Color) = (0,0,0,1) _Top ("Top", Color) = (0,0,0,1) _Deep ("Deep", Color) = (0,0,0,1) _Sun ("Light from above", Float) = 1 }
    SubShader
    {
        Tags { "RenderType"="Background" "RenderPipeline"="UniversalPipeline" "Queue"="Background" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" } Cull Off ZWrite Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Sundering.hlsl"
            CBUFFER_START(UnityPerMaterial)
            float4 _Dawn, _Top, _Deep; float _Sun;
            CBUFFER_END
            struct V { float4 h : SV_POSITION; float3 d : TEXCOORD0; };
            V vert(float4 p : POSITION)
            {
                V o; o.d = p.xyz; o.h = TransformWorldToHClip(_WorldSpaceCameraPos + normalize(p.xyz) * max(1., _ProjectionParams.y * 4));
                o.h.z = UNITY_RAW_FAR_CLIP_VALUE * o.h.w; return o;
            }
            float4 frag(V i) : SV_Target
            {
                float3 v = normalize(i.d); float cloud = SdCloud(v * 5 + float3(.015 * _SdFlow.x, 0, 0));
                float3 c = lerp(_Deep.rgb, _Dawn.rgb, SdStep(-.85, -.21, v.y)); c = lerp(c, _Top.rgb, SdStep(-.15, .7, v.y));
                c *= .58 + .82 * cloud;
                c += float3(.013, .073, .097) * pow(cloud, 1.62) * (.49 + .64 * SdStep(-.22, .7, v.y));
                float beam = SdNoise(float3(atan2(v.x + .4, v.y + .9) * 9, .1 * _SdFlow.x, 3));
                c += float3(.05, .12, .12) * _Sun * beam * beam * SdStep(.0, .9, v.y);
                return float4(c, 1);
            }
            ENDHLSL
        }
    }
}
