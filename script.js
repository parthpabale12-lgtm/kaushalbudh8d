import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  query,
  orderBy } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const ADMIN = "parthpabale12@gmail.com";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const $ = id => document.getElementById(id);

function status(id, message) {
  $(id).textContent = message;
}

let activities = [];

async function login() {
  const email = $("email").value.trim().toLowerCase();
  const password = $("password").value;

  if (email !== ADMIN) {
    status("loginStatus", "Access denied.");
    return;
  }

  status("loginStatus", "Logging in...");

  try {
    await signInWithEmailAndPassword(auth, email, password);
    status("loginStatus", "Login successful.");
  } catch (error) {
    status("loginStatus", "Login failed. Check your details.");
  }
}

async function logout() {
  await signOut(auth);
}

onAuthStateChanged(auth, user => {
  const allowed = user?.email?.toLowerCase() === ADMIN;

  $("loginPanel").classList.toggle("hidden", !!allowed);
  $("adminPanel").classList.toggle("hidden", !allowed);

  if (user && !allowed) {
    signOut(auth);
  }

  if (allowed) {
    loadActivities();
  }
});

async function loadActivities() {
  const gallery = $("gallery");
  gallery.textContent = "Loading activities...";

  try {
    const q = query(
      collection(db, "activities"),
      orderBy("createdAt", "desc")
    );

    const snapshot = await getDocs(q);
    activities = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    gallery.innerHTML = "";

    if (!activities.length) {
      gallery.textContent = "No activities published yet.";
    }

    activities.forEach(item => {
      const card = document.createElement("article");
      card.className = "activity";

      const img = document.createElement("img");
      img.src = item.imageUrl;
      img.alt = "Community activity";
      img.loading = "lazy";

      const content = document.createElement("div");
      content.className = "content";

      const title = document.createElement("h3");
      title.textContent = item.title;

      const desc = document.createElement("p");
      desc.textContent = item.description;

      const location = document.createElement("p");
      location.textContent = "📍 " + (item.location || "Not specified");

      content.append(title, desc, location);
      card.append(img, content);
      gallery.append(card);
    });

    renderManageList();
  } catch (error) {
    gallery.textContent = "Could not load activities.";
  }
}

function renderManageList() {
  const list = $("manageList");
  list.innerHTML = "";

  activities.forEach(item => {
    const row = document.createElement("div");
    row.className = "manage-row";

    const name = document.createElement("span");
    name.textContent = item.title;

    const button = document.createElement("button");
    button.textContent = "Delete";
    button.className = "delete-btn";
    button.onclick = () => removeActivity(item);

    row.append(name, button);
    list.append(row);
  });
}

async function publish() {
  const user = auth.currentUser;

  if (user?.email?.toLowerCase() !== ADMIN) {
    status("uploadStatus", "You are not authorised.");
    return;
  }

  const title = $("title").value.trim();
  const location = $("location").value.trim();
  const description = $("description").value.trim();
  const photo = $("photo").files[0];

  if (!title || !description || !photo) {
    status("uploadStatus", "Enter a title, description and photo.");
    return;
  }

  if (!photo.type.startsWith("image/") ||
      photo.size > 5 * 1024 * 1024) {
    status("uploadStatus", "Choose an image under 5 MB.");
    return;
  }

  status("uploadStatus", "Uploading...");

  const path = "activities/" + crypto.randomUUID();

  try {
    const imageRef = ref(storage, path);

    await uploadBytes(imageRef, photo);
    const imageUrl = await getDownloadURL(imageRef);

    await addDoc(collection(db, "activities"), {
      title,
      location,
      description,
      imageUrl,
      imagePath: path,
      createdAt: Date.now()
    });

    $("title").value = "";
    $("location").value = "";
    $("description").value = "";
    $("photo").value = "";

    status("uploadStatus", "Activity published!");
    await loadActivities();
  } catch (error) {
    status("uploadStatus", "Upload failed. Check Firebase settings.");
  }
}

async function removeActivity(item) {
  if (!confirm("Delete this activity?")) return;

  try {
    await deleteDoc(doc(db, "activities", item.id));

    if (item.imagePath) {
      await deleteObject(ref(storage, item.imagePath));
    }

    await loadActivities();
  } catch (error) {
    alert("Could not delete activity.");
  }
}

$("loginBtn").addEventListener("click", login);
$("logoutBtn").addEventListener("click", logout);
$("publishBtn").addEventListener("click", publish);

loadActivities();
