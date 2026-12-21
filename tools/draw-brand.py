"""Draws the pack's icon and name from one set of pixels, into every place that shows them.

The icon is a grass block whose sides are the night sky, seen as the game shows a block in an inventory. The name is
pixel letters, cream with a grass top, whose depth below is the same sky. Both are pixel grids below: one character per
pixel, its color in PALETTE. Change a pixel here, run this tool, and every picture follows:

  app/build/icon.png, icon-mac.png           the app's installers (Windows and Linux; a Mac's dark tile)
  app/src/renderer/shell/brand/*.svg         the app's sidebar
  server/dashboard/web/icon.svg              the dashboard's tab icon
  mods/cosmiocraft/.../textures/menu/        the game's main menu, pause menu and loading screen
  mods/cosmiocraft/.../icons/                the game window's icon, and the server list's for a server without its own

  python tools/draw-brand.py           draw them all
  python tools/draw-brand.py --check   only say whether the files match these pixels
  python tools/draw-brand.py --social <file.png>   a 1280 x 640 picture for the GitHub repository's social preview

Needs Pillow.
"""
import argparse
import io
import os
import sys

from PIL import Image, ImageDraw

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

PALETTE = {
    # grass, darkest to lightest
    'a': '#1f7a49', 'b': '#2a9a5c', 'c': '#3fcb7e', 'd': '#56d690', 'e': '#6fe0a0',
    # night sky, darkest to lightest
    '1': '#0d1730', '2': '#122042', '3': '#182b55', '4': '#1f3768', '5': '#28447c',
    # a star, a warm star and its glow
    '*': '#eef2ff', 'o': '#ffc15e', 'w': '#8c6a34',
    # the letters' cream
    'x': '#f1ece1', 'y': '#e6dfd0',
}

# The block's three faces, 16 by 16, as the game's textures are: the top, the left side, the right side. Each side
# starts with the grass hanging over its top edge.
TOP = [
    'cbcaccacacabcdbb', 'cecceadbbbcdbccc', 'caabcccccbddbccd', 'dbebcdbcacdcdcdc',
    'ccdeccadcedbccac', 'bbadbbcdbccdddbc', 'cdebbbbccbacccec', 'cccaddddccbcaabb',
    'caabbcadcbbccbde', 'ccbbcbdbaecbcace', 'ddbcbdcdcbdedddd', 'bccaabbdeceeecbb',
    'bbcddccdbcdddcbd', 'cdeccedbbbddbdec', 'ccbaeccecddbbbbc', 'bcbdcccdcdcccacb',
]
LEFT = [
    'dcccdcacacbbdacb', 'caacaaadaabaacac', 'a5ca55aba5ad5a5a', '45a5455b554a5555',
    '4434444a45444444', '3434544344554533', '43344344444*4555', '33232332w2232432',
    '3232343wow243233', '233*3433w4333232', '1133232221223232', '2222222121122211',
    '2323221222221*22', '211111*111111121', '1211111121111111', '2212111112112121',
]
RIGHT = [
    'bdbabcdbbbccbbcd', 'acabbaaabcaadcba', '5a5ca55aca45aba5', '555a4545a5555b54',
    '4444434344444a44', '4343444343444344', '5344434334444*54', '3332*44322334333',
    '2433333333333334', '3233234343333334', '2212231222232122', '2322221223*23321',
    '2222222121223211', '12*1111112111211', '1121111211111221', '1112112111111212',
]
# How the game lights a block's faces: the top in full, one side a little darker, the other darker still.
LIGHT = {'top': 1.0, 'left': 0.86, 'right': 0.64}

# The name, 106 by 15 pixels: the letters, then their depth three pixels down. '.' is clear.
WORDMARK = [
    '..cdedd.......................................cec..............cadcc.........................abddb........',
    '.aaaaaaa......................................daa.............aayaaaa.......................cxaaaa...cdc..',
    'axx333yxa.....................................333............cxx333xya......................axx333...aaa..',
    'xxx222333...acbdea....aaaaaaa..eeaddadaaad....caa...acaeae...ayx222333..dabdab....daaabc...axxydab..exxxda',
    'xxx111222..axaaaaxe..dxxyxyxx..aayaayaxxxac...axx..exdxaxad..xxx111222..axaaxaa..aaxxxabd..xxyyaxa..byxxdx',
    'xxx...111..yxx33xxa..dyy33333..xxx33xxy33xaa..yxx..axa33xxa..yxx...111..xxx3333..33333yaa..3yxx333..3xxy33',
    'xxy........xxx22xxx..axxaded2..xxy22xxx22xyx..yxx..xxx22xxx..yxx........xxx2222..2aaacxxx..2xxy222..2xxx22',
    'xxx........xxx11xxx..3xxxaaac..xyx11xxx11xyy..xxx..xyx11xxx..xxx........xxy1111..exxyaxxx..1xxx111..1yxy11',
    'xyx........yxx..xxx..23333xxa..xxx..xxy..yxy..xxx..xxx..xxx..xxx........xxx......axx33xxx...xxx......xxx..',
    'xxx...dba..xxy..xxx..12222xxy..xxx..xxy..xxx..xxx..yxx..xxx..xxx...bda..yyx......xxx22xxx...xxx......xxx..',
    '3xxcaaaa3..xxxdaxxx..daaecxxx..xxx..xxx..xyx..xxy..xxxdaxxy..3yybaada3..xxx......xxxabxxx...xxx......xxxee',
    '23ycxyx32..3xxaxxx3..axyaexx3..xxx..xxy..yxy..xxx..3xxayxx3..23xaxxa32..xxx......3yxxaxxx...xyx......3xxaa',
    '123333321..23333332..33333332..333..333..333..333..23333332..123333321..333......23333333...333......23333',
    '.1222221...12222221..22222221..222..222..222..222..12222221...1222221...222......12222222...222......12222',
    '..11111.....111111...1111111...111..111..111..111...111111.....11111....111.......1111111...111.......1111',
]

