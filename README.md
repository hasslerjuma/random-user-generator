# Random User Generator

A small, dependency-free web app for generating sample profiles with the [Random User API](https://randomuser.me/documentation).

## Features

- Generate 1, 3, 6, or 12 profiles with nationality and gender filters.
- Set an optional seed to recreate the same batch with the same filters.
- View names, portraits, ages, email addresses, phone numbers, and locations.
- Save up to 100 favorite profiles in the current browser; remove them individually.
- Copy a profile’s details or download the displayed collection as CSV or JSON.
- Responsive layout, keyboard navigation, screen-reader announcements, image fallbacks, request timeouts, and retry handling that preserves previous results.

Saved profiles stay in this browser’s local storage. They are not shared between devices. If storage is blocked, favorites remain available for the current page session and the app explains this limitation. The app requests only the profile fields it displays and does not request generated credentials. Treat generated contact details as sample data, not contacts to message.

## Run locally

Serve the project with a static server (ES modules require HTTP rather than opening `index.html` directly):

```sh
python3 -m http.server 8080
```

Open http://localhost:8080. Internet access is needed to generate profiles and load their portraits. No build step, package installation, or API key is required. Deploy the repository root to any static hosting provider, including GitHub Pages.

## Tests

Requires Node.js 20 or later:

```sh
node --test tests/data.test.mjs
```

The tests cover filter construction, data validation, stored favorites, and CSV escaping. Browser checks should also exercise generation, favorites after reload, clipboard/downloads, failures/retries, and narrow-screen layouts.
