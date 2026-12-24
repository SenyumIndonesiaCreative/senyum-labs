#!/usr/bin/env bash
# Puts a backup into a NEW, EMPTY project that already went through supabase/migrations.
# Run it from the folder that holds "house". Needs the same three settings as save.sh, of the new project.
set -euo pipefail

ask() { psql "$SUPABASE_DB_URL" -X -A -t -v ON_ERROR_STOP=1 "$@"; }
if [ "$(ask -c 'select count(*) from public.profiles')" != 0 ]; then
  echo 'There are already people in this project, so nothing was changed.' >&2
  exit 1
fi

# The migrations also fill in a few things of their own. The backup brings those itself.
ask -q --single-transaction \
  -c "set session_replication_role = replica" \
  -c "truncate public.disciplines, public.settings" \
  -c "delete from storage.buckets where id = 'portraits'" \
  -f house/data.sql

while IFS= read -r name; do
  # The first bytes of the file say which of the two kinds it is.
  kind=image/jpeg
  [ "$(head -c 4 "house/portraits/$name")" = RIFF ] && kind=image/webp
  curl -sS --fail --retry 3 -o /dev/null -X POST -H "apikey: $SUPABASE_SECRET_KEY" -H 'x-upsert: true' \
    -H "content-type: $kind" --data-binary "@house/portraits/$name" "$SUPABASE_URL/storage/v1/object/portraits/$name"
done < house/portraits.txt

now=$(ask -c "select (select count(*) from public.profiles) || ' people, '
  || (select count(*) from storage.objects where bucket_id = 'portraits') || ' portrait files'")
echo "Backup: $(cat house/counts.txt)"
echo "Now:    $now"
[ "$now" = "$(cat house/counts.txt)" ]
