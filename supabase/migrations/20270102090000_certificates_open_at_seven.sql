-- A certificate opens for its owner once they have seven posts that visitors can see (DPT, 2027-01-02).
-- Until then the database doesn't even give them the link. Reviewers and admins still see every one,
-- so that they can give it ahead of time. Keep the number equal to OPENS_AT in app/house/posts.ts.

create function private.certificates_open(whose uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 7 from public.posts where author = whose and status = 'published' and hidden is null
$$;
revoke execute on function private.certificates_open(uuid) from public, anon, authenticated;
-- The rule below asks it as whoever is reading.
grant execute on function private.certificates_open(uuid) to authenticated;

drop policy "People read their own certificates, reviewers read everyone's" on public.certificates;
create policy "People read their own open certificates, reviewers read everyone's" on public.certificates
  for select to authenticated using (
    (person = (select auth.uid()) and (select private.certificates_open((select auth.uid()))))
    or (select private.is_reviewer())
  );
