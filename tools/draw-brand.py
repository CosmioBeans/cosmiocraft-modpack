"""Draws the pack's icon and name from one set of pixels, into every place that shows them.

The icon is a grass block whose sides are the night sky, seen as the game shows a block in an inventory. The name is
pixel letters, cream with a grass top, whose depth below is the same sky. Both are pixel grids below: one character per
pixel, its color in PALETTE. Change a pixel here, run this tool, and every picture follows:

  app/build/icon.png, icon-mac.png           the app's installers (Windows and Linux; a Mac's dark tile)
  app/build/tray.png, tray@2x.png            the app's icon in the system's tray
  app/src/renderer/shell/brand/*.svg         the app's sidebar
  server/dashboard/web/icon.svg              the dashboard's tab icon
  mods/cosmiocraft/.../textures/menu/        the name alone, for the game's main menu, pause menu and loading screen
  mods/cosmiocraft/.../icons/                the game window's icon, and the server list's for a server without its own
  mods/cosmiocraft/.../textures/gui/quest_book/   the quest book's night: its sky, its panels and their frame
  mods/cosmiocraft/.../textures/gui/container/    the grindstone's window, in the game's grays, and its parts
  mods/cosmiocraft/.../textures/gui/sprites/      the star on an item that is new in the inventory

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


def name_png(height, scale, unit=8):
    """The name alone, drawn `scale` pixels to its pixel in the middle of a picture `height` pixels tall. The width
    is a whole number of `unit` pixels: the menus draw the picture so many pixels to one of their units."""
    word = wordmark_png(scale)
    width = -(-word.width // unit) * unit
    img = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    img.alpha_composite(word, ((width - word.width) // 2, (height - word.height) // 2))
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
QUEST_BOOK = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/textures/gui/quest_book/'
GUIDE = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/textures/gui/guide/'
WINDOWS = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/textures/gui/container/'
WINDOW_PARTS = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/textures/gui/sprites/container/'
SPRITES = 'mods/cosmiocraft/src/main/resources/assets/cosmiocraft/textures/gui/sprites/'
BLUR = '{\n  "texture": {\n    "blur": true\n  }\n}\n'


def outputs():
    """Every file this tool writes: path from the repository's root, and its bytes or picture."""
    block = block_svg()
    return [
        ('app/build/icon.png', block_png(1024)),
        ('app/build/icon-mac.png', mac_icon()),
        # the app's icon in the system's tray, at the usual size and at twice it
        ('app/build/tray.png', block_png(16)),
        ('app/build/tray@2x.png', block_png(32)),
        ('app/src/renderer/shell/brand/block.svg', block),
        ('app/src/renderer/shell/brand/wordmark.svg', wordmark_svg()),
        ('server/dashboard/web/icon.svg', block),
        # The game's screens show the name without the block. Drawn 133 by 22 units in the main menu's band and at
        # the pause menu's top; twice the pixels it needs at most windows, smoothed down
        (MENU + 'brand.png', name_png(176, 10)),
        (MENU + 'brand.png.mcmeta', BLUR),
        # drawn 212 by 36 units on the loading screen
        (MENU + 'brand_large.png', name_png(288, 16)),
        # the game window's icon in the sizes the game gives Windows and Linux, and a Mac's dock tile
        *[(ICONS + f'icon_{n}x{n}.png', block_png(n)) for n in (16, 32, 48, 128, 256)],
        (ICONS + 'icon_mac.png', mac_icon().resize((512, 512), Image.LANCZOS)),
        # the server list's icon, which the game requires to be 64 by 64
        (ICONS + 'server_icon.png', block_png(64)),
        # the quest book's night, named in the mod's quest_book_theme.txt
        (QUEST_BOOK + 'sky.png', quest_sky()),
        (QUEST_BOOK + 'panel.png', quest_panel()),
        (QUEST_BOOK + 'frame.png', quest_frame()),
        # the ground of the Guide's window (GuideLook in the mod)
        (GUIDE + 'night.png', guide_night()),
        # the grindstone's window with the list of an item's enchantments (GrindstoneWindow in the mod)
        (WINDOWS + 'grindstone.png', grindstone_window()),
        *[(WINDOW_PARTS + f'grindstone/{name}.png', gray_picture(rows)) for name, rows in GRINDSTONE_PARTS.items()],
        # the star on an item picked up since the inventory was last looked at (NewItemMarks in the mod)
        (SPRITES + 'new_item.png', new_item()),
    ]


# ---------------------------------------------------------------- the quest book's night

