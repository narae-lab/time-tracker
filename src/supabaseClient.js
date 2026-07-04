import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.error(
    "Supabase 환경변수가 설정되지 않았습니다. .env 파일(로컬) 또는 GitHub Actions secrets(배포)를 확인하세요."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
