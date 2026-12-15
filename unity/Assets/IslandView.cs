using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using System.IO;
using System.Runtime.InteropServices;
using System.Collections.Generic;

// Each frame starts with the camera and environment, then 11 floats per articulated draw.
// All positions, normals, triangle order and quaternions are converted to Unity axes on export.
public sealed class IslandView : MonoBehaviour
{
    const int Header = 24, Stride = 11;
    Camera eye;
    Light sun, torch, camp;
    ParticleSystem rain;
    Transform[] parts;
    Material[] surfaces;
    Mesh[] meshes;
    int[] kinds;
    float[] frame, first, third;
    bool behind;
#if UNITY_EDITOR
    int previewWeather;
#endif
    Material sky;
    readonly List<Batch> forest = new List<Batch>();
    sealed class Batch {
        public Mesh mesh;
        public Material surface;
        public Matrix4x4[] transforms;
        public MaterialPropertyBlock block;
    }
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern int ReadTide([Out] float[] data, int count);
#endif
    static Vector3 Vector(BinaryReader reader) => new Vector3(reader.ReadSingle(),reader.ReadSingle(),reader.ReadSingle());
    static Quaternion Rotation(BinaryReader r) => new Quaternion(r.ReadSingle(),r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
    void Load(BinaryReader r)
    {
        if(r.ReadInt32()!=5505)throw new InvalidDataException("Wrong island version");
        int count=r.ReadInt32();
        var jointSlots=new int[count][];
        var costume=new Material[count];
        var maps=new Dictionary<string,Texture2D>();
        meshes=new Mesh[count];kinds=new int[count];
        for (int i=0;i<count;i++) {
            kinds[i]=r.ReadInt32();
            Matrix4x4[] bind=null;
            if(kinds[i]==6) {
                var name=System.Text.Encoding.ASCII.GetString(r.ReadBytes(r.ReadInt32()));
                int joints=r.ReadInt32();
                jointSlots[i]=new int[joints];bind=new Matrix4x4[joints];
                for(int j=0;j<joints;j++){
                    jointSlots[i][j]=r.ReadInt32();
                    bind[j]=Matrix4x4.Translate(Vector(r));
                }
                costume[i]=new Material(surfaces[5]);
                if(name.Length>0){
                    if(!maps.TryGetValue(name,out var texture)){
                        texture=new Texture2D(2,2,TextureFormat.RGBA32,true);
                        texture.LoadImage(Resources.Load<TextAsset>("Skin_"+name).bytes,true);
                        maps.Add(name,texture);
                    }
                    costume[i].SetTexture("_Leaf",texture);
                    costume[i].SetFloat("_Kind",6);
                }
            }
            int n=r.ReadInt32(), indexCount=r.ReadInt32();
            var weights=bind==null?null:new BoneWeight[n];
            var vertices=new Vector3[n];var normals=new Vector3[n];var uv=new Vector2[n];var colors=new Color32[n];
            for(int j=0;j<n;j++){
                vertices[j]=Vector(r);normals[j]=Vector(r);
                uv[j]=new Vector2(r.ReadSingle(),r.ReadSingle());
                colors[j]=new Color32(r.ReadByte(),r.ReadByte(),r.ReadByte(),r.ReadByte());
                if(weights!=null)weights[j]=new BoneWeight{
                    boneIndex0=r.ReadByte(),boneIndex1=r.ReadByte(),boneIndex2=r.ReadByte(),boneIndex3=r.ReadByte(),
                    weight0=r.ReadSingle(),weight1=r.ReadSingle(),weight2=r.ReadSingle(),weight3=r.ReadSingle()
                };
            }
            var indices=new int[indexCount];
            for(int j=0;j<indexCount;j++)indices[j]=r.ReadInt32();
            var m=meshes[i]=new Mesh { name="Island "+i, indexFormat=n>65535?IndexFormat.UInt32:IndexFormat.UInt16 };
            m.vertices=vertices;m.normals=normals;m.uv=uv;m.colors32=colors;m.triangles=indices;
            if(bind!=null){m.bindposes=bind;m.boneWeights=weights;}
            m.RecalculateBounds();m.UploadMeshData(bind==null);
        }
        parts=new Transform[r.ReadInt32()];
        for(int i=0;i<parts.Length;i++){
            int id=r.ReadInt32();
            var go=new GameObject("Draw "+i);
            parts[i]=go.transform;
            go.transform.SetParent(transform,false);
            if(id<0){
                int parent=r.ReadInt32();
                if(parent>=0)go.transform.SetParent(parts[parent],false);
                go.name=System.Text.Encoding.ASCII.GetString(r.ReadBytes(r.ReadInt32()));
                continue;
            }
            if(kinds[id]==6){
                var skin=go.AddComponent<SkinnedMeshRenderer>();
                skin.sharedMesh=meshes[id];
                skin.sharedMaterial=costume[id];
                skin.bones=System.Array.ConvertAll(jointSlots[id],j=>parts[j]);
                skin.rootBone=skin.bones[0];
                skin.quality=SkinQuality.Bone4;
                skin.localBounds=new Bounds(Vector3.up,Vector3.one*3);
                continue;
            }
            go.AddComponent<MeshFilter>().sharedMesh=meshes[id];
            var render=go.AddComponent<MeshRenderer>();
            render.sharedMaterial=surfaces[kinds[id]];
            if(kinds[id]==2||kinds[id]==4)render.shadowCastingMode=ShadowCastingMode.Off;
        }
        int groups=r.ReadInt32();
        for(int k=0;k<groups;k++){
            int id=r.ReadInt32(),left=r.ReadInt32();
            while(left>0){
                int n=Mathf.Min(256,left);left-=n;
                var batch=new Batch{mesh=meshes[id],surface=surfaces[kinds[id]],transforms=new Matrix4x4[n],block=new MaterialPropertyBlock()};
                var colors=new Vector4[n];
                for(int i=0;i<n;i++){
                    batch.transforms[i]=Matrix4x4.TRS(Vector(r),Rotation(r),Vector(r));
                    var c=Vector(r);colors[i]=new Vector4(c.x,c.y,c.z,1);
                }
                batch.block.SetVectorArray("_Tint",colors);
                forest.Add(batch);
            }
        }
        int size=Header+parts.Length*Stride;
        frame=new float[size];first=new float[size];third=new float[size];
        for(int i=0;i<size;i++)first[i]=r.ReadSingle();
        for(int i=0;i<size;i++)third[i]=r.ReadSingle();
        if(r.BaseStream.Position!=r.BaseStream.Length)throw new InvalidDataException("Trailing bytes");
    }
    Light MakeLight(LightType type,Color color,float range){
        var l=new GameObject(type.ToString()).AddComponent<Light>();
        l.type=type;l.range=range;l.color=color;return l;
    }
    void Start()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        WebGLInput.captureAllKeyboardInput=false;
#endif
        eye=new GameObject("Survivor").AddComponent<Camera>();
        eye.tag="MainCamera";eye.clearFlags=CameraClearFlags.Skybox;eye.allowHDR=false;eye.fieldOfView=68;eye.nearClipPlane=.035f;eye.farClipPlane=1100;
        eye.GetUniversalAdditionalCameraData().renderShadows=true;
        sun=MakeLight(LightType.Directional,new Color(1,.88f,.71f),100);
        sun.transform.rotation=Quaternion.LookRotation(new Vector3(-.71f,-.55f,-.82f));
        sun.shadows=LightShadows.Soft;sun.shadowBias=.12f;sun.shadowNormalBias=.35f;
        RenderSettings.sun=sun;
        torch=MakeLight(LightType.Spot,new Color(1,.9f,.7f),30);
        torch.spotAngle=56;torch.transform.SetParent(eye.transform,false);
        camp=MakeLight(LightType.Point,new Color(1,.39f,.08f),10);
        const int depthSize=512;
        var coastDepth=Resources.Load<TextAsset>("CoastDepth");
        if(coastDepth==null || coastDepth.bytes.Length!=depthSize*depthSize)
            throw new InvalidDataException("CoastDepth does not match the shared shoreline format.");
        var depth=new Texture2D(depthSize,depthSize,TextureFormat.R8,false,true){
            name="Tide seafloor", wrapMode=TextureWrapMode.Clamp, filterMode=FilterMode.Bilinear
        };
        depth.LoadRawTextureData(coastDepth.bytes);
        depth.Apply(false,true);
        Shader.SetGlobalTexture("_CoastDepth",depth);
        var texture=new Texture2D(2,2,TextureFormat.RGBA32,true);
        texture.LoadImage(Resources.Load<TextAsset>("Leaves").bytes,true);
        surfaces=new Material[6];
        var shader=Resources.Load<Shader>("Coast");
        for(int i=0;i<6;i++){
            surfaces[i]=new Material(shader){enableInstancing=true};
            surfaces[i].SetFloat("_Kind",i);
            surfaces[i].SetTexture("_Leaf",texture);
        }
        sky=new Material(Resources.Load<Shader>("Monsoon"));
        RenderSettings.skybox=sky;
        var catalog = Resources.Load<TextAsset>("Atoll");
        byte[] data;
        if (catalog != null) data = catalog.bytes;
        else {
            var firstPart = Resources.Load<TextAsset>("Atoll_0");
            var lastPart = Resources.Load<TextAsset>("Atoll_1");
            if (firstPart == null || lastPart == null)
                throw new InvalidDataException("Both V5 island catalog files are required.");
            var a = firstPart.bytes;
            var b = lastPart.bytes;
            data = new byte[a.Length + b.Length];
            System.Buffer.BlockCopy(a, 0, data, 0, a.Length);
            System.Buffer.BlockCopy(b, 0, data, a.Length, b.Length);
        }
        using(var r=new BinaryReader(new MemoryStream(data,false)))Load(r);
        rain=new GameObject("Rain").AddComponent<ParticleSystem>();
        rain.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
        var main=rain.main;main.startLifetime=1.25f;main.startSize=.024f;main.startSpeed=18;main.maxParticles=2500;
        main.simulationSpace=ParticleSystemSimulationSpace.World;
        var shape=rain.shape;shape.shapeType=ParticleSystemShapeType.Box;shape.scale=new Vector3(22,22,.2f);
        var drops=rain.GetComponent<ParticleSystemRenderer>();drops.renderMode=ParticleSystemRenderMode.Stretch;
        drops.velocityScale=.023f;drops.sharedMaterial=new Material(Resources.Load<Shader>("Rain"));
        rain.transform.rotation=Quaternion.LookRotation(new Vector3(.3f,-1,.08f));
        rain.Play();
    }
    Vector3 Pos(int i)=>new Vector3(frame[i],frame[i+1],frame[i+2]);
    Quaternion Rot(int i)=>new Quaternion(frame[i],frame[i+1],frame[i+2],frame[i+3]);
    void Update()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        if(ReadTide(frame,frame.Length)==0){Debug.LogError("Tide pose mismatch");enabled=false;return;}
#else
        // Editor inspection of the two baked spawn poses. Gameplay runs in the Web target.
        if(Input.GetKeyDown(KeyCode.V))behind=!behind;
        if(Input.GetKeyDown(KeyCode.F6))previewWeather=(previewWeather+1)%4;
        frame=behind?third:first;frame[13]=Time.time;
#endif
        eye.transform.SetPositionAndRotation(Pos(0),Rot(3));
        for(int i=0,j=Header;i<parts.Length;i++,j+=Stride){
            var node=parts[i];bool show=frame[j]>0;
            if(node.gameObject.activeSelf!=show)node.gameObject.SetActive(show);
            if(!show)continue;
            node.SetPositionAndRotation(Pos(j+1),Rot(j+4));node.localScale=Pos(j+8);
        }
        float day=frame[11],storm=frame[12];
#if UNITY_EDITOR
        if(previewWeather!=0){
            day=previewWeather==3?.06f:previewWeather==2?.68f:1;
            storm=previewWeather==2?.91f:0;
        }
#endif
        Shader.SetGlobalVector("_Tide",new Vector4(frame[10],day,storm,frame[13]));
        sun.intensity=(.16f+1.35f*day)*(1-.81f*storm);
        sun.color=Color.Lerp(Color.Lerp(new Color(.34f,.49f,.75f),new Color(1,.91f,.76f),day),new Color(.63f,.73f,.82f),.62f*storm);
        torch.intensity=frame[14]*19;
        camp.intensity=frame[16];camp.transform.position=Pos(17);
        Shader.SetGlobalVector("_Bonfire",new Vector4(frame[17],frame[18],frame[19],frame[16]));
        Shader.SetGlobalFloat("_Lamp",frame[14]);
        rain.transform.position=eye.transform.position+new Vector3(-3,10,-1);
        var emission=rain.emission;emission.rateOverTime=1500*storm;
        var rp=GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
        if(rp && Mathf.Abs(rp.renderScale-frame[15])>.02f)rp.renderScale=Mathf.Clamp(frame[15],.45f,1.2f);
        foreach(var batch in forest){
            var rpBatch=new RenderParams(batch.surface){matProps=batch.block,shadowCastingMode=ShadowCastingMode.On,receiveShadows=true};
            Graphics.RenderMeshInstanced(rpBatch,batch.mesh,0,batch.transforms);
        }
    }
}
