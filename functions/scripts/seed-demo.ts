// Local demo only: never connects to a production Firebase project.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const app = initializeApp({ projectId: "demo-challenge-house" });
const auth = getAuth(app);
const data = {
  email: "preview@example.test",
  password: "Local-Only-1234!",
  emailVerified: true,
  displayName: "미리보기",
};
try {
  await auth.getUser("local-preview");
  await auth.updateUser("local-preview", data);
} catch (e) {
  if ((e as { code: string }).code === "auth/user-not-found")
    await auth.createUser({ uid: "local-preview", ...data });
  else throw e;
}
console.log("로컬 테스트 계정 준비: preview@example.test / Local-Only-1234!");
