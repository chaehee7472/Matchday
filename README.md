# 매치데이

축구 집관 기록과 단관·펍 모아보기를 위한 모바일 우선 웹앱의 프로젝트 뼈대입니다.

## 개발

```bash
npm install
npm run dev
```

## 검사와 빌드

```bash
npm run lint
npm run build
```

## 폴더 구성

- `src/components`: 공통 레이아웃과 UI
- `src/pages`: 화면별 페이지 뼈대
- `src/data`: 정적 데이터
- `src/utils`: 공통 유틸리티
- `src/types`: 공통 타입
- `src/constants`: 경로 등 상수

라우팅은 `react-router-dom`을 사용하며, 날짜 유틸리티는 한국 시간(Asia/Seoul)을 기준으로 합니다. 정적 배포 시 하위 경로 새로고침 처리는 배포 설정 단계에서 구성합니다.
