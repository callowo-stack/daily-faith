/* Daily Faith — page logic: render today's content, streak tracking,
   and daily notification scheduling (service worker + periodic sync). */

const $ = (id) => document.getElementById(id);

// ---- Render today's content ----
const today = new Date();
const content = todaysContent(today);
$("date").textContent = today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
$("verse").textContent = "“" + content.verse + "”";
$("ref").textContent = "— " + content.ref;
$("affirmation").textContent = content.affirmation;
$("prayer").textContent = content.prayer;

// ---- Streak (localStorage) ----
const dayKey = (d) => d.toISOString().slice(0, 10);
function loadStreak() {
  const last = localStorage.getItem("lastAmen");
  let streak = parseInt(localStorage.getItem("streak") || "0", 10);
  if (last) {
    const diff = (new Date(dayKey(today)) - new Date(last)) / 86400000;
    if (diff > 1) streak = 0; // missed a day
  }
  localStorage.setItem("streak", String(streak));
  return streak;
}
function renderStreak() { $("streak").textContent = loadStreak(); }
renderStreak();

$("amen").addEventListener("click", () => {
  const last = localStorage.getItem("lastAmen");
  if (last !== dayKey(today)) {
    localStorage.setItem("streak", String(loadStreak() + 1));
    localStorage.setItem("lastAmen", dayKey(today));
    renderStreak();
  }
  $("amen").textContent = "Amen ✓";
});
if (localStorage.getItem("lastAmen") === dayKey(today)) $("amen").textContent = "Amen ✓";

// ---- Notifications ----
const status = $("status");
const savedTime = localStorage.getItem("notifyTime");
if (savedTime) $("time").value = savedTime;

function setStatus(msg, ok) {
  status.textContent = msg;
  status.className = "status" + (ok ? " ok" : "");
}

async function registerSW() {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("sw.js");
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    setStatus("This browser does not support notifications.");
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    setStatus("Notifications were blocked. Allow them in your browser/site settings, then try again.");
    return;
  }
  localStorage.setItem("notifyTime", $("time").value);
  const reg = await navigator.serviceWorker.ready;

  // Best-effort: Periodic Background Sync (Chrome on Android, installed PWA).
  let periodic = false;
  if ("periodicSync" in reg) {
    try {
      await reg.periodicSync.register("daily-verse", { minInterval: 12 * 60 * 60 * 1000 });
      periodic = true;
    } catch (_) { /* not granted — fall back below */ }
  }
  scheduleWhileOpen(reg);
  setStatus(periodic
    ? "Daily notifications enabled ✓ (works even when the app is closed, on Android/Chrome with the app installed to your home screen)."
    : "Notifications enabled ✓. For reminders while the app is closed, install it to your home screen (Add to Home Screen) and use Chrome on Android. Otherwise you'll be reminded whenever the app is open or reopened.", true);
}

// While the page/app is open, fire at the chosen time.
let timer = null;
function scheduleWhileOpen(reg) {
  if (timer) clearTimeout(timer);
  const t = (localStorage.getItem("notifyTime") || "08:00").split(":");
  const next = new Date();
  next.setHours(+t[0], +t[1], 0, 0);
  if (next <= new Date()) next.setDate(next.getDate() + 1);
  timer = setTimeout(async () => {
    showDaily(reg);
    scheduleWhileOpen(reg);
  }, next - new Date());
}

function showDaily(reg) {
  const c = todaysContent(new Date());
  reg.showNotification("✝ Daily Faith — " + c.ref, {
    body: c.verse + "\n\n" + c.affirmation,
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: "daily-faith",
  });
}

$("enable").addEventListener("click", enableNotifications);
$("test").addEventListener("click", async () => {
  if (Notification.permission !== "granted") { await enableNotifications(); }
  if (Notification.permission === "granted") {
    const reg = await navigator.serviceWorker.ready;
    showDaily(reg);
    setStatus("Test notification sent ✓", true);
  }
});

registerSW().then((reg) => {
  if (reg && Notification.permission === "granted" && localStorage.getItem("notifyTime")) {
    navigator.serviceWorker.ready.then(scheduleWhileOpen);
  }
});
