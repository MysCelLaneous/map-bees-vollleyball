const SUPABASE_URL =
  "https://iozwhcyulwcbpuvdfohr.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_kQm4tQfip5Qf9-FV_COwJQ_EgX1u1cD";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const $ = (id) => document.getElementById(id);

let currentGrade = "7";
let currentFilter = "all";
let coachGrade = null;
let updates = [];
let editingId = null;
let loadError = "";
let districtEvents = [], districtError = "", monthly = true;
let month = new Date(new Date().getFullYear(),new Date().getMonth(),1);
let districtMonth = new Date(month), districtMonthly = true;

// ========================================
// COMPETITION SCHEDULE
// ========================================

const games = [
  ["2027-01-09", "Calvary Christian Academy", "5:00 PM", "MAP"],
  ["2027-01-11", "Blessed Sacrament", "6:00 PM", "Blessed Sacrament"],
  ["2027-01-12", "SDMS", "4:30 PM", "SDMS"],
  ["2027-01-19", "Johns Hill", "5:00 PM", "MAP"],
  ["2027-01-20", "Holy Cross Champaign", "5:00 PM", "MAP"],
  ["2027-01-26", "Ellsworth Daneby Jr.", "5:00 PM", "MAP"],
  ["2027-01-30", "Warrensburg-Latham Tournament", "TBD", "MAP", "tournament"],
  ["2027-02-02", "Hope Academy", "5:00 PM", "MAP"],
  ["2027-02-06", "Springfield Franklin Tournament", "TBD", "Springfield Franklin", "tournament"],
  ["2027-02-08", "Unity Christian", "5:30 PM", "Unity Christian"],
  ["2027-02-09", "Decatur Catholic", "5:00 PM", "Decatur Catholic"],
  ["2027-02-11", "Dennis", "6:00 PM", "St. Paul's"],
  ["2027-02-15", "Warrensburg-Latham Middle School", "5:00 PM", "MAP"],
  ["2027-02-16", "Edinburg", "5:00 PM", "MAP"],
  ["2027-02-17", "Meridian", "6:00 PM", "Meridian"],
  ["2027-02-18", "Robertson Charter", "5:00 PM", "MAP"],
  ["2027-02-22", "Springfield Grant", "5:00 PM", "MAP"],
  ["2027-02-23", "Johns Hill", "4:30 PM", "Johns Hill"],
  ["2027-02-25", "Mt. Zion", "6:00 PM", "MAP"]
];

// ========================================
// TENTATIVE 7TH GRADE PRACTICES
// ========================================

const baseGames = games.map((game, index) => ({
  id: `game-${index}`,
  date: game[0],
  name: game[1],
  time: game[2],
  location: game[3],
  kind: game[4] || "game",
  tentative: false,
  source: "base"
}));

// ========================================
// UTILITIES
// ========================================

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizePracticeDate(value) {
  const input = value.trim();
  let year, month, day;
  const iso = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const us = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/);
  if (iso) {
    [, year, month, day] = iso;
  } else if (us) {
    [, month, day, year] = us;
    if (year.length === 2) year = "20" + year;
  } else {
    throw new Error("Invalid date: " + input + ". Use MM/DD/YYYY or YYYY-MM-DD.");
  }
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const parsed = new Date(date);
  if (year === "0000" || isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error("Invalid calendar date: " + input + ".");
  }
  return date;
}

function formatDate(date) {
  if (!date) return "Date TBD";

  return new Date(date + "T12:00:00")
    .toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric"
    });
}

function todayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function eventLabel(kind) {
  return {
    practice: "Practice",
    game: "Game",
    tournament: "Tournament",
    announcement: "Announcement"
  }[kind] || "Event";
}


// ========================================
// LOAD SUPABASE UPDATES
// ========================================

async function loadUpdates() {
  const { data, error } = await db
    .from("team_updates")
    .select("*");

  if (error) {
    console.error(error);
    loadError = "Live updates unavailable. Showing the original schedule.";
  } else {
    updates = data || [];
    loadError = "";
  }

  render();
}

