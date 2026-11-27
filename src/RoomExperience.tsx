import { useState } from "react";
import { REWARDS, owned, count, grade, status, type Room, type Profile } from "../functions/src/domain";
import { OriginalArt, type ArtName } from "./OriginalArt";
import { Character } from "./Character";

const artwork: Record<string, ArtName> = { shelf: "shelf", light: "light", plant: "plant", rug: "rug", "top-a": "creamTop", "top-b": "stripedTop" };
const symbols: Record<string, string> = { wall:"▧",floor:"▱",bed:"🛏️",desk:"▤",chair:"🪑",curtain:"▥",clock:"◷",frame:"▣",cushion:"▰",book:"📚",mug:"☕",pet:"🐈", "pet-bed":"🧺",bowl:"🥣",toy:"🧶",collar:"🎀", "hair-a":"✂", "hair-b":"✂",bottom:"👖",shoes:"👟",hat:"👒",ornament:"🎀",glasses:"👓",bag:"🎒" };
export function RewardArt({ id }: { id: string }) {
  return artwork[id] ? <OriginalArt name={artwork[id]} /> : <span className="reward-symbol" aria-hidden="true">{symbols[id] ?? "🎁"}</span>;
}

export function Collection({ rooms, onOpen }: { rooms: Room[]; onOpen: (r: Room) => void }) {
  const [filter, setFilter] = useState("all");
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const acquired = new Set(rooms.flatMap(owned));
  const item = REWARDS.find(r => r.id === selected);
  return <section className="experience-page">
    <div className="page-heading"><span className="eyebrow">MY COLLECTION</span><h2>나의 보상 컬렉션</h2><p>작은 실천으로 모은 선물, {acquired.size} / {REWARDS.length}</p></div>
    <CategoryTabs value={filter} onChange={setFilter} />
    <label className="check"><input type="checkbox" checked={onlyOwned} onChange={e => setOnlyOwned(e.target.checked)} />획득한 보상만 보기</label>
    <div className="reward-grid">{REWARDS.filter(r => (filter === "all" || r.kind === filter) && (!onlyOwned || acquired.has(r.id))).map(r => <button className={`reward-tile ${acquired.has(r.id) ? "unlocked" : "locked"}`} key={r.id} onClick={() => setSelected(r.id)} aria-pressed={selected === r.id}><RewardArt id={r.id} /><strong>{r.name}</strong><small>{acquired.has(r.id) ? "획득 완료 ✓" : "아직 만나지 못했어요"}</small></button>)}</div>
    {onlyOwned && !acquired.size && <p className="empty">첫 인증을 완료하면 여기에 보상이 모여요.</p>}
    {item && <article className="reward-detail"><h3>{item.name}</h3><p>{acquired.has(item.id) ? "이 보상을 받은 방에서 확인해보세요." : "챌린지 기간에 포함된 보상 중 하나예요. 인증을 쌓으며 만나보세요."}</p>{rooms.filter(r => owned(r).includes(item.id)).map(r => <button key={r.id} onClick={() => onOpen(r)}>{r.title}에서 보기 ›</button>)}</article>}
  </section>;
}
function CategoryTabs({ value, onChange, includeAll=true }: { value:string; onChange:(s:string)=>void;includeAll?:boolean }) {
  return <div className="category-tabs" aria-label="보상 종류">{[["all","전체"],["room","내 방"],["person","캐릭터"],["pet","펫"]].filter(([id])=>includeAll||id!=="all").map(([id,label]) => <button key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{label}</button>)}</div>;
}

