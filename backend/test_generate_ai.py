import asyncio
import json
from app.services.ollama_client import ollama_client

async def test_gen():
    sys_prompt = (
        "Você é o Elaborador Sênior de Provas da Banca LEGALLE CONCURSOS para o cargo de Professor de Sociologia. "
        "Gere uma questão inédita rigorosamente alinhada ao edital. Retorne EXCLUSIVAMENTE um objeto JSON válido, sem markdown ou explicações fora do JSON."
    )
    user_prompt = """
Gere uma questão inédita de nível superior para:
Banca: LEGALLE CONCURSOS
Cargo: Professor de Sociologia
Disciplina: Conhecimentos Específicos: Professor de Sociologia (Peso 1.75)
Tópico: Teorias Sociológicas Clássicas e Contemporâneas: A relação entre indivíduo e sociedade em Émile Durkheim e Max Weber
Dificuldade: Média (Nível 3)
Nível Cognitivo: Analisar (Bloom)

Estrutura JSON obrigatória:
{
  "statement": "Texto do enunciado da questão...",
  "options": [
    {"key": "A", "text": "...", "distractor_mechanism": "inversao_conceitual"},
    {"key": "B", "text": "...", "distractor_mechanism": null},
    {"key": "C", "text": "...", "distractor_mechanism": "absolutizacao"},
    {"key": "D", "text": "...", "distractor_mechanism": "generalizacao_indevida"}
  ],
  "correct_option": "B",
  "explanation": "Fundamentação sociológica detalhada da resposta correta e dos distratores...",
  "distractor_explanations": {
    "A": "Incorreta porque...",
    "C": "Incorreta porque...",
    "D": "Incorreta porque..."
  },
  "cognitive_level": "Analisar",
  "difficulty_name": "Média",
  "edital_topic": "Teorias Sociológicas Clássicas e Contemporâneas"
}
"""
    raw = await ollama_client.generate_chat_response(user_prompt, sys_prompt, format_json=True)
    print("RAW OUTPUT:\n", raw[:600])
    try:
        parsed = json.loads(raw)
        print("\nJSON VÁLIDO! Statement:", parsed.get("statement")[:100], "...")
        print("Opções:", len(parsed.get("options", [])))
        print("Gabarito:", parsed.get("correct_option"))
    except Exception as e:
        print("Erro de parse:", e)

asyncio.run(test_gen())
