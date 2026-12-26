"""Makes the title panorama's six faces from six screenshots of the pack's game.

    python scripts/make-panorama.py <folder of screenshots> [--name pano] [--fov 106] [--out <folder>] [--check]

The game draws the panorama as a cube around the camera: faces 0 to 3 look ahead, right, back and left, face 4 up
and face 5 down, each a quarter turn wide and high. Faces meet only when all six are one view from one spot, so the
shots are taken as mods/README.md says ("The Title Panorama"): a still scene, the view widening of flying and
sprinting off, the shader pack's vignette and lens flare off, and a field of view wider than a quarter turn. This
tool keeps the quarter turn in the middle of each shot, where what a shader pack does to a picture's rim does not
reach, darkens it for the menus, and writes panorama_0.png to panorama_5.png, 1,024 pixels square.

--check measures faces that exist (those in --out) and changes nothing. Either way the tool ends with 1 when two
faces do not meet: along each of the cube's twelve edges, the rows on both sides of it have to be as alike as two
neighbouring rows inside a face are, give or take what anti-aliasing leaves. The mod's tests hold the shipped faces
to the same measure (PanoramaTest.java).
"""

import math
import os
import sys

import numpy as np
from PIL import Image

SIZE = 1024
FACES = 6
HERE = os.path.dirname(os.path.abspath(__file__))
SHIPPED = os.path.join(os.path.dirname(HERE), "cosmiocraft", "src", "main", "resources", "assets", "minecraft", "textures", "gui",
                       "title", "background")

# The cube's twelve edges: a face and its border, the face it meets there and that face's border, and whether the
# second border runs the other way. Borders run left to right and top to bottom (CubeMap in the game).
EDGES = [
    (0, "right", 1, "left", False), (1, "right", 2, "left", False), (2, "right", 3, "left", False), (3, "right", 0, "left", False),
    (4, "bottom", 0, "top", False), (4, "right", 1, "top", True), (4, "top", 2, "top", True), (4, "left", 3, "top", False),
    (5, "top", 0, "bottom", False), (5, "right", 1, "bottom", False), (5, "bottom", 2, "bottom", True), (5, "left", 3, "bottom", True),
]
# How much more two rows across an edge may differ than two rows inside a face, and the least that counts
# (gray levels of 255): faces from one view measure 1 to 2, faces from shots that do not belong together 4 and up.
MOST = 3.0
LEAST = 0.75


def border(face, side, depth=0):
    if side == "left":
        return face[:, depth]
    if side == "right":
        return face[:, -1 - depth]
    if side == "top":
        return face[depth, :]
    return face[-1 - depth, :]


def measure(faces):
    """For each edge: the mean difference across it, the mean difference between neighbouring rows inside the two
    faces beside it, and the first over the second."""
    rows = []
    for a, side_a, b, side_b, reverse in EDGES:
        one, other = border(faces[a], side_a), border(faces[b], side_b)
        if reverse:
            other = other[::-1]
        across = float(np.abs(one - other).mean())
        inside = float(np.abs(border(faces[a], side_a) - border(faces[a], side_a, 1)).mean()
                       + np.abs(border(faces[b], side_b) - border(faces[b], side_b, 1)).mean()) / 2
        rows.append((a, side_a, b, side_b, across, inside, across / max(inside, LEAST)))
    return rows


def crop(shot, fov):
    """The quarter turn in the middle of a shot taken with that field of view (the game's is the vertical one)."""
    width, height = shot.size
    side = height / math.tan(math.radians(fov) / 2)
    if side > min(width, height) or fov <= 90:
        raise SystemExit("A shot of %d by %d with a field of view of %s does not hold a quarter turn with a rim." % (width, height, fov))
    box = ((width - side) / 2, (height - side) / 2, (width + side) / 2, (height + side) / 2)
    return shot.resize((SIZE, SIZE), Image.LANCZOS, box=box)


def darker(face):
    """The menus' tone: the picture stays behind the title and the buttons."""
    return face.point(lambda v: round(255 * (v / 255) ** 0.9 * 0.62))


def main():
    args = sys.argv[1:]
    options = {"name": "pano", "fov": "106", "out": SHIPPED}
    check = "--check" in args
    args = [a for a in args if a != "--check"]
    folder = None
    while args:
        a = args.pop(0)
        if a.startswith("--") and a[2:] in options and args:
            options[a[2:]] = args.pop(0)
        elif folder is None and not a.startswith("--"):
            folder = a
        else:
            raise SystemExit(__doc__)
    out = options["out"]
    if check:
        made = [Image.open(os.path.join(out, "panorama_%d.png" % i)).convert("RGB") for i in range(FACES)]
    else:
        if folder is None:
            raise SystemExit(__doc__)
        shots = [Image.open(os.path.join(folder, "%s%d.png" % (options["name"], i))).convert("RGB") for i in range(FACES)]
        made = [darker(crop(shot, float(options["fov"]))) for shot in shots]
    rows = measure([np.asarray(face).astype(float) for face in made])
    worst = max(row[6] for row in rows)
    for a, side_a, b, side_b, across, inside, ratio in rows:
        print("  face %d %-6s and face %d %-6s  across %5.2f  inside %5.2f  %4.1f times%s"
              % (a, side_a, b, side_b, across, inside, ratio, "" if ratio <= MOST else "  <- the faces do not meet here"))
    if worst > MOST:
        print("The faces do not meet: nothing written." if not check else "The faces do not meet.")
        return 1
    if not check:
        os.makedirs(out, exist_ok=True)
        for i, face in enumerate(made):
            face.save(os.path.join(out, "panorama_%d.png" % i), optimize=True)
        print("Wrote six faces to %s." % out)
    else:
        print("The six faces meet.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
