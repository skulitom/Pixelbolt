extends SceneTree

func _init():
	var out := PackedStringArray()
	out.append("Godot " + Engine.get_version_info().string)
	var ts: TileSet = load("res://waterfall-tiles.tres")
	if ts == null:
		print("FAILED: the TileSet did not load")
		quit(1)
		return
	var src: TileSetAtlasSource = ts.get_source(0)
	var sheet := Image.load_from_file(ProjectSettings.globalize_path("res://tiles.png"))
	var names := ["top", "middle", "splash"]
	var all_ok := true
	for row in 3:
		var c := Vector2i(0, row)
		var speed := src.get_tile_animation_speed(c)
		out.append("%s tile %s: %d frames, columns %d, speed %.2f, loop %.2f s" % [names[row], c, src.get_tile_animation_frames_count(c), src.get_tile_animation_columns(c), speed, src.get_tile_animation_total_duration(c) / speed])
		var strip := Image.load_from_file(ProjectSettings.globalize_path("res://%s.png" % names[row]))
		var same := 0
		for f in 24:
			var a := sheet.get_region(src.get_tile_texture_region(c, f))
			var b := strip.get_region(Rect2i(f * 48, 0, 48, 48))
			if a.get_data() == b.get_data():
				same += 1
		out.append("  frames whose atlas region equals frame f of %s.png: %d of 24" % [names[row], same])
		all_ok = all_ok and same == 24 and src.get_tile_animation_frames_count(c) == 24
	var layer := TileMapLayer.new()
	layer.tile_set = ts
	var column := [0, 1, 1, 1, 2]
	for y in column.size():
		layer.set_cell(Vector2i(0, y), 0, Vector2i(0, column[y]))
	var placed := PackedStringArray()
	for y in column.size():
		placed.append(str(layer.get_cell_atlas_coords(Vector2i(0, y))))
	out.append("TileMapLayer column (top, 3 middles, splash): " + ", ".join(placed))
	layer.free()
	out.append("ALL OK" if all_ok else "NOT OK")
	print("
".join(out))
	quit(0 if all_ok else 1)
