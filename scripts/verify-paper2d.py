"""Editor half of verify-paper2d.mjs. Run only in its generated project."""
from pathlib import Path
import os
import json
import sys
import unreal as ue

root = Path(__file__).resolve().parent
assert Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir())).resolve() == root
sys.path.insert(0, str(root))
import pixelbolt_paper2d as pb

phase = os.environ["PIXELBOLT_TEST"]
if phase == "write":
    # Interrupt creation after the first sprite. Refuse a retry and a plan
    # for that destination. A separate destination must still work.
    make = pb.configure
    def interrupt(*args):
        make(*args)
        raise OSError("simulated interruption")
    pb.configure = interrupt
    failed = ["pb", str(root/"odd.atlas.json"), "/Game/Incomplete"]
    try:
        pb.main(failed)
        raise AssertionError("Expected injected failure")
    except OSError as error:
        assert "simulated interruption" in str(error)
    finally:
        pb.configure = make
    for attempt in [failed, failed+["--plan"]]:
        try:
            pb.main(attempt)
            raise AssertionError("Missing interruption guard")
        except RuntimeError as error:
            assert "already exists" in str(error) or "Incomplete import" in str(error)
stats = dict(stage=phase, version=ue.SystemLibrary.get_engine_version(), frames=0, sockets=0, books=0, samples=0)
get = pb.get
for label, ppu in [("walker", 1), ("packed", 2), ("spirit", 1), ("odd", 0.5), ("small", 0.5)]:
    name = "walker" if label == "small" else label
    path = root / (name+".atlas.json")
    atlas = pb.load(path)
    folder = "/Game/Clips/"+label
    args = ["pb", str(path), folder, "--sockets", "--ppu", str(ppu)]
    if phase == "write":
        assert pb.main(args+["--plan"])["action"] == "create"
        sheet = pb.main(args)
        (root/(label+".path")).write_text(sheet.get_path_name())
    else:
        sheet = ue.load_asset((root/(label+".path")).read_text())
        try:
            pb.main(args)
            raise AssertionError("Replaced an occupied folder")
        except RuntimeError as error:
            assert "already exists" in str(error)
    report = pb.main(args+["--plan"])
    assert report == pb.main(args+["--plan"]) and not report["changed"]
    assert all(v["action"] == "keep" for v in report["fields"].values())
    sprites = pb.sprites_by_frame(sheet)
    assert sorted(sprites) == sorted(atlas["frames"])
    for key, sprite in sprites.items():
        assert get(sprite, "pixels_per_unreal_unit") == ppu
        slots = get(sprite, "additional_source_textures")
        assert len(slots) == (2 if name=="odd" else 1)
        for i, texture in enumerate(slots):
            assert get(texture, "srgb") == (i == 1)
            assert get(texture, "filter") == ue.TextureFilter.TF_NEAREST
            assert get(texture, "mip_gen_settings") == ue.TextureMipGenSettings.TMGS_NO_MIPMAPS
        assert len(get(sprite, "sockets")) == len(atlas["frames"][key].get("points",{}))
        stats["frames"] += 1
        stats["sockets"] += len(get(sprite, "sockets"))
    for clip, entry in atlas["animations"].items():
        book = ue.load_asset(folder+"/Flipbooks/"+pb.asset_name(name+"_"+clip))
        component = ue.PaperFlipbookComponent()
        component.set_flipbook(book)
        component.set_looping(entry["loop"])
        component.stop()
        time = 0
        for key in entry["frames"]:
            frame = atlas["frames"][key]
            hold = frame["duration"]
            for offset in (0.1, hold/2, hold-0.1):
                at = (time + offset)/1000
                component.set_playback_position(at, False)
                assert book.get_sprite_at_time(at, False) == sprites[key], (name, clip, at)
                for point, xy in frame.get("points",{}).items():
                    v = component.get_socket_transform(point,ue.RelativeTransformSpace.RTS_COMPONENT).translation
                    anchor = frame["anchorPx"]
                    assert abs(v.x*ppu-xy["x"]+anchor["x"]) < 0.001 and abs(v.y) < 0.001
                    assert abs(v.z*ppu+xy["y"]-anchor["y"]) < 0.001
                    stats["samples"] += 1
            time += hold
        component.set_playback_position(time/1000, False)
        assert abs(book.get_total_duration()*1000-time) < 0.01
        stats["books"] += 1
    if label == "odd":
        assert [stats[k] for k in ("frames","books","sockets","samples")] == [78,16,142,444]
    if phase == "reopen" and label == "small":
        obj = sprites["walk-down-a"]
        points = list(get(obj,"sockets"))
        t = get(points[0],"local_transform")
        t.translation = ue.Vector(53,0,42)
        points[0].set_editor_property("local_transform",t)
        obj.set_editor_property("sockets",points)
        review = pb.main(args+["--plan"])
        assert [e["action"] for e in review["fields"].values() if e["action"] != "keep"] == ["preserve"]
        assert get(get(obj,"sockets")[0],"local_transform").translation.x == 53
        # Leave no editor-only adjustment dirty when the test exits.
        t.translation = ue.Vector(*pb.socket_plan(atlas)["walk-down-a"][0][1])
        points[0].set_editor_property("local_transform",t)
        obj.set_editor_property("sockets",points)
        del points, t, obj
    component.set_flipbook(None)
    del component, sheet, sprites, book, sprite
(root/(phase+".json")).write_text(json.dumps(stats))
