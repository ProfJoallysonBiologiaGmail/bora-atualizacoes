"""Gera publicado/predios/ (prédios em 3D) a partir de duas bases abertas:
contornos da Overture Maps e alturas do Google Open Buildings 2.5D (2023).

Uso: pip install pyarrow shapely rasterio numpy && python3 ferramentas/predios.py 2026-12-16.0 publicado/predios
Cobre de Campina Grande a João Pessoa, com Guarabira. Para ampliar, mude AREA (e a zona UTM, se passar de -36).
"""
import concurrent.futures as cf, gzip, json, math, os, re, shutil, sys, time, types, urllib.request
from collections import Counter, defaultdict
import numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, rasterio, shapely
from rasterio.warp import transform as reprojetar

AREA = (-35.98, -7.36, -34.78, -6.70)  # oeste, sul, leste, norte
Z, LADO, PASSO = 14, 8192, 4  # nível dos blocos, precisão interna, metros por ponto de altura
ALTURAS = "https://storage.googleapis.com/open-buildings-temporal-data/"
PADRAO = 3.5  # metros, quando a base de alturas não enxerga o prédio

aqui = os.path.dirname(os.path.abspath(__file__))
lug = types.ModuleType("lugares")
exec(open(os.path.join(aqui, "lugares.py")).read().rsplit("main(*sys.argv", 1)[0], lug.__dict__)


def bloco(lon, lat):
    n = 2 ** Z
    r = np.radians(lat)
    return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(r)) / math.pi) / 2 * n


def grau(x, y):
    n = 2 ** Z
    return x / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))


def contornos(versao, area):
    pref = f"release/{versao}/theme=buildings/type=building/"
    xml = urllib.request.urlopen(f"{lug.BASE}?list-type=2&prefix={pref}").read().decode()
    arquivos = [(k, int(n)) for k, n in re.findall(r"<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", xml)]
    o, s, l, n = area

    def ler(a):
        f = pq.ParquetFile(lug.Remoto(*a))
        m = f.metadata
        nomes = [m.schema.column(i).path for i in range(m.num_columns)]
        c = {k: nomes.index("bbox." + k) for k in ("xmin", "xmax", "ymin", "ymax")}
        partes = []
        for g in range(m.num_row_groups):
            e = {k: m.row_group(g).column(i).statistics for k, i in c.items()}
            if e["xmin"].min <= l and e["xmax"].max >= o and e["ymin"].min <= n and e["ymax"].max >= s:
                t = f.read_row_group(g, columns=["geometry", "bbox", "sources"])
                b = t["bbox"].combine_chunks()
                x, y = b.field("xmin"), b.field("ymin")
                t = t.filter(pc.and_(pc.and_(pc.greater(x, o), pc.less(x, l)), pc.and_(pc.greater(y, s), pc.less(y, n))))
                fonte = pc.struct_field(pc.list_element(t["sources"], 0), "dataset")
                partes.append(pa.table({"g": t["geometry"], "f": fonte}))
        return partes
    with cf.ThreadPoolExecutor(12) as ex:
        t = pa.concat_tables([p for r in ex.map(ler, arquivos) for p in r])
    return shapely.from_wkb(t["g"].to_numpy(zero_copy_only=False)), Counter(t["f"].to_pylist())


def alturas(x, y):
    """Altura em cada ponto (UTM 25 sul); nan onde não há dado."""
    m = json.load(urllib.request.urlopen(ALTURAS + "v1/manifests/07_EPSG_32725_2023_06_30.json"))
    r = np.full(len(x), np.nan, "float32")

    def ler(s):
        a, d = s["affineTransform"], s["dimensions"]
        x0, y1, e = a["translateX"], a["translateY"], a["scaleX"]
        larg, alt = d["width"] * e, d["height"] * e
        i = np.flatnonzero((x >= x0) & (x < x0 + larg) & (y <= y1) & (y > y1 - alt))
        if not len(i):
            return
        url = "/vsicurl/" + ALTURAS + (m["uriPrefix"] + s["uris"][0]).split("/", 3)[3]
        for t in range(4):
            try:
                with rasterio.open(url) as f:
                    q = f.read(2, out_shape=(int(alt / PASSO), int(larg / PASSO)))
                break
            except rasterio.errors.RasterioError:
                if t == 3:
                    raise
                time.sleep(2 + t)
        v = q[np.minimum(((y1 - y[i]) / PASSO).astype(int), q.shape[0] - 1), np.minimum(((x[i] - x0) / PASSO).astype(int), q.shape[1] - 1)]
        return i[v >= 0], v[v >= 0]
    with cf.ThreadPoolExecutor(8) as ex:
        for p in ex.map(ler, m["tilesets"][0]["sources"]):
            if p:
                r[p[0]] = p[1]
    return r


def varint(n):
    b = bytearray()
    while n > 127:
        b.append(n & 127 | 128)
        n >>= 7
    b.append(n)
    return bytes(b)


def campo(n, dados):
    return varint(n << 3 | 2) + varint(len(dados)) + dados


def zz(n):
    return n * 2 if n >= 0 else -n * 2 - 1


