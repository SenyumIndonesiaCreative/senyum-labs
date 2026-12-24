# Shared by save.sh and restore.sh: which project it is about, and how to reach it.
# Needs SUPABASE_PROJECT, SUPABASE_DB_PASSWORD and SUPABASE_SECRET_KEY. The last two are never printed.
export SUPABASE_URL="${SUPABASE_URL:-https://$SUPABASE_PROJECT.supabase.co}"
export PGPASSWORD="$SUPABASE_DB_PASSWORD" PGPORT="${PGPORT:-5432}" PGDATABASE=postgres PGCONNECT_TIMEOUT=15
export PGUSER="${PGUSER:-postgres.$SUPABASE_PROJECT}"

ask() { psql -X -A -t -v ON_ERROR_STOP=1 "$@"; }

# GitHub can't reach the database itself (that needs IPv6), only the way in that Supabase shares between
# projects. There are two of those in Singapore, and a project belongs to one of them.
if [ -z "${PGHOST:-}" ]; then
  export PGSSLMODE=require
  for n in 1 0; do
    export PGHOST="aws-$n-ap-southeast-1.pooler.supabase.com"
    if said=$(ask -c 'select 1' 2>&1); then break; fi
    echo "$PGHOST: $said" >&2
    PGHOST=
  done
  if [ -z "$PGHOST" ]; then
    echo 'Could not reach the database. Is SUPABASE_DB_PASSWORD still right, and is the project awake?' >&2
    exit 1
  fi
fi
