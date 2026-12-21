/* Спільний шар: клієнт Supabase, перевірка сесії та ролі, навігація.
   Підключати після supabase-js (CDN) і config.js. */
/* global supabase, CONFIG */

const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
const ROLE_LABEL = { manager: "Менеджер", admin: "Адмін", head: "Керівник філії" };
const isStaff = p => p && (p.role === "admin" || p.role === "head");

const esc = s => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function configured() {
  return CONFIG.SUPABASE_URL && !/XXXX/.test(CONFIG.SUPABASE_URL) && CONFIG.SUPABASE_ANON_KEY && CONFIG.SUPABASE_ANON_KEY !== "XXXX";
}

async function getSessionProfile() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data: profile } = await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
  return { session, profile: profile || null };
}

/** Гарантує вхід (і роль, якщо задана). Повертає {session, profile} або null після редиректу. */
async function requireAuth(role) {
  if (!configured()) {
    document.body.innerHTML = '<div class="wrap"><div class="alert warn">Сайт не налаштовано: заповніть js/config.js (Project URL і anon key з Supabase).</div></div>';
    return null;
  }
  const a = await getSessionProfile();
  if (!a) { location.replace("index.html"); return null; }
  if (!a.profile) {
    document.body.innerHTML = '<div class="wrap"><div class="alert warn">Для вашого акаунта ще не створено профіль. Зверніться до адміністратора.</div>' +
      '<p><a href="#" id="lo">Вийти</a></p></div>';
    document.getElementById("lo").onclick = async e => { e.preventDefault(); try { ["kp_html","kp_num","kp_client","kp2_data","calc_v2","calc_v2_ok"].forEach(k => localStorage.removeItem(k)); } catch (x) {} await sb.auth.signOut(); location.replace("index.html"); };
    return null;
  }
  if (a.profile.role === "service") {   // технічний акаунт інтеграції — у вебінтерфейс не пускаємо
    try { await sb.auth.signOut(); } catch (e) {}
    document.body.innerHTML = '<div class="wrap"><div class="alert warn">Це технічний акаунт інтеграції. Вхід у калькулятор для нього закритий.</div></div>';
    return null;
  }
  if (role === "admin" && a.profile.role !== "admin") { location.replace("calculator.html"); return null; }
  if (role === "staff" && !isStaff(a.profile)) { location.replace("calculator.html"); return null; }   // адмін або керівник філії
  renderNav(a.profile);
  sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") location.replace("index.html"); });
  return a;
}

function renderNav(profile) {
  const el = document.getElementById("nav"); if (!el) return;
  const page = (location.pathname.split("/").pop() || "calculator.html");
  const links = [["calculator.html", "Калькулятор"]];
  if (profile.role === "admin")
    links.push(["admin-prices.html", "Ціни"], ["admin-stock.html", "Склад"], ["admin-bom.html", "Нормативи"], ["admin-dashboard.html", "Лічильник КП"], ["admin-users.html", "Користувачі"]);
  else if (profile.role === "head")
    links.push(["admin-prices.html", "Ціни"], ["admin-dashboard.html", "Аналітика"]);
  el.innerHTML = `<div class="nav">
    <img class="logo" src="img/brand/group-dark.svg" alt="Група Промавтоматика" style="height:26px;width:auto;display:block">
    <div class="links">${links.map(l => `<a href="${l[0]}" class="${page === l[0] ? "on" : ""}">${l[1]}</a>`).join("")}</div>
    <div class="who">${esc(profile.full_name || profile.email)} <span class="badge ${profile.role}">${ROLE_LABEL[profile.role]}</span>
      <a href="reset.html" style="color:var(--muted);margin-left:8px">Змінити пароль</a>
      <a href="#" id="logoutBtn">Вийти</a></div></div>`;
  document.getElementById("logoutBtn").onclick = async e => {
    e.preventDefault(); try { ["kp_html","kp_num","kp_client","kp2_data","calc_v2","calc_v2_ok"].forEach(k => localStorage.removeItem(k)); } catch (x) {} await sb.auth.signOut(); location.replace("index.html");
  };
}

const fmtDate = iso => { const d = new Date(iso);
  return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear() +
         " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const nf = (n, d = 0) => (n == null || isNaN(n)) ? "—"
  : Number(n).toLocaleString("uk-UA", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ /g, " ");

/* Широкі таблиці не виходять за межі карток: кожна таблиця всередині .card / #offer-вільних блоків
   загортається в контейнер із горизонтальною прокруткою (і для таблиць, що з'являються пізніше). */
(function () {
  const wrap = root => (root.querySelectorAll ? root.querySelectorAll(".card table, .v2side table") : []).forEach(t => {
    if (t.closest("#offer") || (t.parentElement && t.parentElement.classList.contains("tscroll"))) return;
    const d = document.createElement("div"); d.className = "tscroll";
    t.parentNode.insertBefore(d, t); d.appendChild(t);
  });
  const start = () => { wrap(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && (n.tagName === "TABLE" ? wrap(n.parentNode || document) : wrap(n))))).observe(document.body, { childList: true, subtree: true }); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
