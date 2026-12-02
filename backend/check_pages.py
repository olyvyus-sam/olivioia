import urllib.request, json

BASE = "http://localhost:3030"
API = "http://localhost:8000"

print("=== FRONTEND PAGES ===")
for p in ["/", "/login", "/register", "/concursos", "/admin", "/flashcards", "/questoes"]:
    try:
        r = urllib.request.urlopen(BASE + p, timeout=8)
        print(r.getcode(), p)
    except Exception as e:
        print("ERR", p, str(e)[:60])

print("\n=== BACKEND ENDPOINTS ===")
for ep in ["/api/v1/health", "/api/v1/catalog/public-exams"]:
    try:
        r = urllib.request.urlopen(API + ep, timeout=8)
        body = r.read().decode()
        if ep == "/api/v1/catalog/public-exams":
            data = json.loads(body)
            print(r.getcode(), ep, f"-> {len(data)} concurso(s)")
            for exam in data:
                print("  ", exam.get("name"), "| Q:", exam.get("questions_count"), "| D:", exam.get("disciplines_count"), "| status:", exam.get("status"))
        else:
            print(r.getcode(), ep, body[:60])
    except Exception as e:
        print("ERR", ep, str(e)[:80])
