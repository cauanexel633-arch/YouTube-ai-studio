extends Node2D
## Procedural cut-out puppet with reusable Bone2D joints and AnimationPlayer clips.
@export var character_name := "Pipo"
var skeleton: Skeleton2D
var animator: AnimationPlayer
var bones: Dictionary = {}

func _ready() -> void:
    _build_rig()
    _build_animations()
    play_motion("idle")

func _bone(parent: Node, name: String, position: Vector2, length: float) -> Bone2D:
    var bone := Bone2D.new()
    bone.name = name
    bone.position = position
    parent.add_child(bone)
    bone.set_length(length)
    bones[name] = bone
    return bone

func _shape(parent: Node, name: String, points: PackedVector2Array, color: Color) -> Polygon2D:
    var polygon := Polygon2D.new()
    polygon.name = name
    polygon.polygon = points
    polygon.color = color
    parent.add_child(polygon)
    return polygon

func _build_rig() -> void:
    skeleton = Skeleton2D.new()
    skeleton.name = "Skeleton2D"
    add_child(skeleton)
    var root := _bone(skeleton, "Root", Vector2.ZERO, 1.0)
    var torso := _bone(root, "Torso", Vector2.ZERO, 64.0)
    _shape(torso, "Body", PackedVector2Array([Vector2(-29,-44),Vector2(29,-44),Vector2(24,35),Vector2(-24,35)]), Color("#42a5f5"))
    var head := _bone(torso, "Head", Vector2(0,-53), 34.0)
    _shape(head, "Face", PackedVector2Array([Vector2(-24,-27),Vector2(20,-27),Vector2(27,-10),Vector2(21,19),Vector2(0,28),Vector2(-22,17),Vector2(-28,-8)]), Color("#ffd6a5"))
    _shape(head, "Hair", PackedVector2Array([Vector2(-25,-19),Vector2(-22,-34),Vector2(-7,-40),Vector2(5,-35),Vector2(19,-39),Vector2(26,-22),Vector2(13,-27),Vector2(0,-23),Vector2(-12,-28)]), Color("#543b32"))
    _shape(head, "LeftEye", PackedVector2Array([Vector2(-13,-8),Vector2(-8,-11),Vector2(-4,-7),Vector2(-8,-2)]), Color("#202638"))
    _shape(head, "RightEye", PackedVector2Array([Vector2(5,-8),Vector2(10,-11),Vector2(14,-7),Vector2(10,-2)]), Color("#202638"))
    _shape(head, "Smile", PackedVector2Array([Vector2(-7,10),Vector2(0,14),Vector2(8,9),Vector2(5,17),Vector2(-2,18)]), Color("#b94b58"))
    var left_arm := _bone(torso, "LeftUpperArm", Vector2(-25,-31), 31.0)
    _shape(left_arm,"UpperSleeve",PackedVector2Array([Vector2(-5,-5),Vector2(-20,2),Vector2(-18,30),Vector2(-8,34),Vector2(3,8)]),Color("#42a5f5"))
    var left_forearm := _bone(left_arm,"LeftForearm",Vector2(-15,28),25.0)
    _shape(left_forearm,"LeftHand",PackedVector2Array([Vector2(-8,0),Vector2(8,0),Vector2(10,17),Vector2(-7,18)]),Color("#ffd6a5"))
    var right_arm := _bone(torso, "RightUpperArm", Vector2(25,-31), 31.0)
    _shape(right_arm,"RightSleeve",PackedVector2Array([Vector2(5,-5),Vector2(20,2),Vector2(18,30),Vector2(8,34),Vector2(-3,8)]),Color("#42a5f5"))
    var right_forearm := _bone(right_arm,"RightForearm",Vector2(15,28),25.0)
    _shape(right_forearm,"RightHand",PackedVector2Array([Vector2(-8,0),Vector2(8,0),Vector2(10,17),Vector2(-7,18)]),Color("#ffd6a5"))
    var left_leg := _bone(torso,"LeftLeg",Vector2(-13,31),37.0)
    _shape(left_leg,"LeftTrouser",PackedVector2Array([Vector2(-9,0),Vector2(9,0),Vector2(10,34),Vector2(-8,35)]),Color("#374b9b"))
    _shape(left_leg,"LeftShoe",PackedVector2Array([Vector2(-8,31),Vector2(10,31),Vector2(18,42),Vector2(-10,42)]),Color("#f4f4f4"))
    var right_leg := _bone(torso,"RightLeg",Vector2(13,31),37.0)
    _shape(right_leg,"RightTrouser",PackedVector2Array([Vector2(-9,0),Vector2(9,0),Vector2(10,34),Vector2(-8,35)]),Color("#374b9b"))
    _shape(right_leg,"RightShoe",PackedVector2Array([Vector2(-8,31),Vector2(10,31),Vector2(18,42),Vector2(-10,42)]),Color("#f4f4f4"))
    animator = AnimationPlayer.new()
    animator.name = "AnimationPlayer"
    add_child(animator)

func _build_animations() -> void:
    var library := AnimationLibrary.new()
    library.add_animation("idle", _make_animation("idle", 2.0, {
        "Skeleton2D/Root/Torso": [Vector2(0,0),Vector2(0.025,0),Vector2(0,0)],
        "Skeleton2D/Root/Torso/Head": [Vector2(0,0),Vector2(-0.035,0),Vector2(0,0)]
    }))
    library.add_animation("wave", _make_animation("wave", 1.6, {
        "Skeleton2D/Root/Torso/RightUpperArm": [Vector2(0,0),Vector2(-1.15,0),Vector2(-0.65,0),Vector2(-1.15,0),Vector2(0,0)],
        "Skeleton2D/Root/Torso/RightUpperArm/RightForearm": [Vector2(0,0),Vector2(-0.7,0),Vector2(0.4,0),Vector2(-0.7,0),Vector2(0,0)]
    }))
    animator.add_animation_library("", library)

func _make_animation(_name: String, duration: float, tracks: Dictionary) -> Animation:
    var animation := Animation.new()
    animation.length = duration
    animation.loop_mode = Animation.LOOP_LINEAR if _name == "idle" else Animation.LOOP_NONE
    for path in tracks:
        var values: Array = tracks[path]
        var track := animation.add_track(Animation.TYPE_VALUE)
        animation.track_set_path(track, NodePath(path + ":rotation"))
        var step := duration / float(max(values.size() - 1, 1))
        for index in range(values.size()):
            animation.track_insert_key(track, step * index, values[index].x)
    return animation

func play_motion(motion: String) -> void:
    if animator and animator.has_animation(motion):
        animator.play(motion)

func export_character() -> Dictionary:
    var rig_bones := {}
    for bone_name in bones:
        var bone: Bone2D = bones[bone_name]
        rig_bones[bone_name] = {"position":[bone.position.x,bone.position.y],"rotation":bone.rotation,"length":bone.get_length()}
    return {"name":character_name,"rig_version":1,"skeleton":"cutout_bone2d","bones":rig_bones,"motions":["idle","wave"],"artwork_license":"user_created_or_verified"}
