import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { randomUUID, randomInt } from "node:crypto";
import sharp from "sharp";
import {
  cancel,
  checkin,
  createRoom,
  day,
  plus,
  ensure,
  equip,
  validateLink,
  status,
  text,
  type Room,
  type Profile,
} from "./domain.js";

initializeApp();
const db = getFirestore();
const bucket = () => getStorage().bucket();
const member = (uid: string) => db.doc(`members/${uid}`);
const roomRef = (id: unknown) => db.doc(`rooms/${key(id)}`);
function key(v: unknown) {
  ensure(
    typeof v === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(v),
    "잘못된 식별자예요.",
  );
  return v;
}
function pair(a: string, b: string) {
  return [a, b].sort().join("_");
}
function accepted(relation: FirebaseFirestore.DocumentData | undefined) {
  return relation?.status === "accepted" && !relation.blockedBy?.length;
}
async function readable(room: Room, uid: string) {
  if (room.owner === uid) return true;
  const rel = (await db.doc(`relations/${pair(uid, room.owner)}`).get()).data();
  if (rel?.blockedBy?.length) return false;
  return (
    room.visibility === "public" ||
    (room.visibility === "friends" && accepted(rel))
  );
}
async function garbage(path: string | null) {
  if (path) await db.collection("garbage").add({ path, createdAt: Date.now() });
}
async function ownedRoom(id: unknown, uid: string) {
  const snap = await roomRef(id).get();
  ensure(
    snap.exists && snap.data()?.owner === uid,
    "내 방만 변경할 수 있어요.",
  );
  return snap.data() as Room;
}

