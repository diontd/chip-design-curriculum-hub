import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import { doc, getDoc, getFirestore, setDoc } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBhVbv6Ykv_l96bCBZEwqGq0nUdUG5SK-4",
  authDomain: "skillbyte-app.firebaseapp.com",
  projectId: "skillbyte-app",
  storageBucket: "skillbyte-app.firebasestorage.app",
  messagingSenderId: "837685957238",
  appId: "1:837685957238:web:5a71ca95f82fd887a20557",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

let currentUser = null;
const listeners = new Set();

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  listeners.forEach((cb) => cb(user));
});

window.HubFirebase = {
  getUser: () => currentUser,
  onAuthChange: (cb) => {
    listeners.add(cb);
    cb(currentUser);
  },
  signInGoogle: () => signInWithPopup(auth, provider),
  signOutUser: () => signOut(auth),
  loadProgress: async (slug) => {
    if (!currentUser) return null;
    const snap = await getDoc(doc(db, "users", currentUser.uid, "progress", slug));
    return snap.exists() ? snap.data() : null;
  },
  saveProgress: async (slug, payload) => {
    if (!currentUser) return;
    await setDoc(doc(db, "users", currentUser.uid, "progress", slug), {
      slug,
      completed_drills: payload.completed_drills || [],
      completed_gates: payload.completed_gates || [],
      active_node_id: payload.active_node_id || null,
      updated_at: new Date().toISOString(),
    });
  },
};

window.dispatchEvent(new CustomEvent("hub-firebase-ready"));
