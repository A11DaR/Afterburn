"""Build the UI font from Google Fonts' PixelifySans[wght].ttf using fontTools."""
import argparse
from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables.otTables import NO_VARIATION_INDEX


def build(source, destination):
    font = TTFont(source, recalcTimestamp=False)
    cmap = font.getBestCmap()
    variations = font["gvar"].variations
    # Pixelify Sans 1.000 omits these two Cyrillic codepoints.
    glyphs = {ord("О"): cmap[ord("O")], ord("П"): cmap[ord("Π")]}
    left = (".......", "..#....", ".#.....", "#######", ".#.....", "..#....", ".......")
    up = ("..#..", ".###.", "#.#.#", "..#..", "..#..", "..#..", "..#..")
    symbols = {
        "₸": ("#####", ".....", "#####", "..#..", "..#..", "..#..", "..#.."),
        "←": left,
        "→": tuple(row[::-1] for row in left),
        "↑": up,
        "↓": up[::-1],
        "↵": (".....#", ".....#", "..#..#", ".#...#", "######", ".#....", "..#..."),
        "≡": (".....", "#####", ".....", "#####", ".....", "#####", "....."),
    }
    order = list(font.getGlyphOrder())
    for character, rows in symbols.items():
        name = f"uni{ord(character):04X}"
        pen = TTGlyphPen(None)
        for row, pixels in enumerate(rows):
            for column, pixel in enumerate(pixels):
                if pixel == "#":
                    x, y = 60 + column * 92, (6 - row) * 92 - 12
                    pen.moveTo((x, y))
                    pen.lineTo((x, y + 92))
                    pen.lineTo((x + 92, y + 92))
                    pen.lineTo((x + 92, y))
                    pen.closePath()
        font["glyf"][name] = pen.glyph()
        font["hmtx"][name] = (120 + 92 * len(rows[0]), 60)
        variations[name] = []
        font["HVAR"].table.AdvWidthMap.mapping[name] = NO_VARIATION_INDEX
        glyphs[ord(character)] = name
        order.append(name)
    font.setGlyphOrder(order)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap.update(glyphs)
    names = {
        1: "Afterburn Pixel",
        3: "1.000;Afterburn;AfterburnPixel-Regular",
        4: "Afterburn Pixel Regular",
        6: "AfterburnPixel-Regular",
        25: "AfterburnPixel",
    }
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID]
    font["name"].removeNames(nameID=7)
    font.flavor = "woff"
    font.save(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    build(args.source, args.destination)