// ========================================
// BUILD TEAM SCHEDULE
// ========================================

function getSchedule() {
  const base = [
    ...baseGames
  ];

  const live = updates
    .filter(item =>
      String(item.grade) === currentGrade &&
      item.kind !== "announcement"
    )
    .map(item => ({
      ...item,
      source: "database"
    }));

  // A live update with the same date, type
  // and title replaces the original entry.

  const remaining = base.filter(original =>
    !live.some(item =>
      item.date === original.date &&
      item.kind === original.kind &&
      item.name.trim().toLowerCase() ===
        original.name.trim().toLowerCase()
    )
  );

  return [...remaining, ...live].sort((a, b) =>
    (a.date || "9999-12-31")
      .localeCompare(b.date || "9999-12-31")
  );
}

// ========================================
// NEXT EVENT
// ========================================

function renderNext() {
  const next = getSchedule().find(event =>
    event.date && event.date >= todayISO()
  );

  if (!next) {
    $("next").innerHTML = `
      <h2>Next Event</h2>
      <p>No upcoming events scheduled.</p>
    `;
    return;
  }

  $("next").innerHTML = `
    <h2>Next Event</h2>
    <h3>${escapeHTML(next.name)}</h3>
    <p>${escapeHTML(formatDate(next.date))}</p>
    <p>
      ${escapeHTML(next.time || "Time TBD")}
      · ${escapeHTML(next.location || "Location TBD")}
    </p>
    ${next.tentative
      ? '<p><strong>Tentative — Pending Confirmation</strong></p>'
      : ""}
  `;
}

// ========================================
// ANNOUNCEMENTS
// ========================================

function renderAnnouncements() {
  const all = updates.filter(item => String(item.grade) === currentGrade && item.kind === "announcement");
  const active = item => !item.expires_on || item.expires_on >= todayISO();
  const announcements = all.filter(item => active(item) || coachGrade === currentGrade).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.created_at||b.date||"").localeCompare(String(a.created_at||a.date||"")));
  const markup = (item, actions=false) => `<article class="event announcement ${["urgent","important"].includes(item.priority)?item.priority:""}">
    <div class="announcement-meta">${item.pinned?"PINNED · ":""}${escapeHTML(item.priority||"normal")}${!active(item)?" · EXPIRED":""}</div>
    <h3>${escapeHTML(item.name)}</h3><p class="announcement-message">${escapeHTML(item.message || [item.time,item.location].filter(Boolean).join(" · "))}</p>
    ${item.date?`<p>${escapeHTML(formatDate(item.date))}</p>`:""}${actions?coachActions(item):""}</article>`;
  $("ann").innerHTML = announcements.map(item=>markup(item,true)).join("") || '<p class="muted">No announcements at this time.</p>';
  const pinned = announcements.filter(item=>item.pinned && active(item));
  $("pinned-ann").hidden = !pinned.length;
  $("pinned-ann").innerHTML = pinned.length ? '<h2>Pinned announcements</h2>'+pinned.map(item=>markup(item)).join("") : "";
}

// ========================================
// COACH EDITING BUTTONS
// ========================================

function coachActions(event) {
  if (coachGrade !== currentGrade) return "";

  const isLive = event.source === "database" ||
    event.kind === "announcement";

  return `
    <div class="event-actions">
      <button type="button"
        data-action="edit"
        data-id="${escapeHTML(event.id)}">
        ${isLive ? "Edit" : "Publish Update"}
      </button>
      ${isLive ? `
        <button type="button"
          data-action="delete"
          data-id="${escapeHTML(event.id)}">
          Delete
        </button>
      ` : ""}
    </div>
  `;
}

// ========================================
// RENDER SCHEDULE
// ========================================

