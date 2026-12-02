extends SceneTree
## Headless frame exporter used by the API render worker.
var output_dir := "renders/frames"
var fps := 24
var duration := 8.0

func _initialize() -> void:
    call_deferred("_render")

func _render() -> void:
    var args := OS.get_cmdline_user_args()
    for index in range(args.size()):
        if args[index] == "--output" and index + 1 < args.size(): output_dir = args[index + 1]
        if args[index] == "--fps" and index + 1 < args.size(): fps = int(args[index + 1])
        if args[index] == "--duration" and index + 1 < args.size(): duration = float(args[index + 1])
    DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(output_dir))
    var stage := Node2D.new()
    root.add_child(stage)
    var background := ColorRect.new()
    background.color = Color("#b9e6ff")
    background.size = Vector2(1280,720)
    stage.add_child(background)
    var floor := Polygon2D.new()
    floor.polygon = PackedVector2Array([Vector2(0,590),Vector2(1280,590),Vector2(1280,720),Vector2(0,720)])
    floor.color = Color("#8bd18b")
    stage.add_child(floor)
    var rig_scene := load("res://scenes/character_rig.tscn")
    var character: Node2D = rig_scene.instantiate()
    character.position = Vector2(640,360)
    stage.add_child(character)
    await process_frame
    var animator: AnimationPlayer = character.get_node("AnimationPlayer")
    animator.play("wave")
    var total_frames := int(duration * fps)
    for frame in range(total_frames):
        animator.seek(float(frame) / float(fps), true)
        await process_frame
        var image := root.get_texture().get_image()
        var file_name := output_dir.path_join("%06d.png" % frame)
        var error := image.save_png(file_name)
        if error != OK:
            push_error("Could not save frame: " + file_name)
            quit(1)
            return
    print("Rendered ", total_frames, " frames to ", output_dir)
    quit(0)
