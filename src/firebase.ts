import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import {
  getFunctions,
  connectFunctionsEmulator,
  httpsCallable,
} from "firebase/functions";
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const configured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);
const app = configured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
const functions = app ? getFunctions(app, "asia-northeast3") : null;
if (
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_EMULATORS === "true" &&
  auth &&
  functions
) {
  if (!config.projectId.startsWith("demo-"))
    throw new Error("에뮬레이터는 demo- 프로젝트에서만 실행해주세요.");
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}
export async function call<T>(
  op: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  if (!functions) throw new Error("Firebase 설정이 필요해요.");
  try {
  const result = await httpsCallable<Record<string, unknown>, T>(
    functions,
    "api",
  )({ op, ...data });
  return result.data;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (["functions/internal", "functions/unavailable", "functions/not-found"].includes(code ?? "")) {
      throw new Error("서비스 서버에 연결하지 못했어요. 잠시 후 다시 시도해주세요. 문제가 계속되면 서버 연결 상태를 확인해야 해요.");
    }
    if (code === "functions/deadline-exceeded") {
      throw new Error("서버 응답이 늦어지고 있어요. 잠시 후 다시 시도해주세요.");
    }
    throw error;
  }
}
