-- More forms from Indian languages: doha, sher, ghazal and shloka.
alter table public.jams drop constraint if exists jams_form_check;
alter table public.jams add constraint jams_form_check
  check (form in ('haiku', 'tanka', 'kural', 'doha', 'sher', 'ghazal', 'shloka', 'free'));

create or replace function public.form_line_count(p_form text, p_requested int)
returns int language sql immutable as $$
  select case p_form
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
