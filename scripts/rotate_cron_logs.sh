#!/usr/bin/env bash
set -euo pipefail
for logfile in /home/olyvyus/concurso-ia/cron_expiration.log /home/olyvyus/concurso-ia/cron_questions.log; do
  if [ -f "$logfile" ]; then
    tail -n 500 "$logfile" > "${logfile}.tmp" && mv "${logfile}.tmp" "$logfile"
  fi
done
echo "[OK] Cron logs rotated to last 500 lines."