# The colors of the mod's dark look (NightLook in mods/cosmiocraft), which paints the game's windows as it reads their
# pictures. The quest book is drawn by FTB Quests from a theme file, so its night is drawn here, by the same rule.
NIGHT = {
    'line': '#04070e', 'shade': '#0a1226', 'light': '#2a477f',
    'deep': '#0a1226', 'deep_light': '#0c1630', 'deep_dark': '#070c1a', 'deep_dim': '#1d3465', 'deep_star': '#8ea3cf',
    'sky': '#142347', 'sky_light': '#182b55', 'sky_dark': '#101d3c',
    'warm': '#d9a85a', 'grass': '#3fcb7e', 'grass_low': '#2a9a5c',
}


def night_noise(x, y, salt):
    """NightLook.noise: a number from 0 to 65535 that is the same for a place every time."""
    n = (x * 374761393 + y * 668265263 + salt * 0x7FFFFFFF) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return (n ^ (n >> 16)) & 0xFFFF


def night_field(size, base, light, dark, stars=0.0, dims=0.0, star=None, dim=None):
    """A square of the night that repeats without a seam: two more blues scattered in the base as NightLook scatters
    them in a window's panel, and stars where a share is given (one in four is warm)."""
    img = Image.new('RGBA', (size, size))
    for y in range(size):
        for x in range(size):
            n = night_noise(x, y, 0)
            if n < stars * 65536:
                color = NIGHT['warm'] if night_noise(x, y, 3) < 0.25 * 65536 else star
            elif n < dims * 65536:
                color = dim
            elif n < 0.13 * 65536:
                color = light
            elif n < 0.22 * 65536:
                color = dark
            else:
                color = base
            img.putpixel((x, y), rgb(color) + (255,))
    return img


def quest_sky():
    """The ground behind the quests, 256 by 256: the look's darkest blues with a few stars, so the quests and the
    lines between them are a chart of the sky. FTB Quests repeats it; a smaller square would show its stars in rows."""
    return night_field(256, NIGHT['deep'], NIGHT['deep_light'], NIGHT['deep_dark'], 0.0008, 0.004,
                       NIGHT['deep_star'], NIGHT['deep_dim'])


def guide_night():
    """The ground behind the Guide's text, 256 by 256: the sky behind the quests to the pixel, without its stars, which
    stay behind a page's picture."""
    return night_field(256, NIGHT['deep'], NIGHT['deep_light'], NIGHT['deep_dark'])


def quest_panel():
    """The ground of a panel with text on it (the chapter list, a quest's page): a window's sky without its stars,
    which would stand between the words as dots."""
    return night_field(128, NIGHT['sky'], NIGHT['sky_light'], NIGHT['sky_dark'])


def quest_frame():
    """A panel's frame, 16 by 16 with corners of 4, drawn around the panel in nine parts: the dark line of a window
    of the look, the grass on its top edge, the light on its left, the shade on its right and below. The parts
    between the corners are stretched, so each row and column has one color."""
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            edge = min(x, y, 15 - x, 15 - y)
            if edge == 0:
                color = NIGHT['line']
            elif edge > 2:
                continue
            elif y <= 2 and y <= x and y <= 15 - x:
                color = NIGHT['grass'] if y == 1 else NIGHT['grass_low']
            elif x <= 2 and x < y and y <= 15 - x:
                color = NIGHT['light']
            else:
                color = NIGHT['shade']
            img.putpixel((x, y), rgb(color) + (255,))
    # round corners, as a window has: the outermost pixel is clear and the line steps in
    for x, y in ((0, 0), (15, 0), (0, 15), (15, 15)):
        img.putpixel((x, y), (0, 0, 0, 0))
    for x, y in ((1, 1), (14, 1), (1, 14), (14, 14)):
        img.putpixel((x, y), rgb(NIGHT['line']) + (255,))
    return img


# ---------------------------------------------------------------- the grindstone's window

# Windows are drawn in the grays of the game's own, so the dark look repaints them as it does the game's, and they fit
# beside the game's with the look turned off: the outline, a slot's dark edge, a shadow, a slot, the panel, a light edge.
GRAYS = {'k': 0, 'e': 55, 's': 85, 'f': 139, 'p': 198, 'h': 225, 'w': 255}
TICK = '#3fcb7e'

