#!/usr/bin/env bash
# ============================================================================
# AKTUAL MEDIA — DEPLOY & VERIFY SCRIPT ZA gnk-asg.hr
# ----------------------------------------------------------------------------
# Sve naredbe na jednom mjestu za informatičara.
# Usage:
#   ./DEPLOY-COMMANDS.sh verify     # samo verifikacija (nakon uploada)
#   ./DEPLOY-COMMANDS.sh test       # brzi HTTP testovi
#   ./DEPLOY-COMMANDS.sh seo        # SEO provjera (headers, canonical)
#   ./DEPLOY-COMMANDS.sh rss        # provjera RSS fidova
#   ./DEPLOY-COMMANDS.sh all        # sve odjednom
# ============================================================================

set -euo pipefail

BASE="https://gnk-asg.hr/aktual-media"
GREEN="\033[0;32m"
RED="\033[0;31m"
YELLOW="\033[1;33m"
NC="\033[0m"

ok()   { echo -e "${GREEN}✓ $1${NC}"; }
fail() { echo -e "${RED}✗ $1${NC}"; }
info() { echo -e "${YELLOW}→ $1${NC}"; }

check_url() {
  local url="$1"
  local expect="${2:-200}"
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 15 "$url" || echo "000")
  if [[ "$code" == "$expect" ]] || [[ "$expect" == "any" && "$code" =~ ^(200|301|302)$ ]]; then
    ok "[$code] $url"
  else
    fail "[$code] $url (očekivano $expect)"
  fi
}

cmd_verify() {
  echo "=== VERIFIKACIJA ENDPOINTA ==="
  check_url "$BASE/svjetska-mreza.html" 200
  check_url "$BASE/pro-ideje.html" 200
  check_url "$BASE/network.html" 200
  check_url "$BASE/sitemap.xml" 200
  check_url "$BASE/favicon.svg" 200
  check_url "$BASE/rss-feeds/rss-feeds.csv" 200
  check_url "$BASE/rss-feeds/rss-feeds-flat.json" 200
  check_url "$BASE/rss-feeds/all-rss-feeds.json" 200
  check_url "$BASE/rss-feeds/aktual-media-rss.opml" 200

  echo ""
  echo "=== SHORT-ROUTE REDIRECTI (301) ==="
  check_url "$BASE/ideje" 301
  check_url "$BASE/pro-ideje" 301
  check_url "$BASE/100-ideja" 301
  check_url "$BASE/mreza" 301
  check_url "$BASE/portal" 301

  echo ""
  echo "=== ROOT DIR ==="
  check_url "$BASE/" 200
}

cmd_test() {
  echo "=== BRZI TESTOVI SADRŽAJA ==="
  local ideas
  ideas=$(curl -s --max-time 15 "$BASE/pro-ideje.html" | grep -c 'class="idea"' || echo "0")
  if [[ "$ideas" -ge 100 ]]; then
    ok "Pro-ideje sadrži $ideas ideja (>=100)"
  else
    fail "Pro-ideje sadrži samo $ideas ideja (treba >=100)"
  fi

  local canon
  canon=$(curl -s --max-time 15 "$BASE/svjetska-mreza.html" | grep -c 'gnk-asg.hr/aktual-media' || echo "0")
  if [[ "$canon" -ge 5 ]]; then
    ok "Canonical URL prisutan ($canon puta)"
  else
    fail "Canonical URL slab ($canon puta, treba >=5)"
  fi

  local countries
  countries=$(curl -s --max-time 15 "$BASE/network.html" | grep -c 'class="country' || echo "0")
  if [[ "$countries" -ge 100 ]]; then
    ok "Network.html ima $countries country elemenata"
  else
    fail "Network.html ima samo $countries country elemenata"
  fi
}

cmd_seo() {
  echo "=== SEO & SIGURNOSNI HEADERI ==="
  local headers
  headers=$(curl -sI --max-time 15 "$BASE/svjetska-mreza.html")
  
  for h in "Strict-Transport-Security" "X-Content-Type-Options" "X-Frame-Options" "Referrer-Policy" "Permissions-Policy" "Content-Security-Policy"; do
    if echo "$headers" | grep -qi "$h"; then
      ok "$h: prisutan"
    else
      fail "$h: NEDOSTAJE"
    fi
  done

  echo ""
  echo "=== SITEMAP ==="
  if curl -s --max-time 15 "$BASE/sitemap.xml" | grep -q '<urlset'; then
    ok "sitemap.xml je validan XML"
  else
    fail "sitemap.xml nije validan"
  fi

  echo ""
  echo "=== ROBOTS.TXT ==="
  if curl -s --max-time 15 "$BASE/robots-aktual-media.txt" | grep -q 'User-agent'; then
    ok "robots-aktual-media.txt prisutan"
  else
    info "Napomena: provjeri jeli preimenovan u robots.txt u root direktoriju"
  fi
}

cmd_rss() {
  echo "=== RSS FIDOVI ==="
  local csv_lines
  csv_lines=$(curl -s --max-time 30 "$BASE/rss-feeds/rss-feeds.csv" | wc -l)
  if [[ "$csv_lines" -ge 405 ]]; then
    ok "rss-feeds.csv: $csv_lines redaka (očekivano ~406)"
  else
    fail "rss-feeds.csv: $csv_lines redaka (treba ~406)"
  fi

  local json_size
  json_size=$(curl -s --max-time 30 "$BASE/rss-feeds/rss-feeds-flat.json" | wc -c)
  if [[ "$json_size" -ge 100000 ]]; then
    ok "rss-feeds-flat.json: $json_size bajtova"
  else
    fail "rss-feeds-flat.json: $json_size bajtova (premalo)"
  fi

  echo ""
  echo "=== PRVIH 5 FIDOVA ==="
  curl -s --max-time 15 "$BASE/rss-feeds/rss-feeds.csv" | head -6 | column -t -s,
}

cmd_https() {
  echo "=== HTTPS REDIRECT ==="
  local loc
  loc=$(curl -sI --max-time 15 "http://gnk-asg.hr/aktual-media/" | grep -i '^location' | tr -d '\r' || echo "")
  if [[ -n "$loc" ]]; then
    ok "HTTP → HTTPS redirect: $loc"
  else
    info "Napomena: HTTP redirect možda rješava Cloudflare (Flexible SSL mode)"
  fi
}

cmd_all() {
  cmd_verify
  echo ""
  cmd_test
  echo ""
  cmd_seo
  echo ""
  cmd_rss
  echo ""
  cmd_https
  echo ""
  echo "=== GOTOVO ==="
}

case "${1:-all}" in
  verify) cmd_verify ;;
  test)   cmd_test ;;
  seo)    cmd_seo ;;
  rss)    cmd_rss ;;
  https)  cmd_https ;;
  all)    cmd_all ;;
  *)
    echo "Usage: $0 {verify|test|seo|rss|https|all}"
    exit 1
    ;;
esac
