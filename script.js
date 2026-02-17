const targetDate = new Date("2026-02-20T23:00:00+01:00");

const ids = {
  days: document.getElementById("days"),
  hours: document.getElementById("hours"),
  minutes: document.getElementById("minutes"),
  seconds: document.getElementById("seconds")
};

const shareStatus = document.getElementById("shareStatus");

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