export const api = onCall(
  {
    region: "asia-northeast3",
    memory: "512MiB",
    timeoutSeconds: 60,
    maxInstances: 10,
  },
  async (request) => {
    if (!request.auth)
      throw new HttpsError("unauthenticated", "먼저 로그인해주세요.");
    if (request.data?.op === "registration") {
      const { name, terms, privacy } = request.data;
      if (typeof name !== "string" || !name.trim() || name.trim().length > 50 || terms !== true || privacy !== true)
        throw new HttpsError("invalid-argument", "이름과 필수 동의를 확인해주세요.");
      await db.doc(`privateMembers/${request.auth.uid}`).set({
        name: name.trim(), termsVersion: "draft-2026-11-25", privacyVersion: "draft-2026-11-25",
        agreedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      return { saved: true };
    }
    if (request.auth.token.email_verified !== true)
      throw new HttpsError(
        "permission-denied",
        "이메일 인증을 먼저 완료해주세요.",
      );
    const uid = request.auth.uid;
    const data = request.data as Record<string, any>;
    try {
      ensure(data && typeof data === "object", "요청을 확인해주세요.");
      const op = data.op;
      if (op === "support") {
        const subject = text(data.subject, 80, "문의 제목");
        const message = text(data.message, 2000, "문의 내용");
        const ref = db.collection("supportRequests").doc();
        await db.runTransaction(async tx => {
          const throttle = db.doc(`privateMembers/${uid}`);
          const previous = await tx.get(throttle);
          ensure(Date.now() - (previous.data()?.lastSupportAt ?? 0) >= 60000, "문의는 1분 후 다시 접수해주세요.");
          tx.set(ref, { uid, subject, message, status: "received", createdAt: Date.now() });
          tx.set(throttle, { lastSupportAt: Date.now() }, { merge: true });
        });
        return { id: ref.id };
      }
      if (op === "mySupport") {
        const docs = await db.collection("supportRequests").where("uid", "==", uid).get();
        return docs.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any,b: any) => b.createdAt-a.createdAt);
      }
      if (["submit", "cancel", "deletePhoto", "photo"].includes(op))
        ensure(
          typeof data.date === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(data.date),
          "인증 날짜가 올바르지 않아요.",
        );
      if (op === "profile") {
        ensure(
          ["male", "female"].includes(data.character),
          "남자 또는 여자 캐릭터를 선택해주세요.",
        );
        const handle = text(data.handle, 20, "아이디").toLowerCase();
        ensure(
          /^[a-z0-9_]{4,20}$/.test(handle),
          "아이디는 영문 소문자·숫자·밑줄 4~20자예요.",
        );
        const profile: Profile = {
          handle,
          nickname: text(data.nickname, 20, "닉네임"),
          house: text(data.house, 30, "집 이름"),
          character: data.character,
        };
        await db.runTransaction(async (tx) => {
          const own = await tx.get(member(uid));
          const h = await tx.get(db.doc(`handles/${handle}`));
          ensure(
            !h.exists || h.data()?.uid === uid,
            "이미 사용 중인 아이디예요.",
          );
          ensure(
            !own.exists || own.data()?.handle === handle,
            "아이디는 변경할 수 없어요.",
          );
          tx.set(member(uid), profile, { merge: true });
          tx.set(db.doc(`handles/${handle}`), { uid });
        });
        return profile;
      }
      if (op === "home") {
        const [p, rooms, relations, notifications] = await Promise.all([
          member(uid).get(),
          db.collection("rooms").where("owner", "==", uid).get(),
          db
            .collection("relations")
            .where("users", "array-contains", uid)
            .get(),
          member(uid)
            .collection("notifications")
            .orderBy("at", "desc")
            .limit(50)
            .get(),
        ]);
        const friends = await Promise.all(
          relations.docs.map(async (doc) => {
            const r = doc.data();
            const other = r.users.find((v: string) => v !== uid);
            const profile = (await member(other).get()).data();
            return {
              id: doc.id,
              other,
              handle: profile?.handle ?? "",
              nickname: profile?.nickname ?? "탈퇴한 회원",
              status: r.status,
              requester: r.requester,
              blockedBy: r.blockedBy ?? [],
            };
          }),
        );
        return {
          profile: p.data() ?? null,
          rooms: rooms.docs.map((d) => d.data()),
          friends,
          notifications: notifications.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })),
          serverNow: Date.now(),
        };
      }
      if (op === "create") {
        const ref = roomRef(data.id);
        return await db.runTransaction(async (tx) => {
          const now = Date.now();
          const room = createRoom(data, ref.id, uid, now);
          const p = await tx.get(member(uid));
          ensure(p.exists, "먼저 내 집 설정을 완료해주세요.");
          const existing = await tx.get(ref);
          if (existing.exists) {
            ensure(existing.data()?.owner === uid, "다른 방의 식별자예요.");
            return existing.data();
          }
          const ids: string[] = p.data()?.activeIds ?? [];
          const existingRooms = await Promise.all(
            ids.map((id) => tx.get(roomRef(id))),
          );
          const active = existingRooms
            .filter(
              (s) =>
                s.exists &&
                ["active", "scheduled"].includes(status(s.data() as Room, now)),
            )
            .map((s) => s.id);
          ensure(active.length < 3, "예정·진행 중인 챌린지는 최대 3개예요.");
          tx.create(ref, room);
          tx.update(member(uid), { activeIds: [...active, ref.id] });
          return room;
        });
      }
      if (op === "submit") {
        const before = await ownedRoom(data.id, uid);
        ensure(
          status(before) === "active" && data.date === day(),
          "오늘 진행 중인 방에서 인증해주세요.",
        );
        const link = validateLink(
          typeof data.link === "string" ? data.link : "",
          false,
        );
        ensure(
          data.photo || (before.requiresLink && link),
          before.requiresLink
            ? "사진 또는 게시물 링크를 입력해주세요."
            : "사진이 필요해요.",
        );
        let path: string | null = null;
        if (data.photo) {
          ensure(
            typeof data.photo === "string" && data.photo.length <= 14_000_000,
            "사진은 최대 10MB예요.",
          );
          const raw = Buffer.from(data.photo, "base64");
          ensure(
            raw.length > 0 && raw.length <= 10 * 1024 * 1024,
            "사진은 최대 10MB예요.",
          );
          const image = sharp(raw, { limitInputPixels: 40_000_000 });
          const meta = await image.metadata();
          ensure(
            ["jpeg", "png", "webp"].includes(meta.format ?? ""),
            "JPEG·PNG·WebP 사진을 선택해주세요.",
          );
          const normalized = await image
            .rotate()
            .resize({
              width: 1600,
              height: 1600,
              fit: "inside",
              withoutEnlargement: true,
            })
            .jpeg({ quality: 85 })
            .toBuffer();
          path = `photos/${uid}/${key(data.id)}/${randomUUID()}.jpg`;
          await bucket()
            .file(path)
            .save(normalized, { contentType: "image/jpeg", resumable: false });
        }
        let result: { room: Room; old: string | null };
        try {
          result = await db.runTransaction(async (tx) => {
            const ref = roomRef(data.id);
            const snap = await tx.get(ref);
            const room = snap.data() as Room;
            ensure(room?.owner === uid, "내 방만 인증할 수 있어요.");
            const now = Date.now();
            const previous = room.checks[data.date];
            ensure(
              (previous?.at ?? 0) === data.previousAt,
              "다른 화면에서 인증이 변경됐어요. 새로고침해주세요.",
            );
            const next = checkin(
              room,
              data.date,
              path,
              typeof data.note === "string" ? data.note : "",
              now,
              () => randomInt(0, 1_000_000) / 1_000_000,
              typeof data.link === "string" ? data.link : "",
            );
            tx.set(ref, next);
            if (previous?.photo)
              tx.create(db.collection("garbage").doc(), {
                path: previous.photo,
                createdAt: now,
              });
            return { room: next, old: previous?.photo ?? null };
          });
        } catch (error) {
          if (path)
            await bucket()
              .file(path)
              .delete({ ignoreNotFound: true })
              .catch(() => garbage(path));
          throw error;
        }
        return result.room;
      }
      if (["cancel", "stop", "deletePhoto", "equip", "edit"].includes(op)) {
        return await db.runTransaction(async (tx) => {
          const ref = roomRef(data.id);
          const snap = await tx.get(ref);
          let room = snap.data() as Room;
          ensure(room?.owner === uid, "내 방만 변경할 수 있어요.");
          const now = Date.now();
          let old: string | null = null;
          if (op === "cancel") {
            ensure(
              room.checks[data.date]?.at === data.previousAt,
              "인증이 변경됐어요. 새로고침해주세요.",
            );
            old = room.checks[data.date]?.photo;
            room = cancel(room, data.date, now);
          }
          if (op === "stop") {
            ensure(
              ["active", "scheduled"].includes(status(room, now)),
              "이미 종료된 방이에요.",
            );
            room.stoppedAt = now;
          }
          if (op === "deletePhoto") {
            const c = room.checks[data.date];
            ensure(c, "인증 기록이 없어요.");
            ensure(
              c.at === data.previousAt,
              "인증이 변경됐어요. 새로고침해주세요.",
            );
            old = c.photo;
            c.photo = null;
            c.at = Math.max(now, c.at + 1);
          }
          if (op === "equip") room = equip(room, data.reward, now);
          if (op === "edit") {
            ensure(
              ["private", "friends", "public"].includes(data.visibility),
              "공개 범위가 올바르지 않아요.",
            );
            room.visibility = data.visibility;
            if (["active", "scheduled"].includes(status(room, now))) {
              room.title = text(data.title, 40, "이름");
              if (status(room, now) === "active")
                ensure(
                  (data.topic === "콘텐츠·SNS") === room.requiresLink,
                  "시작 후에는 사진 전용/SNS 사진 또는 링크 인증 유형을 바꿀 수 없어요.",
                );
              room.topic = text(data.topic, 30, "주제");
              room.petName = text(data.petName, 20, "펫 이름");
            }
            if (status(room, now) === "scheduled" && data.goal) {
              const edited = createRoom(
                { ...data, start: data.start, duration: data.duration },
                room.id,
                uid,
                now,
              );
              room = {
                ...room,
                start: edited.start,
                duration: edited.duration,
                requiresLink: edited.requiresLink,
                goal: edited.goal,
              };
            }
          }
          tx.set(ref, room);
          if (old)
            tx.create(db.collection("garbage").doc(), {
              path: old,
              createdAt: now,
            });
          return room;
        });
      }
      if (op === "photo") {
        const room = (await roomRef(data.id).get()).data() as Room;
        ensure(room && (await readable(room, uid)), "사진 접근 권한이 없어요.");
        const photo = room.checks[data.date]?.photo;
        ensure(photo, "삭제되었거나 없는 사진이에요.");
        const [bytes] = await bucket().file(photo).download();
        return { url: "data:image/jpeg;base64," + bytes.toString("base64") };
      }
      if (op === "inviteCode") {
        return await db.runTransaction(async (tx) => {
          const p = await tx.get(member(uid));
          ensure(p.exists, "내 집 설정을 먼저 완료해주세요.");
          const old = p.data()?.inviteCode;
          if (old && !data.rotate) return { code: old };
          const code = randomUUID().replaceAll("-", "").slice(0, 16);
          if (old) tx.delete(db.doc(`invites/${old}`));
          tx.create(db.doc(`invites/${code}`), { uid });
          tx.update(member(uid), { inviteCode: code });
          return { code };
        });
      }
      if (op === "invitePreview") {
        const invite = await db.doc(`invites/${key(data.code)}`).get();
        ensure(invite.exists, "유효하지 않거나 폐기된 초대코드예요.");
        const other = invite.data()!.uid;
        ensure(other !== uid, "내 초대코드는 사용할 수 없어요.");
        const rel = await db.doc(`relations/${pair(uid, other)}`).get();
        ensure(!rel.data()?.blockedBy?.length, "사용할 수 없는 초대코드예요.");
        const p = await member(other).get();
        return { nickname: p.data()?.nickname, code: data.code };
      }
      if (op === "useInvite") {
        await db.runTransaction(async (tx) => {
          const invite = await tx.get(db.doc(`invites/${key(data.code)}`));
          ensure(invite.exists, "유효하지 않은 초대코드예요.");
          const other = invite.data()!.uid;
          ensure(other !== uid, "내 코드는 사용할 수 없어요.");
          const ref = db.doc(`relations/${pair(uid, other)}`);
          const rel = await tx.get(ref);
          const p = await tx.get(member(uid));
          ensure(p.exists, "내 집 설정을 먼저 완료해주세요.");
          ensure(!rel.data()?.blockedBy?.length, "연결할 수 없는 관계예요.");
          tx.set(ref, {
            users: [uid, other].sort(),
            requester: other,
            status: "accepted",
            blockedBy: [],
          });
        });
        return { ok: true };
      }
      if (op === "reminder") {
        ensure(
          typeof data.enabled === "boolean" &&
            /^([01]\d|2[0-3]):[0-5]\d$/.test(data.time),
          "응원 요청 시간을 확인해주세요.",
        );
        ensure(
          Array.isArray(data.friends) && data.friends.length <= 20,
          "친구는 최대 20명까지 선택해주세요.",
        );
        const targets = [...new Set<string>(data.friends.map(key))];
        ensure(
          !data.enabled || targets.length > 0,
          "응원 요청을 받을 친구를 선택해주세요.",
        );
        await db.runTransaction(async (tx) => {
          const ref = roomRef(data.id);
          const s = await tx.get(ref);
          const r = s.data() as Room;
          ensure(
            r?.owner === uid && ["active", "scheduled"].includes(status(r)),
            "진행 전·진행 중인 내 방에서 설정해주세요.",
          );
          const relations = await Promise.all(
            targets.map((other) =>
              tx.get(db.doc(`relations/${pair(uid, other)}`)),
            ),
          );
          ensure(
            relations.every((s) => accepted(s.data())),
            "수락한 친구만 선택할 수 있어요.",
          );
          const time = new Date(Date.now() + 9 * 3600000)
            .toISOString()
            .slice(11, 16);
          tx.update(ref, {
            reminder: {
              enabled: data.enabled,
              time: data.time,
              friends: targets,
              effective: data.time <= time ? plus(day(), 1) : day(),
            },
          });
        });
        return { ok: true };
      }
      if (op === "search") {
        await db.runTransaction(async (tx) => {
          const ref = db.doc(`limits/${uid}`);
          const s = await tx.get(ref);
          const times: number[] = (s.data()?.search ?? []).filter(
            (n: number) => n > Date.now() - 60_000,
          );
          ensure(times.length < 20, "검색은 1분에 20회까지 가능해요.");
          tx.set(ref, { search: [...times, Date.now()] }, { merge: true });
        });
        const h = String(data.handle ?? "").toLowerCase();
        ensure(/^[a-z0-9_]{4,20}$/.test(h), "정확한 아이디를 입력해주세요.");
        const record = await db.doc(`handles/${h}`).get();
        if (!record.exists) return null;
        const other = record.data()!.uid;
        const rel = (
          await db.doc(`relations/${pair(uid, other)}`).get()
        ).data();
        if (rel?.blockedBy?.length) return null;
        const p = (await member(other).get()).data();
        return p
          ? {
              uid: other,
              handle: p.handle,
              nickname: p.nickname,
              character: p.character,
            }
          : null;
      }
      if (
        ["request", "accept", "reject", "remove", "block", "unblock"].includes(
          op,
        )
      ) {
        const other = key(data.other);
        ensure(other !== uid, "자기 자신을 추가할 수 없어요.");
        const ref = db.doc(`relations/${pair(uid, other)}`);
        await db.runTransaction(async (tx) => {
          const own = await tx.get(member(uid));
          const target = await tx.get(member(other));
          const snap = await tx.get(ref);
          ensure(own.exists && target.exists, "회원 설정을 먼저 완료해주세요.");
          const r = snap.data();
          const blocked: string[] = r?.blockedBy ?? [];
          if (op === "block") {
            tx.set(ref, {
              users: [uid, other].sort(),
              requester: uid,
              status: "removed",
              blockedBy: [...new Set([...blocked, uid])],
            });
            return;
          }
          if (op === "unblock") {
            if (r)
              tx.update(ref, { blockedBy: blocked.filter((v) => v !== uid) });
            return;
          }
          ensure(!blocked.length, "이 관계에서는 요청할 수 없어요.");
          if (op === "request") {
            ensure(
              !r || r.status === "removed",
              "이미 친구이거나 요청 대기 중이에요.",
            );
            tx.set(ref, {
              users: [uid, other].sort(),
              requester: uid,
              status: "pending",
              blockedBy: [],
            });
          }
          if (op === "accept") {
            ensure(
              r?.status === "pending" && r.requester === other,
              "받은 요청만 수락할 수 있어요.",
            );
            tx.update(ref, { status: "accepted" });
          }
          if (op === "reject" || op === "remove") {
            ensure(r, "관계가 없어요.");
            tx.update(ref, { status: "removed" });
          }
        });
        return { ok: true };
      }
      if (op === "visit") {
        const other = key(data.other);
        const rooms = await db
          .collection("rooms")
          .where("owner", "==", other)
          .get();
        const visible = [];
        for (const doc of rooms.docs) {
          const room = doc.data() as Room;
          if (await readable(room, uid)) visible.push(room);
        }
        return visible;
      }
      if (op === "cheer") {
        const messages = [
          "오늘도 한 걸음, 응원해!",
          "오늘 실천도 멋져!",
          "아직 늦지 않았어. 같이 해보자!",
        ];
        ensure(messages.includes(data.message), "응원 문구를 선택해주세요.");
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(roomRef(data.id));
          const room = snap.data() as Room;
          ensure(room && room.owner !== uid, "친구 방에 응원해주세요.");
          const rel = await tx.get(
            db.doc(`relations/${pair(uid, room.owner)}`),
          );
          const owner = await tx.get(member(room.owner));
          const sender = await tx.get(member(uid));
          const ref = member(room.owner)
            .collection("notifications")
            .doc(`${uid}_${room.id}_${day()}`);
          const exists = await tx.get(ref);
          ensure(
            accepted(rel.data()) &&
              (room.visibility !== "private" ||
                (room.reminder?.enabled &&
                  room.reminder.friends.includes(uid))),
            "응원 허용된 친구 방에서만 보낼 수 있어요.",
          );
          ensure(owner.data()?.cheers !== false, "친구가 응원 수신을 껐어요.");
          ensure(!exists.exists, "이 방에는 오늘 이미 응원을 보냈어요.");
          tx.create(ref, {
            from: uid,
            nickname: sender.data()?.nickname ?? "친구",
            roomId: room.id,
            title: room.title,
            message: data.message,
            at: Date.now(),
            read: false,
            type: "cheer",
          });
        });
        return { ok: true };
      }
      if (op === "readNotification") {
        await member(uid)
          .collection("notifications")
          .doc(key(data.notification))
          .update({ read: true });
        return { ok: true };
      }
      if (op === "settings") {
        ensure(
          typeof data.cheers === "boolean",
          "알림 설정이 올바르지 않아요.",
        );
        await member(uid).set({ cheers: data.cheers }, { merge: true });
        return { ok: true };
      }
      throw new Error("지원하지 않는 요청이에요.");
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      throw new HttpsError(
        "failed-precondition",
        error instanceof Error ? error.message : "요청에 실패했어요.",
      );
    }
  },
);

