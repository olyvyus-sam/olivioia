import asyncio
import json
import re
import httpx

async def test_ollama_direct():
    endpoint = "http://concurso-ollama:11434/api/chat"
    payload = {
        "model": "qwen2.5:7b-instruct-q4_K_M",
        "messages": [
            {
                "role": "system",
                "content": (
                    "Você é o Elaborador Psicométrico Sênior da Banca LEGALLE CONCURSOS para Professor de Sociologia. "
                    "Gere uma questão inédita com exatamente 4 alternativas (A, B, C, D). "
                    "Responda estritamente em formato JSON válido."
                )
            },
            {
                "role": "user",
                "content": (
                    "Gere uma questão inédita de nível superior para o cargo de Professor de Sociologia da Fundação Liberato.\n"
                    "Disciplina: Conhecimentos Específicos: Professor de Sociologia (Peso 1.75)\n"
                    "Tópico: Pensadores da educação e história da educação: Paulo Freire, Durkheim e a sociologia da educação\n"
                    "Estrutura JSON esperada:\n"
                    "{\n"
                    '  "statement": "...",\n'
                    '  "options": [\n'
                    '    {"key": "A", "text": "...", "distractor_mechanism": "inversao_conceitual"},\n'
                    '    {"key": "B", "text": "...", "distractor_mechanism": null},\n'
                    '    {"key": "C", "text": "...", "distractor_mechanism": "absolutizacao"},\n'
                    '    {"key": "D", "text": "...", "distractor_mechanism": "generalizacao_indevida"}\n'
                    '  ],\n'
                    '  "correct_option": "B",\n'
                    '  "explanation": "Fundamentação sociológica e análise detalhada dos distratores...",\n'
                    '  "distractor_explanations": {\n'
                    '    "A": "Incorreta porque...",\n'
                    '    "C": "Incorreta porque...",\n'
                    '    "D": "Incorreta porque..."\n'
                    '  },\n'
                    '  "cognitive_level": "Analisar",\n'
                    '  "difficulty_name": "Média"\n'
                    "}"
                )
            }
        ],
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0.2,
            "num_predict": 2048,
        }
    }
    print("Chamando Ollama com timeout de 90s...")
    async with httpx.AsyncClient(timeout=90.0) as client:
        res = await client.post(endpoint, json=payload)
        print("Status code:", res.status_code)
        if res.status_code == 200:
            content = res.json()["message"]["content"]
            print("Content length:", len(content))
            data = json.loads(content)
            print("\n=== SUCESSO ABSOLUTO ===")
            print("Enunciado:", data["statement"][:150], "...")
            print("Opções:", len(data["options"]))
            for o in data["options"]:
                print(f"  [{o['key']}] {o['text'][:80]}...")
            print("Gabarito:", data["correct_option"])
            print("Cognitive Level:", data["cognitive_level"])

asyncio.run(test_ollama_direct())
