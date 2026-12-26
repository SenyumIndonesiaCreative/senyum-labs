# Backups

These files run in a separate **private** repository, because a copy holds people's email addresses.

## Setting it up

1. In the private repository, put `project.sh`, `save.sh` and `restore.sh` at the top, and `backup.yml` in `.github/workflows/`.
2. Under Settings, Secrets and variables, Actions, add two secrets:

| Name | Where to find it in Supabase |
|---|---|
| `SUPABASE_DB_PASSWORD` | The database password, chosen when the project was made. A forgotten one can be replaced under Database settings |
| `SUPABASE_SECRET_KEY` | Project settings, API keys, a secret key made only for the backup |

3. Open Actions and look at the first run of Backup. It starts by itself when the files arrive, and Run workflow starts another one.

Never put any of these in a chat, or in this public repository.

## Putting a copy back

1. Download `house` from a run in the Actions tab, and unpack it into a folder called `house`.
2. Make a new Supabase project, and apply every file in `supabase/migrations`, oldest first. For a copy made before a migration changed a table, such as `20261226120000` for posts, stop just before that file, do step 3, and apply the rest afterwards.
3. Set `SUPABASE_PROJECT` (the short code in the project's address), `SUPABASE_DB_PASSWORD` and `SUPABASE_SECRET_KEY` to those of the new project, and run `bash restore.sh`. It stops if there is already someone in the project, and at the end it compares the numbers.
4. Turn on Google sign-in in the new project, and change the address and key in `app/house/index.ts`.

Practised on 2026-12-24 on a test copy: two people, their roles and four portrait files came back exactly the same, and one of them signed in and kept writing.
