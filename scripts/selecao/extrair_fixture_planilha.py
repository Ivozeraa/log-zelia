"""
Extrai da planilha de inscrições (modelo usado pela equipe em 2026) um fixture
ANONIMIZADO para validar o motor de classificação do LogZélia.

- Nomes viram códigos (ex.: PUB_AMPLA-012); nada identificável é gravado.
- Datas de nascimento são deslocadas por um número fixo de dias (preserva a ordem
  de idade, que é o que importa para o desempate).
- Guarda as médias e a ordem calculadas pela própria planilha para comparação.

Uso: python3 -I scripts/selecao/extrair_fixture_planilha.py PLANILHA.xlsx SAIDA.json
"""
import json
import sys
from datetime import timedelta

import openpyxl

COMPONENTES = ["LP", "ARTE", "EF", "LE", "GEO", "HIST", "CIE", "MAT", "REL"]
DESLOCAMENTO = timedelta(days=-523)

ABAS = {
    # aba: (modalidade, rede, linha inicial, col nascimento, col 1ª nota, col média, col nome ranking, col média ranking)
    "ENFER REDE PÚB AMPLA": ("AMPLA_PUB", "publica", 3, 3, 5, 42, 50, 51),
    "ENFER REDE PÚB BAIRRO": ("BAIRRO_PUB", "publica", 4, 4, 8, 45, 53, 54),
    "ENFER REDE PRIV AMPLA": ("AMPLA_PRIV", "privada", 4, 4, 8, 45, 53, 54),
    "ENFER REDE PRIV BAIRRO": ("BAIRRO_PRIV", "privada", 4, 4, 8, 45, 53, 54),
    "PESSOA COM DEFICIÊNCIA": ("PCD", "publica", 4, 4, 8, 45, 53, 54),
}


def main(origem, destino):
    wb = openpyxl.load_workbook(origem, data_only=True)
    candidatos = []
    ordem_planilha = {}
    inscricao = 0
    for aba, (mod, rede, ini, c_nasc, c_nota, c_media, c_rank_nome, c_rank_media) in ABAS.items():
        ws = wb[aba]
        codigos_por_nome = {}
        seq = 0
        for r in range(ini, ws.max_row + 1):
            nome = ws.cell(r, 2).value
            if not nome or str(nome).strip().upper() == "NOME":
                continue
            seq += 1
            inscricao += 1
            codigo = f"{mod}-{seq:03d}"
            codigos_por_nome[str(nome).strip()] = codigo
            notas = {}
            for i, comp in enumerate(COMPONENTES):
                notas[comp] = {}
                for j, ano in enumerate(("6", "7", "8", "9")):
                    v = ws.cell(r, c_nota + i * 4 + j).value
                    notas[comp][ano] = v if isinstance(v, (int, float)) else None
            nasc = ws.cell(r, c_nasc).value
            media = ws.cell(r, c_media).value
            candidatos.append({
                "id": codigo,
                "numero_inscricao": inscricao,
                "nome": codigo,
                "data_nascimento": (nasc + DESLOCAMENTO).date().isoformat(),
                "modalidade_codigo": mod,
                "rede_origem": rede,
                "notas": notas,
                "media_planilha": media if isinstance(media, (int, float)) else None,
            })
        ordem = []
        for r in range(ini, ws.max_row + 1):
            nome = ws.cell(r, c_rank_nome).value
            if isinstance(nome, str) and nome.strip() in codigos_por_nome:
                ordem.append(codigos_por_nome[nome.strip()])
        ordem_planilha[mod] = ordem
    json.dump({
        "origem": "Planilha de inscrições Enfermagem 2026 (anonimizada)",
        "candidatos": candidatos,
        "ordem_planilha": ordem_planilha,
    }, open(destino, "w"), ensure_ascii=False, indent=1)
    print(f"{len(candidatos)} candidatos exportados para {destino}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
