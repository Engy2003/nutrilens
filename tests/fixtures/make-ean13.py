"""Generate a clean EAN-13 PNG fixture for the upload-mode scanner test."""

import sys
from PIL import Image, ImageDraw

L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"]
G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"]
R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"]
PARITY = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"]


def ean13_bits(code: str) -> str:
    if len(code) != 13 or not code.isdigit():
        raise SystemExit("need a 13 digit code")
    first = int(code[0])
    parity = PARITY[first]
    left = code[1:7]
    right = code[7:]
    bits = "101"
    for digit, p in zip(left, parity):
        bits += (L if p == "L" else G)[int(digit)]
    bits += "01010"
    for digit in right:
        bits += R[int(digit)]
    bits += "101"
    assert len(bits) == 95, len(bits)
    return bits


def render(code: str, out: str, module=6, bar_h=180, quiet=10) -> None:
    bits = ean13_bits(code)
    width = (len(bits) + quiet * 2) * module
    height = bar_h + 40
    img = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(img)
    for i, bit in enumerate(bits):
        if bit == "1":
            x0 = (quiet + i) * module
            draw.rectangle([x0, 10, x0 + module - 1, 10 + bar_h], fill="black")
    draw.text((quiet * module, bar_h + 18), code, fill="black")
    img.save(out, "PNG")


if __name__ == "__main__":
    render(sys.argv[1], sys.argv[2])
    print("wrote", sys.argv[2])
