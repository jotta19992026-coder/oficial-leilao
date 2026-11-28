"""Recompõe os banners 3 e 4 (Imóveis Dezembro e Propriedades Online) no mesmo
quadro dos banners 1 e 2 (Bradesco/IPVA): desktop 1140x380 e mobile 780x260 (3:1).

A arte original (2172x724, ~3,7:1) tem margens brancas em cima/embaixo. Aqui o
conteúdo é recortado (sem as margens), escalado para COBRIR o quadro 3:1 e
centralizado — sem faixas borradas e sem barras brancas. Como a arte é mais
larga que 3:1, sobra um corte lateral mínimo (centralizado).

Uso: python scripts/banners-3x1.py
"""
import os
from PIL import Image

IMG = os.path.join(os.path.dirname(__file__), '..', 'images')

# nome -> (arquivo origem, topo do conteúdo, base do conteúdo [exclusiva])
ARTS = {
    'banner-dec-realestate': ('banner-dec-realestate-orig.png', 67, 653),
    'banner-dec-online':     ('banner-dec-online-orig.png', 69, 647),
}

MW, MH = 2280, 760  # master 2x (3:1)


def cover(im, w, h):
    """Escala para cobrir (w,h) e recorta centralizado."""
    s = max(w / im.width, h / im.height)
    r = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = round((r.width - w) / 2)
    y = round((r.height - h) / 2)
    return r.crop((x, y, x + w, y + h))


def build(src_path, top, bottom):
    src = Image.open(src_path).convert('RGB')
    content = src.crop((0, top, src.width, bottom))
    return cover(content, MW, MH)


for name, (src_name, top, bottom) in ARTS.items():
    master = build(os.path.join(IMG, src_name), top, bottom)
    outs = {
        name + '.webp': (1140, 380),
        name + '-2x.webp': (2280, 760),
        name + '-mobile.webp': (780, 260),
        name + '-mobile-2x.webp': (1560, 520),
    }
    for out_name, size in outs.items():
        im = master if size == (MW, MH) else master.resize(size, Image.LANCZOS)
        im.save(os.path.join(IMG, out_name), quality=90, method=6)
        print('ok', out_name, im.size)
print('done')