# Godot 2D character editor and render engine

Open `project.godot` in Godot 4.4+.

- `scenes/studio.tscn`: runnable puppet preview/editor shell.
- `scenes/character_rig.tscn`: reusable cut-out character.
- `scripts/character_rig.gd`: procedural Skeleton2D/Bone2D rig and reusable Idle/Wave animations.
- `scripts/render_frames.gd`: headless PNG frame exporter for FFmpeg assembly.

The current editor demonstrates a reusable rig and two motions. It is a starter editor, not yet a full timeline/mesh-weight painting suite. The generated placeholder character is original procedural artwork; replace it with properly licensed layered PNG artwork for production.
