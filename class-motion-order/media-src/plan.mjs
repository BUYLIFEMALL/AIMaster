// 영상 대본 — slide: 안내 화면, cap: 자막 띠, motion: 카드 미리보기 실제 움직임, still: 사전 화면 정지 캡처
export const SLIDES = {
  i_title: `<p class="k">AIMaster AI Class · 바이브코딩</p><h1>바이브코딩 모션그래픽 프롬프트</h1><p>카드를 <b>고르고</b> · 내 내용을 <b>채우고</b> · 요청 문장을 <b>복사</b>하면 끝.<br>AI 도구가 움직이는 그래픽 영상으로 만들어 줘요.</p>`,
  i_steps: `<p class="k">시작은 세 단계</p><h1>고르고 · 채우고 · 복사</h1><ol><li>고르기 <small>카드 미리보기를 보고 마음에 드는 장면을 고릅니다</small></li><li>채우기 <small>✏️ 내 내용 넣기로 이름·문구·숫자를 적습니다</small></li><li>복사 <small>완성된 요청 문장을 AI 도구에 붙여 넣습니다</small></li></ol>`,
  i_tool: `<p class="k">붙여 넣으면</p><h1>AI 도구가 영상으로<br>만들어 줘요</h1><p>클로드 코드나 코덱스에 요청 문장을 붙여 넣으면<br>하이퍼프레임(HyperFrames)이 MP4 영상으로 저장합니다.</p>`,
  i_end: `<p class="k">지금 시작해 보세요</p><h1>카드 152가지</h1><p>처음이라면 아래 «처음이세요?» 설치 안내부터 따라 하세요.</p>`,
  s_title: `<p class="k">처음이세요?</p><h1>설치부터 첫 영상까지</h1><p>하이퍼프레임은 무료 오픈소스 도구예요. 내 컴퓨터에서 만들면 크레딧이 들지 않아요.<br>영상을 대신 만들어 줄 AI 코딩 도구 계정은 따로 필요합니다.</p>`,
  s_need: `<p class="k">준비물 4가지</p><ul><li>AI 코딩 도구 <small>클로드 코드(Pro 이상) 또는 코덱스(ChatGPT 계정) 중 하나</small></li><li>Node.js 22 이상 <small>nodejs.org에서 «LTS» 버전</small></li><li>FFmpeg <small>장면 그림을 MP4 영상으로 묶는 포장기</small></li><li>하이퍼프레임 스킬 <small>AI 도구에게 주는 영상 제작 매뉴얼</small></li></ul><p class="note">촬영용 크롬은 처음 렌더할 때 자동으로 내려받아져요.</p>`,
  s_easy: `<p class="k">제일 쉬운 길 · 추천</p><h1>AI 도구에게 준비를 맡기기</h1><ol><li>AI 코딩 도구를 설치하고 로그인합니다</li><li>빈 작업 폴더(예: my-video)에서 AI 도구를 엽니다</li><li>설치 안내의 준비 문장을 그대로 붙여 넣습니다 <small>«실행해도 될까요?»라고 물으면 내용을 보고 허락하면 돼요</small></li></ol>`,
  s_mac: `<p class="k">직접 설치 · 맥</p><ol><li>Node.js <small>nodejs.org에서 LTS 설치 파일 → 확인 <code>node -v</code></small></li><li>FFmpeg <small><code>brew install ffmpeg</code> → 확인 <code>ffmpeg -version</code></small></li><li>AI 도구 하나 <small>클로드 코드 또는 코덱스 설치 명령(아래 글에서 복사)</small></li></ol>`,
  s_win: `<p class="k">직접 설치 · 윈도</p><ol><li>Node.js <small>nodejs.org에서 LTS 설치 파일(.msi) → 새 터미널에서 <code>node -v</code></small></li><li>FFmpeg <small><code>winget install Gyan.FFmpeg</code> → <code>ffmpeg -version</code></small></li><li>AI 도구 하나 <small>클로드 코드 또는 코덱스 설치 명령(아래 글에서 복사)</small></li></ol>`,
  s_skill: `<p class="k">작업 폴더와 스킬</p><ol><li>작업 폴더 만들기 <small><code>mkdir my-video</code> <code>cd my-video</code></small></li><li>그 폴더에서 AI 도구 열기 <small>클로드 코드는 <code>claude</code>, 코덱스는 <code>codex</code></small></li><li>하이퍼프레임 스킬 설치 <small><code>npx hyperframes skills update</code> → AI 도구를 껐다가 다시 열기</small></li></ol>`,
  s_doctor: `<p class="k">준비 점검</p><h1><code>npx hyperframes doctor</code></h1><p>Node.js · FFmpeg · FFprobe · Chrome에 ✓가 뜨면 준비 끝이에요.<br>TTS · BGM · Docker의 ✗는 선택 기능이라 괜찮아요.</p>`,
  s_order: `<p class="k">요청하고 저장하기</p><ol><li>카드의 요청 문장을 복사해 붙여 넣기 <small>클로드 코드 <code>/hyperframes</code> · 코덱스 <code>$hyperframes</code></small></li><li>미리 보기 <small><code>npx hyperframes preview</code></small></li><li>영상 파일로 저장 <small><code>npx hyperframes render --output video.mp4</code></small></li></ol>`,
};
export const CAPS = {
  c_m01: `예시 1 · <b>도시 소개 3D 비행</b> — 미니어처 도시 위를 카메라가 날아요`,
  c_s08: `예시 2 · <b>평면도 → 3D 집 세우기</b> — 선이 그려지고 벽이 올라와요`,
  c_i06: `예시 3 · <b>3D 궤도 갤러리</b> — 사진 카드가 원을 그리며 돌아요`,
  c_list: `1. 고르기 — <b>카드 미리보기</b>를 보고 장면을 고릅니다`,
  c_form: `2. 채우기 — <b>✏️ 내 내용 넣기</b>로 이름·문구를 적습니다`,
  c_ask: `3. 복사 — 완성된 <b>요청 문장</b>을 AI 도구에 붙여 넣습니다`,
  c_start: `자세한 순서와 복사용 명령은 <b>아래 설치 안내 글</b>에 그대로 있어요`,
};
// [종류, 이름, 초, 자막]
export const INTRO = [['slide', 'i_title', 5], ['motion', 'M01', 6, 'c_m01'], ['motion', 'S08', 6, 'c_s08'], ['motion', 'I06', 6, 'c_i06'], ['slide', 'i_steps', 6], ['still', 'list', 6, 'c_list'], ['still', 'form', 6, 'c_form'], ['still', 'ask', 6, 'c_ask'], ['slide', 'i_tool', 5], ['slide', 'i_end', 4]];
export const SETUP = [['slide', 's_title', 6], ['slide', 's_need', 9], ['slide', 's_easy', 8], ['slide', 's_mac', 8], ['slide', 's_win', 8], ['slide', 's_skill', 8], ['slide', 's_doctor', 6], ['slide', 's_order', 8], ['still', 'start', 6, 'c_start']];
