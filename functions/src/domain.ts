export const TOPICS = [
  "운동",
  "식단·식습관",
  "독서",
  "공부·학습",
  "생활습관",
  "마음관리",
  "취미·창작",
  "콘텐츠·SNS",
  "소비·저축",
  "정리·살림",
];
export type Reward = {
  id: string;
  name: string;
  kind: "room" | "person" | "pet";
  slot?: string;
  needs?: string;
};
export const REWARDS: Reward[] = [
  { id: "wall", name: "벽지", kind: "room" },
  { id: "floor", name: "바닥", kind: "room" },
  { id: "bed", name: "침대", kind: "room" },
  { id: "desk", name: "책상", kind: "room" },
  { id: "chair", name: "의자", kind: "room" },
  { id: "shelf", name: "책장", kind: "room" },
  { id: "light", name: "조명", kind: "room" },
  { id: "hair-a", name: "헤어스타일 A", kind: "person", slot: "hair" },
  { id: "top-a", name: "상의 A", kind: "person", slot: "top" },
  { id: "bottom", name: "하의", kind: "person", slot: "bottom" },
  { id: "rug", name: "러그", kind: "room" },
  { id: "shoes", name: "신발", kind: "person", slot: "shoes" },
  { id: "curtain", name: "커튼", kind: "room" },
  { id: "hat", name: "모자", kind: "person", slot: "head" },
  { id: "clock", name: "시계", kind: "room" },
  { id: "hair-b", name: "헤어스타일 B", kind: "person", slot: "hair" },
  { id: "frame", name: "액자", kind: "room" },
  { id: "top-b", name: "상의 B", kind: "person", slot: "top" },
  { id: "plant", name: "화분", kind: "room" },
  { id: "pet", name: "고양이", kind: "pet" },
  { id: "cushion", name: "쿠션", kind: "room", needs: "bed" },
  { id: "pet-bed", name: "펫 방석", kind: "pet", needs: "pet" },
  { id: "ornament", name: "머리 장식", kind: "person", slot: "head" },
  { id: "bowl", name: "밥그릇", kind: "pet", needs: "pet" },
  { id: "book", name: "책", kind: "room", needs: "shelf" },
  { id: "glasses", name: "안경", kind: "person", slot: "glasses" },
  { id: "toy", name: "장난감", kind: "pet", needs: "pet" },
  { id: "mug", name: "머그컵", kind: "room", needs: "desk" },
  { id: "bag", name: "가방", kind: "person", slot: "bag" },
  { id: "collar", name: "목걸이", kind: "pet", slot: "collar", needs: "pet" },
];
export type Checkin = {
  reward: string;
  active: boolean;
  photo: string | null;
  link: string;
  note: string;
  at: number;
};
export type Room = {
  id: string;
  owner: string;
  title: string;
  topic: string;
  requiresLink: boolean;
  goal: string;
  duration: number;
  start: string;
  createdAt: number;
  stoppedAt: number | null;
  visibility: "private" | "friends" | "public";
  checks: Record<string, Checkin>;
  equipped: Record<string, string>;
  petName: string;
  ruleVersion: 1;
  reminder?: {
    enabled: boolean;
    time: string;
    friends: string[];
    effective: string;
  };
};
export type Profile = {
  handle: string;
  nickname: string;
  house: string;
  character: string;
};
export function ensure(test: unknown, message: string): asserts test {
  if (!test) throw new Error(message);
}
export function text(value: unknown, max: number, label: string) {
  ensure(
    typeof value === "string" &&
      value.trim().length > 0 &&
      value.trim().length <= max,
    `${label}을(를) 1~${max}자로 입력해주세요.`,
  );
  return value.trim();
}
export function day(now = Date.now()) {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10);
}
export function plus(date: string, n: number) {
  return new Date(
    Date.parse(date + "T00:00:00+09:00") + n * 86400000 + 9 * 3600000,
  )
    .toISOString()
    .slice(0, 10);
}
export function status(room: Room, now = Date.now()) {
  if (room.stoppedAt !== null) return "stopped";
  if (day(now) < room.start) return "scheduled";
  return day(now) >= plus(room.start, room.duration) ? "ended" : "active";
}
export function count(room: Room) {
  return Object.values(room.checks).filter((c) => c.active).length;
}
export function grade(room: Room, now = Date.now()) {
  if (room.stoppedAt !== null) return "abandoned";
  if (status(room, now) !== "ended") return "building";
  const n = count(room);
  return n === room.duration
    ? "special"
    : n * 10 >= room.duration * 9
      ? "normal"
      : n * 10 >= room.duration * 8
        ? "aged"
        : "abandoned";
}
export function createRoom(
  input: Record<string, unknown>,
  id: string,
  owner: string,
  now: number,
): Room {
  const start = text(input.start, 10, "시작일");
  const duration = Number(input.duration);
  ensure(
    /^\d{4}-\d{2}-\d{2}$/.test(start) &&
      !Number.isNaN(Date.parse(start + "T00:00:00+09:00")) &&
      plus(start, 0) === start,
    "시작일이 올바르지 않아요.",
  );
  ensure(
    start >= day(now) && start <= plus(day(now), 30),
    "시작일은 오늘부터 30일 이내여야 해요.",
  );
  ensure(
    Number.isInteger(duration) && duration >= 10 && duration <= 30,
    "기간은 10~30일이어야 해요.",
  );
  ensure(
    ["private", "friends", "public"].includes(String(input.visibility)),
    "공개 범위를 선택해주세요.",
  );
  return {
    id,
    owner,
    title: text(input.title, 40, "이름"),
    topic: text(input.topic, 30, "주제"),
    requiresLink: input.topic === "콘텐츠·SNS",
    goal: text(input.goal, 200, "목표"),
    duration,
    start,
    visibility: input.visibility as Room["visibility"],
    createdAt: now,
    stoppedAt: null,
    checks: {},
    equipped: {},
    petName: "고양이",
    ruleVersion: 1,
  };
}
export function owned(room: Room) {
  return Object.values(room.checks)
    .filter((c) => c.active)
    .map((c) => c.reward);
}
export function validateLink(value: string, required: boolean) {
  const link = value.trim();
  if (!link) {
    ensure(!required, "SNS 챌린지는 게시물 링크도 필요해요.");
    return "";
  }
  ensure(link.length <= 2048, "링크는 2048자까지 입력할 수 있어요.");
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new Error("올바른 게시물 주소를 입력해주세요.");
  }
  ensure(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".") &&
      !url.hostname.endsWith(".local"),
    "https://로 시작하는 공개 게시물 주소를 입력해주세요.",
  );
  return url.href;
}
export function checkin(
  room: Room,
  date: string,
  photo: string | null,
  note: string,
  now: number,
  random: () => number,
  link = "",
): Room {
  ensure(
    status(room, now) === "active",
    "진행 중인 방에서만 인증할 수 있어요.",
  );
  ensure(
    date === day(now),
    "한국 시간 날짜가 바뀌었어요. 새로고침 후 다시 제출해주세요.",
  );
  ensure(note.length <= 500, "설명은 500자까지 입력해주세요.");
  // Legacy field requiresLink identifies SNS rooms; these accept photo OR link.
  const postLink = validateLink(link, false);
  ensure(
    photo || (room.requiresLink && postLink),
    room.requiresLink
      ? "사진 또는 게시물 링크를 입력해주세요."
      : "사진이 필요해요.",
  );
  const next = structuredClone(room);
  const previous = next.checks[date];
  const held = owned(next);
  const candidates = REWARDS.slice(0, room.duration).filter(
    (r) => !held.includes(r.id) && (!r.needs || held.includes(r.needs)),
  );
  const reward =
    previous?.reward ??
    candidates[
      Math.min(candidates.length - 1, Math.floor(random() * candidates.length))
    ]?.id;
  ensure(reward, "지급할 보상이 없어요.");
  next.checks[date] = {
    reward,
    active: true,
    photo,
    link: postLink,
    note,
    at: Math.max(now, (previous?.at ?? 0) + 1),
  };
  const definition = REWARDS.find((r) => r.id === reward)!;
  if (definition.slot && !next.equipped[definition.slot])
    next.equipped[definition.slot] = reward;
  return next;
}
export function cancel(room: Room, date: string, now: number) {
  ensure(
    status(room, now) === "active" && date === day(now),
    "당일 진행 중인 인증만 취소할 수 있어요.",
  );
  const next = structuredClone(room);
  const c = next.checks[date];
  ensure(c?.active, "취소할 인증이 없어요.");
  c.active = false;
  c.photo = null;
  c.at = Math.max(now, c.at + 1);
  for (const slot of Object.keys(next.equipped))
    if (next.equipped[slot] === c.reward) delete next.equipped[slot];
  return next;
}
export function equip(room: Room, id: string, now: number) {
  ensure(
    ["active", "scheduled"].includes(status(room, now)),
    "지난 방은 변경할 수 없어요.",
  );
  ensure(owned(room).includes(id), "보유하지 않은 아이템이에요.");
  const r = REWARDS.find((r) => r.id === id);
  ensure(r?.slot, "착용 아이템이 아니에요.");
  const next = structuredClone(room);
  if (next.equipped[r.slot] === id) delete next.equipped[r.slot];
  else next.equipped[r.slot] = id;
  return next;
}
