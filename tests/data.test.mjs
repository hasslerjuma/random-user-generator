import test from "node:test";
import assert from "node:assert/strict";
import {
  buildApiUrl,
  toProfile,
  toCsv,
  readSaved,
  safePicture,
  details,
} from "../data.mjs";

const user = {
  name: { first: "Ana", last: "Silva" },
  email: "ana@example.com",
  phone: "+55 1234",
  location: { city: "São Paulo", country: "Brazil" },
  nat: "BR",
  gender: "female",
  dob: { age: 32 },
  picture: { large: "https://randomuser.me/api/portraits/women/2.jpg" },
};
const profile = toProfile(user);

test("builds repeatable, encoded requests with supported filters", () => {
  const url = new URL(
    buildApiUrl({
      count: "12",
      gender: "female",
      nationality: "BR",
      seed: " design & test ",
    }),
  );
  assert.equal(url.pathname, "/api/1.4/");
  assert.equal(url.searchParams.get("results"), "12");
  assert.equal(url.searchParams.get("nat"), "br");
  assert.equal(url.searchParams.get("gender"), "female");
  assert.equal(url.searchParams.get("seed"), "design & test");
  assert.ok(!url.searchParams.get("inc").includes("login"));
});
test("rejects unsupported filters and constrains batch sizes and seed length", () => {
  const params = new URL(
    buildApiUrl({
      count: "999999",
      gender: "other",
      nationality: "ZZ",
      seed: "a".repeat(100),
    }),
  ).searchParams;
  assert.equal(params.get("results"), "6");
  assert.equal(params.has("gender"), false);
  assert.equal(params.has("nat"), false);
  assert.equal(params.get("seed").length, 80);
});
test("normalizes display data without retaining credentials or other fields", () => {
  assert.equal(profile.name, "Ana Silva");
  assert.equal(profile.city, "São Paulo");
  assert.equal(profile.age, 32);
  assert.equal(
    Object.hasOwn(
      toProfile({ ...user, login: { password: "secret" } }),
      "login",
    ),
    false,
  );
  assert.throws(() => toProfile({ name: user.name }));
  assert.equal(toProfile({ ...user, dob: { age: -2 } }).age, null);
});
test("allows only HTTPS portrait URLs from the expected provider", () => {
  for (const bad of [
    "javascript:alert(1)",
    "https://evil.test/a.jpg",
    "http://randomuser.me/api/portraits/a.jpg",
    "https://randomuser.me/other.jpg",
  ])
    assert.equal(safePicture(bad), "");
  assert.equal(safePicture(user.picture.large), user.picture.large);
});
test("restores valid favorites, removes duplicates, and filters unsafe portraits", () => {
  const storage = {
    getItem: () =>
      JSON.stringify([
        profile,
        profile,
        null,
        {},
        { ...profile, id: "other", picture: "https://evil.test/image.jpg" },
      ]),
  };
  const restored = readSaved(storage);
  assert.equal(restored.length, 2);
  assert.equal(restored[1].picture, "");
  assert.equal(readSaved({ getItem: () => null }).length, 0);
});
test("limits restored favorites and reports corrupt or inaccessible storage", () => {
  const many = Array.from({ length: 110 }, (_, i) => ({
    ...profile,
    id: `user-${i}`,
  }));
  assert.equal(readSaved({ getItem: () => JSON.stringify(many) }).length, 100);
  assert.throws(() => readSaved({ getItem: () => "{broken" }));
  assert.throws(() => readSaved({ getItem: () => "{}" }));
  assert.throws(() =>
    readSaved({
      getItem: () => {
        throw new Error("blocked");
      },
    }),
  );
});
test("exports Unicode, commas, quotes and newlines as quoted CSV cells", () => {
  const csv = toCsv([
    { ...profile, name: 'Ana "A", Silva', city: "São\nPaulo" },
  ]);
  assert.ok(csv.includes('"Ana ""A"", Silva"'));
  assert.ok(csv.includes('"São\nPaulo"'));
  assert.equal(csv.split("\r\n").length, 2);
});
test("keeps spreadsheet formulas and international phone numbers as text", () => {
  for (const name of ["=1+1", "+SUM(1)", "-1", "@test", "  =1", "\tformula"]) {
    assert.ok(toCsv([{ ...profile, name }]).includes(`"'${name}"`));
  }
  assert.ok(toCsv([profile]).includes('"\'+55 1234"'));
});
test("copies readable profile details and handles missing optional fields", () => {
  assert.ok(details(profile).includes("São Paulo, Brazil\nAge: 32"));
  assert.ok(
    details({ ...profile, phone: "", age: null }).includes("Phone unavailable"),
  );
  assert.ok(!details({ ...profile, age: null }).includes("Age:"));
});
