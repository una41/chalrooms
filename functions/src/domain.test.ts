import { test } from "node:test";
import assert from "node:assert/strict";
import {
  REWARDS,
  createRoom,
  day,
  plus,
  checkin,
  cancel,
  grade,
  status,
  owned,
  equip,
} from "./domain.js";
const now = Date.parse("2026-11-20T12:00:00+09:00");
const make = (duration = 30) =>
  createRoom(
    {
      title: "읽기",
      topic: "독서",
      goal: "매일 한 쪽",
      start: day(now),
      duration,
      visibility: "private",
    },
    "room",
    "owner",
    now,
  );
test("10~30일 보상 목록 개수와 선행 관계, 랜덤 완주", () => {
  for (let duration = 10; duration <= 30; duration++) {
    assert.equal(
      new Set(REWARDS.slice(0, duration).map((r) => r.id)).size,
      duration,
    );
    for (let seed = 0; seed < 20; seed++) {
      let room = make(duration);
      for (let n = 0; n < duration; n++) {
        const at = now + n * 86400000;
        const held = owned(room);
        room = checkin(
          room,
          day(at),
          "photo",
          "",
          at,
          () => ((seed + n * 7) % 100) / 100,
        );
        const item = REWARDS.find((r) => r.id === room.checks[day(at)].reward)!;
        assert.ok(!item.needs || held.includes(item.needs));
      }
      assert.equal(new Set(owned(room)).size, duration);
    }
  }
});
test("취소 후 재인증은 같은 보상, 교체도 고정, 중복 지급 없음", () => {
  let room = checkin(make(), day(now), "p1", "", now, () => 0.8);
  const reward = room.checks[day(now)].reward;
  room = checkin(room, day(now), "p2", "", now + 1, () => 0.2);
  assert.equal(owned(room).length, 1);
  assert.equal(room.checks[day(now)].reward, reward);
  room = cancel(room, day(now), now + 2);
  assert.equal(owned(room).length, 0);
  assert.ok(!Object.values(room.equipped).includes(reward));
  room = checkin(room, day(now), "p3", "", now + 3, () => 0);
  assert.equal(room.checks[day(now)].reward, reward);
});
test("한국 자정 경계와 과거 인증 거절", () => {
  assert.equal(day(Date.parse("2026-11-20T14:59:59Z")), "2026-11-20");
  assert.equal(day(Date.parse("2026-11-20T15:00:00Z")), "2026-11-21");
  assert.throws(() =>
    checkin(make(), plus(day(now), -1), "p", "", now, () => 0),
  );
  assert.equal(status(make(10), now + 10 * 86400000), "ended");
});
test("달성률 경계는 반올림 없이 평가하고 마지막 날 인증 직후에는 미종료", () => {
  for (const [duration, success, expected] of [
    [10, 8, "aged"],
    [10, 9, "normal"],
    [10, 10, "special"],
    [12, 9, "abandoned"],
    [12, 10, "aged"],
    [12, 11, "normal"],
    [12, 12, "special"],
    [30, 23, "abandoned"],
    [30, 24, "aged"],
    [30, 26, "aged"],
    [30, 27, "normal"],
    [30, 29, "normal"],
    [30, 30, "special"],
  ] as const) {
    let room = make(duration);
    for (let i = 0; i < success; i++)
      room = checkin(
        room,
        day(now + i * 86400000),
        "p",
        "",
        now + i * 86400000,
        () => 0,
      );
    assert.equal(grade(room, now + (duration - 1) * 86400000), "building");
    assert.equal(grade(room, now + duration * 86400000), expected);
  }
});
test("중단은 재개·인증·착용 불가이며 기록 보존", () => {
  let room = checkin(make(), day(now), "p", "", now, () => 0.9);
  const held = owned(room);
  room.stoppedAt = now + 1;
  assert.equal(grade(room, now + 2), "abandoned");
  assert.deepEqual(owned(room), held);
  assert.throws(() => checkin(room, day(now), "p", "", now + 2, () => 0));
  assert.throws(() => equip(room, held[0], now + 2));
});
test("생성 입력: 과거·31일·공백 거절", () => {
  assert.throws(() => make(31));
  assert.throws(() =>
    createRoom(
      {
        title: " ",
        topic: "a",
        goal: "a",
        start: day(now),
        duration: 10,
        visibility: "private",
      },
      "id",
      "uid",
      now,
    ),
  );
});
test("SNS 사진 또는 링크, https만 허용, 일반 사진 인증 유지", () => {
  const room = createRoom(
    {
      title: "릴스",
      topic: "콘텐츠·SNS",
      goal: "하루 한 릴스",
      start: day(now),
      duration: 10,
      visibility: "private",
    },
    "sns",
    "owner",
    now,
  );
  assert.throws(
    () => checkin(room, day(now), null, "", now, () => 0),
    /게시물 링크/,
  );
  assert.equal(
    checkin(room, day(now), "p", "", now, () => 0).checks[day(now)].photo,
    "p",
  );
  assert.equal(
    checkin(room, day(now), null, "", now, () => 0, "https://example.com/post")
      .checks[day(now)].photo,
    null,
  );
  assert.throws(() =>
    checkin(
      make(),
      day(now),
      null,
      "",
      now,
      () => 0,
      "https://example.com/post",
    ),
  );
  assert.throws(() =>
    checkin(room, day(now), "p", "", now, () => 0, "javascript:alert(1)"),
  );
  assert.throws(() =>
    checkin(
      room,
      day(now),
      "p",
      "",
      now,
      () => 0,
      "https://name:password@example.com/post",
    ),
  );
  const success = checkin(
    room,
    day(now),
    "p",
    "",
    now,
    () => 0,
    "https://www.instagram.com/reel/example/",
  );
  assert.equal(
    success.checks[day(now)].link,
    "https://www.instagram.com/reel/example/",
  );
  assert.equal(
    checkin(make(), day(now), "p", "", now, () => 0).checks[day(now)].link,
    "",
  );
});
