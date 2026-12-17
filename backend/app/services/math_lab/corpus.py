"""Twenty original benchmark items with answer keys fixed before provider calls."""
from __future__ import annotations

from .oracle import Reference


_ANSWER_SPECS = {
    "02": ("currency", None), "03": ("currency", None), "04": ("currency", None),
    "05": ("currency", None), "06": ("quantity", "peças"), "07": ("integer", None),
    "08": ("integer", None), "09": ("roots", None), "10": ("ordered_pair", None),
    "11": ("integer", None), "12": ("integer", None), "13": ("fraction", None),
    "14": ("integer", None), "15": ("decimal", None), "16": ("decimal", None),
    "17": ("integer", None), "18": ("boolean", None), "19": ("quantity", "m/s"),
    "20": ("currency_rate", "por ano"),
}


def _item(i: str, discipline: str, subject: str, stem: str, answer: str, result: str,
          formula: str, substitution: str, distractors: tuple[str, str, str, str]) -> Reference:
    labels = "ABCDE"
    options = dict(zip(labels, (distractors[0], distractors[1], answer, distractors[2], distractors[3])))
    # Place the key deterministically across A-E, without deriving it from model output.
    key = labels[(int(i) - 1) % 5]
    values = [distractors[0], distractors[1], answer, distractors[2], distractors[3]]
    values[2], values[(int(i) - 1) % 5] = values[(int(i) - 1) % 5], values[2]
    options = dict(zip(labels, values))
    return Reference(
        question_id=f"MATH-{int(i):02d}", discipline=discipline, subject=subject,
        prompt=f"{stem}\n" + "\n".join(f"{k}) {v}" for k, v in options.items()),
        options=options, correct_option=key, result=result, formula=formula,
        substitution=substitution, expected_steps=(formula, substitution, result),
        answer_type=_ANSWER_SPECS[i][0], answer_unit=_ANSWER_SPECS[i][1],
    )


