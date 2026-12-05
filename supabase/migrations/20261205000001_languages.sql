-- English plus the 22 languages of India's Eighth Schedule, and 'mixed'.
-- Keep in sync with LANGUAGES in src/lib/forms.ts.
alter table public.jams drop constraint if exists jams_language_check;
alter table public.jams add constraint jams_language_check check (language in (
  'en','hi','bn','mr','te','ta','gu','ur','kn','or','ml','pa','as','mai','sat','ks','ne','sd','kok','doi','mni','brx','sa','mixed'
));

-- Profile languages may only name known languages (at most 10).
update public.profiles
  set languages = array(select l from unnest(languages) l where l = any (array['en','hi','bn','mr','te','ta','gu','ur','kn','or','ml','pa','as','mai','sat','ks','ne','sd','kok','doi','mni','brx','sa','mixed']) and l <> 'mixed');
alter table public.profiles add constraint profiles_languages_check check (
  languages <@ array['en','hi','bn','mr','te','ta','gu','ur','kn','or','ml','pa','as','mai','sat','ks','ne','sd','kok','doi','mni','brx','sa','mixed']::text[] and not ('mixed' = any (languages)) and cardinality(languages) <= 10
);