export function DressingRoom({ room, profile, now, busy, equip, back }: {room:Room;profile:Profile;now:number;busy:boolean;equip:(id:string)=>void;back:()=>void}) {
  const [category,setCategory]=useState("person");
  const [slot,setSlot]=useState("all");
  const rewards=REWARDS.filter(r=>r.kind===category && owned(room).includes(r.id));
  const finished=["ended","stopped"].includes(status(room,now));
  return <section className="experience-page">
    <div className="toolbar"><button className="text-button" onClick={back}>‹ 방으로</button><h2>꾸미기</h2></div>
    <CategoryTabs value={category} includeAll={false} onChange={v=>{setCategory(v);setSlot("all");}} />
    <div className="dressing-layout"><div className="dressing-preview"><Character female={profile.character === "female"}/><h3>{profile.nickname}</h3><p>{room.title}</p><div className="equipped-summary">{Object.values(room.equipped).map(id=><span key={id}><RewardArt id={id}/>{REWARDS.find(r=>r.id===id)?.name}</span>)}</div><small>착용한 보상 목록 · 캐릭터 의상 합성 원화는 준비 중이에요.</small></div>
    <div><div className="category-tabs">{[["all","전체"],["top","상의"],["hair","헤어"],["head","머리 장식"],["glasses","안경"]].filter(([id])=>category==="person"||id==="all").map(([id,label])=><button key={id} aria-pressed={slot===id} onClick={()=>setSlot(id)}>{label}</button>)}</div>
    {finished && <p className="notice">끝난 방은 마지막 모습으로 보관돼요.</p>}
    <div className="reward-grid">{rewards.filter(r=>slot==="all"||r.slot===slot).map(r=><button key={r.id} className="reward-tile" aria-pressed={!!r.slot&&room.equipped[r.slot]===r.id} disabled={busy||finished||!r.slot} onClick={()=>equip(r.id)}><RewardArt id={r.id}/><strong>{r.name}</strong><small>{r.slot ? room.equipped[r.slot]===r.id ? "착용 중 ✓ · 누르면 해제" : "착용하기" : "방에 자동 배치"}</small></button>)}</div>
    {!rewards.length&&<p className="empty">아직 이 종류의 보상이 없어요. 오늘의 인증을 완료해보세요.</p>}</div></div>
  </section>;
}

export function RoomBoard({room,profile,now,onDress,onAlbum}:{room:Room;profile:Profile;now:number;onDress:()=>void;onAlbum:()=>void}) {
  const state=grade(room,now);
  const furniture=REWARDS.filter(r=>r.kind!=="person"&&owned(room).includes(r.id));
  return <section className={`earned-room ${state}`} aria-label="획득한 보상으로 채워지는 내 방">
    <div className="room-wall"><span>{profile.house}</span><span>{count(room)}일의 기록</span></div>
    <div className="room-floor"><div className="room-resident"><Character female={profile.character === "female"}/></div><div className="placed-rewards">{furniture.map(r=><div className="placed-reward" key={r.id}><RewardArt id={r.id}/><small>{r.name}</small></div>)}</div>{!furniture.length&&<p>텅 빈 방에서 첫 도전을 시작해요.</p>}</div>
    <div className="room-actions"><button onClick={onDress}>캐릭터 · 보상 꾸미기</button><button onClick={onAlbum}>사진 앨범</button></div>
  </section>;
}
export function ChallengeResult({room,now,retry}:{room:Room;now:number;retry:()=>void}) {
  if(!["ended","stopped"].includes(status(room,now)))return null;
  const state=grade(room,now);
  const title=state==="special"?"반짝이는 스페셜 방 완성!":state==="normal"?"나만의 방을 완성했어요":state==="aged"?"시간의 흔적이 담긴 낡은 방": "버려진 방으로 남겨뒀어요";
  return <section className={`result-card ${state}`}><span className="eyebrow">MY CHALLENGE STORY</span><h2>{title}</h2><p>{room.title}</p><strong>{Math.floor(count(room)/room.duration*100)}%</strong><p>{room.duration}일 중 {count(room)}일 실천 · 보상 {owned(room).length}개</p><p>방과 인증 기록은 마이페이지에 남아요. 다시 도전하면 새로운 방에서 1일차부터 시작해요.</p><button onClick={retry}>다시 도전하기</button></section>;
}

