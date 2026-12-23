# YearBook

**사진으로 돌아보는 나의 한 해.** 월마다 사진 한두 장과 짧은 글을 고르면, 작은 기린이 1월부터 12월까지 걸으며 일 년을 보여 주는 연말 결산 웹앱입니다.

**[바로 써 보기 →](https://main.dptol0oi22j2z.amplifyapp.com/)** 가입이나 설치 없이 브라우저에서 열립니다.

![YearBook 첫 화면](og.png)

## 이렇게 써요

1. **사진 고르기**: 1월부터 12월까지 카드를 옆으로 밀며 달마다 사진을 2장까지 넣습니다.
2. **글 남기기**: 사진 아래에 그 달의 기록을 4개까지 적습니다.
3. **재생하기**: 기린이 걷는 동안 달이 바뀌고, 고른 사진과 글이 차례로 나타납니다.
4. **영상 저장**: 끝 화면에서 영상 파일로 내려받습니다.

![사진 고르기 화면](docs/cards.png)

## 계절이 바뀌어요

달에 따라 하늘과 땅의 색, 떨어지는 것, 기린의 옷차림이 함께 바뀝니다.

| 겨울 (12 · 1 · 2월) | 봄 (3 · 4 · 5월) |
|---|---|
| ![겨울 재생 화면](docs/winter.png) | ![봄 재생 화면](docs/spring.png) |
| 눈, 귀마개와 빨간 목도리 | 벚꽃, 화관과 분홍 목도리 |

| 여름 (6 · 7 · 8월) | 가을 (9 · 10 · 11월) |
|---|---|
| ![여름 재생 화면](docs/summer.png) | ![가을 재생 화면](docs/autumn.png) |
| 햇빛, 밀짚모자 | 단풍, 베레모와 겨자색 목도리 |

화면 속 사진은 README용으로 그린 예시 그림입니다.

## 그 밖의 기능

- **올해의 이슈**: 2026년의 월별 주요 뉴스가 미리 채워져 있어 기억을 떠올리는 데 도움이 됩니다. 필요 없는 뉴스는 지우고 나만의 사건을 더할 수 있습니다.
- **글 끄기**: 재생 중에 글을 숨기고 사진만 볼 수 있습니다. 저장하는 영상에도 똑같이 적용됩니다.
- **휴대폰 화면**: 화면 폭에 맞춰 배치가 바뀌고, 세로 화면에서는 영상도 세로(720×1280)로 저장됩니다.
- **키보드 조작**: 재생 화면에서 `Space`는 재생과 일시정지, `←` `→`는 달 이동, `Esc`는 편집 화면으로 돌아가기입니다.

<img src="docs/mobile-play.png" alt="휴대폰 재생 화면" width="260">

## 사진은 내 기기에만 남아요

사진과 글은 서버로 보내지 않고 지금 쓰는 브라우저에만 저장합니다. 그래서 다른 기기나 다른 브라우저에서는 보이지 않고, 브라우저의 사이트 데이터를 지우면 함께 사라집니다. 오래 간직하려면 영상으로 저장해 두세요.

## 로컬에서 실행하기

빌드 과정이 없는 정적 사이트라, 폴더를 웹 서버로 열기만 하면 됩니다.

```bash
git clone https://github.com/yerin-04/YearBook.git
cd YearBook
python -m http.server 5173
```

브라우저에서 `http://localhost:5173`을 엽니다.

## 만든 방법

프레임워크 없이 HTML, CSS, JavaScript로 만들었습니다.

| 부분 | 사용한 것 |
|---|---|
| 기린, 계절 효과, 배경 | Canvas 2D |
| 사진 저장 | IndexedDB (긴 변이 2000px을 넘으면 줄여서 저장) |
| 글, 이슈, 설정 저장 | localStorage |
| 영상 저장 | WebCodecs와 [mp4-muxer](https://github.com/Vanilagy/mp4-muxer). 지원하지 않는 브라우저에서는 MediaRecorder로 실시간 녹화 |
| 글씨체 | [Bagel Fat One](https://fonts.google.com/specimen/Bagel+Fat+One), [Pretendard](https://github.com/orioncactus/pretendard) |
| 배포 | AWS Amplify Hosting (`main`에 푸시하면 자동 배포) |

```
index.html   화면 구조
style.css    디자인
app.js       사진·글 편집, 재생, 영상 저장
news.js      올해의 이슈에 채워 둔 월별 뉴스
docs/        README 이미지
```

`news.js`의 뉴스는 위키백과 영문판의 [2026](https://en.wikipedia.org/wiki/2026)과 [2026 in South Korea](https://en.wikipedia.org/wiki/2026_in_South_Korea) 문서를 참고해 정리했습니다.
