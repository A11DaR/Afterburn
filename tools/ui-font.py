"""Subset Cozette v1.30.0 Regular and Bold WOFF fonts for the game."""
import argparse
from pathlib import Path

from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ART = Path(__file__).resolve().parents[1] / "dist" / "art"
# Latin, Cyrillic, Greek (angle of attack), punctuation, and instrument symbols.
CODEPOINTS = subset.parse_unicodes("U+0020-024F,U+0300-052F,U+1E00-1EFF,U+2000-22FF,U+25A0-25FF")


def open_zero(font):
    # A square zero stays distinct from the rounded O and the two counters of 8.
    glyphs = font["glyf"]
    name = font.getBestCmap()[ord("0")]
    zero = glyphs[name]
    left, right, bottom, top = zero.xMin, zero.xMax, zero.yMin, zero.yMax
    pixel = round(font["head"].unitsPerEm / 13)
    stroke = 2 * pixel if font["OS/2"].usWeightClass >= 600 else pixel
    pen = TTGlyphPen(None)
    for contour in (
        [(left, bottom), (left, top), (right, top), (right, bottom)],
        [(left + stroke, bottom + pixel), (right - stroke, bottom + pixel),
         (right - stroke, top - pixel), (left + stroke, top - pixel)],
    ):
        pen.moveTo(contour[0])
        for point in contour[1:]:
            pen.lineTo(point)
        pen.closePath()
    glyphs[name] = pen.glyph()


def build(source, destination):
    options = subset.Options()
    options.name_IDs = ["*"]
    options.drop_tables.append("FFTM")
    font = TTFont(source, recalcTimestamp=False)
    open_zero(font)
    glyphs = subset.Subsetter(options=options)
    glyphs.populate(unicodes=CODEPOINTS)
    glyphs.subset(font)
    font.flavor = "woff"
    font.save(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("regular", type=Path, help="CozetteVector.woff")
    parser.add_argument("bold", type=Path, help="CozetteVectorBold.woff")
    args = parser.parse_args()
    build(args.regular, ART / "afterburn-text.woff")
    build(args.bold, ART / "afterburn-text-bold.woff")
