// 매뉴얼 4단계(2026-11-23, 주인님 「페르소나 → 생성 → 글 → 올리기」). 문구는 실제 화면의 버튼 이름과 맞춘다.
export type GuideTarget = "library" | "studio" | "gallery" | "settings";

export const GUIDE_FLOW = [
  {
    key: "persona", title: "페르소나 등록", summary: "얼굴·외형·말투를 한 번만 정해요.", minutes: 3, go: "library", button: "페르소나 등록하러 가기",
    details: ["「페르소나·소재」를 열고 종류에서 페르소나를 골라요.", "이름, 기준 얼굴 사진, 성격·말투를 적고 저장해요.", "저장한 카드를 불러오면 다음 화보부터 같은 얼굴과 외형을 따라가요."],
  },
  {
    key: "create", title: "화보 생성", summary: "같은 얼굴로 장면만 바꿔요.", minutes: 2, go: "studio", button: "화보 만들러 가기",
    details: ["상황별 템플릿을 고르거나 주제를 적어 AI로 장면 프롬프트를 만들어요.", "5단계에서 비율과 화질을 고르고 「이미지 생성」을 눌러요.", "사진과 캡션은 「작업 갤러리」에 자동 저장되고 캐릭터별로 모여요."],
  },
  {
    key: "write", title: "플랫폼별 글", summary: "사진 한 장으로 글 다섯 개.", minutes: 1, go: "gallery", button: "갤러리에서 사진 고르기",
    details: ["갤러리 사진에서 「이 사진으로 이어서 작업」을 눌러요.", "올리기 칸의 「쓰레드·블로그·유튜브 글 만들기」를 눌러요.", "만든 글은 쓰레드·쇼츠 칸에 채워지고, 블로그 글은 복사해서 써요."],
  },
  {
    key: "post", title: "올리기", summary: "쓰레드·인스타·쇼츠·릴스로.", minutes: 2, go: "settings", button: "플랫폼 연결하러 가기",
    details: ["처음 한 번 「API키등록·플랫폼연동」의 초록 박스에서 본인 계정을 연결해요.", "올리기 칸에서 플랫폼을 고르고 사진과 글을 확인해요.", "확인 칸에 체크한 뒤 게시해요. 인스타그램은 예약도 돼요."],
  },
] as const satisfies readonly { key: string; title: string; summary: string; minutes: number; go: GuideTarget; button: string; details: readonly string[] }[];