GRINDSTONE_PARTS = {
    # The box beside an enchantment, and the same with its tick: chosen for the book.
    'box': [
        'eeeeeeeef', 'epppppppw', 'epppppppw', 'epppppppw', 'epppppppw', 'epppppppw', 'epppppppw', 'epppppppw',
        'fwwwwwwww',
    ],
    'box_ticked': [
        'eeeeeeeef', 'epppppppw', 'eppppp#pw', 'epppp##pw', 'e#pp##ppw', 'e##p#pppw', 'ep###pppw', 'epp#ppppw',
        'fwwwwwwww',
    ],
    # The row under the mouse, one color, stretched over the row.
    'row': ['hhhh'] * 4,
    # The handle beside a list longer than its panel.
    'scroller': ['wwwwwf'] + ['wppppe'] * 13 + ['feeeee'],
    # An open book's outline, in the slot that waits for one.
    'book': [
        '................', '................', '................', '..eeee...eeee...', '.e....e.e....e..', '.e.....e.....e..',
        '.e.ee..e..ee.e..', '.e.....e.....e..', '.e.ee..e..ee.e..', '.e.....e.....e..', '.e.....e.....e..',
        '.eeeee.e.eeeee..', '......eee.......', '................', '................', '................',
    ],
}


def gray_picture(rows):
    """A small picture from one character per pixel: a gray of GRAYS, '#' for the tick's green, '.' for clear."""
    img = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, pixel in enumerate(row):
            if pixel == '#':
                img.putpixel((x, y), rgb(TICK) + (255,))
            elif pixel != '.':
                img.putpixel((x, y), (GRAYS[pixel],) * 3 + (255,))
    return img


def grindstone_window():
    """The grindstone's window, 176 by 166 in the game's 256 by 256: the wheel on its two legs with the slots for the
    item and the book in it, the list's panel beside it, the slot for the result, and the player's own slots."""
    img = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    gray = {name: (value,) * 3 + (255,) for name, value in GRAYS.items()}

    def raised(x0, y0, x1, y1):
        # a plate with a dark line around it, a shadow inside its top and left and a light inside its bottom and right
        draw.rectangle((x0, y0, x1, y1), gray['p'], gray['e'])
        draw.line((x0 + 1, y1 - 1, x0 + 1, y0 + 1, x1 - 1, y0 + 1), gray['f'])
        draw.line((x0 + 2, y1 - 1, x1 - 1, y1 - 1, x1 - 1, y0 + 2), gray['w'])

    def sunk(x0, y0, x1, y1):
        # a slot, or a field as deep as one
        draw.rectangle((x0, y0, x1, y1), gray['f'])
        draw.line((x0, y1 - 1, x0, y0, x1 - 1, y0), gray['e'])
        draw.line((x0 + 1, y1, x1, y1, x1, y0 + 1), gray['w'])

    # the panel: its line, its light and dark edges, and the corners the game's windows have
    draw.rectangle((0, 0, 175, 165), gray['k'])
    draw.rectangle((1, 1, 174, 164), gray['p'])
    draw.rectangle((1, 1, 172, 2), gray['w'])
    draw.rectangle((1, 1, 2, 162), gray['w'])
    draw.rectangle((173, 3, 174, 164), gray['s'])
    draw.rectangle((3, 163, 174, 164), gray['s'])
    for x, y, name in ((3, 3, 'w'), (172, 162, 's'), (173, 2, 'p'), (2, 163, 'p'),
                       (1, 1, 'k'), (173, 1, 'k'), (174, 2, 'k'), (1, 163, 'k'), (2, 164, 'k'), (174, 164, 'k')):
        img.putpixel((x, y), gray[name])
    for x, y in ((0, 0), (1, 0), (0, 1), (173, 0), (174, 0), (175, 0), (174, 1), (175, 1), (175, 2),
                 (0, 163), (0, 164), (1, 164), (0, 165), (1, 165), (2, 165), (174, 165), (175, 164), (175, 165)):
        img.putpixel((x, y), (0, 0, 0, 0))

    raised(7, 28, 11, 71)
    raised(34, 28, 38, 71)
    raised(11, 17, 34, 65)
    for x, y in ((14, 21), (14, 44), (151, 35)):
        sunk(x, y, x + 17, y + 17)
    sunk(42, 17, 147, 71)
    for row in range(4):
        for column in range(9):
            x, y = 7 + column * 18, 83 + row * 18 + (4 if row == 3 else 0)
            sunk(x, y, x + 17, y + 17)
    return img


# ---------------------------------------------------------------- the star on a new item

# A warm star of the night sky with a dark rim, which keeps it clear of the item under it.
NEW_ITEM = ['...k...', '..k#k..', '.k#o#k.', 'k#ooo#k', '.k#o#k.', '..k#k..', '...k...']
NEW_ITEM_COLORS = {'k': '#1a1408', '#': '#ffc15e', 'o': '#fff1d2'}


def new_item():
    img = Image.new('RGBA', (len(NEW_ITEM[0]), len(NEW_ITEM)), (0, 0, 0, 0))
    for y, row in enumerate(NEW_ITEM):
        for x, pixel in enumerate(row):
            if pixel != '.':
                img.putpixel((x, y), rgb(NEW_ITEM_COLORS[pixel]) + (255,))
    return img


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
