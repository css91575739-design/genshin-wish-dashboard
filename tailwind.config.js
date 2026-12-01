/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bgMain: '#1e2230',      // 전체 배경 다크 네이비
        bgCard: '#25293a',      // 카드 배경색
        bgSubCard: '#1b1e2b',   // 카드 내부 박스 배경
        accentBlue: '#4e7cff',  // 강조 블루 (토글 및 버튼)
        star5: '#ffb13f',       // 5성 골드
        star4: '#a256e1',       // 4성 퍼플
      },
    },
  },
  plugins: [],
}