import asyncio
import json
import re
from app.core.database import AsyncSessionLocal
from app.models.banca_dna import GeneratedBancaQuestion
from app.models.exam import ExamBoard, Discipline, Topic, ExamPosition
from app.models.question import Question, QuestionTypeEnum
from app.services.ollama_client import ollama_client
from sqlalchemy import select, func

async def test_full_pipeline():
    async with AsyncSessionLocal() as session:
        board_id = "1dd6ef15-1de7-4f03-b480-7805270df81d" # Legalle
        
        # 1. Pega disciplinas do edital
        d_stmt = select(Discipline).where(Discipline.name.ilike("%Sociologia%"))
        disc = (await session.execute(d_stmt)).scalars().first()
        if not disc:
            print("Disciplina de Sociologia não encontrada")
            return
            
        # Pega tópicos
        t_stmt = select(Topic).where(Topic.discipline_id == disc.id).order_by(Topic.order_index)
        topics = list((await session.execute(t_stmt)).scalars().all())
        print(f"Disciplina: {disc.name} - Total de tópicos no edital: {len(topics)}")
        
        # 2. Matriz de cobertura: seleciona o tópico menos trabalhado
        last_q_stmt = (
            select(GeneratedBancaQuestion.topic)
            .where(GeneratedBancaQuestion.discipline == disc.name)
            .order_by(GeneratedBancaQuestion.created_at.desc())
            .limit(20)
        )
        recent_topics = list((await session.execute(last_q_stmt)).scalars().all())
        
        # Encontra o tópico com menor frequência
        topic_counts = {t.title: 0 for t in topics}
        for rt in recent_topics:
            if rt in topic_counts:
                topic_counts[rt] += 1
                
        chosen_topic = min(topic_counts.items(), key=lambda x: x[1])[0]
        print(f"-> Tópico selecionado pela matriz de cobertura: {chosen_topic}")
        
        # 3. Prompt para o Gemini / Ollama
        sys_prompt = (
            "Você é o Elaborador Psicométrico Sênior da Banca LEGALLE CONCURSOS especializado em concursos públicos para o magistério superior. "
            "Sua missão é gerar uma questão INÉDITA, rigorosa e autêntica para o cargo de Professor de Sociologia. "
            "A banca LEGALLE adota EXATAMENTE 4 alternativas (A, B, C, D) em suas provas de nível superior. "
            "Retorne EXCLUSIVAMENTE um objeto JSON válido, sem qualquer texto ou markdown fora das chaves."
        )
        
        user_prompt = f"""
CONCURSO PÚBLICO: Fundação Escola Técnica Liberato Salzano Vieira da Cunha
BANCA EXAMINADORA: LEGALLE CONCURSOS
CARGO: Analista Educacional: Professor de Sociologia (Nível Superior)
DISCIPLINA: {disc.name} (Peso: 1.75)
CONTEÚDO PROGRAMÁTICO OFICIAL DO EDITAL: {chosen_topic}
DIFICULDADE PSICOMÉTRICA: Nível 3 (Média / Padrão Legalle)
DEMANDA COGNITIVA: Analisar / Aplicar (Taxonomia de Bloom)

REQUISITOS OBRIGATÓRIOS DO PADRÃO LEGALLE:
1. Enunciado contextualizado, objetivo, abordando a teoria sociológica com profundidade acadêmica.
2. EXATAMENTE 4 alternativas identificadas pelas chaves 'A', 'B', 'C', 'D'.
3. Apenas UMA alternativa absolutamente correta.
4. Os 3 distratores devem aplicar mecanismos psicométricos autênticos (ex: inversão conceitual, anacronismo teórico, absolutização indevida).
5. Justificativa minuciosa citando autores, correntes sociológicas e fundamentação teórica.
6. Explicação do erro específico de cada distrator.

Retorne no formato JSON rigoroso:
{{
  "statement": "Texto completo do enunciado...",
  "options": [
    {{"key": "A", "text": "Texto da alternativa A...", "distractor_mechanism": "inversao_conceitual"}},
    {{"key": "B", "text": "Texto da alternativa B...", "distractor_mechanism": null}},
    {{"key": "C", "text": "Texto da alternativa C...", "distractor_mechanism": "absolutizacao"}},
    {{"key": "D", "text": "Texto da alternativa D...", "distractor_mechanism": "anacronismo_teorico"}}
  ],
  "correct_option": "B",
  "explanation": "Fundamentação sociológica completa da resposta correta e dos autores envolvidos...",
  "distractor_explanations": {{
    "A": "Incorreta porque...",
    "C": "Incorreta porque...",
    "D": "Incorreta porque..."
  }},
  "cognitive_level": "Analisar",
  "difficulty_name": "Média",
  "fidelity_score": 96.5,
  "fidelity_dimensions": {{
    "aderencia_edital": 98,
    "padrao_enunciado": 96,
    "taxonomia_distratores": 95,
    "fidelidade_vocabular": 95,
    "complexidade_bloom": 96,
    "equilibrio_extensao": 97,
    "unicidade_gabarito": 99,
    "rigor_conceitual": 96
  }}
}}
"""
        print("Enviando requisição de geração para a IA...")
        raw_response = await ollama_client.generate_chat_response(
            user_prompt=user_prompt,
            system_prompt=sys_prompt,
            format_json=True,
            num_predict=2500,
            temperature=0.3
        )
        
        # Limpa possível wrapper markdown
        clean_text = raw_response.strip()
        if clean_text.startswith("```"):
            clean_text = re.sub(r"^```(?:json)?", "", clean_text)
            clean_text = re.sub(r"```$", "", clean_text).strip()
            
        data = json.loads(clean_text)
        print("\n=== QUESTÃO GERADA COM SUCESSO PELO MOTOR ===")
        print("Enunciado:", data.get("statement"))
        print("\nAlternativas:")
        for opt in data.get("options", []):
            print(f"  [{opt['key']}] {opt['text']} (Distrator: {opt.get('distractor_mechanism')})")
        print("\nGabarito Oficial:", data.get("correct_option"))
        print("Fundamentação:", data.get("explanation")[:200], "...")
        print("Nível Cognitivo:", data.get("cognitive_level"))
        print("Score de Fidelidade:", data.get("fidelity_score"), "%")

asyncio.run(test_full_pipeline())
