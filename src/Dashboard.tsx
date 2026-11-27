import { NavIcon } from "./Brand";
import { OriginalArt, type ArtName } from "./OriginalArt";
import {
  count,
  day,
  grade,
  owned,
  plus,
  REWARDS,
  status,
  type Room,
} from "../functions/src/domain";
export function Dashboard({
  nickname = "방문자",
  rooms = [],
  now = Date.now(),
  guest = false,
  onCreate,
  onOpen,
  onRecords,
  onCollection,
  onDecorate,
}: {
  nickname?: string;
  rooms?: Room[];
  now?: number;
  guest?: boolean;
  onCreate: () => void;
  onOpen: (room: Room) => void;
  onRecords: () => void;
  onCollection: () => void;
  onDecorate: () => void;
}) {
  const active = rooms.filter((r) =>
    ["active", "scheduled"].includes(status(r, now)),
  );
  const dates = new Set(
    rooms.flatMap((r) =>
      Object.entries(r.checks)
        .filter(([, c]) => c.active)
        .map(([d]) => d),
    ),
  );
  let streak = 0;
  let cursor = dates.has(day(now)) ? day(now) : plus(day(now), -1);
  while (dates.has(cursor)) {
    streak++;
    cursor = plus(cursor, -1);
  }
  const completed = rooms.filter(
    (r) => status(r, now) === "ended" && grade(r, now) !== "abandoned",
  ).length;
  const rewards = rooms
    .flatMap((r) =>
      Object.entries(r.checks)
        .filter(([, c]) => c.active)
        .map(([d, c]) => ({ d, id: c.reward, room: r })),
    )
    .sort((a, b) => b.d.localeCompare(a.d));
  const icons: Record<string, ArtName> = {
    shelf: "shelf",
    light: "light",
    plant: "plant",
    rug: "rug",
    "top-a": "top",
    "top-b": "top",
  };
  const today = day(now);
  const weekday = (new Date(today + "T12:00:00+09:00").getUTCDay() + 6) % 7;
  const monday = plus(today, -weekday);
  return (
    <div className="dashboard">
      {guest && (
        <div className="guest-note">
          Chalrooms에 오신 것을 환영해요. 로그인하면 나의 도전과 기록이 여기에
          쌓여요.
        </div>
      )}
      <section className="dashboard-hero">
        <div className="hero-greeting">
          <h1>
            {nickname}님,
            <br />
            오늘도 한 걸음! <span>🌿</span>
          </h1>
          <p>
            작은 도전이 모여
            <br />
            나만의 미니룸이 완성돼요!
          </p>
        </div>
        <OriginalArt
          name="room"
          className="hero-room"
          label="시안 원본의 캐릭터와 고양이가 있는 미니룸"
        />
        <OriginalArt
          name="desktopRoom"
          className="hero-room-desktop"
          label="시안 원본의 미니룸"
        />
        <button className="hero-enter" onClick={onDecorate}>
          내 미니룸 입장 <span>›</span>
        </button>
        <div className="hero-profile">
          <OriginalArt name="avatar" />
          <div>
            <strong>
              {nickname}
              {guest ? "" : "님의 미니룸"}
            </strong>
            <small>
              {guest
                ? "나만의 공간을 만들어보세요"
                : `진행 중인 도전 ${active.length}개`}
            </small>
          </div>
        </div>
        <small className="hero-art-note">
          완성 예시 · 내 방은 도전으로 채워져요
        </small>
      </section>
      <section className="dash-card today-card">
        <div className="card-heading">
          <h2>
            <NavIcon kind="calendar" />
            오늘의 챌린지
          </h2>
          <span className="dashboard-date">{today.replaceAll("-", ". ")}</span>
        </div>
        <div className="today-list">
          {active.length ? (
            active.map((r) => (
              <button
                className="today-row"
                key={r.id}
                onClick={() => onOpen(r)}
              >
                <span className="topic-symbol">
                  {r.topic === "독서" ? "📖" : r.topic === "운동" ? "👟" : "🚩"}
                </span>
                <span className="today-content">
                  <strong>{r.title}</strong>
                  <small>
                    {r.checks[today]?.active
                      ? "오늘 인증 완료 ✓"
                      : status(r, now) === "scheduled"
                        ? `${r.start} 시작 예정`
                        : r.goal}
                  </small>
                  <progress max={r.duration} value={count(r)} />
                </span>
                <span className="today-count">
                  {count(r)} / {r.duration}일{" "}
                  <b>{r.checks[today]?.active ? "✓" : "›"}</b>
                </span>
              </button>
            ))
          ) : (
            <div className="dashboard-empty">
              <NavIcon kind="flag" />
              <strong>첫 번째 도전을 기다리고 있어요</strong>
              <p>매일의 작은 실천으로 방을 채워보세요.</p>
            </div>
          )}
        </div>
        <button
          className="soft-button"
          onClick={onCreate}
          disabled={!guest && active.length >= 3}
        >
          ＋ 새로운 챌린지 만들기
        </button>
      </section>
      <section className="dash-card activity-card">
        <div className="card-heading">
          <h2>
            <NavIcon kind="chart" />
            나의 활동 기록
          </h2>
        </div>
        <div className="activity-stats">
          <div>
            <span>🔥</span>
            <small>연속 인증</small>
            <strong>
              {streak}
              <em>일</em>
            </strong>
          </div>
          <div>
            <span>🏆</span>
            <small>완료한 챌린지</small>
            <strong>
              {completed}
              <em>개</em>
            </strong>
          </div>
          <div>
            <span>🌱</span>
            <small>획득한 아이템</small>
            <strong>
              {rewards.length}
              <em>개</em>
            </strong>
          </div>
        </div>
      </section>
      <section className="dash-card week-card">
        <div className="card-heading">
          <h2>
            <NavIcon kind="calendar" />
            이번 주 인증 현황
          </h2>
        </div>
        <div className="week-days">
          {["월", "화", "수", "목", "금", "토", "일"].map((name, i) => (
            <div key={name}>
              <span>{name}</span>
              <span
                className={
                  dates.has(plus(monday, i)) ? "day-dot checked" : "day-dot"
                }
                aria-label={`${plus(monday, i)} ${dates.has(plus(monday, i)) ? "인증 완료" : "인증 없음"}`}
              >
                {dates.has(plus(monday, i)) ? "✓" : ""}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="dash-card goal-card">
        <h2>
          <NavIcon kind="flag" />
          나의 목표
        </h2>
        <p>나만의 드림룸 완성하기</p>
        <button className="soft-button" onClick={onCreate}>
          새로운 도전 시작하기 ›
        </button>
      </section>
      <section className="dash-card reward-card">
        <div className="card-heading">
          <h2>
            <NavIcon kind="gift" />
            최근 획득한 보상
          </h2>
          <button className="plain-button" onClick={onCollection}>
            전체보기 ›
          </button>
        </div>
        <div className="reward-strip">
          {rewards.length ? (
            rewards.slice(0, 5).map((r, i) => (
              <button
                key={`${r.room.id}-${r.id}-${i}`}
                onClick={() => onOpen(r.room)}
              >
                {icons[r.id] ? (
                  <OriginalArt name={icons[r.id]} />
                ) : (
                  <span className="reward-placeholder">
                    <NavIcon kind="gift" />
                  </span>
                )}
                <span>{REWARDS.find((x) => x.id === r.id)?.name ?? r.id}</span>
              </button>
            ))
          ) : (
            <p className="dashboard-empty">
              첫 인증을 마치면 새 보상을 받을 수 있어요.
            </p>
          )}
        </div>
      </section>
      <section className="dash-card quick-card">
        <h2>
          <NavIcon kind="grid" />
          바로가기
        </h2>
        <div className="quick-links">
          <button onClick={onCreate}>
            <NavIcon kind="flag" />
            챌린지 만들기
          </button>
          <button onClick={onDecorate}>
            <NavIcon kind="room" />
            미니룸
          </button>
          <button onClick={onRecords}>
            <NavIcon kind="calendar" />
            나의 기록
          </button>
          <button onClick={onCollection}>
            <NavIcon kind="gift" />
            보상 컬렉션
          </button>
        </div>
      </section>
    </div>
  );
}
