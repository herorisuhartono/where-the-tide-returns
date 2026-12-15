# Where the Tide Returns V5 · Unity 6 URP

This is an uncompiled Unity Web project for local review. The separate HTML build uses Three.js. No Unity Editor installation, license or Web build ran in the originating workspace.

## Run locally

1. In Unity Hub, add the directory containing Assets, Packages and ProjectSettings. Prefer the patched **6000.7.0f1 LTS** already used for V4 Editor review, with Web Build Support. Open a copy if Hub prompts to migrate the project. Allow package restoration.
2. Choose **File → Build Profiles → Web → Switch Platform**. Then use **Tide → Prepare URP scene**. This creates FirstLandfall.unity, the forward renderer and the URP asset. Unity generates the remaining project defaults and metadata on import.
3. Enter Play mode to inspect the crash beach. V switches between two baked camera poses; F6 cycles baked, clear, monsoon and night lighting. The Editor preview does not run survival gameplay. If using the new Input System exclusively, select Both or Input Manager for the Editor hotkey.
4. Exit Play mode and choose **Tide → Build browser locally**. Serve the resulting Build/Web folder from a loopback HTTP server. For example, from the project directory run `python -m http.server 5280 --bind 127.0.0.1 --directory Build/Web` and visit http://127.0.0.1:5280.
5. Verify the Web build on target hardware. Check foliage instancing and cutouts, skin shading, shadows, rain, ocean, camera collision, V, hotbar, pointer lock, audio, saving, storm, boat and return. No hosting or paid service is used by either menu action.

## Architecture

The Web player is a hybrid. C# loads the geometry, drives Unity cameras and lights, submits instanced vegetation, controls rain and renders using dedicated URP shaders. The Web template uses the original TypeScript game rules, animation graph, Three math, HUD, audio, controls and browser storage. The native player reads poses through Tide.jslib every frame. The template must ship with StreamingAssets. Desktop standalone builds do not run the Web game logic.

The two Atoll catalog files together store 103 unique meshes, 426 transform slots including 116 bones, 15 instance groups and two initial pose arrays. Leaves.bytes is the foliage atlas. Each runtime frame has 24 floats for the camera and environment and 11 per object for visibility, world position, rotation and scale. The source distribution includes the exporter under bridge. Run npm run unity:export from the parent project after geometry or simulation changes. This regenerates the assets and browser module together.

## Known limits

The editor and native shaders require verification with Unity installed. The native sky and ocean use separate approximations. Collectible glints, billboard effects, static blob shadows and distant silhouettes from the browser renderer are omitted in the URP port. FPS, Web build size and shader compatibility remain unmeasured. Test with a new origin before sharing any browser storage with an existing save.

This update retains the procedural Coastal terrain. Both skinned characters are derived from MakeHuman hm08 and MPFB. Their runtime renderer uses SkinnedMeshRenderer with four influences per vertex. The Web template streams poses directly and does not require the optional FBX files. See NOTICES.txt.
