#!/bin/bash
# One-time move of the server from one app folder (/opt/jhola) to release directories:
#
#   /opt/jhola/releases/<sha>/   /opt/jhola/shared/   /opt/jhola/current -> releases/<sha>
#
# Run by deploy/deploy.sh (with sudo) before the first release-directory deploy; safe to run again.
# It prepares /opt/jhola/shared and points /opt/jhola/current at the old app folder itself, so the new
# unit (which runs current) serves the same build if it restarts before the first release is ready, and
# `jhola-deploy rollback` can go back to it. The old files stay until you remove them (the command is
# printed at the end; after that, the old folder is no longer a rollback target).

set -euo pipefail
ROOT=/opt/jhola
SHARED=$ROOT/shared

if [[ -L $ROOT/current ]]; then
  echo "→ Already on release directories ($(readlink "$ROOT/current"))"
  exit 0
fi

echo "→ Preparing $SHARED"
mkdir -p "$SHARED/outbox" "$ROOT/releases"
if [[ -f $ROOT/.env.production.local && ! -f $SHARED/.env.production.local ]]; then
  cp -p "$ROOT/.env.production.local" "$SHARED/.env.production.local"
  echo "→ Copied the secrets to $SHARED/.env.production.local (the old copy stays until cleanup)"
fi
chown -R jhola:jhola "$SHARED" "$ROOT/releases"
ln -sfn "$ROOT" "$ROOT/current"
echo "→ $ROOT/current points at the old app folder until the first release"
chmod 600 "$SHARED/.env.production.local" 2>/dev/null || true
echo "✓ Ready. Once a release is serving and you won't roll back to the old folder, its files can go:"
echo "  sudo find $ROOT -mindepth 1 -maxdepth 1 ! -name releases ! -name shared ! -name current -exec rm -rf {} +"
