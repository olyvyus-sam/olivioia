#!/usr/bin/env bash
# Execute com: sudo bash /home/olyvyus/concurso-ia/scripts/os_hardening_sudo.sh
set -euo pipefail

echo "[1/4] Instalando unattended-upgrades e fail2ban..."
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq unattended-upgrades fail2ban ufw
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "[2/4] Ativando Fail2ban para SSH..."
systemctl enable --now fail2ban

echo "[3/4] Configurando UFW preservando Tailscale e acesso LAN SSH..."
ufw default deny incoming
ufw default allow outgoing
ufw allow in on tailscale0 comment 'Allow full Tailscale VPN'
ufw allow from 192.168.0.0/24 to any port 22 proto tcp comment 'SSH LAN safety'
ufw --force enable
ufw status verbose

echo "[4/4] Aplicando rotacao global de logs do Docker..."
if [ ! -f /etc/docker/daemon.json ]; then
  cat <<'JSON' > /etc/docker/daemon.json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
JSON
  echo "daemon.json criado (sera aplicado no proximo reload/restart do docker)."
fi
echo "OS_HARDENING_COMPLETE"