TILE = '#171614'  # the app's dark ground, the tile a Mac icon stands on
SOCIAL_GROUND = '#101828'


def rgb(hexcolor, light=1.0):
    h = hexcolor.lstrip('#')
    return tuple(max(0, min(255, round(int(h[i:i + 2], 16) * light))) for i in (0, 2, 4))


def hexof(c):
    return '#%02x%02x%02x' % c


# ---------------------------------------------------------------- the block's geometry
def block_faces(size):
    """The three faces in a square of `size`: (name, origin, u edge, v edge, texture)."""
    a = size * 0.45            # half the block's width
    th = a * 0.56              # half the top face's height
    h = a * 1.12               # a side's height
    cx = size / 2
    y0 = (size - (2 * th + h)) / 2
    back, right, front, left = (cx, y0), (cx + a, y0 + th), (cx, y0 + 2 * th), (cx - a, y0 + th)

    def edge(p, q):
        return (q[0] - p[0], q[1] - p[1])

    return [
        ('top', back, edge(back, right), edge(back, left), TOP),
        ('left', left, edge(left, front), (0, h), LEFT),
        ('right', front, edge(front, right), (0, h), RIGHT),
    ]


def quad(origin, ue, ve, u0, v0, u1, v1):
    return [(origin[0] + ue[0] * u / 16 + ve[0] * v / 16, origin[1] + ue[1] * u / 16 + ve[1] * v / 16)
            for (u, v) in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]


def face_ground(texture):
    """A face's most common color: drawn under its pixels, so no gap shows between two of them."""
    counts = {}
    for row in texture:
        for ch in row:
            counts[ch] = counts.get(ch, 0) + 1
    return max(sorted(counts), key=counts.get)


def block_png(size):
    ss = 4
    s = size * ss
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for name, origin, ue, ve, tex in block_faces(s):
        light = LIGHT[name]
        d.polygon(quad(origin, ue, ve, 0, 0, 16, 16), fill=rgb(PALETTE[face_ground(tex)], light))
        for v, row in enumerate(tex):
            for u, ch in enumerate(row):
                d.polygon(quad(origin, ue, ve, u, v, u + 1, v + 1), fill=rgb(PALETTE[ch], light))
    return img.resize((size, size), Image.LANCZOS)


def num(x):
    return ('%.2f' % x).rstrip('0').rstrip('.')


def block_svg():
    size = 100
    parts = []
    for name, origin, ue, ve, tex in block_faces(size):
        light = LIGHT[name]
        ground = quad(origin, ue, ve, 0, 0, 16, 16)
        parts.append('<path fill="%s" d="M%sz"/>' % (hexof(rgb(PALETTE[face_ground(tex)], light)),
                                                     'L'.join('%s %s' % (num(x), num(y)) for x, y in ground)))
        by_color = {}
        for v, row in enumerate(tex):
            u = 0
            while u < 16:  # a run of one color along the row is one shape
                ch = row[u]
                n = 1
                while u + n < 16 and row[u + n] == ch:
                    n += 1
                pts = quad(origin, ue, ve, u, v, u + n, v + 1)
                by_color.setdefault(ch, []).append('M' + 'L'.join('%s %s' % (num(x), num(y)) for x, y in pts) + 'z')
                u += n
        for ch in sorted(by_color):
            parts.append('<path fill="%s" d="%s"/>' % (hexof(rgb(PALETTE[ch], light)), ''.join(by_color[ch])))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
            '<title>CosmioCraft</title>' + ''.join(parts) + '</svg>\n')


# ---------------------------------------------------------------- the name
def wordmark_size():
    return len(WORDMARK[0]), len(WORDMARK)


