"""
Adiciona next_recommendation ao response do dashboard-stats.
"""

PATCH_TARGET = '''        "disciplines": disciplines_breakdown,
    }'''

PATCH_REPLACEMENT = '''        "disciplines": disciplines_breakdown,
        "next_recommendation": _compute_next_recommendation(disciplines_breakdown),
    }'''

def compute_next_rec_func():
    return '''

def _compute_next_recommendation(disciplines: list) -> dict | None:
    """Calcula a disciplina mais urgente para estudar com base em peso x desempenho x tentativas."""
    if not disciplines:
        return None

    best = None
    best_score = -1.0

    for d in disciplines:
        weight = float(d.get("weight", 1.0))
        accuracy = float(d.get("accuracy_percent", 0.0))
        attempts = int(d.get("attempts_count", 0))

        # Urgency boost
        if attempts == 0:
            urgency = 2.0
        elif accuracy < 60.0:
            urgency = 1.5
        else:
            urgency = 1.0

        score = weight * (1.0 - accuracy / 100.0) * urgency

        if score > best_score:
            best_score = score
            best = d

    if best is None:
        return None

    attempts = int(best.get("attempts_count", 0))
    accuracy = float(best.get("accuracy_percent", 0.0))
    name = best.get("name", "")
    q_count = int(best.get("questions_count", 0))
    disc_id = best.get("id")

    if attempts == 0:
        action = "iniciar"
        message = f"Iniciar {name} — {q_count} questões disponíveis"
    elif accuracy < 60.0:
        action = "reforcar"
        message = f"Reforçar {name} — seu aproveitamento está em {accuracy:.0f}%"
    else:
        action = "manter"
        message = f"Manter o ritmo em {name} — aproveitamento de {accuracy:.0f}%"

    return {
        "discipline_name": name,
        "discipline_id": disc_id,
        "action": action,
        "message": message,
        "questions_count": q_count,
    }
'''

import sys

with open('/app/app/api/v1/endpoints/catalog.py', 'r') as f:
    content = f.read()

# 1) Add helper function before the router definition
if '_compute_next_recommendation' not in content:
    # Insert before the first @router decorator
    router_idx = content.find('\n@router.get(')
    if router_idx == -1:
        router_idx = content.find('\n@router.')
    if router_idx != -1:
        func_code = compute_next_rec_func()
        content = content[:router_idx] + func_code + content[router_idx:]
        print("Helper function inserted OK")
    else:
        print("ERROR: could not find @router to insert helper function")
        sys.exit(1)
else:
    print("Helper function already present")

# 2) Patch the return dict to include next_recommendation
if PATCH_TARGET in content:
    content = content.replace(PATCH_TARGET, PATCH_REPLACEMENT, 1)
    print("next_recommendation added to return dict OK")
elif 'next_recommendation' in content:
    print("next_recommendation already in return dict")
else:
    print("ERROR: could not find return dict target to patch")
    sys.exit(1)

with open('/app/app/api/v1/endpoints/catalog.py', 'w') as f:
    f.write(content)

print("PATCH COMPLETE")
# Quick sanity check
count = content.count('_compute_next_recommendation')
print(f"'_compute_next_recommendation' occurrences: {count}")
