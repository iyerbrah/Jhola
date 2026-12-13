#!/bin/zsh
# Deploy Jhola from this Mac: installs the server's own files (the systemd unit and jhola-deploy), moves
# the server to release directories the first time, then deploys this commit through jhola-deploy, the
# same way GitHub Actions does, and checks the public site.
#
# Normally you don't need this: merging a PR into main deploys automatically (.github/workflows/deploy.yml).
# Use it after changing deploy/jhola.service or deploy/server/jhola-deploy (only this script installs
# them), or if GitHub Actions is down. It deploys the commit checked out here, which must be on main on
# GitHub. Run from anywhere in the project:
#
#   DEPLOY_HOST=<server address> deploy/deploy.sh   # deploys to ram@<server address>
#   (jhola.ramiyer.tech itself goes through Cloudflare's proxy, which doesn't pass SSH)
#   deploy/deploy.sh other@some-host    # or somewhere else
#
# The server asks once for ram's own password (for sudo), not the root password.
# Secrets stay on the server in /opt/jhola/shared/.env.production.local and are never copied.

set -euo pipefail
HOST=${1:-ram@${DEPLOY_HOST:?set DEPLOY_HOST to the server address, or pass user@host}}
SITE=https://jhola.ramiyer.tech
cd "${0:A:h}/.."
export PATH="$HOME/.local/node/bin:$PATH"

SHA=$(git rev-parse HEAD)
git fetch --quiet origin main
if ! git merge-base --is-ancestor "$SHA" origin/main; then
  echo "This commit ($SHA) isn't on main on GitHub yet: merge or push it first." >&2
  exit 1
fi

echo "→ Running tests"
npx vitest run --silent

echo "→ Copying the server files to $HOST"
ssh "$HOST" 'mkdir -p ~/jhola-install'
scp -q deploy/jhola.service deploy/server/jhola-deploy deploy/server/migrate-to-releases.sh "$HOST:jhola-install/"

echo "→ Installing them and deploying $SHA (sudo asks for your server user's password)"
ssh -t "$HOST" "set -e
  sudo install -o root -g root -m 755 ~/jhola-install/jhola-deploy /usr/local/sbin/jhola-deploy
  sudo bash ~/jhola-install/migrate-to-releases.sh
  sudo cp ~/jhola-install/jhola.service /etc/systemd/system/jhola.service
  sudo systemctl daemon-reload
  sudo systemctl enable --quiet jhola
  sudo /usr/local/sbin/jhola-deploy $SHA"

if [[ -z "${1:-}" ]]; then
  echo "→ Checking $SITE"
  curl -fsS -o /dev/null -w "→ Public site: HTTP %{http_code} in %{time_total}s\n" "$SITE/"
  curl -fsS "$SITE/api/health" && echo
fi

echo "✓ Deployed"
