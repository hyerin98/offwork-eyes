// What the character says every 30-60 seconds (renderer.js FACE_GAP): a line
// for the current expression. Keep each line within about 15 characters so it
// fits the bubble.
window.Lines = {
  // Keys match shapes.js. "circle" also gets today's weekday lines.
  faces: {
    circle: ['출근은 어찌저찌 했어요'],
    sleepy: ['눈 뜨고 자는 중', '커피 수혈 시급함', 'zZZ. . .'],
    angry: ['그럼 너가 해!', '참을 인 세 번....', '화딱지가 난다!', '어쩌라구요.'],
    meh: ['네네. 다 맞습니다.(아님)', '확인했습니다(안함)', '넵(안들음)'],
    side: ['상사 온다. 일하는 척', '딴짓 중....', '팀장님 어디 감?'],
    surprised: ['제가요??', '엥?', '갑자기요??', '왜 그렇게 됐죠??', '잘못 들었습니다?'],
    crush: ['저녁 뭐 먹지?!', '점심 뭐 먹지?!', '퇴근 10초 전!'],
    blank: ['여긴 어디. 나는 누구.', '모니터만 바라봐. . .', '네? 다시 한 번만..', '뭐라고..하셨죠..?'],
    sparkle: ['오늘 무조건 칼퇴!', '잘하고 있어!!', '난 원래 멋져'],
    payday: ['오늘 저녁은 소고기?!', '오늘만 플렉스', '월급 스쳐 지나감'],
    meeting: ['회의 언제 끝나...', '그저 끄덕이기만 해', '회의를 위한 회의', '제 의견은 퇴근'],
    overtime: ['집이 어디였더라', '회사가 내 집인가보다', '내일의 내가 하겠지'],
  },
  // instead of faces while the bubble shows the clock (renderer.js phaseAt),
  // one every 5 minutes: after work, from 07:00 until the workday, rest days.
  // The first line of each is said as the phase begins.
  phases: {
    night: ['무언가를 하고 있군요?', '무엇을 하고 있나요?', '아직 집에 안 갔어요?', '내일의 내가 하겠지', '이제 그만 쉬어요', '야근 수당 나오나요?'],
    morning: ['슬슬 출근하셔야죠!', '일어났어요?', '지각하면 안 돼요!', '오늘도 힘내요!'],
    rest: ['출근 안 하시는 날인가요?', '오늘은 푹 쉬어요', '쉬는 날엔 쉬어야죠', '쉬는 날 맞죠?'],
  },
  // when the New Year look has changed: one list per look, in the order of
  // sheep.js LOOKS (the last one is the sheep speaking)
  sheep: [
    ['모자 쓰니 따끈해~', '귀까지 포근포근!'],
    ['나 양 같아? 매에~', '킁킁, 떡국 냄새!'],
    ['화난 거 아니고 뿔!', '내 뿔 좀 멋지지?'],
    ['새해 복 많이 받으매~', '나도 퇴근할래매~'],
  ],
  // added to faces.circle by the day of the week (0 = Sunday)
  weekdays: [
    ['주말에 왜 켰어요?', '오늘 출근했어요?!'],
    ['아직 월요일인가요?', '주말 어디 갔나요?'],
    ['아직 화요일인가요?', '월요일 아니라 다행'],
    ['아직 수요일인가요?', '이제 반 왔어요'],
    ['내일 금요일인가요?', '금요일이 보여요'],
    ['드디어 금요일인가요?', '퇴근하면 주말!'],
    ['주말에 왜 켰어요?', '오늘 출근했어요?!'],
  ],
};
