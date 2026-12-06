-- Kavijam goes global: a 3-line quick jam with a word limit, and a launch list
-- of world languages. Earlier languages stay valid so older poems keep theirs.

alter table public.jams drop constraint if exists jams_form_check;
alter table public.jams add constraint jams_form_check
  check (form in ('quick', 'haiku', 'tanka', 'kural', 'doha', 'sher', 'ghazal', 'shloka', 'free'));

create or replace function public.form_line_count(p_form text, p_requested int)
returns int language sql immutable as $$
  select case p_form
    when 'quick' then 3
    when 'haiku' then 3
    when 'tanka' then 5
    when 'kural' then 2
    when 'doha' then 2
    when 'sher' then 2
    when 'shloka' then 4
    -- A ghazal is 3 to 6 couplets.
    when 'ghazal' then greatest(6, least(12, (coalesce(p_requested, 10) / 2) * 2))
    else greatest(2, least(12, coalesce(p_requested, 4)))
  end;
$$;

-- Launch languages first, then the earlier ones, then 'mixed'.
create or replace function public.known_languages()
returns text[] language sql immutable as $$
  select array['en','es','fr','pt','de','ar','hi','zh','ja','id',
               'bn','mr','te','ta','gu','ur','kn','or','ml','pa','as','mai','sat','ks','ne','sd','kok','doi','mni','brx','sa',
               'mixed'];
$$;

alter table public.jams drop constraint if exists jams_language_check;
alter table public.jams add constraint jams_language_check
  check (language = any (public.known_languages()));

alter table public.profiles drop constraint if exists profiles_languages_check;
alter table public.profiles add constraint profiles_languages_check check (
  languages <@ public.known_languages() and not ('mixed' = any (languages)) and cardinality(languages) <= 10
);

-- A quick jam line holds at most 17 words. Text with no spaces (Chinese,
-- Japanese) counts as one word, and the 200-character limit still applies.
create or replace function public.check_line_words()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select form from public.jams where id = new.jam_id) = 'quick'
     and coalesce(array_length(regexp_split_to_array(btrim(new.body), '\s+'), 1), 0) > 17 then
    raise exception 'a quick jam line can have at most 17 words' using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists lines_word_limit on public.lines;
create trigger lines_word_limit before insert on public.lines
  for each row execute function public.check_line_words();

alter table public.jams alter column form set default 'quick';
