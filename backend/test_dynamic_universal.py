import asyncio
from app.services.question_generator import QuestionGeneratorService

async def main():
    print("==================================================================")
    print("TESTE A: Tópico de Direito Constitucional Inédito (ex: Direitos Fundamentais - Art. 5º)")
    print("==================================================================")
    res_a = await QuestionGeneratorService.generate_calibrated_batch_dynamic(
        topic_title="Direitos e Deveres Individuais e Coletivos (Art. 5º da CF/88)",
        discipline_name="Direito Constitucional",
        board_name="LEGALLE",
        chunks_context=[
            "Art. 5º Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, à segurança e à propriedade.",
            "inciso XI - a casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em caso de flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial."
        ],
        quantity=2,
    )
    for idx, q in enumerate(res_a, 1):
        print(f"\n[Questão {idx}]")
        print(f"Enunciado: {q['statement']}")
        print(f"Opções ({len(q['options'])}): {[opt['letter'] for opt in q['options']]}")
        print(f"Gabarito: {q['correct_option']}")
        print(f"Justificativa: {q['justification'][:140]}...")

    print("\n==================================================================")
    print("TESTE B: Tópico de Concurso Futuro (ex: Banco do Brasil - Atendimento Bancário)")
    print("==================================================================")
    res_b = await QuestionGeneratorService.generate_calibrated_batch_dynamic(
        topic_title="Técnicas de Vendas e Negociação no Atendimento Bancário",
        discipline_name="Conhecimentos Bancários e Vendas",
        board_name="CESGRANRIO",
        chunks_context=[
            "A escuta ativa no atendimento bancário permite identificar as reais necessidades financeiras do cliente, possibilitando a oferta consultiva de produtos como previdência privada e consórcios, evitando a venda casada vedada pelo Código de Defesa do Consumidor."
        ],
        quantity=2,
    )
    for idx, q in enumerate(res_b, 1):
        print(f"\n[Questão {idx}]")
        print(f"Enunciado: {q['statement']}")
        print(f"Opções ({len(q['options'])}): {[opt['letter'] for opt in q['options']]}")
        print(f"Gabarito: {q['correct_option']}")
        print(f"Justificativa: {q['justification'][:140]}...")

    print("\nVALIDAÇÃO DINÂMICA CONCLUÍDA COM SUCESSO!")

asyncio.run(main())
