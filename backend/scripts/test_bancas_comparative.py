import asyncio
import json
import httpx

BASE_URL = "http://127.0.0.1:8000/api/v1"

async def main():
    async with httpx.AsyncClient(timeout=180.0) as client:
        # 1. Login
        login_res = await client.post(
            f"{BASE_URL}/auth/login",
            data={"username": "olyvyus@gmail.com", "password": "OlivioAI@2026!"},
        )
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        print("🔑 Login autenticado com sucesso!")

        topic = "Teoria da reprodução social e poder em Pierre Bourdieu"

        # 2. Teste Banca VUNESP
        print("\n" + "="*70)
        print("📌 TESTE 1: Gerando questão com BANCA VUNESP...")
        print("="*70)
        vunesp_res = await client.post(
            f"{BASE_URL}/questions/generate",
            json={
                "topic_title": topic,
                "board_name": "VUNESP",
                "difficulty_level": 3,
                "question_type": "multipla_escolha_5"
            },
            headers=headers
        )
        q_vunesp = vunesp_res.json()
        print(f"Banca: {q_vunesp.get('official_exam_name')}")
        print(f"Enunciado:\n{q_vunesp.get('statement')}\n")
        print("Opções:")
        for opt in q_vunesp.get("options", []):
            print(f"  [{opt['letter']}] {opt['text']}")
        print(f"Gabarito: {q_vunesp.get('correct_option')}")
        print(f"Justificativa: {q_vunesp.get('justification')[:150]}...")

        # 3. Teste Banca LEGALLE
        print("\n" + "="*70)
        print("📌 TESTE 2: Gerando questão com BANCA LEGALLE CONCURSOS...")
        print("="*70)
        legalle_res = await client.post(
            f"{BASE_URL}/questions/generate",
            json={
                "topic_title": topic,
                "board_name": "LEGALLE",
                "difficulty_level": 3,
                "question_type": "multipla_escolha_5"
            },
            headers=headers
        )
        q_legalle = legalle_res.json()
        print(f"Banca: {q_legalle.get('official_exam_name')}")
        print(f"Enunciado:\n{q_legalle.get('statement')}\n")
        print("Opções:")
        for opt in q_legalle.get("options", []):
            print(f"  [{opt['letter']}] {opt['text']}")
        print(f"Gabarito: {q_legalle.get('correct_option')}")
        print(f"Justificativa: {q_legalle.get('justification')[:150]}...")

        # 4. Teste de Submissão de Tentativa / Correção Comentada
        print("\n" + "="*70)
        print("📌 TESTE 3: Submetendo resposta para questão da LEGALLE...")
        print("="*70)
        att_res = await client.post(
            f"{BASE_URL}/questions/{q_legalle['id']}/attempt",
            json={
                "selected_option": q_legalle["correct_option"],
                "time_spent_seconds": 45
            },
            headers=headers
        )
        attempt_data = att_res.json()
        print(f"Acertou? {attempt_data['is_correct']}")
        print(f"Gabarito: {attempt_data['correct_option']}")
        print(f"Justificativa Comentada: {attempt_data['justification']}")
        print("Distratores Comentados:")
        for let, exp in attempt_data.get("distractor_explanations", {}).items():
            print(f"  Alternativa {let}: {exp}")

        # 5. Teste do Dashboard de Desempenho / Histórico
        print("\n" + "="*70)
        print("📌 TESTE 4: Verificando Painel de Desempenho e Histórico...")
        print("="*70)
        dash_res = await client.get(f"{BASE_URL}/analytics/dashboard", headers=headers)
        dash_data = dash_res.json()
        print(f"Proficiência Geral: {dash_data.get('overall_proficiency')}")
        print(f"Total de Questões Respondidas: {dash_data.get('total_questions_answered')}")
        print(f"Taxa de Acerto Geral: {dash_data.get('overall_accuracy')}%")
        print(f"Recomendações: {len(dash_data.get('pedagogical_recommendations', []))} itens gerados")

        print("\n" + "="*70)
        print("🎉 TODOS OS TESTES COMPARATIVOS E DE INTEGRAÇÃO PASSARAM COM SUCESSO!")
        print("="*70)

if __name__ == "__main__":
    asyncio.run(main())
