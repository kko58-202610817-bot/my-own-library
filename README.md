# 서가 (SEOGA) — 도서 검색 & 맞춤 추천

알라딘 Open API로 책을 검색하고, 최근 검색 이력을 바탕으로 ChatGPT API가 맞춤 도서를 추천해주는 웹앱입니다.

- 프론트엔드: 순수 HTML / CSS / JS (`index.html`, `style.css`, `script.js`)
- 백엔드: Netlify Functions (`netlify/functions/*.js`) — API 키를 서버에서만 다뤄서 브라우저에 노출되지 않습니다.
- 데이터베이스: MongoDB Atlas — 검색 이력 저장

## 폴더 구조

```
book-app/
├─ index.html
├─ style.css
├─ script.js
├─ netlify.toml
├─ package.json
├─ .env.example
└─ netlify/
   └─ functions/
      ├─ aladin-search.js   # 알라딘 검색 프록시
      ├─ recommend.js       # OpenAI 기반 추천
      ├─ history.js         # 검색 이력 저장/조회
      └─ db.js              # MongoDB 연결 헬퍼
```

## 1. 사전 준비물

| 항목 | 발급처 |
|---|---|
| 알라딘 TTB 키 | https://www.aladin.co.kr/ttb/wblog_manage.aspx (Open API 가입 후 발급) |
| OpenAI API 키 | https://platform.openai.com/api-keys |
| MongoDB Atlas 연결 문자열 | 이미 계정이 있으니, Atlas 클러스터 > Connect > Drivers 에서 `mongodb+srv://...` 문자열 복사 |

MongoDB Atlas의 **Network Access**에서 `0.0.0.0/0`(모든 IP 허용)을 추가해두세요. Netlify Functions는 고정 IP가 아니라서, 특정 IP만 허용하면 연결이 막힙니다.

## 2. 로컬에서 테스트하기

```bash
npm install
npm install -g netlify-cli   # 최초 1회

cp .env.example .env
# .env 파일을 열어 실제 키 3개를 채워 넣으세요

netlify dev
```

`netlify dev`를 실행하면 프론트엔드와 `netlify/functions`가 함께 로컬(기본 http://localhost:8888)에서 뜹니다.

## 3. GitHub에 올리기

```bash
git init
git add .
git commit -m "init: 도서 검색 & 추천 웹앱"
git branch -M main
git remote add origin <본인의 GitHub 저장소 URL>
git push -u origin main
```

`.env`는 `.gitignore`에 이미 포함되어 있어 커밋되지 않습니다. 실제 키를 절대 GitHub에 올리지 마세요.

## 4. Netlify 배포

1. Netlify 대시보드 → **Add new site → Import an existing project**
2. GitHub 저장소 선택
3. 빌드 설정은 `netlify.toml`이 자동으로 인식하므로 그대로 두면 됩니다.
   - Build command: `npm install`
   - Publish directory: `.`
   - Functions directory: `netlify/functions`
4. **Site configuration → Environment variables** 에서 아래 3개 등록:
   - `ALADIN_API_KEY`
   - `OPENAI_API_KEY`
   - `MONGODB_URI`
   - (선택) `MONGODB_DB` — 지정 안 하면 `book_search_app` 사용
5. Deploy 클릭

배포가 끝나면 `https://<사이트이름>.netlify.app`에서 바로 확인할 수 있습니다.

## 5. 동작 흐름

1. 사용자가 검색창에 입력 → `/.netlify/functions/aladin-search`가 알라딘 API를 호출해 결과 반환
2. 검색할 때마다 `/.netlify/functions/history`(POST)로 검색어를 MongoDB에 저장
3. "맞춤 추천 받기" 클릭 → `/.netlify/functions/recommend`가 MongoDB에서 최근 검색어 최대 10개를 모아 OpenAI에 전달, JSON 형식 추천 결과를 받아 반환

## 6. 참고 / 다음 단계로 고려할 것

- 지금은 검색 이력이 로그인 없이 전체 방문자가 공유하는 구조입니다(MVP 단순화). 사용자별로 나누려면 익명 device id를 만들어 `history`/`recommend` 요청에 함께 실어 보내고, MongoDB 쿼리에 필터를 추가하면 됩니다.
- OpenAI가 추천한 책이 실제로 존재하는지, 절판되지 않았는지 확인하려면 추천 결과를 다시 알라딘 검색에 넣어 검증하는 단계를 추가하는 걸 권장합니다(환각 방지).
- API 호출 비용 관리를 위해 추천 결과를 일정 시간 캐싱하는 것도 고려해보세요.
