#!/usr/bin/env bash
# Copies everything people made into the folder "house": the data, and the portraits.
set -euo pipefail
. ./project.sh

rm -rf house
mkdir -p house/portraits
# Only people and what they wrote. Nobody's open sessions, and nothing that Supabase looks after itself.
docker run --rm --network host -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD -e PGDATABASE -e PGSSLMODE postgres:17-alpine \
  pg_dump --data-only --no-owner -t auth.users -t auth.identities -t 'public.*' > house/data.sql

ask -c "select name from storage.objects where bucket_id = 'portraits' order by name" > house/portraits.txt
while IFS= read -r name; do
  curl -sS --fail --retry 3 --create-dirs -H "apikey: $SUPABASE_SECRET_KEY" \
    -o "house/portraits/$name" "$SUPABASE_URL/storage/v1/object/authenticated/portraits/$name"
done < house/portraits.txt

# How many there were, so a restore can check that nobody is missing.
ask -c "select (select count(*) from public.profiles) || ' people, '
  || (select count(*) from storage.objects where bucket_id = 'portraits') || ' portrait files'" | tee house/counts.txt