function renderEvents() {
  const schedule = getSchedule();

  const filtered = currentFilter === "all"
    ? schedule
    : schedule.filter(event =>
        currentFilter === "home" || currentFilter === "away" ? event.kind === "game" && !!event.location && (event.location.trim().toUpperCase() === "MAP") === (currentFilter === "home") : event.kind === currentFilter
      );

  $("note").textContent = [
    schedule.some(e => e.kind === "practice") ? "Practice dates are subject to coach confirmation." : "Practice dates and times: TBA.",
    loadError
  ].filter(Boolean).join(" ");

  renderMonth(filtered);
  if (!filtered.length && !$ ("district-overlay").checked) {
    $("events").innerHTML = `
      <p class="muted">${currentFilter === "practice" ? "Practice dates and times: TBA." : "No events in this category."}</p>
    `;
    return;
  }

  $("events").innerHTML = filtered.map(event => `
    <article class="event ${escapeHTML(event.kind)}">
      <div class="event-header">
        <span class="badge">
          ${eventLabel(event.kind)}
        </span>
        ${event.tentative
          ? '<span class="badge tentative">Tentative</span>'
          : ""}
      </div>

      <h3>${escapeHTML(event.name)}</h3>

      <p>${escapeHTML(formatDate(event.date))}</p>
      <p>${escapeHTML(event.time || "TBD")}</p>
      <p>${escapeHTML(event.location || "TBD")}</p>

      ${event.kind !== "practice" ? `
        <p>
          <strong>
            ${event.location === "MAP" ? "HOME" : "AWAY"}
          </strong>
        </p>
      ` : ""}

      ${coachActions(event)}
    </article>
  `).join("") + ($("district-overlay").checked ? districtMarkup(districtEvents.filter(d => d.end_date >= todayISO())) : "");
}

function render() {
  $("g7").classList.toggle("active", currentGrade === "7");
  $("g8").classList.toggle("active", currentGrade === "8");

  $("practice-summary").textContent = getSchedule().some(e => e.kind === "practice") ? "View published practice dates in Schedule." : "TBA — Dates and times will be announced by the coach.";
  renderNext();
  renderAnnouncements();
  renderEvents();
  renderDistrict();
}

// ========================================
// GRADE SWITCHING
// ========================================

function switchGrade(grade) {
  currentGrade = grade;
  currentFilter = "all";

  document.querySelectorAll("[data-filter]")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.filter === "all"
      );
    });

  render();
}

$("g7").addEventListener("click", () => switchGrade("7"));
$("g8").addEventListener("click", () => switchGrade("8"));

// ========================================
// SCHEDULE FILTERS
// ========================================

document.querySelectorAll("[data-filter]")
  .forEach(button => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.filter;

      document.querySelectorAll("[data-filter]")
        .forEach(item => item.classList.remove("active"));

      button.classList.add("active");

      renderEvents();
    });
  });

// ========================================
// COACH AUTHENTICATION
// ========================================

async function checkCoach() {
  coachGrade = null;

  $("coach-panel").hidden = true;
  $("login-form").hidden = false;

  const { data, error } = await db.auth.getUser();

  if (error || !data.user) {
    render();
    return;
  }

  const { data: coach, error: coachError } = await db
    .from("coaches")
    .select("grade")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (coachError || !coach) {
    await db.auth.signOut();

    $("login-status").textContent =
      "This account is not assigned to a team.";

    render();
    return;
  }

  coachGrade = String(coach.grade);

  $("login-form").hidden = true;
  $("coach-panel").hidden = false;

  $("coach-grade").textContent =
    `Authorized Team: ${coachGrade}th Grade`;

  $("login-status").textContent =
    "Successfully logged in.";

  switchGrade(coachGrade);
}

$("login-form").addEventListener("submit", async event => {
  event.preventDefault();

  $("login-status").textContent = "Logging in...";

  const { error } = await db.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });

  if (error) {
    $("login-status").textContent = error.message;
    return;
  }

  $("password").value = "";

  await checkCoach();
});

