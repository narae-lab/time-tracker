# 타임트래커

30분 단위 시간 기록 + 카테고리 분류 + 습관 체크 + 주간 통계. Google 로그인으로 기기 간 동기화.

## 배포 전에 반드시 해야 하는 설정 (순서대로)

### 1. Supabase 테이블 생성
1. Supabase 대시보드 → 기존 FitLog/GoalLog 프로젝트 선택 (또는 새 프로젝트)
2. SQL Editor → `supabase/schema.sql` 내용 전체 복사해서 실행

### 2. Google 로그인 활성화 확인
FitLog/GoalLog에서 이미 Google OAuth를 설정했다면 이 단계는 대부분 완료된 상태입니다. 아래만 추가로 확인하세요.
1. Supabase 대시보드 → Authentication → URL Configuration
2. **Redirect URLs**에 다음 주소 추가:
   ```
   https://narae-lab.github.io/time-tracker/
   ```

### 3. GitHub 저장소 secrets 등록
1. 저장소 → Settings → Secrets and variables → Actions
2. 다음 2개를 New repository secret으로 추가:
   - `VITE_SUPABASE_URL` — Supabase 프로젝트 URL
   - `VITE_SUPABASE_ANON_KEY` — Supabase anon(public) key
   (둘 다 Supabase 대시보드 → Project Settings → API 에서 확인)

### 4. GitHub Pages 소스 설정
1. 저장소 → Settings → Pages
2. Source를 **GitHub Actions**로 설정

### 5. 코드 푸시
```bash
git init
git add .
git commit -m "init time tracker"
git branch -M main
git remote add origin https://github.com/narae-lab/time-tracker.git
git push -u origin main
```
푸시하면 `.github/workflows/deploy.yml`이 자동으로 빌드+배포합니다. 완료되면
`https://narae-lab.github.io/time-tracker/` 에서 접속 가능합니다.

## 로컬에서 테스트하고 싶을 때
```bash
npm install
cp .env.example .env   # .env에 실제 Supabase URL/키 입력
npm run dev
```

## 참고
- anon key는 원래 공개되는 키입니다(브라우저에 노출돼도 문제 없음). 실제 데이터 보호는
  `supabase/schema.sql`의 RLS(Row Level Security) 정책이 담당합니다.
- 이 앱은 Claude 아티팩트 버전과 달리 데이터를 Supabase DB에 저장합니다. Claude 아티팩트 버전의
  `window.storage` 데이터는 자동으로 옮겨오지 않습니다(별개 저장소라서요).