def wordmark_png(scale):
    w, h = wordmark_size()
    img = Image.new('RGBA', (w * scale, h * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for y, row in enumerate(WORDMARK):
        for x, ch in enumerate(row):
            if ch != '.':
                d.rectangle([x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1], fill=rgb(PALETTE[ch]))
    return img


def wordmark_svg():
    w, h = wordmark_size()
    by_color = {}
    for y, row in enumerate(WORDMARK):
        x = 0
        while x < w:
            ch = row[x]
            n = 1
            while x + n < w and row[x + n] == ch:
                n += 1
            if ch != '.':
                by_color.setdefault(ch, []).append('M%d %dh%dv1h-%dz' % (x, y, n, n))
            x += n
    paths = ''.join('<path fill="%s" d="%s"/>' % (hexof(rgb(PALETTE[ch])), ''.join(by_color[ch]))
                    for ch in sorted(by_color))
    # crisp edges: at sizes between whole multiples each pixel snaps to the screen's, rather than blurring
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" shape-rendering="crispEdges">'
            '<title>CosmioCraft</title>%s</svg>\n' % (w, h, paths))


# ---------------------------------------------------------------- the pictures
def brand_png(height, scale, gap):
    """The block and the name side by side, `height` pixels tall, the name drawn `scale` pixels to its pixel."""
    block = block_png(height)
    word = wordmark_png(scale)
    img = Image.new('RGBA', (height + gap + word.width, height), (0, 0, 0, 0))
    img.alpha_composite(block, (0, 0))
    img.alpha_composite(word, (height + gap, (height - word.height) // 2))
    return img


def mac_icon():
    s = 1024 * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(img).rounded_rectangle([400, 400, 400 + 824 * 4 - 1, 400 + 824 * 4 - 1], radius=185 * 4,
                                          fill=rgb(TILE))
    img = img.resize((1024, 1024), Image.LANCZOS)
    block = block_png(600)
    img.alpha_composite(block, (212, 212))
    return img


def social():
    img = Image.new('RGBA', (1280, 640), rgb(SOCIAL_GROUND) + (255,))
    brand = brand_png(160, 9, 40)
    img.alpha_composite(brand, ((1280 - brand.width) // 2, (640 - brand.height) // 2))
    return img


MENU = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/textures/menu/'
ICONS = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/icons/'
BLUR = '{\n  "texture": {\n    "blur": true\n  }\n}\n'


def outputs():
    """Every file this tool writes: path from the repository's root, and its bytes or picture."""
    block = block_svg()
    return [
        ('app/build/icon.png', block_png(1024)),
        ('app/build/icon-mac.png', mac_icon()),
        ('app/src/renderer/shell/brand/block.svg', block),
        ('app/src/renderer/shell/brand/wordmark.svg', wordmark_svg()),
        ('server/dashboard/web/icon.svg', block),
        # drawn 160 by 22 units in the main menu's band; twice the pixels it needs at most windows, smoothed down
        (MENU + 'brand.png', brand_png(176, 10, 40)),
        (MENU + 'brand.png.mcmeta', BLUR),
        # drawn 256 by 36 units on the loading screen
        (MENU + 'brand_large.png', brand_png(288, 16, 64)),
        # drawn 22 by 22 units in the pause menu's band
        (MENU + 'cube.png', block_png(176)),
        (MENU + 'cube.png.mcmeta', BLUR),
        # the game window's icon in the sizes the game gives Windows and Linux, and a Mac's dock tile
        *[(ICONS + f'icon_{n}x{n}.png', block_png(n)) for n in (16, 32, 48, 128, 256)],
        (ICONS + 'icon_mac.png', mac_icon().resize((512, 512), Image.LANCZOS)),
        # the server list's icon, which the game requires to be 64 by 64
        (ICONS + 'server_icon.png', block_png(64)),
    ]


def same_picture(path, img):
    try:
        old = Image.open(path).convert('RGBA')
    except OSError:
        return False
    if old.size != img.size:
        return False
    a, b = old.tobytes(), img.convert('RGBA').tobytes()
    return all(abs(x - y) <= 2 for x, y in zip(a, b))


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--check', action='store_true', help='only say whether the files match')
    parser.add_argument('--social', metavar='FILE', help='write the GitHub social preview picture to FILE')
    args = parser.parse_args()
    if args.social:
        social().save(args.social)
        print(args.social)
        return 0
    stale = []
    for rel, item in outputs():
        path = os.path.join(ROOT, rel)
        if isinstance(item, str):
            try:
                with open(path, encoding='utf-8', newline='') as f:
                    same = f.read() == item
            except OSError:
                same = False
        else:
            same = same_picture(path, item)
        if same:
            continue
        stale.append(rel)
        if not args.check:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if isinstance(item, str):
                with open(path, 'w', encoding='utf-8', newline='\n') as f:
                    f.write(item)
            else:
                buf = io.BytesIO()
                item.save(buf, 'PNG', optimize=True)
                with open(path, 'wb') as f:
                    f.write(buf.getvalue())
    if args.check:
        for rel in stale:
            print('out of date: ' + rel)
        print('brand pictures are up to date' if not stale else '%d brand pictures out of date' % len(stale))
        return 1 if stale else 0
    for rel in stale:
        print('wrote ' + rel)
    if not stale:
        print('brand pictures are up to date')
    return 0


if __name__ == '__main__':
    sys.exit(main())
