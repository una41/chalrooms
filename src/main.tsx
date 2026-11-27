import React, { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, configured, call } from "./firebase";
import { Workspace } from "./Workspace";
import { Modal } from "./Modal";
import "./style.css";
import { Brand, NavIcon } from "./Brand";
import { OriginalArt } from "./OriginalArt";
import { SiteFooter, PolicyModal } from "./SiteFooter";
function App() {
  const [policy, setPolicy] = useState<"terms" | "privacy" | null>(null);
  const [fullName, setFullName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [user, setUser] = useState<User | null>(null),
    [verified, setVerified] = useState(false),
    [ready, setReady] = useState(!auth);
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [welcome, setWelcome] = useState(false);
  const [dashboard, setDashboard] = useState(
    () => location.hash === "#/dashboard",
  );
  useEffect(() => {
    if (ready && !user && dashboard) requestLogin();
  }, [ready, user, dashboard]);
  useEffect(() => {
    const sync = () => {
      setDashboard(location.hash === "#/dashboard");
      setWelcome(false);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function enterDashboard() {
    setDashboard(true);
    history.pushState(null, "", "#/dashboard");
    window.scrollTo(0, 0);
  }
  function requestLogin() {
    setDashboard(false);
    setWelcome(false);
    setSignup(false);
    history.pushState(null, "", "#/login");
    window.scrollTo(0, 0);
  }
  const [email, setEmail] = useState(
      () => localStorage.getItem("house-email") ?? "",
    ),
    [remember, setRemember] = useState(
      () => !!localStorage.getItem("house-email"),
    );
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [nickname, setNickname] = useState(""),
    [keep, setKeep] = useState(false);
  const [guide, setGuide] = useState(
      () => localStorage.getItem("house-guide-hidden") !== "yes",
    ),
    [hideGuide, setHideGuide] = useState(false);
  useEffect(
    () =>
      auth
        ? onAuthStateChanged(auth, (u) => {
            if (u?.emailVerified && ["", "#/login", "#/dashboard"].includes(location.hash)) {
              history.replaceState(null, "", "#/home");
            }
            setUser(u);
            setVerified(u?.emailVerified ?? false);
            setReady(true);
            if (u) setGuide(false);
          })
        : undefined,
    [],
  );
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "처리하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      if (!auth) throw new Error("Firebase 설정이 필요해요.");
      if (signup && password !== confirm)
        throw new Error("비밀번호 확인이 일치하지 않아요.");
      if (signup && !nickname.trim()) throw new Error("닉네임을 입력해주세요.");
      if (signup && (!fullName.trim() || !termsAccepted || !privacyAccepted))
        throw new Error("이름과 필수 약관 동의를 확인해주세요.");
      await setPersistence(
        auth,
        keep ? browserLocalPersistence : browserSessionPersistence,
      );
      if (signup) {
        const c = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(c.user, { displayName: nickname.trim() });
        await sendEmailVerification(c.user);
        await call("registration", { name: fullName.trim(), terms: termsAccepted, privacy: privacyAccepted });
        setFullName("");
        setMessage("인증 이메일을 보냈어요. 받은 편지함을 확인해주세요.");
      } else await signInWithEmailAndPassword(auth, email, password);
      if (remember) localStorage.setItem("house-email", email);
      else localStorage.removeItem("house-email");
      setPassword("");
      setConfirm("");
    });
  }
  function closeGuide() {
    if (hideGuide) localStorage.setItem("house-guide-hidden", "yes");
    setGuide(false);
  }
  function googleLogin() {
    run(async () => {
      if (!auth) throw new Error("Firebase 설정이 필요해요.");
      await setPersistence(
        auth,
        keep ? browserLocalPersistence : browserSessionPersistence,
      );
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      try {
        await signInWithPopup(auth, provider);
        setPassword("");
        setConfirm("");
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (
          code === "auth/popup-closed-by-user" ||
          code === "auth/cancelled-popup-request"
        )
          return;
        if (code === "auth/popup-blocked")
          throw new Error(
            "로그인 팝업이 차단됐어요. 브라우저에서 팝업을 허용하고 다시 눌러주세요.",
          );
        if (code === "auth/unauthorized-domain")
          throw new Error(
            "이 접속 주소가 Firebase 인증 승인 도메인에 등록되지 않았어요.",
          );
        if (code === "auth/operation-not-allowed")
          throw new Error("Firebase에서 Google 로그인을 활성화해주세요.");
        if (code === "auth/account-exists-with-different-credential")
          throw new Error(
            "이미 다른 방법으로 가입한 이메일이에요. 기존 로그인 방법을 이용해주세요.",
          );
        throw new Error(
          "Google 로그인에 실패했어요. 네트워크와 Firebase 설정을 확인해주세요.",
        );
      }
    });
  }
  return (
    <div
      className={`shell ${!user ? "auth-shell" : ""} ${dashboard || (user && verified) ? "dashboard-shell" : ""} ${welcome && !dashboard && !user ? "intro-shell" : ""}`}
    >
      <header>
        <div className="brand">
          <Brand />
        </div>
        {dashboard && !user ? (
          <>
            <nav className="dashboard-nav" aria-label="주 메뉴">
              <button aria-current="page" onClick={enterDashboard}>
                <NavIcon kind="home" />홈
              </button>
              <button onClick={requestLogin}>
                <NavIcon kind="flag" />내 챌린지
              </button>
              <button onClick={requestLogin}>
                <NavIcon kind="room" />
                미니룸
              </button>
              <button onClick={requestLogin}>
                <NavIcon kind="gift" />
                컬렉션
              </button>
              <button onClick={requestLogin}>
                <NavIcon kind="profile" />
                마이페이지
              </button>
            </nav>
            <button className="header-login" onClick={requestLogin}>
              로그인
            </button>
          </>
        ) : (
          <span className="brand-tagline">작은 도전, 나만의 공간</span>
        )}
      </header>
      {!ready ? (
        <p>계정을 확인하고 있어요…</p>
      ) : user && verified && !fullName ? (
        <Workspace user={user} />
      ) : user ? (
        <section className="panel verify">
          <h1>이메일을 인증해주세요</h1>
          <p>{user.email}로 보낸 링크를 연 다음 아래 버튼을 눌러주세요.</p>
          {fullName && <div className="notice"><p>가입 정보 저장을 완료해주세요. 실패했다면 아래 버튼으로 다시 시도할 수 있어요.</p><button disabled={busy} onClick={() => run(async () => {
            await call("registration", { name: fullName.trim(), terms: termsAccepted, privacy: privacyAccepted });
            setFullName(""); setMessage("가입 정보를 저장했어요.");
          })}>가입 정보 저장 재시도</button></div>}
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await user.reload();
                await user.getIdToken(true);
                if (user.emailVerified) history.replaceState(null, "", "#/home");
                setVerified(user.emailVerified);
                if (!user.emailVerified)
                  setMessage("메일의 링크를 먼저 열어주세요.");
              })
            }
          >
            인증 완료 확인
          </button>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await sendEmailVerification(user);
                setMessage("인증 메일을 다시 보냈어요.");
              })
            }
          >
            인증 메일 다시 보내기
          </button>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (auth) await signOut(auth);
              })
            }
          >
            로그아웃
          </button>
          {message && <p role="status">{message}</p>}
        </section>
      ) : (
        <main className={welcome ? "auth-layout welcome-mode" : "auth-layout"}>
          <section className="story">
            <Brand large />
            <h1>
              작은 습관이 모여,
              <br />
              나만의 미니룸이 완성돼요!
            </h1>
            <div className="intro-art">
              <OriginalArt
                name="introRoom"
                label="원본 시안의 노란 안락의자와 조명, 화분, 책장"
              />
            </div>
            <div className="journey-steps">
              <div>
                <NavIcon kind="flag" />
                <span>
                  10~30일
                  <br />
                  챌린지
                </span>
              </div>
              <div>
                <span className="step-symbol">◎</span>
                <span>
                  사진·링크로
                  <br />
                  기록
                </span>
              </div>
              <div>
                <NavIcon kind="home" />
                <span>
                  보상으로
                  <br />방 꾸미기
                </span>
              </div>
            </div>
            {welcome && (
              <div className="welcome-actions">
                <button
                  onClick={() => {
                    requestLogin();
                  }}
                >
                  로그인 <span aria-hidden="true">›</span>
                </button>
                <button
                  className="text-button"
                  onClick={() => {
                    requestLogin();
                    setSignup(true);
                    setWelcome(false);
                  }}
                >
                  회원가입
                </button>
              </div>
            )}
          </section>
          <section className="panel auth-panel" hidden={welcome}>
            <h2>{signup ? "회원가입" : "로그인"}</h2>
            {!configured && (
              <p className="notice">
                Firebase 설정이 필요해요. 로컬 개발은 README의 에뮬레이터 실행
                안내를 따라주세요.
              </p>
            )}
            <form onSubmit={submit}>
              {signup && <p className="signup-required-note"><span className="required-mark">*</span> 필수 입력 항목</p>}
              <label>
                <span>이메일 {signup && <span className="required-mark" aria-hidden="true">*</span>}</span>
                <input
                  required
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                <span>비밀번호 {signup && <span className="required-mark" aria-hidden="true">*</span>}</span>
                <input
                  required
                  type="password"
                  minLength={signup ? 8 : 6}
                  autoComplete={signup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby={signup ? "password-help" : undefined}
                />
                {signup && <small id="password-help" className="field-help">8자 이상 입력해주세요.</small>}
              </label>
              {signup && (
                <label>
                  <span>비밀번호 확인 <span className="required-mark" aria-hidden="true">*</span></span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
              )}
              {signup && <>
                <label><span>이름 <span className="required-mark" aria-hidden="true">*</span></span><input required maxLength={50} autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} /></label>
                <label><span>닉네임 <span className="required-mark" aria-hidden="true">*</span></span><input required maxLength={20} autoComplete="nickname" aria-describedby="nickname-help" value={nickname} onChange={e => setNickname(e.target.value)} /><small id="nickname-help" className="field-help">다른 사람에게 보이는 이름이에요.</small></label>
              </>}
              {signup && <fieldset className="signup-consent">
                <legend>약관 동의</legend>
                <p>현재 정책은 개발 초안입니다. 아래에서 내용을 확인해주세요.</p>
                <label className="check"><input type="checkbox" checked={termsAccepted && privacyAccepted} onChange={e => { setTermsAccepted(e.target.checked); setPrivacyAccepted(e.target.checked); }} />필수 항목 모두 동의</label>
                <div className="consent-row"><label className="check"><input required type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} /><span>이용약관 동의 <span className="required-mark" aria-hidden="true">*</span></span></label><button type="button" className="policy-view" aria-label="이용약관 내용 보기" onClick={() => setPolicy("terms")}>내용 보기</button></div>
                <div className="consent-row"><label className="check"><input required type="checkbox" checked={privacyAccepted} onChange={e => setPrivacyAccepted(e.target.checked)} /><span>개인정보 수집·이용 동의 <span className="required-mark" aria-hidden="true">*</span></span></label><button type="button" className="policy-view" aria-label="개인정보 수집·이용 내용 보기" onClick={() => setPolicy("privacy")}>내용 보기</button></div>
                <p>이름은 회원 관리에 사용하며 공개 프로필과 별도로 저장해요. 보유기간과 운영자 정보는 정식 운영 전 확정 예정이에요.</p>
              </fieldset>}
              {!signup && <><label className="check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                이메일 기억하기
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={keep}
                  onChange={(e) => setKeep(e.target.checked)}
                />
                로그인 유지
              </label>
              </>}
              <button disabled={busy || !configured}>
                {busy
                  ? "처리 중…"
                  : signup
                    ? "가입하고 이메일 인증하기"
                    : "로그인"}
              </button>
            </form>
            {!signup && <button
              type="button"
              disabled={busy || !configured}
              onClick={googleLogin}
            >
              Google로 계속하기
            </button>}
            <div className="links">
              <button
                disabled={busy}
                onClick={() => {
                  setSignup(!signup);
                  setFullName("");
                  setPassword("");
                  setConfirm("");
                  setMessage("");
                }}
              >
                {signup ? "로그인" : "회원가입"}
              </button>
              {!signup && <button
                disabled={busy || !configured}
                onClick={() =>
                  run(async () => {
                    if (!email) throw new Error("이메일을 먼저 입력해주세요.");
                    if (auth) await sendPasswordResetEmail(auth, email);
                    setMessage("등록된 계정이라면 재설정 안내를 보냈어요.");
                  })
                }
              >
                비밀번호 재설정
              </button>}
            </div>
            {message && (
              <p role="alert" className="notice">
                {message}
              </p>
            )}
            <p className="footnote">
              이메일 또는 Google로 로그인해요. 친구 검색용 아이디는 첫 설정에서
              정합니다.
            </p>
          </section>
        </main>
      )}
      <SiteFooter onGuide={() => setGuide(true)} />
      {policy && <PolicyModal page={policy} onClose={() => setPolicy(null)} />}
      {guide && (
        <Modal title="챌룸즈, 이렇게 시작해요" variant="guide" onClose={closeGuide}>
          <p className="guide-intro">매일의 작은 도전이 쌓여 나만의 방이 돼요.<br />예를 들어 ‘하루 10쪽 읽기’부터 시작해보세요.</p>
          <ol className="guide-steps">
            <li><strong>가입하고 내 집을 받아요</strong><p>로그인한 뒤 캐릭터와 집 이름을 정해요.</p></li>
            <li><strong>내 목표로 챌린지를 만들어요</strong><p>홈에서 ‘새로운 챌린지 만들기’를 눌러 목표와 기간(10~30일)을 정해요. 챌린지마다 방이 하나 생겨요.</p></li>
            <li><strong>실천한 날, 방에서 인증해요</strong><p>오늘 목표를 해냈다면 사진 한 장을 올려요. SNS 챌린지는 게시물 링크로도 인증할 수 있어요. 하루 마감은 한국 시간 밤 12시예요.</p></li>
            <li><strong>보상을 모아 방을 채워요</strong><p>인증할 때마다 새 보상을 받아요. 기간이 끝나면 달성률에 따라 방의 모습이 정해지고, 지난 방은 마이페이지에서 다시 볼 수 있어요.</p></li>
          </ol>
          <p className="guide-note">혼자 시작해도 괜찮아요. 친구는 원할 때 추가해서 서로 응원할 수 있어요.</p>
          <div className="guide-footer">
          <label className="check">
            <input
              type="checkbox"
              checked={hideGuide}
              onChange={(e) => setHideGuide(e.target.checked)}
            />
            다시 보지 않기
          </label>
          <small>나중에 화면 아래 ‘사용 가이드’에서 다시 볼 수 있어요.</small>
          </div>
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
