# Tide V4: Unity Build Automation private QA
- Source: separate private Tide repository, branch main; set Project subfolder to `unity`.
- Platform: Web. Use the same Unity 6.7 LTS Editor as the successful Windows preview if it is offered by Build Automation. Verify editor availability before starting; do not select an editor flagged with a security alert.
- Keep Auto-build and PR builds off. No deployment or post-build publishing.
- In Advanced settings, configure Pre-export method `FirstLandfall.PrepareForCloudBuild`. The hook prepares the FirstLandfall scene and assigns the Tide Web template and URP settings before export. Do not select Unity's default Web template.
- Following an approved first build, verify that the artifact includes StreamingAssets (tide.js and tide.css), the Tide UI, and the player files. Serve over HTTP and check the fresh-save opening, movement, storm, inventory, and saving in a browser. The Windows Editor preview is not a gameplay build.
- This configuration has not yet run on Unity Build Automation. No paid job has been submitted.
