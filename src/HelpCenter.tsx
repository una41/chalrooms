import { useEffect, useState } from "react";
import { call } from "./firebase";
import { PolicyModal } from "./SiteFooter";
type Ticket = { id:string;subject:string;message:string;status:string;createdAt:number;reply?:string };
export function HelpCenter() {
 const [tickets,setTickets]=useState<Ticket[]>([]), [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [policy,setPolicy]=useState<"terms"|"privacy"|null>(null);
 const refresh=()=>call<Ticket[]>("mySupport").then(setTickets);
 useEffect(()=>{refresh().catch(()=>setMessage("문의 내역을 불러오지 못했어요. 서버 연결을 확인해주세요."));},[]);
 return <section className="experience-page"><div className="page-heading"><span className="eyebrow">WE ARE HERE</span><h2>도움말 · 문의</h2><p>챌룸즈를 이용하며 궁금한 점을 확인해보세요.</p></div>
 <div className="help-layout"><section><h3>자주 묻는 질문</h3>{[
 ["인증은 언제까지 할 수 있나요?","한국 시간 밤 12시까지 당일 인증할 수 있어요. 지난 날짜에 소급해서 인증할 수는 없어요."],
 ["SNS 챌린지도 사진이 필요한가요?","SNS 챌린지는 사진 한 장 또는 https 게시물 링크 중 하나로 인증할 수 있어요."],
 ["친구 없이도 할 수 있나요?","네. 친구 기능은 선택 사항이고, 혼자 해도 인증과 보상은 같아요."],
 ["중단한 방은 사라지나요?","지난 방 기록으로 보관돼요. 다시 도전하면 새 방을 만들고 1일차부터 시작해요."],
 ["사진을 바꾸면 보상도 바뀌나요?","아니요. 당일 사진을 교체해도 보상은 같아요. 인증을 취소하고 다시 올려도 같은 보상을 받아요."]
 ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}<div className="category-tabs"><button onClick={()=>setPolicy("terms")}>이용약관</button><button onClick={()=>setPolicy("privacy")}>개인정보처리방침</button></div></section>
 <section className="panel"><h3>문의 남기기</h3><p>접수 내역은 아래에서 확인해요. 현재 개발 단계로 답변 시간은 보장되지 않아요.</p><form onSubmit={async e=>{e.preventDefault();if(busy)return;const form=e.currentTarget;const data=new FormData(form);setBusy(true);setMessage("");try{await call("support",{subject:data.get("subject"),message:data.get("message")});form.reset();await refresh();setMessage("문의가 접수됐어요.");}catch{setMessage("접수하지 못했어요. 입력 내용을 유지했으니 다시 시도해주세요.");}finally{setBusy(false);}}}><label>제목<input name="subject" required maxLength={80}/></label><label>문의 내용<textarea name="message" required maxLength={2000} rows={5}/></label><small>비밀번호·인증번호 등 민감한 정보는 입력하지 마세요.</small><button disabled={busy}>{busy?"접수 중…":"문의 접수"}</button></form>{message&&<p role="status">{message}</p>}</section></div>
 <h3>내 문의 내역</h3>{tickets.length?tickets.map(t=><article className="reward-detail" key={t.id}><small>{new Date(t.createdAt).toLocaleDateString("ko-KR")} · {t.reply?"답변 완료":"접수"}</small><h3>{t.subject}</h3><p>{t.message}</p>{t.reply&&<p className="notice">{t.reply}</p>}</article>):<p className="empty">접수한 문의가 없어요.</p>}
 {policy&&<PolicyModal page={policy} onClose={()=>setPolicy(null)}/>}</section>;
}