def mvt(predios):
    """Bloco vetorial (Mapbox Vector Tile) com uma camada "predio": altura h em metros e tom t de 0 a 3."""
    chaves = campo(3, b"h") + campo(3, b"t")
    valores, indice = b"", {}

    def valor(v):
        nonlocal valores
        if v not in indice:
            indice[v] = len(indice)
            valores += campo(4, varint(5 << 3) + varint(v))
        return indice[v]
    feicoes = []
    for aneis, h, t in predios:
        g, cx, cy = [], 0, 0
        for a in aneis:
            g += [9, zz(a[0][0] - cx), zz(a[0][1] - cy), (len(a) - 1) << 3 | 2]
            cx, cy = a[0]
            for x, y in a[1:]:
                g += [zz(x - cx), zz(y - cy)]
                cx, cy = x, y
            g.append(15)
        tags = varint(0) + varint(valor(h)) + varint(1) + varint(valor(t))
        feicoes.append(campo(2, campo(2, tags) + varint(3 << 3) + varint(3) + campo(4, b"".join(map(varint, g)))))
    return campo(3, varint(15 << 3) + varint(2) + campo(1, b"predio") + b"".join(feicoes) + chaves + valores + varint(5 << 3) + varint(LADO))


def main(versao, saida):
    o, s, l, n = AREA
    x0, y0 = (int(v) for v in bloco(o, n))
    x1, y1 = (int(v) for v in bloco(l, s))
    oeste, norte = grau(x0, y0)
    leste, sul = grau(x1 + 1, y1 + 1)
    geo, fontes = contornos(versao, (oeste, sul, leste, norte))
    print(len(geo), "contornos", dict(fontes), flush=True)
    geo = shapely.get_parts(geo)
    geo = shapely.simplify(geo[shapely.get_type_id(geo) == 3], 3e-6)
    c = shapely.centroid(geo)
    cx, cy = shapely.get_x(c), shapely.get_y(c)
    # Pontos de medida: o centro e o meio do caminho até cada canto.
    ext = shapely.get_exterior_ring(geo)
    p, dono = shapely.get_coordinates(ext, return_index=True)
    px = np.concatenate([cx, (p[:, 0] + cx[dono]) / 2])
    py = np.concatenate([cy, (p[:, 1] + cy[dono]) / 2])
    dono = np.concatenate([np.arange(len(geo)), dono])
    ux, uy = (np.array(v) for v in reprojetar("EPSG:4326", "EPSG:32725", px, py))
    h = alturas(ux, uy)
    vale = h >= 2
    soma = np.bincount(dono[vale], h[vale], len(geo))
    conta = np.bincount(dono[vale], minlength=len(geo))
    alt = np.where(conta > 0, soma / np.maximum(conta, 1), PADRAO)
    alt = np.clip(np.round(alt), 3, 100).astype(int)
    print(f"altura medida em {np.mean(conta > 0):.1%}; metros (50%, 90%, 99%, máx.):", np.percentile(alt, [50, 90, 99, 100]), flush=True)
    area = shapely.area(geo) * (111320 ** 2) * np.cos(np.radians(cy))
    bx, by = bloco(cx, cy)
    blocos = defaultdict(list)
    for k in np.flatnonzero(area > 12):
        i, j = int(bx[k]), int(by[k])
        if not (x0 <= i <= x1 and y0 <= j <= y1):
            continue
        aneis = []
        g = shapely.geometry.polygon.orient(geo[k], -1)  # o formato pede o contorno no sentido horário da tela
        for a in (g.exterior, *g.interiors):
            q = np.array(a.coords)[:-1]
            qx, qy = bloco(q[:, 0], q[:, 1])
            q = np.stack([np.round((qx - i) * LADO), np.round((qy - j) * LADO)], 1).astype(int).tolist()
            q = [v for n_, v in enumerate(q) if v != q[n_ - 1]]
            if len(q) > 2:
                aneis.append(q)
            elif a is g.exterior:
                break
        if aneis:
            blocos[i, j].append((aneis, int(alt[k]), (int(cx[k] * 1e5) * 7 + int(cy[k] * 1e5) * 13) % 4))
    shutil.rmtree(saida, ignore_errors=True)
    total = 0
    for (i, j), ps in blocos.items():
        os.makedirs(f"{saida}/{i}", exist_ok=True)
        d = gzip.compress(mvt(ps), 9, mtime=0)
        total += len(d)
        with open(f"{saida}/{i}/{j}.gz", "wb") as f:
            f.write(d)
    with open(f"{saida}/indice.json", "w") as f:
        json.dump({"versao": versao, "z": Z, "area": [oeste, sul, leste, norte], "blocos": sorted(f"{i}/{j}" for i, j in blocos)}, f, separators=(",", ":"))
    with open(f"{saida}/FONTES.md", "w", encoding="utf-8") as f:
        f.write(f"""Prédios recortados, simplificados e combinados para o Bora!.

- Contornos: Overture Maps Foundation (https://overturemaps.org), versão {versao}, tema "buildings", com dados de
  OpenStreetMap (© colaboradores do OpenStreetMap), Google Open Buildings e Microsoft ML Buildings. Licença ODbL 1.0.
- Alturas: Google Open Buildings 2.5D Temporal, 2023 (ODbL 1.0, à escolha entre ela e CC BY 4.0). São estimativas feitas por
  satélite, com resolução de cerca de 4 m. Onde não há medida, o prédio aparece com {PADRAO:g} m, arredondados.

Esta pasta é uma base derivada e segue a Open Database License 1.0: https://opendatacommons.org/licenses/odbl/1-0/
""")
    print(sum(map(len, blocos.values())), "prédios em", len(blocos), "arquivos,", round(total / 1e6, 1), "MB")


main(*sys.argv[1:])
