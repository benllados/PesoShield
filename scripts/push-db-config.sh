#!/bin/bash
# Sends supabase/config.toml to the public site's accounts service. Password
# emails go out through a Gmail account, with an app password made at
# https://myaccount.google.com/apppasswords. Neither is stored on this computer.
set -euo pipefail
cd "$(dirname "$0")/.."
read -rp 'Gmail address that sends the emails: ' SMTP_USER
read -rsp 'Its 16-letter app password (hidden while you type or paste): ' SMTP_PASS
echo
SMTP_PASS=${SMTP_PASS//[[:space:]]/}
[[ ${#SMTP_PASS} -eq 16 ]] || { echo 'An app password has 16 letters. Nothing was changed.'; exit 1; }
export SMTP_USER SMTP_PASS
npx supabase config push --remote=lzjdrkoskmehucgyupib --yes --output-format text < /dev/null
