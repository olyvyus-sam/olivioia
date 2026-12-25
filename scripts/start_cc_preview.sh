#!/usr/bin/env bash
set -euo pipefail

FE="/home/olyvyus/moy/staging/src-control-center/frontend"
export PATH="/home/olyvyus/.nvm/versions/node/$(ls /home/olyvyus/.nvm/versions/node 2>/dev/null | tail -n 1)/bin:$PATH"

# Prepare standalone assets
cp -r "$FE/public" "$FE/.next/standalone/public" 2>/dev/null || true
mkdir -p "$FE/.next/standalone/.next"
rm -rf "$FE/.next/standalone/.next/static"
cp -r "$FE/.next/static" "$FE/.next/standalone/.next/static"

# Stop previous standalone node process on port 3065 if running
pkill -f "src-control-center/frontend/.next/standalone/server.js" 2>/dev/null || true
sleep 1

# Start production Next.js standalone server on 127.0.0.1:3065
nohup env \
  NODE_ENV=production \
  PORT=3065 \
  HOSTNAME=0.0.0.0 \
  INTERNAL_API_URL=http://127.0.0.1:8054 \
  bash -c "cd $FE/.next/standalone && exec node server.js" \
  > /tmp/moy_cc_frontend_preview.log 2>&1 &

sleep 3

# Create Nginx reverse proxy config routing /api/v1 -> 8054 and / -> 3065
cat << "NGINX" > /home/olyvyus/moy/staging/nginx-control-center-preview.conf
server {
    listen 80;
    server_name _;
    client_max_body_size 50m;

    add_header X-Robots-Tag "noindex, nofollow" always;

    location = /api/v1/subscriptions/webhooks/abacatepay {
        access_log off;
        proxy_pass http://127.0.0.1:8054/api/v1/subscriptions/webhooks/abacatepay;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/v1/ {
        proxy_pass http://127.0.0.1:8054/api/v1/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 180s;
    }

    location / {
        proxy_pass http://127.0.0.1:3065;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

docker rm -f moy-cc-preview-guard 2>/dev/null || true
docker run -d \
  --name moy-cc-preview-guard \
  --network host \
  -v /home/olyvyus/moy/staging/nginx-control-center-preview.conf:/etc/nginx/conf.d/default.conf:ro \
  nginx:alpine \
  sh -c "sed -i \"s/listen 80;/listen 3064;/\" /etc/nginx/conf.d/default.conf && exec nginx -g \"daemon off;\""

sleep 2
echo "=== PREVIEW STATUS ==="
curl -sI -m 5 http://127.0.0.1:3064/ | head -n 8
