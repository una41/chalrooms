import { useState } from "react";
import { Modal } from "./Modal";

const pages = {
  company: { title: "회사정보", sections: [
    ["서비스", "Chalrooms · 챌룸즈 — 일상의 도전을 기록하고 나만의 방을 채우는 서비스입니다."],
    ["운영자 정보", "회사명·대표자·사업자등록번호·사업장 주소·대표 연락처는 운영 정보 확정 후 게시할 예정입니다."],
  ] },
  terms: { title: "이용약관", sections: [
    ["이용약관 초안 · 공개 전 확정 예정", "현재 개발 중인 서비스의 이용 안내입니다. 운영 주체, 시행일, 이용 제한 및 분쟁 처리 절차를 확정한 뒤 정식 약관을 게시합니다."],
    ["계정과 서비스 이용", "본인의 계정으로 챌린지를 만들고 인증 기록과 보상을 관리합니다. 계정 정보를 타인과 공유하지 마세요."],
    ["게시물과 다른 이용자", "직접 촬영했거나 사용할 권한이 있는 사진과 링크를 등록해주세요. 타인의 개인정보, 비방, 권리를 침해하는 내용은 등록하지 마세요."],
    ["챌린지와 보상", "기간, 인증 마감, 달성률 및 보상 기준은 챌린지 화면의 안내를 따릅니다. 현재 보상은 서비스 안에서 사용하는 꾸미기 요소입니다."],
    ["운영 정책", "서비스 변경·중단, 게시물 처리, 회원 탈퇴 및 이의 제기 절차는 정식 운영 정책에서 안내할 예정입니다."],
  ] },
  privacy: { title: "개인정보처리방침", sections: [
    ["개인정보처리방침 초안 · 공개 전 확정 예정", "아래는 현재 기능 기준의 처리 항목 안내입니다. 운영자 및 개인정보 보호 담당자, 보유기간, 위탁·국외 이전 사항은 실제 운영 설정을 확인한 뒤 확정해야 합니다."],
    ["처리하는 정보와 목적", "이메일과 로그인 식별정보는 회원 인증에, 닉네임·캐릭터·집 이름은 프로필에 사용합니다. 챌린지 목표, 인증 사진 또는 링크, 친구 관계와 응원 기록은 해당 기능 제공에 사용합니다."],
    ["공개 범위", "방과 인증 기록의 공개 범위는 사용자가 선택한 설정을 따릅니다. 사진이나 링크에 타인의 개인정보가 포함되지 않도록 확인해주세요."],
    ["외부 서비스", "회원 인증과 데이터 저장에는 Firebase를 사용합니다. 구체적인 처리 위치, 위탁 및 이전 사항은 배포 구성과 함께 확정할 예정입니다."],
    ["열람·수정·삭제", "프로필과 인증 기록은 제공되는 관리 화면에서 확인합니다. 탈퇴 및 개인정보 관련 요청을 받을 정식 연락처와 처리 절차는 운영 시작 전에 게시할 예정입니다."],
  ] },
  contact: { title: "고객문의", sections: [
    ["문의 채널 준비 중", "정식 고객지원 이메일과 운영시간은 아직 등록되지 않았습니다. 현재 이 화면에서는 문의를 전송하거나 접수하지 않습니다."],
    ["문의 시 참고해주세요", "문제가 발생한 화면과 상황을 알려주세요. 비밀번호나 인증번호 등 로그인에 필요한 비밀정보는 보내지 마세요."],
  ] },
} as const;

export function PolicyModal({ page, onClose }: { page: keyof typeof pages; onClose: () => void }) {
  return <Modal title={pages[page].title} variant="guide" onClose={onClose}>
    <div className="policy-content">{pages[page].sections.map(([title, body]) => <section key={title}><h3>{title}</h3><p>{body}</p></section>)}</div>
  </Modal>;
}

export function SiteFooter({ onGuide }: { onGuide: () => void }) {
  const [page, setPage] = useState<keyof typeof pages | null>(null);
  return <>
    <footer className="site-footer">
      <div className="footer-brand-line"><strong>Chalrooms · 챌룸즈</strong><small>© {new Date().getFullYear()} Chalrooms.</small></div>
      <nav aria-label="서비스 및 정책 안내">
        <button onClick={() => setPage("company")}>회사정보</button>
        <button onClick={() => setPage("terms")}>이용약관</button>
        <button className="privacy-link" onClick={() => setPage("privacy")}>개인정보처리방침</button>
        <button onClick={() => setPage("contact")}>고객문의</button>
        <button onClick={onGuide}>사용 가이드</button>
      </nav>
      <p>운영자 정보 및 정식 정책은 공개 서비스 시작 전 등록 예정입니다.</p>
    </footer>
    {page && <PolicyModal page={page} onClose={() => setPage(null)} />}
  </>;
}
