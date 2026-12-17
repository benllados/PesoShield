#!/bin/bash
# Saves what Pulso needs in Vercel, for production only. Asks for two keys,
# checks them without spending, and creates the other two secrets itself.
# Nothing is stored on this computer, and the live site changes only at the
# next deployment.
set -euo pipefail
cd "$(dirname "$0")/../.."
DATABASE=https://lzjdrkoskmehucgyupib.supabase.co

# Keys go to curl and vercel through pipes, so they never appear in the list of running programs.
status() { printf 'header = "%s"\n' "${@:2}" | curl -s -o /dev/null -w '%{http_code}' -K - $1 || true; }

read -rsp 'New Exa key (hidden): ' EXA; echo
EXA=${EXA//[[:space:]]/}
# An empty request is refused with 400 when the key is right. It costs nothing.
[[ $(status 'https://api.exa.ai/search -X POST -d {}' "x-api-key: $EXA" 'content-type: application/json') == 400 ]] \
  || { echo 'Exa did not accept that key. Nothing was changed.'; exit 1; }

read -rsp 'Supabase secret key, starts with sb_secret_ (hidden): ' SECRET; echo
SECRET=${SECRET//[[:space:]]/}
[[ $(status "$DATABASE/rest/v1/pulso_topics?select=topic&limit=1" "apikey: $SECRET") == 200 ]] \
  || { echo 'The database did not accept that key. Nothing was changed.'; exit 1; }

save() { printf %s "$2" | vercel env add "$1" production --force "${@:3}" > /dev/null 2>&1 && echo "Saved $1" || { echo "Could not save $1. Run this again."; exit 1; }; }
save EXA_API_KEY "$EXA" --sensitive
save SUPABASE_SECRET_KEY "$SECRET" --sensitive
save PULSO_HASH_SECRET "$(openssl rand -hex 32)" --sensitive
save CRON_SECRET "$(openssl rand -hex 32)" --sensitive
save PULSO_MONTHLY_BUDGET_USD 8 --no-sensitive
echo 'Done. Pulso is not live yet: that happens with the next deployment.'