$("logout").addEventListener("click", async () => {
  const { error } = await db.auth.signOut();

  if (error) {
    $("update-status").textContent = error.message;
    return;
  }

  coachGrade = null;
  resetForm();

  $("coach-panel").hidden = true;
  $("login-form").hidden = false;
  $("login-status").textContent = "Logged out.";

  render();
});

// ========================================
// PUBLISH AND EDIT UPDATES
// ========================================

function syncForm() {
  const ann = $("kind").value === "announcement";
  $("schedule-fields").hidden = ann;
  $("announcement-fields").hidden = !ann;
  $("repeat-options").hidden = ann || $("kind").value !== "practice" || !!editingId;
  $("message").required = ann;
  $("event-date").required = !ann;
  $("update-form").querySelector('[type="submit"]').textContent = editingId ? "Save Changes" : ann ? "Publish Announcement" : "Publish Event";
  renderRepeatPicker();
  previewConflict();
}
$("kind").addEventListener("change",syncForm);
function resetForm() {
  editingId = null;

  $("update-form").reset();
  $("repeat-dates").value = "";
  rpMonth = null;

  $("update-form")
    .querySelector('[type="submit"]')
    .textContent = "Publish Update";
  syncForm();
}

$("update-form").addEventListener("submit", async event => {
  event.preventDefault();

  if (!coachGrade) return;

  const payload = {
    grade: coachGrade,
    kind: $("kind").value,
    name: $("event-name").value.trim(),
    date: $("event-date").value || null,
    time: $("event-time").value.trim() || null,
    location: $("event-location").value.trim() || null,
    tentative: $("tentative").checked
  };

  const ann = payload.kind === "announcement";
  Object.assign(payload, {message:ann?$("message").value.trim():null, priority:ann?$("priority").value:"normal", expires_on:ann?$("expires-on").value||null:null, pinned:ann && $("pinned").checked});
  if (ann) { Object.assign(payload,{date:null,time:null,location:null,tentative:false}); if(!payload.message){$("update-status").textContent="Enter an announcement message.";return;} }
  if (!payload.name) {
    $("update-status").textContent = "Enter a title.";
    return;
  }

  if (payload.kind !== "announcement" && !payload.date) {
    $("update-status").textContent = "Select an event date.";
    return;
  }

  $("update-status").textContent = "Publishing...";

  const submitButton = $("update-form")
    .querySelector('[type="submit"]');

  submitButton.disabled = true;

  try {
    const extra = payload.kind === "practice" && !editingId ? $("repeat-dates").value.trim() : "";
    if (extra && (payload.kind !== "practice" || editingId)) throw new Error("Additional dates are available only for new practices.");
    const dates = [...new Set([payload.date, ...extra.split(",").map(x=>x.trim()).filter(Boolean).map(normalizePracticeDate)])];
    if (dates.some(d => d && (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d)) || new Date(d).toISOString().slice(0,10)!==d))) throw new Error("Enter valid dates in YYYY-MM-DD format.");
    if (payload.kind !== "announcement") {
      const warnings = [];
      for (const d of dates) {
        const {data,error} = await db.rpc("check_schedule_conflicts", {proposed_date:d});
        if(error) throw new Error("Unable to check district conflicts: " + error.message);
        for(const item of data || []) warnings.push(d + ": " + item.event_title + " (" + item.severity + ")");
      }
      if(warnings.length && !confirm("District calendar advisories:\n" + warnings.join("\n") + "\n\nPublish anyway?")) { $("update-status").textContent="Not published. Review dates."; return; }
    }
    let query;

    if (editingId) {
      query = db
        .from("team_updates")
        .update(payload)
        .eq("id", editingId)
        .eq("grade", coachGrade);
    } else {
      query = db
        .from("team_updates")
        .insert(dates.map(date => ({...payload,date})));
    }

    const { error } = await query.select("id");

    if (error) throw error;

    resetForm();

    $("update-status").textContent =
      "Update published successfully!";

    switchGrade(coachGrade);

    await loadUpdates();
  } catch (error) {
    $("update-status").textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
});

