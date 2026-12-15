# Tide V5 Web QA
- Project subdirectory: `unity`. Platform: Web.
- Prefer the patched Unity 6000.7.0f1 LTS when available; V5 has not been run in Unity yet.
- Set the Pre-Export Method to `FirstLandfall.PrepareForCloudBuild` so the generated FirstLandfall scene and URP settings exist before Web export. Do not enter a scene override pointing to a scene that has not been generated.
- Keep auto-build and PR build disabled, and artifacts private. Do not deploy.
- Validate the Web build in a browser: both characters, V camera toggle, shore foam, lighting, HUD, interaction, sound, and saving.
