using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using System.IO;

public static class FirstLandfall
{
    const string PathName = "Assets/FirstLandfall.unity";
    [MenuItem("Tide/Prepare URP scene")]
    public static void Prepare()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        PrepareScene();
    }

    // Unity Build Automation invokes this hook before exporting the Web player.
    public static void PrepareForCloudBuild()
    {
        if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL)
            throw new System.InvalidOperationException("The Tide QA target must use Web.");
        PrepareScene();
        if (!File.Exists(PathName) || PlayerSettings.WebGL.template != "PROJECT:Tide")
            throw new System.InvalidOperationException("The Tide scene or Web template was not prepared.");
    }

    private static void PrepareScene()
    {
        var data = AssetDatabase.LoadAssetAtPath<UniversalRendererData>("Assets/Forward.asset");
        if (!data) {
            data = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(data, "Assets/Forward.asset");
        }
        var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>("Assets/Island.asset");
        if (!pipeline) {
            pipeline = UniversalRenderPipelineAsset.Create(data);
            pipeline.shadowDistance = 35;
            pipeline.shadowCascadeCount = 1;
            AssetDatabase.CreateAsset(pipeline,"Assets/Island.asset");
        }
        GraphicsSettings.defaultRenderPipeline = pipeline;
        QualitySettings.renderPipeline = pipeline;
        // Instanced foliage materials are created at runtime and absent from the saved scene.
        var graphicsAssets = AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset");
        if (graphicsAssets.Length > 0) {
            var graphics = new SerializedObject(graphicsAssets[0]);
            var instancing = graphics.FindProperty("m_InstancingStripping");
            if (instancing != null) {
                instancing.intValue = 2; // Keep All
                graphics.ApplyModifiedPropertiesWithoutUndo();
            }
        }
        PlayerSettings.colorSpace = ColorSpace.Linear;
        PlayerSettings.WebGL.template = "PROJECT:Tide";
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.productName = "Where the Tide Returns";
        PlayerSettings.companyName = "Merva";
        if (!File.Exists(PathName)) {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            new GameObject("First Landfall").AddComponent<IslandView>();
            EditorSceneManager.SaveScene(scene,PathName);
        } else EditorSceneManager.OpenScene(PathName);
        EditorBuildSettings.scenes = new[]{new EditorBuildSettingsScene(PathName,true)};
        AssetDatabase.SaveAssets();
    }
    [MenuItem("Tide/Build browser locally")]
    public static void Build()
    {
        if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL)
            throw new System.InvalidOperationException("Select Web in Build Profiles, Switch Platform and prepare the URP scene first.");
        if (!File.Exists(PathName) || PlayerSettings.WebGL.template!="PROJECT:Tide")
            throw new System.InvalidOperationException("Use Tide > Prepare URP scene first.");
        var report = BuildPipeline.BuildPlayer(new[]{PathName},"Build/Web",BuildTarget.WebGL,BuildOptions.None);
        if (report.summary.result!=BuildResult.Succeeded) throw new System.Exception(report.summary.result.ToString());
    }
}
