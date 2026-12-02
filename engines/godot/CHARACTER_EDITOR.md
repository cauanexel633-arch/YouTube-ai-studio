# Character editor

Open `engines/godot/project.godot` in Godot 4.4+ and run the project.

The sample puppet is built with Godot's native Skeleton2D/Bone2D hierarchy and includes head, torso, upper/lower arms and legs. The AnimationPlayer exposes `idle` and `wave`. Use the editor buttons to preview motions and export a JSON rig manifest under `user://characters/pipo.json`.

The current rig uses procedural polygon placeholder art to prove the articulation pipeline. Replace the shapes with layered transparent PNG parts and add proper pivots/mesh weights for production characters. Avoid tracing or copying protected characters.
