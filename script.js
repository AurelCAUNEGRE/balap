const targetDate = new Date("2026-02-20T23:00:00+01:00");

const ids = {
  days: document.getElementById("days"),
  hours: document.getElementById("hours"),
  minutes: document.getElementById("minutes"),
  seconds: document.getElementById("seconds")
};

const shareStatus = document.getElementById("shareStatus");
const availabilityForm = document.getElementById("availabilityForm");
const availabilityStatus = document.getElementById("availabilityStatus");
const availabilityList = document.getElementById("availabilityList");

function pad(value) {
  return String(value).padStart(2, "0");
}

function renderCountdown() {
  const now = new Date();
  const deltaMs = targetDate.getTime() - now.getTime();

  if (deltaMs <= 0) {
    ids.days.textContent = "00";
    ids.hours.textContent = "00";
    ids.minutes.textContent = "00";
    ids.seconds.textContent = "00";
    shareStatus.textContent = "La soirée est en cours ou déjà lancée.";
    return;
  }

  const totalSeconds = Math.floor(deltaMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  ids.days.textContent = pad(days);
  ids.hours.textContent = pad(hours);
  ids.minutes.textContent = pad(minutes);
  ids.seconds.textContent = pad(seconds);
}

renderCountdown();
setInterval(renderCountdown, 1000);

function downloadICS() {
  const dtStamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const uid = `balap-pyla-2026-${Date.now()}@lebalap.local`;

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Invitation Balap Pyla//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    "SUMMARY:Soiree Balap - Vendredi 20 fevrier 2026",
    "DTSTART;TZID=Europe/Paris:20260220T230000",
    "DTEND;TZID=Europe/Paris:20260221T050000",
    "LOCATION:Balap Le Pyla, 242 Boulevard de l Ocean, 33115 Pyla-sur-Mer, France",
    "DESCRIPTION:Invitation a la soiree Balap au Pyla. Ambiance club, cocktails et dancefloor.",
    "URL:https://www.lebalap.com/",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "invitation-balap-pyla-20-fevrier-2026.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.getElementById("icsBtn").addEventListener("click", downloadICS);

function setShareStatus(message) {
  shareStatus.textContent = message;
}

function buildSharePayload() {
  return {
    title: "Balap au Pyla - Vendredi 20 fevrier 2026",
    text: "Rendez-vous au Balap, Pyla, vendredi 20 fevrier 2026 a partir de 23:00.",
    url: window.location.href
  };
}

async function shareInvitation() {
  const payload = buildSharePayload();

  if (navigator.share) {
    try {
      await navigator.share(payload);
      setShareStatus("Invitation partagée.");
      return;
    } catch (error) {
      if (error && error.name === "AbortError") {
        setShareStatus("Partage annulé.");
        return;
      }
    }
  }

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(`${payload.title}\n${payload.text}\n${payload.url}`);
      setShareStatus("Texte d'invitation copié.");
      return;
    } catch (_error) {
      setShareStatus("Copie automatique impossible.");
      return;
    }
  }

  setShareStatus(`Copie ce lien: ${payload.url}`);
}

document.getElementById("shareBtn").addEventListener("click", shareInvitation);

function setAvailabilityStatus(message) {
  if (availabilityStatus) {
    availabilityStatus.textContent = message;
  }
}

function formatParticipantDate(isoDate) {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return parsed.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderAvailabilityList(participants) {
  if (!availabilityList) {
    return;
  }

  availabilityList.innerHTML = "";
  if (!participants.length) {
    const li = document.createElement("li");
    li.textContent = "Personne ne s'est encore inscrit.";
    availabilityList.appendChild(li);
    return;
  }

  participants.forEach((participant) => {
    const li = document.createElement("li");
    const submittedAt = formatParticipantDate(participant.createdAt);
    const suffix = submittedAt ? ` (${submittedAt})` : "";
    li.textContent = `${participant.fullName} - ${participant.goal}${suffix}`;
    availabilityList.appendChild(li);
  });
}

async function loadAvailability() {
  if (!availabilityList) {
    return;
  }

  try {
    const response = await fetch("/api/availability");
    const payload = await response.json();
    if (!response.ok) {
      if (payload && payload.error === "KV_NOT_CONFIGURED") {
        setAvailabilityStatus("Le stockage n'est pas encore configuré.");
        renderAvailabilityList([]);
        return;
      }
      throw new Error("Unable to load availability list.");
    }
    renderAvailabilityList(Array.isArray(payload.items) ? payload.items : []);
  } catch (_error) {
    renderAvailabilityList([]);
    setAvailabilityStatus("Liste indisponible pour le moment.");
  }
}

async function submitAvailability(event) {
  event.preventDefault();
  if (!availabilityForm) {
    return;
  }

  const formData = new FormData(availabilityForm);
  const fullName = String(formData.get("fullName") || "").trim();
  const goal = String(formData.get("goal") || "").trim();

  if (!fullName || !goal) {
    setAvailabilityStatus("Nom Prénom et objectif sont obligatoires.");
    return;
  }

  setAvailabilityStatus("Envoi en cours...");
  try {
    const response = await fetch("/api/availability", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ fullName, goal })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (payload && payload.error === "KV_NOT_CONFIGURED") {
        setAvailabilityStatus("Le stockage n'est pas configuré sur Vercel.");
        return;
      }
      throw new Error("Unable to save availability.");
    }

    availabilityForm.reset();
    setAvailabilityStatus("Inscription enregistrée.");
    await loadAvailability();
  } catch (_error) {
    setAvailabilityStatus("Impossible d'enregistrer l'inscription.");
  }
}

if (availabilityForm) {
  availabilityForm.addEventListener("submit", submitAvailability);
  loadAvailability();
}
