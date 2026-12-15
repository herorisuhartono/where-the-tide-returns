Shader "Tide/Island" {
Properties {
 _Kind("Layer",Float)=0
 _Leaf("Canopy atlas",2D)="white"{}
 _Tint("Tint",Color)=(1,1,1,1)
}
SubShader {
 Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
 Cull Off
 HLSLINCLUDE
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
 #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
 CBUFFER_START(UnityPerMaterial)
 float _Kind;
 CBUFFER_END
 UNITY_INSTANCING_BUFFER_START(Instances)
 UNITY_DEFINE_INSTANCED_PROP(float4,_Tint)
 UNITY_INSTANCING_BUFFER_END(Instances)
 TEXTURE2D(_Leaf);
 SAMPLER(sampler_Leaf);
 TEXTURE2D(_CoastDepth);
 SAMPLER(sampler_CoastDepth);
 float4 _Tide, _Bonfire;
 float _Lamp;
 struct Vertex {
   float3 pos:POSITION;
   half4 tint:COLOR;
   float3 normal:NORMAL;
   float2 uv:TEXCOORD0;
   UNITY_VERTEX_INPUT_INSTANCE_ID
 };
 struct Pixel {
   float4 clipPos:SV_POSITION;
   float3 world:TEXCOORD0;
   half3 normal:TEXCOORD1;
   half3 color:COLOR;
   float2 uv:TEXCOORD2;
   float3 local:TEXCOORD3;
 };
 float2 waves(float2 p){
   return sin(float2(dot(p,float2(.71,-1.31)),dot(p,float2(-2.85,-.75)))+_Tide.w*float2(1.72,2.33));
 }
 Pixel vertex(Vertex v){
   UNITY_SETUP_INSTANCE_ID(v);
   Pixel o;
   o.world=TransformObjectToWorld(v.pos);
   if (_Kind==2) o.world.y+=dot(waves(o.world.xz),float2(.043,.024))*(1+_Tide.z*1.4);
   o.clipPos=TransformWorldToHClip(o.world);
   o.normal=TransformObjectToWorldNormal(v.normal);
   o.color=v.tint.rgb*UNITY_ACCESS_INSTANCED_PROP(Instances,_Tint).rgb;
   o.uv=v.uv;
   o.local=v.pos;
   return o;
 }
 half4 leaf(Pixel i) {
   half4 leafColor=SAMPLE_TEXTURE2D(_Leaf,sampler_Leaf,i.uv);
   clip(leafColor.a-.33);
   return leafColor;
 }
 float hash21(float2 p){
   float3 seed=frac(p.xyx*float3(.1031,.1030,.0973));
   seed+=dot(seed,seed.yzx+33.33);
   return frac((seed.x+seed.y)*seed.z);
 }
 float noise(float2 p){
   float2 u=frac(p);u=u*u*(3-2*u);p=floor(p);
   return lerp(lerp(hash21(p),hash21(p+float2(1,0)),u.x),
     lerp(hash21(p+float2(0,1)),hash21(p+1),u.x),u.y);
 }
 ENDHLSL
 Pass {
 Tags {"LightMode"="UniversalForward"}
 HLSLPROGRAM
 #pragma target 3.5
 #pragma multi_compile_instancing
 #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
 #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
 #pragma vertex vertex
 #pragma fragment frag
 half4 frag(Pixel i):SV_Target {
   float day=_Tide.y, storm=_Tide.z, t=_Tide.w;
   float3 V=_WorldSpaceCameraPos-i.world;
   float d=length(V);V/=max(.001,d);
   half3 N=normalize(i.normal);
   Light sun=GetMainLight(TransformWorldToShadowCoord(i.world));
   half3 color=i.color;
   float damp=0;
   if(_Kind==1 || _Kind==6) color*=leaf(i).rgb;
   if(_Kind==3 || _Kind==5){
     float2 p=i.local.xy+i.local.z*float2(.32,.83);
     if(_Kind==3) {
       p=i.world.xz;
       float patch=noise(p*.37);
       float tideDamp=1-smoothstep(.045,.69,i.world.y-_Tide.x+patch*.18);
       damp=max(tideDamp,storm*(.31+.26*patch));
       float sand=(1-smoothstep(3.0,4.1,i.world.y))*smoothstep(.63,.94,N.y);
       float ridges=sin(dot(p,float2(4.8,-15.4))+5.7*patch);
       color*=lerp(1,float3(.55,.63,.67),damp)*(.80+.27*patch+.14*noise(p*18.0));
       color*=1+sand*.073*ridges;
     } else {
       color*=.65+.29*noise(31*p)+.4*noise(141*p);
     }
   }
   half3 fog=lerp(half3(.018,.026,.081),half3(.65,.78,.85),day)*(1-.61*storm);
   if(_Kind==2){
     float2 p=i.world.xz;
     float2 mapUV=float2(p.x,64-p.y)/416+.5;
     float inside=step(0,mapUV.x)*step(mapUV.x,1)*step(0,mapUV.y)*step(mapUV.y,1);
     float seabed=lerp(-7,SAMPLE_TEXTURE2D(_CoastDepth,sampler_CoastDepth,saturate(mapUV)).r*12.75-10,inside);
     float depth=max(0,_Tide.x-seabed);
     float shoreFade=1-smoothstep(.32,2.4,depth);
     float swirl=noise(p*.22+float2(.19,-.15)*t);
     float detail=noise(p*1.66-float2(.47,.32)*t);
     float2 ripple=float2(swirl,detail)-.5;
     float2 slope=(waves(p)*.054+ripple*.125)*(1+storm*1.25);
     N=normalize(float3(slope.x,1,slope.y));
     float3 R=reflect(-V,N);
     float fres=pow(1-saturate(dot(V,N)),4);
     float3 lagoon=lerp(float3(.20,.55,.36),float3(.022,.36,.28),smoothstep(.08,1.7,depth));
     color=lerp(lagoon,float3(.009,.084,.15),smoothstep(.52,7.4,depth));
     color*=(.19+.81*day)*(.87+.19*swirl+.11*detail);
     color=lerp(color,color*float3(.63,.79,.93),storm*.67);
     float cell=1-abs(sin(dot(p,float2(3.1,-1.95))+swirl*4.4+t*.92)*sin(dot(p,float2(-1.4,-3.7))+detail*3-t*.77));
     color+=float3(.115,.174,.099)*pow(cell,10)*shoreFade*smoothstep(.10,.35,depth)*day*(1-storm);
     float3 reflection=lerp(fog,lerp(float3(.009,.032,.10),float3(.062,.25,.46),day),saturate(R.y*2.2));
     color=lerp(color,reflection,.055+fres*.57);
     float glint=saturate(dot(R,sun.direction));
     color+=sun.color*(pow(glint,83)*.36+pow(glint,820)*1.3)*(1-storm*.88);
     float rush=.19+.12*sin(t*1.78+swirl*6);
     float lip=1-smoothstep(.055,.32,depth-rush+(swirl-.5)*.34);
     float breaker=smoothstep(.74,.99,.5+.5*cos(depth*10.4+t*2.6+swirl*3));
     float foam=smoothstep(.31,.79,swirl*.62+detail*.43)*(lip*.63+shoreFade*breaker*.31);
     float3 pearl=lerp(float3(.07,.126,.17),float3(.82,.90,.79),day)*(1-storm*.40);
     color=lerp(color,pearl,saturate(foam));
   }else if(_Kind==4) color=float3(2.5,.44,.025);
   else {
     float diffuse=saturate(dot(N,sun.direction))*.78*sun.shadowAttenuation;
     half3 ambient=lerp(half3(.35,.27,.19),half3(.41,.53,.67),N.y*.5+.5);
     ambient*=lerp(half3(.05,.11,.25),half3(.95,.95,.95),day)*(1-.44*storm);
     float3 fire=i.world-_Bonfire.xyz;
     float camp=_Bonfire.w*.14/(1+dot(fire,fire));
     float beam=smoothstep(.82,.98,dot(V,UNITY_MATRIX_V[2].xyz))*_Lamp;
     color*=ambient+sun.color*diffuse+half3(1,.36,.105)*camp+half3(1,.88,.67)*beam*44/(1+d*d);
     if(_Kind==3) {
       half3 H=normalize(sun.direction+V);
       float sheen=pow(saturate(dot(N,H)),34)*damp*.22*sun.shadowAttenuation;
       color+=sun.color*sheen*(1-.75*storm);
     }
   }
   return half4(lerp(color,fog,1-exp(-d*d*(.000012+.00021*storm))),1);
 }
 ENDHLSL
 }
 Pass {
 Tags {"LightMode"="ShadowCaster"}
 ColorMask 0
 ZWrite On
 HLSLPROGRAM
 #pragma target 3.5
 #pragma multi_compile_instancing
 #pragma vertex cast
 #pragma fragment shadow
 float3 _LightDirection;
 Pixel cast(Vertex v) {
   Pixel o=vertex(v);
   o.clipPos=TransformWorldToHClip(ApplyShadowBias(o.world,o.normal,_LightDirection));
#if UNITY_REVERSED_Z
   o.clipPos.z=min(o.clipPos.z,o.clipPos.w*UNITY_NEAR_CLIP_VALUE);
#else
   o.clipPos.z=max(o.clipPos.z,o.clipPos.w*UNITY_NEAR_CLIP_VALUE);
#endif
   return o;
 }
 half4 shadow(Pixel i):SV_Target { if(_Kind==1 || _Kind==6)leaf(i);return 0; }
 ENDHLSL
 }
}
}
