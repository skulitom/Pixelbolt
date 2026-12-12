"""Optional Unreal editor wrapper for the Pixelbolt guide importer.
Use a new folder per atlas. Attachments use the complete canvas, even with trim.
"""
import json
import os
import re
import sys
from pathlib import Path

import unreal
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pixelbolt_paper2d as importer


def socket_plan(atlas):
    plan = {}
    for key, frame in atlas['frames'].items():
        sockets = {}
        for name, point in frame.get('points', {}).items():
            pivot = frame.get('anchorPx')
            if pivot is None or frame.get('rotated'):
                raise ValueError('Points need an anchor and an unrotated frame at ' + key)
            if name.lower() == 'none' or name.lower() in sockets:
                raise ValueError('Empty or colliding socket name at ' + key)
            offset = (point['x'] - pivot['x'], 0, pivot['y'] - point['y'])
            sockets[name.lower()] = (name, offset)
        plan[key] = list(sockets.values())
    return plan


def main(argv):
    if len(argv) != 3 or not re.fullmatch(r'/Game/(?:[A-Za-z0-9_]+/)*[A-Za-z0-9_]+', argv[2]):
        raise ValueError('Supply the atlas JSON path and a new /Game/Folder')
    folder = argv[2]
    assets = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    if assets.does_directory_exist(folder) or assets.list_assets(folder, recursive=True, include_folder=False):
        raise RuntimeError('Choose a new folder. Destination already exists.')
    with open(os.path.abspath(argv[1]), encoding='utf-8') as file:
        plan = socket_plan(json.load(file))
    sheet = importer.main(argv)
    sprites = importer.sprites_by_frame(sheet)
    if set(sprites) != set(plan) or any(s.get_editor_property('sockets') for s in sprites.values()):
        raise RuntimeError('Unexpected sprite mapping or occupied sockets. Check the new folder.')
    for key, sprite in sprites.items():
        sockets = []
        for name, offset in plan[key]:
            socket = unreal.PaperSpriteSocket()
            socket.set_editor_property('socket_name', name)
            local = unreal.Transform()
            local.translation = unreal.Vector(*offset)
            socket.set_editor_property('local_transform', local)
            sockets.append(socket)
        if sockets:
            sprite.set_editor_property('sockets', sockets)
    if not assets.save_directory(folder, only_if_is_dirty=True, recursive=True):
        raise RuntimeError('Check the new folder. Some assets could not be saved.')
    return sheet


if __name__ == '__main__':
    main(sys.argv)
