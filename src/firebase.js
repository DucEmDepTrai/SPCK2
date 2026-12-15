import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import { getFirestore } from "firebase/firestore";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from "firebase/auth";

// Khởi tạo Firebase bằng cấu hình môi trường của ứng dụng.
// Lấy giá trị từ file .env (xem hướng dẫn)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const appCheckSiteKey = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY;

// Bật chế độ debug của App Check khi phát triển; production có thể xác minh reCAPTCHA.
if (import.meta.env.DEV) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

export const appCheck = appCheckSiteKey
  ? initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    })
  : null;

export const auth = getAuth(app);
export const db = getFirestore(app);

// Chuyển mã lỗi đăng nhập phổ biến thành thông báo dễ hiểu bằng tiếng Việt.
function toVietnamese(err) {
  const messages = {
    "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập Google.",
    "auth/cancelled-popup-request": "Bạn đã đóng cửa sổ đăng nhập Google.",
    "auth/popup-blocked": "Trình duyệt đang chặn cửa sổ bật lên, hãy cho phép rồi thử lại.",
    "auth/invalid-credential": "Email hoặc mật khẩu chưa đúng.",
    "auth/user-not-found": "Email hoặc mật khẩu không đúng.",
    "auth/wrong-password": "Email hoặc mật khẩu không đúng.",
    "auth/email-already-in-use": "Email này đã có tài khoản, hãy đăng nhập.",
    "auth/weak-password": "Mật khẩu cần ít nhất 6 ký tự.",
    "auth/invalid-email": "Email chưa đúng định dạng.",
    "auth/too-many-requests": "Bạn thử quá nhiều lần, hãy chờ vài phút rồi thử lại.",
    "auth/network-request-failed": "Mất kết nối mạng, vui lòng thử lại.",
    "auth/unauthorized-domain": "Tên miền này chưa được cho phép trong Firebase (Authorized domains).",
    "auth/operation-not-allowed": "Chưa bật phương thức đăng nhập này trong Firebase.",
  };
  return new Error(messages[err?.code] || "Có lỗi xảy ra, vui lòng thử lại.");
}

async function run(fn) {
  try {
    return await fn();
  } catch (err) {
    throw toVietnamese(err);
  }
}

// Các hàm dưới đây là giao diện đăng nhập/đăng ký mà App.jsx gọi tới.
export const loginWithGoogle = () =>
  run(async () => (await signInWithPopup(auth, new GoogleAuthProvider())).user);

export const loginWithEmail = (email, password) =>
  run(async () => (await signInWithEmailAndPassword(auth, email, password)).user);

export const resetPassword = (email) =>
  run(async () => sendPasswordResetEmail(auth, email));

export const registerWithEmail = (name, email, password) =>
  run(async () => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name) await updateProfile(cred.user, { displayName: name });
    return cred.user;
  });

export const logout = () => signOut(auth);