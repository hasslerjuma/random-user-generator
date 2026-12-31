export const NATIONALITIES = {
  AU: "Australia",
  BR: "Brazil",
  CA: "Canada",
  DK: "Denmark",
  FI: "Finland",
  FR: "France",
  DE: "Germany",
  IN: "India",
  IR: "Iran",
  IE: "Ireland",
  MX: "Mexico",
  NL: "Netherlands",
  NZ: "New Zealand",
  NO: "Norway",
  RS: "Serbia",
  ES: "Spain",
  CH: "Switzerland",
  TR: "Türkiye",
  UA: "Ukraine",
  GB: "United Kingdom",
  US: "United States",
};
export const MAX_SAVED = 100;
const text = (value) => (typeof value === "string" ? value.slice(0, 300) : "");

export function buildApiUrl({
  count = "6",
  gender = "",
  nationality = "",
  seed = "",
} = {}) {
  const url = new URL("https://randomuser.me/api/1.4/");
  url.searchParams.set(
    "results",
    ["1", "3", "6", "12"].includes(String(count)) ? String(count) : "6",
  );
  url.searchParams.set(
    "inc",
    "name,gender,email,location,phone,dob,picture,nat",
  );
  if (["female", "male"].includes(gender))
    url.searchParams.set("gender", gender);
  if (Object.hasOwn(NATIONALITIES, nationality))
    url.searchParams.set("nat", nationality.toLowerCase());
  if (String(seed).trim())
    url.searchParams.set("seed", String(seed).trim().slice(0, 80));
  return url.href;
}

export function isProfile(profile) {
  return (
    profile &&
    [
      "id",
      "name",
      "email",
      "phone",
      "city",
      "country",
      "nationality",
      "gender",
      "picture",
    ].every(
      (key) => typeof profile[key] === "string" && profile[key].length <= 600,
    ) &&
    Boolean(profile.id && profile.name && profile.email) &&
    (profile.age === null ||
      (Number.isInteger(profile.age) && profile.age >= 0 && profile.age < 130))
  );
}

export function toProfile(user) {
  const name = [text(user?.name?.first), text(user?.name?.last)]
    .filter(Boolean)
    .join(" ");
  const email = text(user?.email);
  if (!name || !email) throw new Error("Invalid profile");
  return {
    id: email,
    name,
    email,
    phone: text(user?.phone),
    city: text(user?.location?.city),
    country: text(user?.location?.country),
    nationality: text(user?.nat),
    gender: text(user?.gender),
    age:
      Number.isInteger(user?.dob?.age) &&
      user.dob.age >= 0 &&
      user.dob.age < 130
        ? user.dob.age
        : null,
    picture: safePicture(user?.picture?.large),
  };
}

export function safePicture(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "randomuser.me" &&
      url.pathname.startsWith("/api/portraits/")
      ? url.href
      : "";
  } catch {
    return "";
  }
}

export function readSaved(storage) {
  const raw = storage.getItem("random-user-saved-v1");
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Invalid saved profiles");
  const seen = new Set();
  return parsed
    .filter(isProfile)
    .filter((profile) => {
      if (seen.has(profile.id)) return false;
      seen.add(profile.id);
      return true;
    })
    .slice(0, MAX_SAVED)
    .map((profile) => ({ ...profile, picture: safePicture(profile.picture) }));
}

export function details(profile) {
  return `${profile.name}\n${profile.email}\n${profile.phone || "Phone unavailable"}\n${[profile.city, profile.country].filter(Boolean).join(", ")}${profile.age !== null ? `\nAge: ${profile.age}` : ""}`;
}

export function toCsv(profiles) {
  const fields = [
    "name",
    "email",
    "phone",
    "city",
    "country",
    "nationality",
    "gender",
    "age",
  ];
  const cell = (value) => {
    let string = String(value ?? "");
    // Keep untrusted values as text when opened by spreadsheet software.
    if (/^[\s]*[=+@-]/.test(string) || /^[\t\r\n]/.test(string))
      string = `'${string}`;
    return `"${string.replaceAll('"', '""')}"`;
  };
  return [
    fields.map(cell).join(","),
    ...profiles.map((profile) =>
      fields.map((key) => cell(profile[key])).join(","),
    ),
  ].join("\r\n");
}
