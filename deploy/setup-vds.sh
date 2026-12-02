#!/usr/bin/env bash
set -euo pipefail

# Tek Komutla Oracle Cloud VDS Kurulumu ve İlk API Yayını
# Kullanım: bash deploy/setup-vds.sh [opsiyonel-ssh-key-yolu]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
VDS_USER="${VDS_USER:-ubuntu}"
VDS_HOST="${VDS_HOST:-129.80.133.236}"
VDS_PORT="${VDS_PORT:-22}"

KEY_PATH="${1:-}"
if [ -z "$KEY_PATH" ]; then
  KEY_PATH="$(find "$HOME" -maxdepth 5 \( -path "*oracle_vds*/*.key" -o -name "ssh-key-*.key" \) -printf '%T@ %p\n' 2>/dev/null | sort -nr | head -n 1 | cut -d' ' -f2- || true)"
fi

if [ -z "$KEY_PATH" ] || [ ! -f "$KEY_PATH" ]; then
  echo "HATA: ssh-key-*.key bulunamadı. Kullanım: bash deploy/setup-vds.sh /tam/yol/ssh-key.key"
  exit 1
fi

chmod 600 "$KEY_PATH"
SSH_OPTS=(-i "$KEY_PATH" -p "$VDS_PORT" -o StrictHostKeyChecking=accept-new)

echo "==> 1/4: vds-init.sh VDS'e gönderiliyor ve çalıştırılıyor ($VDS_HOST)..."
scp -P "$VDS_PORT" -i "$KEY_PATH" -o StrictHostKeyChecking=accept-new \
  "$SCRIPT_DIR/vds-init.sh" "$VDS_USER@$VDS_HOST:~/vds-init.sh"
ssh "${SSH_OPTS[@]}" "$VDS_USER@$VDS_HOST" "sudo bash ~/vds-init.sh"

echo "==> 2/4: backend/ ve deploy/ dosyaları senkronize ediliyor..."
rsync -az --delete --exclude '.env' \
  -e "ssh -i $KEY_PATH -p $VDS_PORT -o StrictHostKeyChecking=accept-new" \
  "$ROOT_DIR/backend/" "$VDS_USER@$VDS_HOST:/opt/iotaim-api/backend/"
rsync -az --delete \
  -e "ssh -i $KEY_PATH -p $VDS_PORT -o StrictHostKeyChecking=accept-new" \
  "$ROOT_DIR/deploy/" "$VDS_USER@$VDS_HOST:/opt/iotaim-api/deploy/"

if [ -f "$ROOT_DIR/backend/.env" ]; then
  echo "==> 3/4: backend/.env VDS'e kopyalanıyor..."
  scp -P "$VDS_PORT" -i "$KEY_PATH" -o StrictHostKeyChecking=accept-new \
    "$ROOT_DIR/backend/.env" "$VDS_USER@$VDS_HOST:/opt/iotaim-api/backend/.env"
fi

echo "==> 4/4: Docker + Caddy + FastAPI ayağa kaldırılıyor..."
ssh "${SSH_OPTS[@]}" "$VDS_USER@$VDS_HOST" "cd /opt/iotaim-api/deploy && sudo docker compose up -d --build"

echo
echo "TAMAMLANDI! VDS kuruldu ve api.iotaim.com servisi başlatıldı."
