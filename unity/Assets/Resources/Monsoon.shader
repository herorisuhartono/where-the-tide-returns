Shader "Tide/Monsoon" {
SubShader {
 Tags { "Queue"="Background" "RenderType"="Background" "RenderPipeline"="UniversalPipeline" "PreviewType"="Skybox" }
 Cull Off ZWrite Off
 Pass {
 HLSLPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 float4 _Tide;
 struct P {float4 pos:SV_POSITION;float3 ray:TEXCOORD0;};
 P vert(float4 p:POSITION){P o;o.pos=TransformObjectToHClip(p.xyz);o.ray=p.xyz;return o;}
 float hash(float2 p){float3 k=frac(p.xyx*.1031);k+=dot(k,k.yzx+33.33);return frac((k.x+k.y)*k.z);}
 float noise(float2 p){
   float2 u=frac(p);u=u*u*(3-2*u);p=floor(p);
   return lerp(lerp(hash(p),hash(p+float2(1,0)),u.x),lerp(hash(p+float2(0,1)),hash(p+1),u.x),u.y);
 }
 half4 frag(P i):SV_Target{
   float3 r=normalize(i.ray);
   float h=saturate(r.y),day=_Tide.y,rain=_Tide.z;
   float2 p=1.42*r.xz/(h+.17)+float2(.026,-.011)*_Tide.w;
   float d=noise(p), mid=noise(p*2.54+d*.13), fine=noise(p*6.71+mid*.23);
   float cover=d*.58+mid*.29+fine*.13;
   float3 horizon=lerp(float3(.018,.026,.081),float3(.65,.78,.85),day);
   float3 zenith=lerp(float3(.004,.009,.036),float3(.032,.172,.37),day);
   zenith=lerp(zenith,float3(.055,.087,.143),rain);
   float3 sky=lerp(horizon,zenith,sqrt(h));
   float3 S=normalize(float3(.71,.55,.82));
   float glow=saturate(dot(r,S));
   float mask=smoothstep(.49-rain*.26,.63-rain*.19,cover)*smoothstep(.008,.17,h);
   float thickness=smoothstep(.47-rain*.22,.75-rain*.18,cover);
   float3 silver=lerp(float3(.065,.084,.151),float3(.76,.81,.82),day);
   float3 shaded=lerp(float3(.019,.029,.061),float3(.21,.30,.40),day);
   float3 deck=lerp(silver,shaded,saturate(thickness*.87+rain*.45));
   deck+=float3(.38,.19,.07)*day*pow(glow,21)*(1-thickness)*(1-rain);
   sky=lerp(sky,deck,mask);
   float transmission=(1-rain)*(1-rain)*(1-.86*mask);
   sky+=day*float3(1,.70,.43)*(pow(glow,51)*.36+pow(glow,2650)*1.65)*transmission;
   return half4(sky*(1-.59*rain),1);
 }
 ENDHLSL
 }
}
}
