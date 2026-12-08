// Uppgifter för Supabase-projektet (Project Settings → API Keys).
// Den publika nyckeln (sb_publishable_…) är gjord för att ligga i webbsidan och är inte hemlig.
// Skyddet sköts av reglerna i databasen (se supabase/setup.sql).
// Lägg ALDRIG in den hemliga nyckeln (sb_secret_…) här.
// Töm båda värdena för att köra sidan i demoläge.
export const supabaseConfig = {
  url: "https://jkshlftnofohjgpbzjzm.supabase.co",
  publishableKey: "sb_publishable_nOd12BScCmkS8jecoA0p4w_G6Md-B1L",
};
