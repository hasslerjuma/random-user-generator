import {
  NATIONALITIES,
  MAX_SAVED,
  buildApiUrl,
  toProfile,
  readSaved,
  details,
  toCsv,
} from "./data.mjs";

const $ = (id) => document.getElementById(id);
const form = $("generator-form");
const profileList = $("profiles");
const storageKey = "random-user-saved-v1";
const state = {
  generated: [],
  saved: [],
  view: "generated",
  busy: false,
  lastOptions: null,
};
let storageNotice = "";
try {
  state.saved = readSaved(localStorage);
} catch {
  storageNotice =
    "Saved profiles could not be read. You can still generate and download profiles.";
}

Object.entries(NATIONALITIES)
  .sort((a, b) => a[1].localeCompare(b[1]))
  .forEach(([code, name]) => {
    $("nationality").add(new Option(name, code));
  });

function announce(message) {
  $("status-message").textContent = message;
}
function visibleProfiles() {
  return state[state.view];
}
function updateCounts() {
  $("generated-count").textContent = state.generated.length;
  $("saved-count").textContent = state.saved.length;
}
function setBusy(busy) {
  state.busy = busy;
  for (const control of form.elements) control.disabled = busy;
  $("retry").disabled = busy;
  $("generate-label").textContent = busy ? "Generating…" : "Generate profiles";
  profileList.setAttribute("aria-busy", String(busy));
}
function render() {
  updateCounts();
  const savedView = state.view === "saved";
  $("generated-tab").setAttribute("aria-pressed", String(!savedView));
  $("saved-tab").setAttribute("aria-pressed", String(savedView));
  $("results-title").textContent = savedView
    ? "The keepers"
    : "Your fresh faces";
  $("results-description").textContent = savedView
    ? "Your saved profiles, ready when you need them."
    : "A new cast for whatever you're making.";
  const profiles = visibleProfiles();
  $("export-csv").disabled = $("export-json").disabled = profiles.length === 0;
  $("empty-state").hidden = profiles.length !== 0 || (state.busy && !savedView);
  $("empty-title").textContent = savedView
    ? "A place for your favorites"
    : "Let’s meet someone new";
  $("empty-description").textContent = savedView
    ? "Save a generated profile to keep it here for later."
    : "Choose your filters and generate a batch of sample profiles.";
  profileList.replaceChildren();
  for (const profile of profiles) {
    const card =
      $("profile-template").content.firstElementChild.cloneNode(true);
    card.dataset.id = profile.id;
    card.querySelector(".nationality-tag").textContent =
      profile.nationality || "—";
    card.querySelector(".nationality-tag").title =
      NATIONALITIES[profile.nationality] || profile.country;
    card.querySelector(".portrait-fallback").textContent = profile.name
      .split(" ")
      .slice(0, 2)
      .map((part) => part[0])
      .join("");
    const image = card.querySelector(".portrait");
    if (profile.picture) {
      image.addEventListener(
        "error",
        () => {
          image.hidden = true;
        },
        { once: true },
      );
      image.src = profile.picture;
    } else image.hidden = true;
    card.querySelector(".profile-name").textContent = profile.name;
    card.querySelector(".profile-location").textContent = [
      profile.city,
      profile.country,
    ]
      .filter(Boolean)
      .join(", ");
    card.querySelector(".profile-email").textContent = profile.email;
    card.querySelector(".profile-phone").textContent =
      profile.phone || "Unavailable";
    card.querySelector(".profile-age").textContent =
      profile.age === null ? "Age unavailable" : `${profile.age} years old`;
    updateSaveButton(card.querySelector(".save-button"), profile);
    card
      .querySelector(".copy-button")
      .setAttribute("aria-label", `Copy details for ${profile.name}`);
    profileList.append(card);
  }
}
function updateSaveButton(button, profile) {
  const saved = state.saved.some((item) => item.id === profile.id);
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute(
    "aria-label",
    `${saved ? "Remove saved profile for" : "Save profile for"} ${profile.name}`,
  );
  button.querySelector(".save-icon").textContent = saved ? "♥" : "♡";
  button.querySelector(".save-label").textContent = saved ? "Saved" : "Save";
}
async function generate(options) {
  if (state.busy) return;
  state.lastOptions = options;
  state.view = "generated";
  $("error-message").hidden = true;
  setBusy(true);
  render();
  announce("Generating your profiles…");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(buildApiUrl(options), {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("API unavailable");
    const data = await response.json();
    if (
      data.error ||
      !Array.isArray(data.results) ||
      data.results.length === 0 ||
      data.results.length > 12
    )
      throw new Error("Invalid response");
    const profiles = data.results.map(toProfile);
    state.generated = [
      ...new Map(profiles.map((profile) => [profile.id, profile])).values(),
    ];
    announce(
      `${state.generated.length} ${state.generated.length === 1 ? "profile" : "profiles"} generated.${storageNotice ? ` ${storageNotice}` : ""}`,
    );
  } catch (error) {
    $("error-text").textContent =
      error.name === "AbortError"
        ? "The request took too long. Check your connection and try again."
        : `Couldn’t load profiles. Check your connection and try again.${state.generated.length ? " Your previous profiles are still available." : ""}`;
    $("error-message").hidden = false;
    announce("");
  } finally {
    clearTimeout(timeout);
    setBusy(false);
    render();
  }
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  generate(Object.fromEntries(new FormData(form)));
});
$("retry").addEventListener("click", () => {
  if (state.lastOptions) generate(state.lastOptions);
});
for (const view of ["generated", "saved"]) {
  $(`${view}-tab`).addEventListener("click", () => {
    state.view = view;
    render();
    announce(
      `${visibleProfiles().length} ${view} profiles.${state.busy ? " A new batch is still generating." : ""}`,
    );
  });
}
profileList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = button.closest(".profile-card").dataset.id;
  const profile = visibleProfiles().find((item) => item.id === id);
  if (!profile) return;
  if (button.dataset.action === "copy") {
    try {
      await navigator.clipboard.writeText(details(profile));
      announce(`Copied details for ${profile.name}.`);
    } catch {
      announce(
        "Clipboard access is unavailable. Download the profiles as CSV or JSON instead.",
      );
    }
    return;
  }
  const wasSaved = state.saved.some((item) => item.id === id);
  if (!wasSaved && state.saved.length >= MAX_SAVED) {
    announce(
      `You can save up to ${MAX_SAVED} profiles. Remove a saved profile to make room.`,
    );
    return;
  }
  const next = wasSaved
    ? state.saved.filter((item) => item.id !== id)
    : [...state.saved, profile];
  let persisted = true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    persisted = false;
  }
  state.saved = next;
  announce(
    `${profile.name} ${wasSaved ? "removed from saved profiles" : "saved"}.${persisted ? "" : " Browser storage is unavailable; this change lasts only until you close or reload the page."}`,
  );
  if (state.view === "saved") {
    render();
    $("results-title").focus();
  } else {
    updateSaveButton(button, profile);
    updateCounts();
  }
});
function download(format) {
  const profiles = visibleProfiles();
  if (!profiles.length) return;
  const content =
    format === "csv"
      ? "\uFEFF" + toCsv(profiles)
      : JSON.stringify(profiles, null, 2);
  const blob = new Blob([content], {
    type:
      format === "csv"
        ? "text/csv;charset=utf-8"
        : "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `random-users-${state.view}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce(
    `${profiles.length} ${profiles.length === 1 ? "profile" : "profiles"} downloaded as ${format.toUpperCase()}.`,
  );
}
$("export-csv").addEventListener("click", () => download("csv"));
$("export-json").addEventListener("click", () => download("json"));
render();
generate(Object.fromEntries(new FormData(form)));
