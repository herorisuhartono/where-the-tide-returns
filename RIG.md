# Where the Tide Returns · V5

## Models

Survivor and Nia are clothed adult characters with a forward-kinematic skeleton. Both use a meter-scale A-pose, a root for motion, hips, three spine joints, neck, head, two clavicles, upper arms, forearms, hands, 30 finger joints, thighs, shins, feet, toes, eyes, lids and jaw. Each has 58 bones in total. The 57 deforming bones use up to four influences per vertex. The unweighted Root controls the hierarchy.

The new meshes replace the player seen in third person and Nia. The separate close-up first-person hand and hotbar portrait remain as in V4. Facial animation is limited to eyes, lids and jaw. There is no phoneme lip sync, facial capture, IK control panel or cloth simulation. Some straps and cloth can still intersect the body in extreme poses.

## Editing and import

Each packed .blend contains the armature, editable meshes, materials and three Actions. Open in Blender 4.3 or newer, select the armature in Pose Mode and use Action Editor to preview Idle, Walk and Talk. The first two clips are loopable and motion is in place. The browser also blends reaching, working, sitting, gripping and looking around at runtime. The separate FBX interchange files include embedded textures and the three clips. The browser adds a dirt shader and beard effect. Material tints, cutout hair and lighting can vary between importers.

For independent Unity use, import one FBX into Assets. Generic preserves the complete joint animation. For retargeting, select Rig → Humanoid → Create From This Model → Apply, then Configure. Check the mapping below and use Pose → Enforce T-Pose before applying, if needed. This configuration has not been tested in Unity. The two lid bones are additional transforms. The bundled Unity Web project uses its own skeleton and does not need an FBX import.

| Unity | Bone names |
| --- | --- |
| Hips, Spine, Chest, Upper Chest | pelvis, spine_01, spine_02, spine_03 |
| Neck, Head, Jaw | neck_01, head, jaw |
| Left and right eyes | eye_l, eye_r |
| Shoulder, upper arm, lower arm, hand | clavicle, upperarm, lowerarm, hand with _l or _r |
| Upper leg, lower leg, foot, toes | thigh, calf, foot, ball with _l or _r |
| Fingers, proximal to distal | thumb, index, middle, ring or pinky followed by _01, _02 or _03 and _l or _r |

## Source distribution

The game uses compact indexed skinned meshes under src/cast. The matching JSON contains rest joints, material tints and mesh counts. src/survivor.ts constructs and animates the Three.js skeleton. Run npm test to validate it. In the full project on Linux with Chromium and Blender available, run node tests/look.cjs followed by blender -b -t 2 --python-exit-code 1 -P tools/fbx.py to rebuild the packed Blender and FBX interchange assets under /tmp/mh5. The FBX exporter re-imports its own files to check bone counts, weights, motion and textures. Run npm run unity:export then python tools/check_unity.py to regenerate and check the Unity data files.

See NOTICES.txt or src/notices.txt for the original asset credits.