// Files removed from a record are deleted asynchronously; direct storage access is denied.
export const cleanPhotos = onSchedule(
  { schedule: "every 60 minutes", region: "asia-northeast3" },
  async () => {
    const jobs = await db.collection("garbage").limit(200).get();
    for (const job of jobs.docs) {
      await bucket().file(job.data().path).delete({ ignoreNotFound: true });
      await job.ref.delete();
    }
  },
);

export async function dispatchReminders(now = Date.now()) {
  const today = day(now),
    clock = new Date(now + 9 * 3600000).toISOString().slice(11, 16);
  const candidates = await db
    .collection("rooms")
    .where("reminder.enabled", "==", true)
    .get();
  for (const doc of candidates.docs) {
    const initial = doc.data() as Room;
    if (status(initial, now) !== "active") continue;
    for (const target of initial.reminder?.friends ?? [])
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(doc.ref);
        const r = snap.data() as Room;
        const config = r.reminder;
        if (
          !config?.enabled ||
          !config.friends.includes(target) ||
          config.effective > today ||
          config.time > clock ||
          status(r, now) !== "active" ||
          r.checks[today]?.active
        )
          return;
        const relation = await tx.get(
          db.doc(`relations/${pair(r.owner, target)}`),
        );
        const recipient = await tx.get(member(target));
        const sender = await tx.get(member(r.owner));
        const ref = member(target)
          .collection("notifications")
          .doc(`auto_${r.id}_${today}`);
        const exists = await tx.get(ref);
        if (
          exists.exists ||
          !accepted(relation.data()) ||
          recipient.data()?.cheers === false
        )
          return;
        tx.create(ref, {
          from: r.owner,
          nickname: sender.data()?.nickname ?? "친구",
          roomId: r.id,
          title: r.title,
          message: `${r.goal} — 아직 오늘 인증이 없어 응원을 요청했어요.`,
          type: "request",
          at: now,
          read: false,
        });
      });
  }
}
export const requestCheers = onSchedule(
  { schedule: "every 5 minutes", region: "asia-northeast3" },
  async () => {
    await dispatchReminders();
  },
);