REFERENCES = (
    Reference(
        question_id="MATH-01", discipline="Matemática Financeira", subject="Juros compostos",
        prompt=("Um capital de R$ 10.000,00 foi aplicado durante dois meses, sob o regime de juros compostos, "
                "à taxa de 2% ao mês. Determine o montante final.\nA) R$ 10.200,00\nB) R$ 10.400,00\n"
                "C) R$ 10.404,00\nD) R$ 10.440,00\nE) R$ 12.000,00\n"
                "Resolva a questão sem presumir o gabarito. Confira individualmente cada expressão e resultado "
                "que atribuir a uma alternativa; a conta apresentada deve produzir exatamente o valor daquela opção. "
                "Diferencie juros acumulados de montante. Não invente a origem de um distrator: se não puder "
                "determinar com segurança como o valor foi obtido, declare essa limitação e não fabrique um cálculo."),
        options={"A": "R$ 10.200,00", "B": "R$ 10.400,00", "C": "R$ 10.404,00", "D": "R$ 10.440,00", "E": "R$ 12.000,00"},
        correct_option="C", result="10404.00", formula="M=C*(1+i)^n",
        substitution="10000*(1+0.02)^2", expected_steps=("M=C*(1+i)^n", "10000*(1+0.02)^2", "10404.00"),
        answer_type="currency",
    ),
    _item("02", "Matemática Financeira", "Juros simples",
          "R$ 5.000 aplicados a juros simples de 1,5% ao mês por 8 meses. Qual o montante?", "R$ 5.600,00", "5600.00", "M=C(1+it)", "5000(1+0.015*8)", ("R$ 600,00", "R$ 5.060,00", "R$ 5.800,00", "R$ 6.500,00")),
    _item("03", "Matemática Financeira", "Desconto percentual",
          "Um produto de R$ 2.400 recebe desconto único de 15%. Qual o preço final?", "R$ 2.040,00", "2040.00", "P_f=P_i*(1-d)", "2400*(1-0.15)", ("R$ 360,00", "R$ 2.100,00", "R$ 2.160,00", "R$ 2.760,00")),
    _item("04", "Matemática Financeira", "Porcentagens sucessivas",
          "Um valor de R$ 1.000 aumenta 10% e depois diminui 10%. Qual o valor final?", "R$ 990,00", "990.00", "V_f=V*(1+a)*(1-d)", "1000*1.10*0.90", ("R$ 1.000,00", "R$ 900,00", "R$ 1.010,00", "R$ 1.100,00")),
    _item("05", "Matemática", "Regra de três simples",
          "Sete cadernos custam R$ 84,00. Mantido o preço unitário, quanto custam 12?", "R$ 144,00", "144", "x=84*12/7", "84*12/7", ("R$ 120,00", "R$ 132,00", "R$ 140,00", "R$ 168,00")),
    _item("06", "Matemática", "Regra de três composta",
          "6 trabalhadores, em 8 h/dia por 5 dias, produzem 240 peças. Quantas peças fazem 9 trabalhadores em 6 h/dia por 4 dias, mesma produtividade?", "216 peças", "216", "P=240*(9/6)*(6/8)*(4/5)", "240*9/6*6/8*4/5", ("180 peças", "200 peças", "240 peças", "288 peças")),
    _item("07", "Matemática", "Razão e proporção",
          "Uma quantia de 64 é dividida na razão 3:5. Qual é a menor parte?", "24", "24", "x=64*3/(3+5)", "64*3/8", ("16", "20", "32", "40")),
    _item("08", "Matemática", "Equação do primeiro grau",
          "Resolva 3x+7=34.", "x=9", "9", "3x+7=34", "x=(34-7)/3", ("x=7", "x=8", "x=10", "x=13")),
    _item("09", "Matemática", "Equação do segundo grau",
          "Quais são as raízes de x²−5x+6=0?", "2 e 3", "2, 3", "x²−5x+6=(x−2)(x−3)", "(x−2)(x−3)=0", ("1 e 6", "−2 e −3", "−1 e −6", "0 e 5")),
    _item("10", "Matemática", "Sistema de equações",
          "Resolva o sistema 2x+y=11 e x−y=1. Informe (x,y).", "(4, 3)", "4, 3", "2x+y=11; x−y=1", "3x=12; x=4; y=3", ("(3, 5)", "(5, 1)", "(2, 7)", "(6, −1)")),
    _item("11", "Matemática", "Progressão aritmética",
          "Em uma PA com primeiro termo 4 e razão 3, qual é o 12º termo?", "37", "37", "a_n=a_1+(n−1)r", "4+11*3", ("34", "36", "40", "43")),
    _item("12", "Matemática", "Progressão geométrica",
          "Em uma PG com primeiro termo 3 e razão 2, qual é o 6º termo?", "96", "96", "a_n=a_1*q^(n−1)", "3*2^5", ("48", "64", "90", "192")),
    _item("13", "Matemática", "Probabilidade",
          "Uma urna tem 5 bolas vermelhas, 3 azuis e 2 verdes. Qual a probabilidade de retirar uma vermelha?", "1/2", "0.5", "P=casos favoráveis/casos possíveis", "5/(5+3+2)", ("1/5", "3/10", "2/5", "3/5")),
    _item("14", "Matemática", "Análise combinatória",
          "De quantas formas se escolhem 3 pessoas dentre 8, sem considerar a ordem?", "56", "56", "C(n,k)=n!/(k!(n−k)!)", "8!/(3!*5!)", ("24", "40", "48", "336")),
    _item("15", "Estatística", "Média aritmética",
          "Qual a média aritmética de 6, 8, 10 e 12?", "9", "9", "média=soma/quantidade", "(6+8+10+12)/4", ("8", "8,5", "10", "36")),
    _item("16", "Estatística", "Média ponderada",
          "Notas 7, 8 e 9 têm pesos 2, 3 e 5. Qual a média ponderada?", "8,3", "8.3", "MP=soma(nota*peso)/soma(pesos)", "(7*2+8*3+9*5)/10", ("8", "8,2", "8,5", "24")),
    _item("17", "Estatística", "Mediana",
          "Determine a mediana dos valores 3, 6, 7, 11 e 14.", "7", "7", "mediana=valor central dos dados ordenados", "3,6,7,11,14", ("6", "8", "9", "11")),
    _item("18", "Raciocínio Lógico", "Implicação lógica",
          "Na implicação p→q, p é verdadeira e q é falsa. Qual o valor lógico da implicação?", "Falsa", "false", "p→q é falsa somente se p=V e q=F", "V→F=F", ("Verdadeira", "Contingente", "Indeterminada", "Equivalente a p")),
    _item("19", "Matemática", "Conversão de unidades",
          "Converta 3,6 quilômetros por minuto para metros por segundo.", "60 m/s", "60", "v=3600 m/60 s", "3600/60", ("6 m/s", "36 m/s", "600 m/s", "216 m/s")),
    _item("20", "Contabilidade", "Depreciação linear",
          "Um bem custa R$ 12.000, tem valor residual de R$ 2.000 e vida útil de 5 anos. Qual a depreciação anual linear?", "R$ 2.000,00 por ano", "2000", "D=(custo−residual)/vida útil", "(12000−2000)/5", ("R$ 400,00 por ano", "R$ 1.600,00 por ano", "R$ 2.400,00 por ano", "R$ 2.800,00 por ano")),
)
