import { test } from "node:test";
import assert from "node:assert/strict";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { day, type Room } from "./domain.js";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.GCLOUD_PROJECT = "demo-challenge-house";
process.env.FIREBASE_CONFIG = JSON.stringify({
  projectId: "demo-challenge-house",
  storageBucket: "demo-challenge-house.appspot.com",
});
const app = initializeApp({ projectId: "demo-challenge-house" }, "integration");
const db = getFirestore(app);
const auth = getAuth(app);
const endpoint =
  "http://127.0.0.1:5001/demo-challenge-house/asia-northeast3/api";
async function account() {
  const suffix = randomUUID().slice(0, 8);
  const email = `test-${suffix}@example.test`;
  const password = "test-password-123";
  const response = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const data = (await response.json()) as any;
  assert.ok(data.localId);
  await auth.updateUser(data.localId, { emailVerified: true });
  const login = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const signed = (await login.json()) as any;
  return {
    uid: data.localId as string,
    token: signed.idToken as string,
    suffix,
  };
}
async function api(
  token: string,
  op: string,
  data: Record<string, unknown> = {},
) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ data: { op, ...data } }),
  });
  const payload = (await response.json()) as any;
  if (payload.error) throw new Error(payload.error.message);
  assert.equal(response.status, 200);
  return payload.result;
}
test("Firebase 에뮬레이터: 동시 생성·인증·사진 권한·친구·중단·SNS", async () => {
  const anonymous = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: { op: "home" } }),
  });
  assert.equal(anonymous.status, 401);
  const a = await account(),
    b = await account();
  for (const u of [a, b])
    await api(u.token, "profile", {
      handle: `u_${u.suffix}`,
      nickname: "테스트",
      house: "테스트 집",
      character: u === a ? "male" : "female",
    });
  assert.equal((await api(a.token, "home")).profile.character, "male");
  assert.equal((await api(b.token, "home")).profile.character, "female");
  await assert.rejects(api(a.token, "profile", { handle: `u_${a.suffix}`, nickname: "테스트", house: "테스트 집", character: "invalid" }));
  const base = {
    title: "테스트 도전",
    goal: "한 번 실천",
    topic: "독서",
    start: day(),
    duration: 10,
    visibility: "private",
  };
  const created = await Promise.allSettled(
    Array.from({ length: 4 }, () =>
      api(a.token, "create", { ...base, id: randomUUID() }),
    ),
  );
  assert.equal(created.filter((r) => r.status === "fulfilled").length, 3);
  let room = (
    created.find(
      (r) => r.status === "fulfilled",
    ) as PromiseFulfilledResult<Room>
  ).value;
  const image = (
    await sharp({
      create: { width: 5, height: 5, channels: 3, background: "#789" },
    })
      .png()
      .toBuffer()
  ).toString("base64");
  const submitted = await Promise.allSettled(
    [1, 2].map(() =>
      api(a.token, "submit", {
        id: room.id,
        date: day(),
        photo: image,
        note: "실천",
        previousAt: 0,
      }),
    ),
  );
  assert.equal(submitted.filter((r) => r.status === "fulfilled").length, 1);
  room = (
    submitted.find(
      (r) => r.status === "fulfilled",
    ) as PromiseFulfilledResult<Room>
  ).value;
  const reward = room.checks[day()].reward;
  assert.equal(Object.values(room.checks).filter((c) => c.active).length, 1);
  assert.match(
    (await api(a.token, "photo", { id: room.id, date: day() })).url,
    /^data:image\/jpeg;base64,/,
  );
  await assert.rejects(api(b.token, "photo", { id: room.id, date: day() }));
  room = await api(a.token, "cancel", {
    id: room.id,
    date: day(),
    previousAt: room.checks[day()].at,
  });
  room = await api(a.token, "submit", {
    id: room.id,
    date: day(),
    photo: image,
    note: "재인증",
    previousAt: room.checks[day()].at,
  });
  assert.equal(room.checks[day()].reward, reward);
  await api(a.token, "request", { other: b.uid });
  await api(b.token, "accept", { other: a.uid });
  await assert.rejects(api(b.token, "photo", { id: room.id, date: day() }));
  room = await api(a.token, "edit", {
    id: room.id,
    title: room.title,
    topic: room.topic,
    petName: "냥이",
    visibility: "friends",
  });
  assert.ok((await api(b.token, "photo", { id: room.id, date: day() })).url);
  await api(b.token, "cheer", {
    id: room.id,
    message: "오늘도 한 걸음, 응원해!",
  });
  await assert.rejects(
    api(b.token, "cheer", { id: room.id, message: "오늘도 한 걸음, 응원해!" }),
  );
  await api(a.token, "remove", { other: b.uid });
  await assert.rejects(api(b.token, "photo", { id: room.id, date: day() }));
  assert.equal((await api(a.token, "home")).notifications.length, 1);
  await api(a.token, "deletePhoto", {
    id: room.id,
    date: day(),
    previousAt: room.checks[day()].at,
  });
  await assert.rejects(api(a.token, "photo", { id: room.id, date: day() }));
  await api(a.token, "stop", { id: room.id });
  await assert.rejects(
    api(a.token, "submit", {
      id: room.id,
      date: day(),
      photo: image,
      previousAt: room.checks[day()].at,
    }),
  );
  const sns = await api(a.token, "create", {
    ...base,
    id: randomUUID(),
    topic: "콘텐츠·SNS",
  });
  await assert.rejects(
    api(a.token, "submit", {
      id: sns.id,
      date: day(),
      previousAt: 0,
    }),
  );
  const saved = await api(a.token, "submit", {
    id: sns.id,
    date: day(),
    previousAt: 0,
    link: "https://www.instagram.com/reel/test/",
  });
  assert.equal(saved.checks[day()].photo, null);
  assert.equal(
    saved.checks[day()].link,
    "https://www.instagram.com/reel/test/",
  );
  // Stored result is real Firestore data; no localStorage stand-in.
  assert.equal(
    (await db.doc(`rooms/${sns.id}`).get()).data()?.checks[day()].link,
    "https://www.instagram.com/reel/test/",
  );
  const photoOnly = await api(a.token, "submit", {
    id: sns.id,
    date: day(),
    photo: image,
    previousAt: saved.checks[day()].at,
  });
  assert.ok(photoOnly.checks[day()].photo);
  assert.equal(photoOnly.checks[day()].link, "");
  assert.equal(photoOnly.checks[day()].reward, saved.checks[day()].reward);
  const both = await api(a.token, "submit", {
    id: sns.id,
    date: day(),
    photo: image,
    link: "https://example.com/post",
    previousAt: photoOnly.checks[day()].at,
  });
  assert.ok(both.checks[day()].photo);
  assert.equal(both.checks[day()].link, "https://example.com/post");
  assert.equal(both.checks[day()].reward, saved.checks[day()].reward);
  const invite = await api(a.token, "inviteCode");
  assert.equal(
    (await api(b.token, "invitePreview", { code: invite.code })).nickname,
    "테스트",
  );
  await api(b.token, "useInvite", { code: invite.code });
  const freshInvite = await api(a.token, "inviteCode", { rotate: true });
  assert.notEqual(invite.code, freshInvite.code);
  await assert.rejects(api(b.token, "useInvite", { code: invite.code }));
  const untouched = (
    created.filter(
      (r) => r.status === "fulfilled",
    ) as PromiseFulfilledResult<Room>[]
  )[1].value;
  await api(a.token, "reminder", {
    id: untouched.id,
    enabled: true,
    time: "00:00",
    friends: [b.uid],
  });
  assert.notEqual(
    (await db.doc(`rooms/${untouched.id}`).get()).data()?.reminder.effective,
    day(),
  );
  await db.doc(`rooms/${untouched.id}`).update({ "reminder.effective": day() });
  const { dispatchReminders } = await import("./index.js");
  await dispatchReminders();
  await dispatchReminders();
  const notices = (await api(b.token, "home")).notifications;
  assert.equal(
    notices.filter(
      (n: any) => n.type === "request" && n.roomId === untouched.id,
    ).length,
    1,
  );
  await api(b.token, "cheer", {
    id: untouched.id,
    message: "오늘도 한 걸음, 응원해!",
  });
  await api(a.token, "block", { other: b.uid });
  await assert.rejects(api(b.token, "useInvite", { code: freshInvite.code }));
  await assert.rejects(api(b.token, "request", { other: a.uid }));
  const denied = await fetch(
    `http://127.0.0.1:8080/v1/projects/demo-challenge-house/databases/(default)/documents/rooms/${sns.id}`,
    { headers: { Authorization: `Bearer ${a.token}` } },
  );
  assert.equal(denied.status, 403);
});

test("문의는 본인만 조회하고 연속 접수는 제한한다", async () => {
  const a = await account(), b = await account();
  await api(a.token, "registration", { name: "비공개 이름", terms: true, privacy: true });
  assert.equal((await db.doc(`privateMembers/${a.uid}`).get()).data()?.name, "비공개 이름");
  assert.equal((await api(a.token, "home")).profile, null);
  await assert.rejects(api(a.token, "support", { subject: " ", message: "내용" }));
  const ticket = await api(a.token, "support", { subject: "문의 테스트", message: "로컬 환경 문의입니다." });
  assert.ok(ticket.id);
  assert.equal((await api(a.token, "mySupport")).length, 1);
  assert.equal((await api(b.token, "mySupport")).length, 0);
  await assert.rejects(api(a.token, "support", { subject: "중복", message: "제한 확인" }));
});
