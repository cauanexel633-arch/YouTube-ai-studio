extends Node2D
## Small playable 2D puppet editor: preview, reusable motions and JSON character export.
var character: Node2D
var status_label: Label

func _ready() -> void:
    var background := ColorRect.new()
    background.color = Color("#b9e6ff")
    background.size = Vector2(1280,720)
    add_child(background)
    var floor := Polygon2D.new()
    floor.polygon = PackedVector2Array([Vector2(0,590),Vector2(1280,590),Vector2(1280,720),Vector2(0,720)])
    floor.color = Color("#8bd18b")
    add_child(floor)
    var rig_scene := load("res://scenes/character_rig.tscn")
    character = rig_scene.instantiate()
    character.position = Vector2(640,360)
    add_child(character)
    var layer := CanvasLayer.new()
    add_child(layer)
    var panel := PanelContainer.new()
    panel.position = Vector2(18,18)
    layer.add_child(panel)
    var layout := VBoxContainer.new()
    panel.add_child(layout)
    var heading := Label.new()
    heading.text = "YouTube AI Studio • Editor 2D"
    layout.add_child(heading)
    var description := Label.new()
    description.text = "Personagem articulado • Skeleton2D / Bone2D"
    layout.add_child(description)
    _add_button(layout,"Animação: Idle",func(): character.play_motion("idle"))
    _add_button(layout,"Animação: Acenar",func(): character.play_motion("wave"))
    _add_button(layout,"Salvar personagem JSON",_save_character)
    status_label = Label.new()
    status_label.text = "Rig pronto • Pipo"
    layout.add_child(status_label)

func _add_button(parent: Node, text_value: String, callback: Callable) -> void:
    var button := Button.new()
    button.text = text_value
    button.pressed.connect(callback)
    parent.add_child(button)

func _save_character() -> void:
    var folder := "user://characters"
    DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder))
    var data: Dictionary = character.export_character()
    var file := FileAccess.open(folder.path_join("pipo.json"),FileAccess.WRITE)
    if file:
        file.store_string(JSON.stringify(data,"\t"))
        status_label.text = "Personagem salvo em user://characters/pipo.json"
    else:
        status_label.text = "Erro ao salvar personagem"
