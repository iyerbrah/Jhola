#!/bin/bash
# Rewrites cloudflare-real-ip.conf from Cloudflare's published ranges. Run from the project folder,
# commit the result, then copy it to the server (see deploy/README.md, "Behind Cloudflare").
set -euo pipefail
out="$(dirname "$0")/cloudflare-real-ip.conf"
v4=$(curl -fsS https://www.cloudflare.com/ips-v4)
v6=$(curl -fsS https://www.cloudflare.com/ips-v6)
[[ -n $v4 && -n $v6 ]] || { echo "Couldn't fetch Cloudflare's ranges." >&2; exit 1; }
{
  sed -n '1,6p' "$out"
  for r in $v4 $v6; do echo "set_real_ip_from $r;"; done
  echo "real_ip_header CF-Connecting-IP;"
} > "$out.new"
mv "$out.new" "$out"
echo "Wrote $out ($(grep -c set_real_ip_from "$out") ranges)"
