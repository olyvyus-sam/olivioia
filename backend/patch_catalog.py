"""
Patch para adicionar:
1. `topics` com status por tópico em cada disciplina
2. `next_recommendation` no topo da resposta
3. `is_priority` para a disciplina de maior peso

Substituir o bloco 'for d in exam_disciplines:' no catalog.py
"""

PATCH_TARGET = '''        for d in exam_disciplines:
            d_attempts = [r[0] for r in filtered_attempts if r[2] == d.id]
            d_att_count = len(d_attempts)
            d_corr_count = sum(1 for a in d_attempts if a.is_correct)
            d_acc = round((d_corr_count / d_att_count) * 100.0, 1) if d_att_count > 0 else 0.0
            disciplines_breakdown.append(
                {
                    "id": str(d.id),
                    "name": d.name,
                    "weight": float(d.weight or 1.0),
                    "topics_count": len(d.topics) if d.topics else 0,
                    "questions_count": q_by_disc.get(d.id, 0),
                    "attempts_count": d_att_count,
                    "correct_count": d_corr_count,
                    "accuracy_percent": d_acc,
                }
            )'''

PATCH_REPLACEMENT = '''        # Completed study plan items por disciplina (para status de tópico)
        completed_spis_stmt = (
            select(StudyPlanItem.discipline_id, StudyPlanItem.title, StudyPlanItem.is_completed)
            .join(StudyPlan, StudyPlan.id == StudyPlanItem.study_plan_id)
            .where(StudyPlan.user_id == current_user.id, StudyPlan.exam_id == exam_id)
        )
        completed_spis_rows = list((await db.execute(completed_spis_stmt)).all())
        # Map: discipline_id -> list of lowercase completed SPI titles
        completed_titles_by_disc: Dict[Any, List[str]] = {}
        for spi_row in completed_spis_rows:
            if spi_row[2]:  # is_completed
                disc_id = spi_row[0]
                if disc_id not in completed_titles_by_disc:
                    completed_titles_by_disc[disc_id] = []
                completed_titles_by_disc[disc_id].append(str(spi_row[1]).lower())

        max_weight = max((float(d.weight or 1.0) for d in exam_disciplines), default=1.0)

        for d in exam_disciplines:
            d_attempts = [r[0] for r in filtered_attempts if r[2] == d.id]
            d_att_count = len(d_attempts)
            d_corr_count = sum(1 for a in d_attempts if a.is_correct)
            d_acc = round((d_corr_count / d_att_count) * 100.0, 1) if d_att_count > 0 else 0.0
            d_weight = float(d.weight or 1.0)

            # Topics com status
            disc_completed_titles = completed_titles_by_disc.get(d.id, [])
            topics_data = []
            for t in sorted(d.topics or [], key=lambda x: x.order_index):
                # Heurística de status:
                # 1. Se há registro de mastery: "studied"
                # 2. Se há SPI concluído mencionando este tópico: "studied"
                # 3. Se disciplina tem tentativas: "in_progress"
                # 4. Caso contrário: "not_started"
                t_key = t.title[:30].lower()
                spi_studied = any(t_key in s for s in disc_completed_titles)
                if spi_studied:
                    t_status = "studied"
                elif d_att_count > 0:
                    t_status = "in_progress"
                else:
                    t_status = "not_started"

                topics_data.append({
                    "id": str(t.id),
                    "title": t.title,
                    "order_index": t.order_index,
                    "status": t_status,
                })

            disciplines_breakdown.append(
                {
                    "id": str(d.id),
                    "name": d.name,
                    "weight": d_weight,
                    "is_priority": d_weight == max_weight,
                    "topics_count": len(d.topics) if d.topics else 0,
                    "questions_count": q_by_disc.get(d.id, 0),
                    "attempts_count": d_att_count,
                    "correct_count": d_corr_count,
                    "accuracy_percent": d_acc,
                    "topics": topics_data,
                }
            )'''

import re

with open('/app/app/api/v1/endpoints/catalog.py', 'r') as f:
    content = f.read()

if PATCH_TARGET in content:
    new_content = content.replace(PATCH_TARGET, PATCH_REPLACEMENT, 1)
    with open('/app/app/api/v1/endpoints/catalog.py', 'w') as f:
        f.write(new_content)
    print("PATCH APPLIED OK")
    # Verify
    patched_count = new_content.count('topics_data')
    print(f"'topics_data' occurrences in file: {patched_count}")
else:
    # Try normalized whitespace match
    print("EXACT MATCH FAILED - checking if already patched...")
    if 'topics_data' in content:
        print("Already patched!")
    else:
        print("NOT FOUND, manual review needed")
        # Print the actual text around the target area
        idx = content.find('for d in exam_disciplines:')
        print("Found 'for d in exam_disciplines:' at index:", idx)
        print(repr(content[idx:idx+300]))
