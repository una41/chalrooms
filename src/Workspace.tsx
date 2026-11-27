import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sendPasswordResetEmail, signOut, type User } from "firebase/auth";
import { auth, call } from "./firebase";
import { Modal } from "./Modal";
import { NavIcon } from "./Brand";
import { Character } from "./Character";
import { Dashboard } from "./Dashboard";
import { HelpCenter } from "./HelpCenter";
import { Collection, DressingRoom, RoomBoard, ChallengeResult } from "./RoomExperience";
import {
  REWARDS,
  TOPICS,
  day,
  plus,
  status,
  grade,
  count,
  owned,
  type Room,
  type Profile,
} from "../functions/src/domain";

type Friend = {
  id: string;
  other: string;
  handle: string;
  nickname: string;
  status: string;
  requester: string;
  blockedBy: string[];
};
type Notification = {
  id: string;
  nickname: string;
  title: string;
  message: string;
  at: number;
  read: boolean;
  roomId: string;
  type?: string;
};
type Home = {
  profile: (Profile & { cheers?: boolean }) | null;
  rooms: Room[];
  friends: Friend[];
  notifications: Notification[];
  serverNow: number;
};
const labels: Record<string, string> = {
  building: "만들어가는 방",
  special: "100% · 스페셜 방",
  normal: "90% 이상 · 기본 방",
  aged: "80% 이상 · 낡은 방",
  abandoned: "버려진 방",
};
const stateLabels: Record<string, string> = {
  scheduled: "시작 예정",
  active: "진행 중",
  ended: "기간 종료",
  stopped: "중단",
};
const rewardName = (id: string) => REWARDS.find((r) => r.id === id)?.name ?? id;
export function Workspace({ user }: { user: User }) {
  const [home, setHome] = useState<Home | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingHome, setLoadingHome] = useState(true);
  const readRoute = () => location.hash.slice(2).split("/");
  const [screen, updateScreen] = useState(() => readRoute()[0] || "home");
  const [selected, setSelected] = useState<string | null>(
    () => readRoute()[1] || null,
  );
  function setScreen(next: string) {
    updateScreen(next);
    history.pushState(null, "", `#/${next}`);
  }
  const [modal, setModal] = useState("");
  const [draft, setDraft] = useState<Room | null>(null);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(Date.now());
  const [offset, setOffset] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  useEffect(() => {
    const back = () => {
      const [next, id] = readRoute();
      updateScreen(next || "home");
      setSelected(id || null);
      setModal("");
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const reload = useCallback(async () => {
    setLoadingHome(true);
    setError("");
    try {
      const h = await call<Home>("home");
      setHome(h);
      setOffset(h.serverNow - Date.now());
      setNow(h.serverNow);
    } finally {
      setLoadingHome(false);
    }
  }, []);
  useEffect(() => {
    reload().catch((e) => setError(e.message));
  }, [reload]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(id);
  }, [offset]);
  useEffect(() => {
    const onFocus = () => reload().catch((e) => setError(e.message));
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);
  async function action(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }
  const room = home?.rooms.find((r) => r.id === selected);
  function openRoom(r: Room) {
    setSelected(r.id);
    updateScreen("room");
    history.pushState(null, "", `#/room/${r.id}`);
  }
  function newRoom(r: Room | null = null) {
    setDraft(r);
    setModal("create");
  }
  if (!home)
    return (
      <section className="workspace workspace-status" aria-busy={loadingHome}>
        <div className="workspace-status-card">
        <NavIcon kind="home" />
        <h2>{error ? "내 집을 불러오지 못했어요" : "내 집을 준비하고 있어요"}</h2>
        {error ? (
          <>
            <p role="alert">{error}</p>
          </>
        ) : (
          <p role="status">로그인됐어요. 저장된 방과 기록을 확인하고 있어요.</p>
        )}
        <div className="workspace-status-actions">
          {error && <button disabled={loadingHome} onClick={() => reload().catch((e) => setError(e.message))}>다시 시도</button>}
          <button className="status-signout" onClick={() => auth && signOut(auth)}>로그아웃</button>
        </div>
        </div>
      </section>
    );
  return (
    <section className="workspace">
      <div className="toolbar">
        <h1>{home.profile?.house ?? "내 집 설정"}</h1>
        <nav className="bottom-nav" aria-label="주 메뉴">
          <button
            aria-current={screen === "home" ? "page" : undefined}
            onClick={() => setScreen("home")}
          >
            <NavIcon kind="home" />홈
          </button>
          <button onClick={() => setScreen("challenges")} disabled={!home.profile} aria-current={screen === "challenges" ? "page" : undefined}>
            <NavIcon kind="flag" />
            챌린지
          </button>
          <button
            onClick={() => setScreen("rooms")}
            aria-current={screen === "rooms" ? "page" : undefined}
          >
            <NavIcon kind="room" />
            미니룸
          </button>
          <button
            onClick={() => setScreen("collection")}
            aria-current={screen === "collection" ? "page" : undefined}
          >
            <NavIcon kind="gift" />
            컬렉션
          </button>
          <button
            aria-current={screen === "mypage" ? "page" : undefined}
            onClick={() => setScreen("mypage")}
          >
            <NavIcon kind="profile" />
            프로필
          </button>
        </nav>
        <div className="header-actions">
          <button onClick={() => setModal("friends")} aria-label="친구">
            <NavIcon kind="friends" />
          </button>
          <button onClick={() => setModal("notifications")}>
            <NavIcon kind="bell" />
            <span className="sr-only">알림</span>{" "}
            {home.notifications.filter((n) => !n.read).length || ""}
          </button>
          <button
            onClick={() =>
              action(async () => {
                if (auth) await signOut(auth);
              })
            }
          >
            <NavIcon kind="exit" />
            <span className="sr-only">로그아웃</span>
          </button>
        </div>
      </div>
      <p className="muted">{day(now)} · 오늘도 작은 도전 하나</p>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {busy && <p role="status">저장 중이에요. 잠시 기다려주세요.</p>}
      {!home.profile ? (
        <ProfileForm
          busy={busy}
          onSubmit={(p) =>
            action(async () => {
              await call("profile", p);
              setScreen("garden");
            })
          }
        />
      ) : (
        <>
          {screen === "garden" && (
            <article>
              <h2>
                {home.profile.character === "male"
                  ? "남자 캐릭터 ·"
                  : home.profile.character === "female"
                    ? "여자 캐릭터 ·"
                    : ""}{" "}
                {home.profile.nickname}님의 집에 오신 것을 환영해요
              </h2>
              <p>방 하나가 도전 하나가 됩니다.</p>
              <button onClick={() => setScreen("home")}>집으로 들어가기</button>
            </article>
          )}
          {screen === "home" && (
            <Dashboard
              nickname={home.profile.nickname}
              rooms={home.rooms}
              now={now}
              onCreate={() => newRoom()}
              onOpen={openRoom}
              onRecords={() => {
                setScreen("mypage");
                setFilter("all");
              }}
              onCollection={() => setScreen("collection")}
              onDecorate={() => setScreen("rooms")}
            />
          )}
          {screen === "rooms" && (
            <>
              <h2>내 미니룸</h2>
              <p>꾸미거나 인증할 방을 골라주세요.</p>
              <div className="cards">
                {home.rooms.map((r) => (
                  <RoomCard
                    key={r.id}
                    room={r}
                    now={now}
                    open={() => openRoom(r)}
                  />
                ))}
              </div>
              {!home.rooms.length && (
                <button onClick={() => newRoom()}>첫 챌린지 만들기</button>
              )}
            </>
          )}
          {screen === "challenges" && <section className="experience-page"><div className="page-heading"><span className="eyebrow">ONE DAY AT A TIME</span><h2>내 챌린지</h2><p>오늘의 작은 실천으로 방을 채워보세요.</p><button onClick={() => newRoom()}>＋ 새로운 챌린지 만들기</button></div><div className="cards">{home.rooms.filter(r => ["active","scheduled"].includes(status(r,now))).map(r => <RoomCard key={r.id} room={r} now={now} open={() => openRoom(r)} />)}</div>{!home.rooms.some(r => ["active","scheduled"].includes(status(r,now))) && <p className="empty">진행 중인 도전이 없어요. 첫 목표를 정해볼까요?</p>}<button className="text-button" onClick={() => setScreen("mypage")}>지난 방 기록 보기 ›</button></section>}
          {screen === "collection" && <Collection rooms={home.rooms} onOpen={openRoom} />}
          {screen === "help" && <HelpCenter />}
          {screen === "dress" && room && <DressingRoom room={room} profile={home.profile} now={now} busy={busy} back={() => openRoom(room)} equip={reward => action(async () => { await call("equip", { id: room.id, reward }); })} />}
          {screen === "album" && room && <section className="experience-page"><div className="toolbar"><button onClick={() => openRoom(room)}>‹ 방으로</button><h2>{room.title} · 사진 앨범</h2></div><div className="album-grid">{Object.entries(room.checks).filter(([,c])=>c.active).sort(([a],[b])=>b.localeCompare(a)).map(([date,c])=><article key={date}><span className="eyebrow">{date}</span><h3>{rewardName(c.reward)}</h3><p>{c.note || "오늘도 목표를 실천했어요."}</p>{c.photo ? <button disabled={busy} onClick={()=>action(async()=>{const p=await call<{url:string}>("photo",{id:room.id,date});setPhoto(p.url);setModal("photo");})}>사진 열기</button> : <small>{c.link ? "링크 인증" : "사진 삭제됨"}</small>}{c.link&&<a href={c.link} target="_blank" rel="noopener noreferrer">게시물 보기 ↗</a>}</article>)}</div>{!count(room)&&<p className="empty">아직 인증 기록이 없어요.</p>}</section>}
          {screen === "mypage" && (
            <>
              <h2>마이페이지</h2>
              <div className="category-tabs"><button onClick={() => setScreen("help")}>도움말 · 문의</button><button onClick={() => setModal("friends")}>친구 · 차단 관리</button><button onClick={() => setModal("notifications")}>알림함</button></div>
              <details>
                <summary>내 정보 수정</summary>
                <ProfileForm
                  profile={home.profile}
                  busy={busy}
                  onSubmit={(p) =>
                    action(async () => {
                      await call("profile", p);
                      setMessage("내 정보를 저장했어요.");
                    })
                  }
                />
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      if (auth && user.email)
                        await sendPasswordResetEmail(auth, user.email);
                      setMessage("비밀번호 재설정 이메일을 보냈어요.");
                    })
                  }
                >
                  비밀번호 변경 메일 받기
                </button>
              </details>
              <label className="check">
                <input
                  type="checkbox"
                  checked={home.profile.cheers !== false}
                  disabled={busy}
                  onChange={(e) =>
                    action(async () => {
                      await call("settings", { cheers: e.target.checked });
                    })
                  }
                />
                친구 응원 받기
              </label>
              <h3>지난 방 기록</h3>
              <label>
                기록 필터
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">전체</option>
                  <option value="complete">완주</option>
                  <option value="failed">기준 미달</option>
                  <option value="stopped">중단</option>
                </select>
              </label>
              <div className="cards">
                {home.rooms
                  .filter((r) => ["ended", "stopped"].includes(status(r, now)))
                  .filter(
                    (r) =>
                      filter === "all" ||
                      (filter === "stopped"
                        ? status(r, now) === "stopped"
                        : filter === "complete"
                          ? status(r, now) === "ended" &&
                            count(r) * 10 >= r.duration * 8
                          : status(r, now) === "ended" &&
                            count(r) * 10 < r.duration * 8),
                  )
                  .map((r) => (
                    <RoomCard
                      key={r.id}
                      room={r}
                      now={now}
                      open={() => openRoom(r)}
                    />
                  ))}
              </div>
              <p className="muted">
                탈퇴·개인정보 처리방침·문의 운영 연결은 아직 준비 중입니다. 공개
                서비스로 출시하지 않은 개발 버전입니다.
              </p>
            </>
          )}
          {screen === "room" && room && (
            <>
              <ChallengeResult room={room} now={now} retry={() => newRoom(room)} />
              <RoomBoard room={room} profile={home.profile} now={now} onDress={() => { updateScreen("dress"); history.pushState(null,"",`#/dress/${room.id}`); }} onAlbum={() => { updateScreen("album"); history.pushState(null,"",`#/album/${room.id}`); }} />
              <div className="toolbar">
                <h2>{room.title}</h2>
                <button onClick={() => setModal("edit")}>방 설정</button>
                {["active", "scheduled"].includes(status(room, now)) && (
                  <button onClick={() => setModal("reminder")}>
                    친구 응원 요청 설정
                  </button>
                )}
              </div>
              <p>
                {room.topic} · {room.goal}
              </p>
              <p>
                {room.start} ~ {plus(room.start, room.duration - 1)} ·{" "}
                {stateLabels[status(room, now)]}
              </p>
              <p>
                <strong>
                  {count(room)} / {room.duration}일 인증
                </strong>{" "}
                · {labels[grade(room, now)]}
              </p>
              <progress max={room.duration} value={count(room)} />
              <p>
                완주 {Math.ceil(room.duration * 0.8)}회 / 기본 방{" "}
                {Math.ceil(room.duration * 0.9)}회 / 스페셜 {room.duration}회
              </p>
              <details className="inventory-details"><summary>보유 보상 자세히 보기</summary>
              <div
                className={"inventory " + grade(room, now)}
                aria-label="보유 보상과 방 상태"
              >
                <h3>이 방의 보상 {owned(room).length}개</h3>
                {["room", "person", "pet"].map((kind) => (
                  <div key={kind}>
                    <h4>
                      {kind === "room"
                        ? "방 가구 (자동 배치)"
                        : kind === "person"
                          ? "캐릭터 꾸미기"
                          : "펫과 용품"}
                    </h4>
                    <div className="chips">
                      {REWARDS.filter(
                        (r) => r.kind === kind && owned(room).includes(r.id),
                      ).map((r) => (
                        <span key={r.id}>
                          {r.name}
                          {r.slot && (
                            <button
                              disabled={
                                busy ||
                                ["ended", "stopped"].includes(status(room, now))
                              }
                              onClick={() =>
                                action(async () => {
                                  await call("equip", {
                                    id: room.id,
                                    reward: r.id,
                                  });
                                })
                              }
                            >
                              {room.equipped[r.slot] === r.id
                                ? "착용 중 · 해제"
                                : "착용"}
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                {owned(room).includes("pet") && <p>펫 이름: {room.petName}</p>}
              </div>
              </details>
              {status(room, now) === "active" && (
                <>
                  <PhotoForm
                    key={room.id + day(now)}
                    requiresLink={room.requiresLink}
                    initialLink={room.checks[day(now)]?.link}
                    busy={busy}
                    existing={room.checks[day(now)]?.active ?? false}
                    submit={(photo, note, link) =>
                      action(async () => {
                        const date = day(now);
                        const r = await call<Room>("submit", {
                          id: room.id,
                          date,
                          photo,
                          note,
                          link,
                          previousAt: room.checks[date]?.at ?? 0,
                        });
                        setMessage(
                          `오늘의 보상: ${rewardName(r.checks[date].reward)}. 방에 반영했어요.`,
                        );
                      })
                    }
                  />
                  {room.checks[day(now)]?.active && (
                    <button disabled={busy} onClick={() => setModal("cancel")}>
                      오늘 인증 취소
                    </button>
                  )}
                </>
              )}
              {status(room, now) === "scheduled" && (
                <p>
                  시작일까지 기다려주세요. 사진 인증은 {room.start}부터
                  가능해요.
                </p>
              )}
              <h3>인증 달력</h3>
              <div className="calendar">
                {Array.from({ length: room.duration }, (_, i) =>
                  plus(room.start, i),
                ).map((d) => (
                  <div key={d}>
                    <strong>{d.slice(5)}</strong>
                    <span>
                      {room.checks[d]?.active
                        ? "✓ 인증"
                        : d > day(now)
                          ? "예정"
                          : "미인증"}
                    </span>
                  </div>
                ))}
              </div>
              <h3>인증 기록</h3>
              {Object.entries(room.checks)
                .filter(([, c]) => c.active)
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([date, c]) => (
                  <article key={date} className="record">
                    <strong>
                      {date} · {rewardName(c.reward)}
                    </strong>
                    <p>{c.note}</p>
                    {c.link && (
                      <p>
                        <a
                          href={c.link}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          SNS 게시물 열기
                        </a>
                      </p>
                    )}
                    {c.photo ? (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            action(async () => {
                              const p = await call<{ url: string }>("photo", {
                                id: room.id,
                                date,
                              });
                              setPhoto(p.url);
                              setModal("photo");
                            })
                          }
                        >
                          사진 보기
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => {
                            setMessage("");
                            setModal("delete:" + date);
                          }}
                        >
                          사진만 삭제
                        </button>
                      </>
                    ) : (
                      <span>
                        {c.link
                          ? "링크로 인증 · 보상 유지"
                          : "사진 삭제됨 · 인증과 보상 유지"}
                      </span>
                    )}
                  </article>
                ))}
              {["active", "scheduled"].includes(status(room, now)) ? (
                <button className="danger" onClick={() => setModal("stop")}>
                  챌린지 중단
                </button>
              ) : (
                <button onClick={() => newRoom(room)}>
                  같은 목표로 다시 도전하기
                </button>
              )}
            </>
          )}
        </>
      )}
      {modal === "create" && (
        <Modal
          feedback={error}
          title="챌린지 만들기"
          busy={busy}
          onClose={() => setModal("")}
        >
          <CreateForm
            initial={draft}
            now={now}
            busy={busy}
            onSubmit={(input) =>
              action(async () => {
                const r = await call<Room>("create", input);
                setModal("");
                openRoom(r);
              })
            }
          />
        </Modal>
      )}
      {modal === "reminder" && room && (
        <Modal
          feedback={error}
          title="친구 응원 요청"
          busy={busy}
          onClose={() => setModal("")}
        >
          <ReminderForm
            room={room}
            friends={home.friends.filter(
              (f) => f.status === "accepted" && !f.blockedBy.length,
            )}
            busy={busy}
            submit={(p) =>
              action(async () => {
                await call("reminder", { id: room.id, ...p });
                setModal("");
              })
            }
          />
        </Modal>
      )}
      {modal === "edit" && room && (
        <Modal
          feedback={error}
          title="방 설정"
          busy={busy}
          onClose={() => setModal("")}
        >
          <EditForm
            room={room}
            now={now}
            busy={busy}
            onSubmit={(input) =>
              action(async () => {
                await call("edit", { id: room.id, ...input });
                setModal("");
              })
            }
          />
        </Modal>
      )}
      {["cancel", "stop"].includes(modal) && room && (
        <Modal
          feedback={error}
          title={modal === "cancel" ? "오늘 인증 취소" : "챌린지 중단"}
          busy={busy}
          onClose={() => setModal("")}
        >
          <p>
            {modal === "cancel"
              ? "오늘 받은 보상도 회수됩니다. 오늘 다시 인증하면 같은 보상이 돌아옵니다."
              : "방과 기록은 남지만 다시 이어갈 수 없어요. 80% 이상이어도 중단하면 버려진 방이 됩니다."}
          </p>
          <button
            disabled={busy}
            onClick={() =>
              action(async () => {
                await call(modal, {
                  id: room.id,
                  date: day(now),
                  previousAt: room.checks[day(now)]?.at,
                });
                setModal("");
              })
            }
          >
            확인
          </button>
        </Modal>
      )}
      {modal.startsWith("delete:") && room && (
        <Modal
          feedback={error}
          title="사진만 삭제"
          busy={busy}
          onClose={() => setModal("")}
        >
          <p>사진은 복구할 수 없어요. 인증 성공과 보상은 그대로 남아요.</p>
          <button
            disabled={busy}
            onClick={() =>
              action(async () => {
                const date = modal.slice(7);
                await call("deletePhoto", {
                  id: room.id,
                  date,
                  previousAt: room.checks[date].at,
                });
                setModal("");
              })
            }
          >
            사진 삭제
          </button>
        </Modal>
      )}
      {modal === "photo" && photo && (
        <Modal
          feedback={error}
          title="인증 사진"
          onClose={() => {
            setModal("");
            setPhoto(null);
          }}
        >
          <img
            className="photo-preview"
            src={photo}
            alt="선택한 날짜의 인증 사진"
          />
        </Modal>
      )}
      {modal === "friends" && (
        <Modal
          feedback={error}
          title="친구"
          busy={busy}
          onClose={() => setModal("")}
        >
          <Friends
            user={user}
            friends={home.friends}
            busy={busy}
            action={action}
          />
        </Modal>
      )}
      {modal === "notifications" && (
        <Modal
          feedback={error}
          title="알림함"
          busy={busy}
          onClose={() => setModal("")}
        >
          {!home.notifications.length && <p>아직 도착한 응원이 없어요.</p>}
          {home.notifications.map((n) => (
            <article key={n.id}>
              <h3>{n.nickname}님의 응원</h3>
              <p>
                {n.title} · {n.message}
              </p>
              {n.type === "request" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      await call("cheer", {
                        id: n.roomId,
                        message: "오늘도 한 걸음, 응원해!",
                      });
                    })
                  }
                >
                  응원 보내기
                </button>
              )}
              <button
                disabled={busy || n.read}
                onClick={() =>
                  action(async () => {
                    await call("readNotification", { notification: n.id });
                  })
                }
              >
                {n.read ? "읽음" : "읽음 표시"}
              </button>
            </article>
          ))}
        </Modal>
      )}
    </section>
  );
}
function ReminderForm({
  room,
  friends,
  busy,
  submit,
}: {
  room: Room;
  friends: Friend[];
  busy: boolean;
  submit: (p: Record<string, unknown>) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        submit({
          enabled: f.get("enabled") === "on",
          time: f.get("time"),
          friends: f.getAll("friends"),
        });
      }}
    >
      <label className="check">
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={room.reminder?.enabled ?? false}
        />
        미인증 시 친구에게 응원 요청
      </label>
      <label>
        한국 시간 요청 시각
        <input
          type="time"
          name="time"
          defaultValue={room.reminder?.time ?? "21:00"}
          required
        />
      </label>
      {friends.map((f) => (
        <label className="check" key={f.other}>
          <input
            name="friends"
            type="checkbox"
            value={f.other}
            defaultChecked={room.reminder?.friends.includes(f.other) ?? false}
          />
          {f.nickname}
        </label>
      ))}
      {!friends.length && <p>먼저 친구 팝업에서 친구를 연결해주세요.</p>}
      <p>
        선택한 친구에게 목표와 오늘 인증 여부를 알려줘요. 비공개 사진은 공개하지
        않아요. 요청은 최대 5분 간격으로 확인하며, 이미 지난 시각으로 설정하면
        내일부터 적용돼요.
      </p>
      <button disabled={busy}>설정 저장</button>
    </form>
  );
}
function ProfileForm({
  profile,
  busy,
  onSubmit,
}: {
  profile?: Profile;
  busy: boolean;
  onSubmit: (p: Record<string, unknown>) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        친구 검색용 아이디
        <input
          name="handle"
          defaultValue={profile?.handle}
          readOnly={!!profile}
          required
          minLength={4}
          maxLength={20}
          pattern="[a-z0-9_]{4,20}"
          placeholder="영문 소문자·숫자·밑줄"
        />
      </label>
      <label>
        닉네임
        <input
          name="nickname"
          defaultValue={profile?.nickname}
          required
          maxLength={20}
        />
      </label>
      <label>
        집 이름
        <input
          name="house"
          defaultValue={profile?.house ?? "나의 집"}
          required
          maxLength={30}
        />
      </label>
      <fieldset disabled={busy} className="character-picker">
        <legend>내 캐릭터 선택</legend>
        <label className="check">
          <input
            type="radio"
            name="character"
            value="male"
            required
            defaultChecked={profile?.character === "male"}
          />
          남자 캐릭터
          <Character />
        </label>
        <label className="check">
          <input
            type="radio"
            name="character"
            value="female"
            required
            defaultChecked={profile?.character === "female"}
          />
          여자 캐릭터
          <Character female />
        </label>
        <p>
          내 방에서 사용할 캐릭터를 골라주세요. 나중에 내 정보에서 변경할 수
          있어요.
        </p>
      </fieldset>
      <button disabled={busy}>
        {profile ? "내 정보 저장" : "내 집 만들기"}
      </button>
    </form>
  );
}
function RoomCard({
  room,
  now,
  open,
}: {
  room: Room;
  now: number;
  open: () => void;
}) {
  return (
    <article>
      <h3>{room.title}</h3>
      <progress
        max={room.duration}
        value={count(room)}
        aria-label="챌린지 달성률"
      />
      <p>
        {stateLabels[status(room, now)]} · {count(room)}/{room.duration}일
      </p>
      <p>{labels[grade(room, now)]}</p>
      <button onClick={open}>방 들어가기</button>
    </article>
  );
}
function CreateForm({
  initial,
  now,
  busy,
  onSubmit,
}: {
  initial: Room | null;
  now: number;
  busy: boolean;
  onSubmit: (p: Record<string, unknown>) => void;
}) {
  const [duration, setDuration] = useState(initial?.duration ?? 30);
  const [start, setStart] = useState(day(now));
  const [topic, setTopic] = useState(initial?.topic ?? TOPICS[0]);
  const [id] = useState(() => crypto.randomUUID());
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit({
      ...Object.fromEntries(new FormData(e.currentTarget)),
      duration,
      start,
      topic,
      id,
    });
  };
  return (
    <form onSubmit={submit}>
      <div className="create-banner">
        <NavIcon kind="flag" />
        <span>새로운 도전을 시작해요!</span>
      </div>
      <label>
        주제
        <select
          value={TOPICS.includes(topic) ? topic : "custom"}
          onChange={(e) =>
            setTopic(e.target.value === "custom" ? "" : e.target.value)
          }
        >
          {TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
          <option value="custom">직접 입력</option>
        </select>
      </label>
      {!TOPICS.includes(topic) && (
        <input
          aria-label="직접 입력 주제"
          value={topic}
          required
          maxLength={30}
          onChange={(e) => setTopic(e.target.value)}
        />
      )}
      <label>
        챌린지 이름
        <input
          name="title"
          defaultValue={initial?.title}
          required
          maxLength={40}
        />
      </label>
      <label>
        매일 실천할 목표
        <textarea
          name="goal"
          defaultValue={initial?.goal}
          required
          maxLength={200}
        />
      </label>
      <label>
        기간 (10~30일)
        <input
          type="number"
          min={10}
          max={30}
          required
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
        />
      </label>
      <label>
        시작일
        <input
          type="date"
          min={day(now)}
          max={plus(day(now), 30)}
          required
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
      </label>
      <Visibility value="private" />
      <p>방과 인증 사진이 함께 공개돼요. 친구 연결은 선택이에요.</p>
      {start && duration >= 10 && duration <= 30 && (
        <p>
          마지막 날: {plus(start, duration - 1)} · 보상 {duration}개<br />
          80%: {Math.ceil(duration * 0.8)}회 · 90%: {Math.ceil(duration * 0.9)}
          회 · 100%: {duration}회
        </p>
      )}
      <p>
        한국 시간 자정 마감. 오늘 시작하면 오늘이 1일 차예요. 일반 챌린지는 사진
        한 장, SNS 챌린지는 사진 또는 링크로 인증합니다.
      </p>
      <details>
        <summary>이번 방의 보상 목록</summary>
        <p>
          {REWARDS.slice(0, duration)
            .map((r) => r.name)
            .join(", ")}
        </p>
        <p>
          지급 순서는 중복 없이 랜덤. 펫 용품은 펫 이후에 지급되며 펫 조기
          지급은 보장되지 않아요.
        </p>
      </details>
      <button disabled={busy}>방 만들기</button>
    </form>
  );
}
function Visibility({ value }: { value: string }) {
  return (
    <label>
      방·인증 사진 공개 범위
      <select name="visibility" defaultValue={value}>
        <option value="private">나만 보기</option>
        <option value="friends">친구 공개</option>
        <option value="public">전체 회원 공개</option>
      </select>
    </label>
  );
}
function EditForm({
  room,
  now,
  busy,
  onSubmit,
}: {
  room: Room;
  now: number;
  busy: boolean;
  onSubmit: (p: Record<string, unknown>) => void;
}) {
  const active = ["scheduled", "active"].includes(status(room, now));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        방 이름
        <input
          name="title"
          defaultValue={room.title}
          required
          maxLength={40}
          disabled={!active}
        />
      </label>
      <label>
        주제
        <input
          name="topic"
          defaultValue={room.topic}
          required
          maxLength={30}
          disabled={!active}
        />
      </label>
      <label>
        펫 이름
        <input
          name="petName"
          defaultValue={room.petName}
          required
          maxLength={20}
          disabled={!active}
        />
      </label>
      {status(room, now) === "scheduled" && (
        <>
          <label>
            목표
            <textarea
              name="goal"
              defaultValue={room.goal}
              required
              maxLength={200}
            />
          </label>
          <label>
            기간
            <input
              type="number"
              name="duration"
              defaultValue={room.duration}
              min={10}
              max={30}
              required
            />
          </label>
          <label>
            시작일
            <input
              type="date"
              name="start"
              defaultValue={room.start}
              min={day(now)}
              max={plus(day(now), 30)}
              required
            />
          </label>
        </>
      )}
      <Visibility value={room.visibility} />
      <p>
        사진에도 같은 공개 범위가 적용돼요. 시작 후 목표·기간은 바꿀 수 없어요.
      </p>
      <button disabled={busy}>설정 저장</button>
    </form>
  );
}
function PhotoForm({
  busy,
  existing,
  submit,
  requiresLink,
  initialLink,
}: {
  busy: boolean;
  existing: boolean;
  requiresLink: boolean;
  initialLink?: string;
  submit: (photo: string, note: string, link: string) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState(initialLink ?? "");
  const [fileKey, setFileKey] = useState(0);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file && !(requiresLink && link.trim())) return;
        const fields = new FormData(e.currentTarget);
        const note = String(fields.get("note") ?? "");
        const submittedLink = String(fields.get("link") ?? "");
        setError("");
        try {
          const base64 = file
            ? await new Promise<string>((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result).split(",")[1]);
                r.onerror = () => reject(new Error("사진을 읽지 못했어요."));
                r.readAsDataURL(file);
              })
            : "";
          await submit(base64, note, submittedLink);
        } catch (e) {
          setError(String(e));
        }
      }}
    >
      <h3>{existing ? "오늘 인증 수정" : "오늘 인증하기"}</h3>
      {requiresLink && (
        <p>
          사진 또는 게시물 링크 중 하나만 입력해도 돼요. 둘 다 첨부할 수도
          있어요.
        </p>
      )}
      <input
        key={fileKey}
        aria-label="인증 사진"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required={!requiresLink}
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (
            f &&
            f.size <= 10 * 1024 * 1024 &&
            ["image/jpeg", "image/png", "image/webp"].includes(f.type)
          ) {
            setFile(f);
            setError("");
          } else {
            setFile(null);
            e.target.value = "";
            setError("10MB 이하 JPEG·PNG·WebP 사진을 선택해주세요.");
          }
        }}
      />
      {file && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setFile(null);
            setFileKey((k) => k + 1);
          }}
        >
          선택한 사진 빼기
        </button>
      )}
      {preview && (
        <img
          className="photo-preview"
          src={preview}
          alt="업로드할 사진 미리보기"
        />
      )}
      {requiresLink && (
        <label>
          SNS 게시물 링크
          <input
            type="url"
            name="link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            required={!file}
            maxLength={2048}
            placeholder="https://…"
          />
          <small>
            사진 없이 링크만 제출할 수 있어요. 링크의 실제 게시 여부를 자동
            심사하지는 않아요.
          </small>
        </label>
      )}
      <label>
        설명 (선택)
        <textarea name="note" maxLength={500} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy || (!file && !(requiresLink && link.trim()))}>
        {existing ? "인증 수정 · 보상 유지" : "인증하고 보상 받기"}
      </button>
    </form>
  );
}
function Friends({
  user,
  friends,
  busy,
  action,
}: {
  user: User;
  friends: Friend[];
  busy: boolean;
  action: (task: () => Promise<void>) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [invite, setInvite] = useState<{
    nickname: string;
    code: string;
  } | null>(null);
  const [result, setResult] = useState<{
    uid: string;
    handle: string;
    nickname: string;
  } | null>(null);
  const [searched, setSearched] = useState(false);
  const [rooms, setRooms] = useState<Room[] | null>(null);
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const handle = new FormData(e.currentTarget).get("handle");
          action(async () => {
            setResult(await call("search", { handle }));
            setSearched(true);
          });
        }}
      >
        <label>
          친구 아이디 검색
          <input name="handle" required minLength={4} maxLength={20} />
        </label>
        <button disabled={busy}>검색</button>
      </form>
      {searched &&
        (result ? (
          <p>
            {result.nickname} (@{result.handle}){" "}
            <button
              disabled={busy || result.uid === user.uid}
              onClick={() =>
                action(async () => {
                  await call("request", { other: result.uid });
                })
              }
            >
              친구 요청
            </button>
          </p>
        ) : (
          <p>검색 결과가 없어요.</p>
        ))}
      <details>
        <summary>초대코드로 연결</summary>
        <button
          disabled={busy}
          onClick={() =>
            action(async () => {
              const r = await call<{ code: string }>("inviteCode");
              setCode(r.code);
            })
          }
        >
          내 초대코드 보기
        </button>
        {code && (
          <p>
            내 코드: <strong>{code}</strong>
            <button
              disabled={busy}
              onClick={() =>
                action(async () => {
                  const r = await call<{ code: string }>("inviteCode", {
                    rotate: true,
                  });
                  setCode(r.code);
                })
              }
            >
              이전 코드 폐기·재발급
            </button>
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const code = new FormData(e.currentTarget).get("code");
            action(async () =>
              setInvite(await call("invitePreview", { code })),
            );
          }}
        >
          <label>
            받은 초대코드
            <input name="code" required maxLength={128} />
          </label>
          <button disabled={busy}>초대자 확인</button>
        </form>
        {invite && (
          <p>
            {invite.nickname}님과 친구로 연결할까요?{" "}
            <button
              disabled={busy}
              onClick={() =>
                action(async () => {
                  await call("useInvite", { code: invite.code });
                  setInvite(null);
                })
              }
            >
              친구 연결
            </button>
          </p>
        )}
      </details>
      <h3>내 친구·요청</h3>
      {!friends.length && <p>친구 없이도 모든 챌린지를 이용할 수 있어요.</p>}
      {friends
        .filter((f) => f.status !== "removed" || f.blockedBy.includes(user.uid))
        .map((f) => (
          <article key={f.id}>
            <strong>
              {f.nickname} (@{f.handle})
            </strong>
            {f.blockedBy.includes(user.uid) ? (
              <button
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    await call("unblock", { other: f.other });
                  })
                }
              >
                차단 해제
              </button>
            ) : (
              <>
                {f.status === "pending" ? (
                  <>
                    {f.requester === user.uid ? (
                      <p>보낸 요청 · 수락 대기</p>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() =>
                          action(async () => {
                            await call("accept", { other: f.other });
                          })
                        }
                      >
                        수락
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() =>
                        action(async () => {
                          await call("reject", { other: f.other });
                        })
                      }
                    >
                      요청 취소·거절
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      disabled={busy}
                      onClick={() =>
                        action(async () =>
                          setRooms(await call("visit", { other: f.other })),
                        )
                      }
                    >
                      공개한 방 보기
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        action(async () => {
                          await call("remove", { other: f.other });
                          setRooms(null);
                        })
                      }
                    >
                      친구 삭제
                    </button>
                  </>
                )}
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      await call("block", { other: f.other });
                      setRooms(null);
                    })
                  }
                >
                  차단
                </button>
              </>
            )}
          </article>
        ))}
      {rooms && (
        <>
          <h3>친구가 공개한 방</h3>
          {rooms.length === 0 && <p>볼 수 있는 방이 없어요.</p>}
          {rooms.map((r) => (
            <article key={r.id}>
              <h4>{r.title}</h4>
              <p>
                {r.goal} · {count(r)}/{r.duration}일
              </p>
              <p>
                {r.checks[day()]?.active
                  ? "오늘 인증 완료"
                  : "오늘 아직 미인증"}
              </p>
              {[
                "오늘도 한 걸음, 응원해!",
                "오늘 실천도 멋져!",
                "아직 늦지 않았어. 같이 해보자!",
              ].map((m) => (
                <button
                  disabled={busy}
                  key={m}
                  onClick={() =>
                    action(async () => {
                      await call("cheer", { id: r.id, message: m });
                    })
                  }
                >
                  {m}
                </button>
              ))}
            </article>
          ))}
        </>
      )}
    </>
  );
}
