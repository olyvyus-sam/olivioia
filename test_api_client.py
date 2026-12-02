import requests
import json
import subprocess

def get_auth_token():
    # Executa dentro do container concurso-backend para obter um token JWT válido
    cmd = [
        "docker", "exec", "concurso-backend", "python", "-c",
        "from app.core.security import create_access_token; "
        "from app.db.session import SessionLocal; "
        "from app.models.user import User; "
        "db = SessionLocal(); "
        "u = db.query(User).first(); "
        "print(create_access_token(u.id)) if u else print('')"
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    return res.stdout.strip()

def test_api():
    token = get_auth_token()
    print("Token obtido:", token[:25] + "..." if token else "Nenhum token obtido")
    
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {token}"
    }

    print("\n=== TESTE 1: LEGALLE CONCURSOS (4 OPÇÕES A-D) ===")
    payload_legalle = {
        "board_name": "LEGALLE CONCURSOS",
        "position": "Professor de Sociologia",
        "discipline": "Conhecimentos Específicos: Professor de Sociologia",
        "topic": "Todo o Conteúdo da Disciplina",
        "difficulty_mode": "psychometric_auto"
    }
    r1 = requests.post("http://localhost:3030/api/v1/banca-dna/generate-question", json=payload_legalle, headers=headers)
    print("Status:", r1.status_code)
    if r1.status_code == 200:
        q1 = r1.json()
        print("Header:", json.dumps(q1.get("header", {}), ensure_ascii=False, indent=2))
        print("Tópico selecionado do Edital:", q1.get("topic"))
        print("Quantidade de opções:", len(q1.get("options", [])))
        print("Opções:", [f"{o.get('key')}: {o.get('text')[:40]}..." for o in q1.get("options", [])])
        print("Gabarito Oficial:", q1.get("correct_option"))
        print("Fidelidade:", q1.get("banca_fidelity_score"))
        print("Dificuldade:", q1.get("difficulty"))
        print("Nível Cognitivo Bloom:", q1.get("cognitive_level"))
        print("Mecanismo Distratores:", json.dumps(q1.get("distractor_analysis", {}), ensure_ascii=False, indent=2))
    else:
        print("Erro:", r1.text)

    print("\n=== TESTE 2: FGV (5 OPÇÕES A-E) ===")
    payload_fgv = {
        "board_name": "FGV",
        "position": "Professor de Sociologia",
        "discipline": "Conhecimentos Específicos: Professor de Sociologia",
        "topic": "Todo o Conteúdo da Disciplina",
        "difficulty_mode": "psychometric_auto"
    }
    r2 = requests.post("http://localhost:3030/api/v1/banca-dna/generate-question", json=payload_fgv, headers=headers)
    print("Status:", r2.status_code)
    if r2.status_code == 200:
        q2 = r2.json()
        print("Header:", json.dumps(q2.get("header", {}), ensure_ascii=False, indent=2))
        print("Tópico selecionado do Edital:", q2.get("topic"))
        print("Quantidade de opções:", len(q2.get("options", [])))
        print("Opções:", [f"{o.get('key')}: {o.get('text')[:40]}..." for o in q2.get("options", [])])
        print("Gabarito Oficial:", q2.get("correct_option"))
        print("Fidelidade:", q2.get("banca_fidelity_score"))
        print("Dificuldade:", q2.get("difficulty"))
        print("Nível Cognitivo Bloom:", q2.get("cognitive_level"))
        print("Mecanismo Distratores:", json.dumps(q2.get("distractor_analysis", {}), ensure_ascii=False, indent=2))
    else:
        print("Erro:", r2.text)

if __name__ == "__main__":
    test_api()
