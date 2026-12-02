#!/usr/bin/env bash
set -euo pipefail

# Oracle Cloud Ubuntu VDS İlk Kurulum Betiği (api.iotaim.com)
# Sunucu üzerinde root veya sudo yetkisiyle bir kez çalıştırılır:
#   sudo bash vds-init.sh

export DEBIAN_FRONTEND=noninteractive

echo "==> 1. Sistem güncelleniyor..."
apt-get update -y
apt-get install -y curl ca-certificates iptables-persistent

if ! command -v docker >/dev/null 2>&1; then
  echo "==> 2. Docker kuruluyor..."
  curl -fsSL https://get.docker.com | sh
else
  echo "==> 2. Docker zaten kurulu."
fi

if id "ubuntu" >/dev/null 2>&1; then
  usermod -aG docker ubuntu
fi

echo "==> 3. Oracle Cloud Ubuntu iptables (80 ve 443 portları) açılıyor..."
iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -m state --state NEW -p tcp --dport 80 -j ACCEPT
iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -m state --state NEW -p tcp --dport 443 -j ACCEPT
netfilter-persistent save || true

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp
  ufw allow 443/tcp
fi

echo "==> 4. /opt/iotaim-api dizinleri hazırlanıyor..."
mkdir -p /opt/iotaim-api/backend /opt/iotaim-api/deploy
if id "ubuntu" >/dev/null 2>&1; then
  chown -R ubuntu:ubuntu /opt/iotaim-api
fi

echo
echo "Kurulum tamamlandı!"
echo "Sonraki adımlar:"
echo "  1. /opt/iotaim-api/backend/.env dosyasını oluşturup TURNSTILE_SECRET_KEY değerini girin."
echo "  2. OCI Security List panelinden 80 ve 443 TCP portlarına izin verin."
echo "  3. Çıkış yapıp tekrar SSH ile bağlanın (docker grubu aktif olsun)."
