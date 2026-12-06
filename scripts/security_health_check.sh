#!/usr/bin/env bash
set -euo pipefail
echo "=== OLIVIO AI SECURITY & HEALTH CHECK ($(date -Iseconds)) ==="
df -h / /data | awk 'NR==1 || /\/$/ || /\/data$/'
echo "--- Containers Olivio ---"
docker ps --filter name=concurso --format 'table {{.Names}}	{{.Status}}	{{.Ports}}'
echo "--- Portas 0.0.0.0 no host ---"
ss -tulpn | grep '0.0.0.0:' | head -n 20 || true