// ========================================
// EDIT AND DELETE ACTIONS
// ========================================

async function handleEventAction(event) {
  const button = event.target.closest("[data-action]");

  if (!button || coachGrade !== currentGrade) return;

  const id = button.dataset.id;

  const item = [
    ...getSchedule(),
    ...updates.filter(update =>
      String(update.grade) === coachGrade
    )
  ].find(entry => String(entry.id) === id);

  if (!item) return;

  if (button.dataset.action === "edit") {
    const isBase = item.source === "base";

    editingId = isBase ? null : item.id;

    $("update-form").reset();
  $("repeat-dates").value = "";
  rpMonth = null;
    $("kind").value = item.kind;
    $("message").value = item.message || [item.time,item.location].filter(Boolean).join(" · ");
    $("priority").value = item.priority || "normal";
    $("expires-on").value = item.expires_on || "";
    $("pinned").checked = !!item.pinned;
    $("event-name").value = item.name;
    $("event-date").value = item.date || "";
    $("event-time").value = item.time || "";
    $("event-location").value = item.location || "";
    $("tentative").checked = item.tentative;

    $("update-form")
      .querySelector('[type="submit"]')
      .textContent = editingId
        ? "Save Changes"
        : "Publish Update";

    syncForm();
    $("update-status").textContent = isBase
      ? "Keep the original title, date and type to override this event."
      : "Editing published update.";

    location.hash = "coach";
    $("coach-panel").scrollIntoView({
      behavior: "smooth"
    });
  }

  if (button.dataset.action === "delete") {
    if (item.source === "base") return;

    if (!confirm(`Delete "${item.name}"?`)) return;

    const { error } = await db
      .from("team_updates")
      .delete()
      .eq("id", item.id)
      .eq("grade", coachGrade)
      .select("id")
      .single();

    if (error) {
      $("update-status").textContent = error.message;
      return;
    }

    resetForm();

    $("update-status").textContent = "Update deleted.";

    await loadUpdates();
  }
}

$("events").addEventListener("click", handleEventAction);
$("ann").addEventListener("click", handleEventAction);

// ========================================
// CALENDAR DOWNLOAD
// ========================================

function icsEscape(value) {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function calendarTime(value) {
  const match = String(value || "").match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
  );

  if (!match) return null;

  let hours = Number(match[1]) % 12;

  if (match[3].toUpperCase() === "PM") {
    hours += 12;
  }

  return String(hours).padStart(2, "0") +
    match[2] + "00";
}

