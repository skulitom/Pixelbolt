"""Optional unlit GPU readback, invoked in the disposable editor by verify-paper2d.mjs."""
import sys
from pathlib import Path
import unreal as ue

root = Path(__file__).resolve().parent
assert Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir())).resolve() == root
sys.path.insert(0, str(root))
import pixelbolt_paper2d as pb

editor = ue.get_editor_subsystem(ue.EditorActorSubsystem)
world = ue.get_editor_subsystem(ue.UnrealEditorSubsystem).get_editor_world()
actor = editor.spawn_actor_from_class(ue.PaperSpriteActor, ue.Vector(), ue.Rotator(), True)
renderer = actor.get_component_by_class(ue.PaperSpriteComponent)
renderer.set_mobility(ue.ComponentMobility.MOVABLE)
camera = editor.spawn_actor_from_class(ue.SceneCapture2D, ue.Vector(1,120,18), ue.Rotator(yaw=-90), True)
capture = camera.get_component_by_class(ue.SceneCaptureComponent2D)
for key, value in dict(projection_type=ue.CameraProjectionMode.ORTHOGRAPHIC,
                       capture_source=ue.SceneCaptureSource.SCS_SCENE_COLOR_HDR, ortho_width=32.0,
                       capture_every_frame=False, capture_on_movement=False,
                       primitive_render_mode=ue.SceneCapturePrimitiveRenderMode.PRM_USE_SHOW_ONLY_LIST).items():
    capture.set_editor_property(key, value)
capture.show_only_actor_components(actor)
capture.set_editor_property("show_flag_settings", [ue.EngineShowFlagsSetting(show_flag_name=k, enabled=False)
    for k in ["Atmosphere", "Fog", "AntiAliasing", "PostProcessing", "DynamicShadows", "SkyLighting"]])

# Each hero has the same world-space extent. Check the full canvas and a
# scaled, trimmed sprite against independent RGB buffers from Pixelbolt.
cases = []
for name, scale in [("walker", 1), ("packed", 2)]:
    sheet = ue.load_asset((root/(name+".path")).read_text())
    sprite = pb.sprites_by_frame(sheet)["walk-down-a"]
    target = ue.RenderingLibrary.create_render_target2d(world, 32*scale, 36*scale,
        ue.TextureRenderTargetFormat.RTF_RGBA8, ue.LinearColor(0,0,0,1))
    cases.append((name, sprite, target))


def compare():
    for name, sprite, target in cases:
        renderer.set_sprite(sprite)
        capture.set_editor_property("texture_target", target)
        capture.capture_scene()
        pixels = ue.RenderingLibrary.read_render_target(world, target)
        rgb = bytes(c for v in pixels for c in (v.r, v.g, v.b))
        if rgb != (root/(name+".rgb")).read_bytes():
            return False
    return True


# A newly compiled shader can show a temporary default material. Keep
# checking actual pixels until both assets render correctly.
ticks = 0
def tick(delta):
    global ticks
    ticks += 1
    if ticks % 40:
        return
    complete = False
    try:
        if not compare():
            if ticks < 2400:
                return
            raise RuntimeError("Unlit RGB differs from native pixels")
        (root/"render.json").write_text('{"unlitRGB":5760}')
        complete = True
    except Exception:
        complete = True
        raise
    finally:
        if complete:
            ue.unregister_slate_post_tick_callback(callback)
            capture.set_editor_property("texture_target", None)
            for _, _, rt in cases:
                ue.RenderingLibrary.release_render_target2d(rt)
            cases.clear()
            editor.destroy_actor(camera)
            editor.destroy_actor(actor)
            ue.EditorPythonScripting.set_keep_python_script_alive(False)


ue.EditorPythonScripting.set_keep_python_script_alive(True)
callback = ue.register_slate_post_tick_callback(tick)
