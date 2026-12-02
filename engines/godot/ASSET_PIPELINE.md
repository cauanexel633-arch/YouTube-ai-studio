# 2D asset pipeline

Export characters as layered transparent PNGs with consistent canvas dimensions and named pivot anchors. Keep stable IDs and metadata for provenance/licensing.

Suggested character package:
- body.png, head.png
- eyes_open.png, eyes_closed.png
- mouth_rest.png, mouth_A.png, mouth_E.png, mouth_O.png
- arm_front.png, arm_back.png, leg_front.png, leg_back.png
- metadata.json (palette, pivots, rig anchors, source prompt, model, license)

Store reusable motions as Godot AnimationLibrary resources. Reuse is encouraged, but episodes must still contain original stories and meaningful variation.