$("download").addEventListener("click", () => {
  const schedule = getSchedule().filter(item => item.date);

  const stamp = new Date().toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MysCel Tech//MAP Bees Volleyball//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:MAP Bees Volleyball " + currentGrade + "th Grade"
  ];

  schedule.forEach(event => {
    const date = event.date.replace(/-/g, "");

    const parts = String(event.time || "")
      .split(/[–—-]/);

    let startText = parts[0].trim();

    if (parts.length > 1 && !/AM|PM/i.test(startText)) {
      const suffix = parts[1].match(/AM|PM/i);
      if (suffix) startText += " " + suffix[0];
    }

    const start = calendarTime(startText);

    const end = parts.length > 1
      ? calendarTime(parts[1].trim())
      : null;

    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}-${currentGrade}@map-bees-volleyball`,
      `DTSTAMP:${stamp}`
    );

    if (start) {
      lines.push(
        `DTSTART;TZID=America/Chicago:${date}T${start}`
      );

      if (end && end > start) {
        lines.push(
          `DTEND;TZID=America/Chicago:${date}T${end}`
        );
      }
    } else {
      lines.push(`DTSTART;VALUE=DATE:${date}`);
    }

    lines.push(
      `SUMMARY:${icsEscape(
        (event.tentative ? "[Tentative] " : "") + event.name
      )}`,
      `LOCATION:${icsEscape(event.location || "TBD")}`,
      `DESCRIPTION:${icsEscape(
        `${eventLabel(event.kind)} | ${event.time || "Time TBD"}`
      )}`,
      `STATUS:${event.tentative ? "TENTATIVE" : "CONFIRMED"}`,
      "END:VEVENT"
    );
  });

  lines.push("END:VCALENDAR");

  const blob = new Blob(
    [lines.join("\r\n") + "\r\n"],
    { type: "text/calendar;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `MAP-Bees-${currentGrade}th-Grade.ics`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// ========================================
// REFRESH LIVE UPDATES
// ========================================

window.addEventListener("focus", loadUpdates);

setInterval(loadUpdates, 60000);

// ========================================
// INITIALIZE APP
// ========================================

async function initialize() {
  render();
  await Promise.all([loadUpdates(), loadDistrict()]);
  await checkCoach();
}




function showPage() {
 const page = ["home","schedule","announcements","district","coach"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
 document.querySelectorAll("[data-page]").forEach(el => el.hidden = el.dataset.page !== page);
 document.querySelectorAll("[data-nav]").forEach(el => { if(el.dataset.nav === page) el.setAttribute("aria-current","page"); else el.removeAttribute("aria-current"); });
 document.querySelector(".team").hidden = page === "district";
 window.scrollTo(0,0);
}
window.addEventListener("hashchange",showPage); showPage();

async function loadDistrict(){
 const {data,error}=await db.from("district_events").select("*").order("start_date");
 districtError=error ? "District calendar unavailable. Please consult the official calendar." : "";
 if(!error) districtEvents=data||[];
 render();
}
function districtMarkup(items){
 return (districtError ? `<p role="alert">${escapeHTML(districtError)}</p>` : "") + items.map(d=>`<article class="district-row"><strong>${escapeHTML(d.title)}</strong><span>${escapeHTML(formatDate(d.start_date))}${d.end_date!==d.start_date ? " – "+escapeHTML(formatDate(d.end_date)):""}</span><span class="badge">${escapeHTML(d.category.replaceAll("_"," "))}</span></article>`).join("");
}
function homeGame(e){return e.kind === "game" && (e.location||"").trim().toUpperCase()==="MAP";}
function districtClass(d){return d.category === "half_day" ? "half-day" : d.conflict_level !== "info" ? "closure" : "district-info";}
function calendarGrid(target, label, dateMonth, items, districts){
 const y=dateMonth.getFullYear(), m=dateMonth.getMonth();
 $(label).textContent=dateMonth.toLocaleDateString("en-US",{month:"long",year:"numeric"});
 let html=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(x=>`<strong class="weekday">${x}</strong>`).join("");
 for(let i=0;i<new Date(y,m,1).getDay();i++)html+='<div class="month-day blank"></div>';
 for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
 const date=`${y}-${String(m+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`;
 const dayEvents=items.filter(e=>e.date===date);
 const events=dayEvents.map(e=>`<div class="month-event ${homeGame(e)?"home-game":e.kind==="game"?"away-game":escapeHTML(e.kind)}">${escapeHTML(e.name)}<small>${escapeHTML(e.time||"TBA")}</small></div>`);
 const school=districts.filter(d=>d.start_date<=date&&d.end_date>=date).map(d=>`<div class="month-district ${districtClass(d)}">${escapeHTML(d.title)}</div>`);
 html+=`<div class="month-day ${date===todayISO()?"today":""}"><div class="day-heading"><strong>${i}</strong>${dayEvents.some(homeGame)?'<img src="bee.svg" class="day-bee" alt="Home game">':''}</div>${events.join("")}${school.join("")}</div>`;
 }
 $(target).innerHTML=html;
}
function renderDistrict(){
 $("district-list").hidden=districtMonthly; $("district-grid").hidden=!districtMonthly; $("district-month-controls").hidden=!districtMonthly;
 $("district-list").innerHTML=districtMarkup(districtEvents);
 $("district-status").textContent=districtError;
 if(districtMonthly)calendarGrid("district-grid","district-month-label",districtMonth,[],districtEvents);
}
function renderMonth(items){
 $("events").hidden=monthly; $("month-grid").hidden=!monthly; $("month-controls").hidden=!monthly;
 $("calendar-status").textContent=$("district-overlay").checked?districtError:"";
 if(monthly)calendarGrid("month-grid","month-label",month,items,$("district-overlay").checked?districtEvents:[]);
}
$("district-toggle").addEventListener("click",()=>{districtMonthly=!districtMonthly;$("district-toggle").textContent=districtMonthly?"List view":"Monthly calendar";renderDistrict();});
$("district-prev").addEventListener("click",()=>{districtMonth=new Date(districtMonth.getFullYear(),districtMonth.getMonth()-1,1);renderDistrict();});
$("district-next").addEventListener("click",()=>{districtMonth=new Date(districtMonth.getFullYear(),districtMonth.getMonth()+1,1);renderDistrict();});
$("district-overlay").addEventListener("change",renderEvents);
$("view-toggle").addEventListener("click",()=>{monthly=!monthly;$("view-toggle").textContent=monthly?"List view":"Monthly calendar";renderEvents();});
$("prev-month").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);renderEvents();});
$("next-month").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);renderEvents();});
function previewConflict(){
 const date=$("event-date").value;
 $("conflict-preview").textContent=districtEvents.filter(d=>d.start_date<=date&&d.end_date>=date&&d.category!=="attendance").map(d=>d.title).join(" • ");
}
let rpMonth = null;
function renderRepeatPicker() {
 const primary = $("event-date").value;
 const selected = new Set($("repeat-dates").value.split(",").filter(Boolean));
 if(primary) selected.delete(primary);
 $("repeat-dates").value = [...selected].sort().join(",");
 if(!rpMonth) { const d = primary ? new Date(primary+"T12:00:00") : new Date(); rpMonth = new Date(d.getFullYear(),d.getMonth(),1); }
 const y=rpMonth.getFullYear(),m=rpMonth.getMonth();
 $("rp-month").textContent=rpMonth.toLocaleDateString("en-US",{month:"long",year:"numeric"});
 const grid=$("rp-grid"); grid.replaceChildren();
 for(const day of ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]) {const el=document.createElement("span");el.textContent=day;grid.append(el);}
 for(let i=0;i<new Date(y,m,1).getDay();i++)grid.append(document.createElement("span"));
 for(let i=1;i<=new Date(y,m+1,0).getDate();i++) {
 const date=`${y}-${String(m+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`;
 const b=document.createElement("button");b.type="button";b.textContent=i;b.dataset.date=date;b.disabled=date===primary;b.setAttribute("aria-label",formatDate(date)+(date===primary?" (primary date)":""));b.setAttribute("aria-pressed",String(selected.has(date)||date===primary));
 b.addEventListener("click",()=>{if(selected.has(date))selected.delete(date);else selected.add(date);$("repeat-dates").value=[...selected].sort().join(",");renderRepeatPicker();grid.querySelector(`[data-date="${date}"]`)?.focus();});grid.append(b);
 }
 $("rp-summary").textContent=selected.size?`${selected.size} additional date${selected.size===1?"":"s"} selected: ${[...selected].sort().map(formatDate).join(", ")}`:"No additional dates selected.";
}
$("rp-prev").addEventListener("click",()=>{rpMonth=new Date(rpMonth.getFullYear(),rpMonth.getMonth()-1,1);renderRepeatPicker();});
$("rp-next").addEventListener("click",()=>{rpMonth=new Date(rpMonth.getFullYear(),rpMonth.getMonth()+1,1);renderRepeatPicker();});
$("rp-clear").addEventListener("click",()=>{$("repeat-dates").value="";renderRepeatPicker();});
$("event-date").addEventListener("change",()=>{rpMonth=null;renderRepeatPicker();});

$("event-date").addEventListener("change",previewConflict);
syncForm();
window.addEventListener("focus",loadDistrict);
initialize();
