"""Gera publicado/lugares/ (busca de comércios) a partir da base aberta Overture Maps.

Uso: pip install pyarrow && python3 ferramentas/lugares.py 2026-12-16.0 publicado/lugares
Cobre a Paraíba e partes vizinhas de RN, PE e CE. Para ampliar, mude AREA.
"""
import concurrent.futures as cf, http.client, io, json, math, os, re, shutil, sys, time, urllib.request
from collections import defaultdict
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq

AREA = (-38.8, -8.4, -34.7, -5.9)  # oeste, sul, leste, norte
LADO = 0.25  # graus; igual ao de web/busca.js
BASE = "https://overturemaps-us-west-2.s3.amazonaws.com/"


class Remoto(io.RawIOBase):
    """Arquivo HTTP lido por pedaços, para baixar só os blocos da região."""

    def __init__(self, chave, tamanho):
        self.url, self.n, self.p = BASE + chave, tamanho, 0

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.p

    def seek(self, o, de=0):
        self.p = o + (0, self.p, self.n)[de]
        return self.p

    def read(self, n=-1):
        n = self.n - self.p if n < 0 else n
        if not n:
            return b""
        for t in range(5):
            try:
                r = urllib.request.Request(self.url, headers={"Range": f"bytes={self.p}-{self.p + n - 1}"})
                d = urllib.request.urlopen(r, timeout=60).read()
                self.p += len(d)
                return d
            except (OSError, http.client.HTTPException):
                if t == 4:
                    raise
                time.sleep(1 + t)


def ler(arquivo):
    oeste, sul, leste, norte = AREA
    f = pq.ParquetFile(Remoto(*arquivo))
    m = f.metadata
    nomes = [m.schema.column(i).path for i in range(m.num_columns)]
    col = {c: nomes.index("bbox." + c) for c in ("xmin", "xmax", "ymin", "ymax")}
    blocos = []
    for g in range(m.num_row_groups):
        e = {c: m.row_group(g).column(i).statistics for c, i in col.items()}
        if e["xmin"].min <= leste and e["xmax"].max >= oeste and e["ymin"].min <= norte and e["ymax"].max >= sul:
            blocos.append(g)
    if not blocos:
        return []
    t = f.read_row_groups(blocos, columns=["names", "confidence", "addresses", "bbox", "operating_status"])
    b = pa.table(t["bbox"].combine_chunks().flatten(), names=[c.name for c in t.schema.field("bbox").type])
    dentro = pc.and_(pc.and_(pc.greater(b["xmin"], oeste), pc.less(b["xmin"], leste)),
                     pc.and_(pc.greater(b["ymin"], sul), pc.less(b["ymin"], norte)))
    return t.filter(dentro).to_pylist()


def limpo(s, n):
    return re.sub(r"\s+", " ", s or "").strip()[:n]


def incluir_extras(celulas):
    """Lugares que faltam na base aberta. Ao mudar esse arquivo sem trocar a versão, some um sufixo a ela (2026-12-16.0-2)."""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lugares-extras.json"), encoding="utf-8") as f:
        for e in json.load(f):
            celulas[math.floor(e["lon"] / LADO), math.floor(e["lat"] / LADO)].append(
                (e["nome"], e["rua"], e["cidade"], round(e["lon"] * 1e5), round(e["lat"] * 1e5), 0))


def main(versao, saida):
    pref = f"release/{'-'.join(versao.split('-')[:3])}/theme=places/type=place/"
    xml = urllib.request.urlopen(f"{BASE}?list-type=2&prefix={pref}").read().decode()
    arquivos = [(k, int(n)) for k, n in re.findall(r"<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", xml)]
    with cf.ThreadPoolExecutor(8) as ex:
        linhas = [l for r in ex.map(ler, arquivos) for l in r]
    celulas, vistos = defaultdict(list), set()
    for l in linhas:
        nome = limpo((l["names"] or {}).get("primary"), 90)
        if not nome or l["confidence"] < 0.3 or l["operating_status"] == "permanently_closed":
            continue
        e = (l["addresses"] or [{}])[0]
        x, y = l["bbox"]["xmin"], l["bbox"]["ymin"]
        igual = (nome.lower(), round(x, 3), round(y, 3))
        if igual in vistos:
            continue
        vistos.add(igual)
        celulas[math.floor(x / LADO), math.floor(y / LADO)].append(
            (nome, limpo(e.get("freeform"), 80), limpo(e.get("locality"), 40), round(x * 1e5), round(y * 1e5), int(l["confidence"] < 0.5)))
    incluir_extras(celulas)
    shutil.rmtree(saida, ignore_errors=True)
    os.makedirs(saida)
    for (i, j), ls in celulas.items():
        cidades = sorted({l[2] for l in ls})
        n = {c: k for k, c in enumerate(cidades)}
        dados = {"cidades": cidades, "lugares": [[a, r, n[c], x, y, q] for a, r, c, x, y, q in sorted(ls)]}
        with open(f"{saida}/{i}_{j}.json", "w", encoding="utf-8") as f:
            json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
    with open(f"{saida}/indice.json", "w") as f:
        json.dump({"versao": versao, "celulas": sorted(f"{i}_{j}" for i, j in celulas)}, f)
    with open(f"{saida}/FONTES.md", "w", encoding="utf-8") as f:
        f.write(f"""Lugares da Overture Maps Foundation (https://overturemaps.org), versão {versao}, recortados e resumidos para o Bora!.
Fontes e licenças: Meta e Microsoft (CDLA-Permissive-2.0), Foursquare (Apache-2.0, Copyright 2024 Foursquare Labs, Inc.), AllThePlaces (CC0) e outras listadas em
https://docs.overturemaps.org/attribution/
""")
    print(sum(map(len, celulas.values())), "lugares em", len(celulas), "arquivos")


main(*sys.argv[1:])
