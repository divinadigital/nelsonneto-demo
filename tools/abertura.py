"""Recorta a logo em peças para a abertura animada (rodar só quando a logo mudar).

Gera assets/img/abertura.webp (todas as peças lado a lado) e assets/img/abertura.json (posição de cada peça).
Precisa de Pillow e numpy:  python tools/abertura.py
"""
import json, pathlib
from collections import deque
import numpy as np
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parent.parent
im = Image.open(RAIZ / 'assets/img/logo.png').convert('RGBA')
a = np.array(im); H, W = a.shape[:2]
alfa = a[..., 3] > 8
r, g = a[..., 0].astype(int), a[..., 1].astype(int)
verde = alfa & (g - r > 20)


def pecas(mask):
    lab = np.zeros(mask.shape, int); n = 0; out = []
    for y in range(H):
        for x in range(W):
            if mask[y, x] and not lab[y, x]:
                n += 1; q = deque([(y, x)]); lab[y, x] = n; pts = 0; x0 = x1 = x; y0 = y1 = y
                while q:
                    cy, cx = q.popleft(); pts += 1
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = n; q.append((ny, nx))
                if pts > 30:
                    out.append((n, x0, y0, x1 + 1, y1 + 1))
    return lab, out


# a borda suave (antialias) fica com a peça mais próxima: dilata os rótulos 2 vezes
def dilata(lab, mask):
    for _ in range(3):
        novo = lab.copy()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            s = np.roll(lab, (dy, dx), (0, 1))
            m = (novo == 0) & (s > 0) & mask
            novo[m] = s[m]
        lab = novo
    return lab


lista = []
for tipo, mask in (('verde', verde), ('branco', alfa & ~verde)):
    nucleo = mask & (a[..., 3] > 120)
    lab, out = pecas(nucleo)
    lab = dilata(lab, mask)
    for n, x0, y0, x1, y1 in out:
        x0, y0, x1, y1 = max(0, x0 - 2), max(0, y0 - 2), min(W, x1 + 2), min(H, y1 + 2)
        rec = a[y0:y1, x0:x1].copy()
        rec[..., 3] = np.where(lab[y0:y1, x0:x1] == n, rec[..., 3], 0)
        if tipo == 'branco':
            k = 'letra' if y0 > 280 else ('placa' if (x1 < 230 or x0 > 600) else 'n')
        else:
            k = 'verde'
        lista.append({'k': k, 'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0, 'img': rec})

ordem = {'placa': 0, 'n': 1, 'letra': 2, 'verde': 3}
lista.sort(key=lambda p: (ordem[p['k']], p['x']))
larg = sum(p['w'] + 4 for p in lista); alt = max(p['h'] for p in lista)
atlas = Image.new('RGBA', (larg, alt), (0, 0, 0, 0)); ax = 0
for p in lista:
    atlas.paste(Image.fromarray(p['img']), (ax, 0)); p['ax'] = ax; ax += p['w'] + 4; del p['img']
atlas.save(RAIZ / 'assets/img/abertura.webp', 'WEBP', lossless=True, quality=100, method=6)
dados = {'w': W, 'h': H, 'aw': larg, 'ah': alt, 'p': [[p['k'], p['x'], p['y'], p['w'], p['h'], p['ax']] for p in lista]}
(RAIZ / 'assets/img/abertura.json').write_text(json.dumps(dados, separators=(',', ':')), encoding='utf-8')
print(len(lista), 'peças', atlas.size, (RAIZ / 'assets/img/abertura.webp').stat().st_size, 'bytes')
