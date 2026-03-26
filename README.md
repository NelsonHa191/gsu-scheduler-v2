# GSU Scheduler

A course schedule builder for Georgia State University students. Search 10,000+ courses, build your weekly schedule, detect conflicts, and export to Google Calendar.

## Features

- 🔍 **Search** by course code, title, CRN, or instructor
- 🎓 **Filter** by level (Bachelor, Associates, Graduates, Law), campus, and delivery mode
- 📅 **Visual weekly grid** with time-positioned course blocks
- ⚠️ **Conflict detection** — overlapping classes are highlighted automatically
- 🔗 **Shareable links** — encode your schedule in a URL to share with anyone
- 📆 **iCal export** — import directly into Google Calendar, Apple Calendar, or Outlook
- 💾 **Auto-saved** — your schedule persists in localStorage between sessions
- 🌙 **System theme** — follows your OS dark/light preference

## Tech Stack

- **React 18** — UI
- **Vite** — dev server & build tool
- **Tailwind CSS** — styling
- **Node.js script** — CSV → JSON data conversion
- **GitHub Pages** — hosting via `gh-pages`

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Convert course data (already done — skip if `public/data/courses.json` exists)

```bash
node scripts/convert.js path/to/gsuclasses.csv
```

### 3. Run dev server

```bash
npm run dev
```

### 4. Build for production

```bash
npm run build
```

### 5. Deploy to GitHub Pages

First, update `package.json` with your repo URL:
```json
"homepage": "https://yourusername.github.io/gsuscheduler"
```

Then:
```bash
npm run deploy
```

## Updating Course Data

Drop a new CSV at `data/gsuclasses.csv` (or any path) and re-run:

```bash
node scripts/convert.js path/to/newdata.csv
npm run build
npm run deploy
```

## CSV Format

The converter expects these columns:
`id, subject, courseNumber, hours, title, primaryInstructor, otherInstructor, building, room, campus, days, time, startingTime, endingTime, classType, ..., level`

Valid `level` values: `Bachelor`, `Associates`, `Graduates`, `Law`

## Project Structure

```
gsuscheduler/
├── scripts/
│   └── convert.js          # CSV → JSON converter (Node.js)
├── public/
│   ├── data/courses.json   # Generated course data
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── Navbar.jsx
│   │   ├── Sidebar.jsx
│   │   ├── CourseCard.jsx
│   │   └── ScheduleGrid.jsx
│   ├── hooks/
│   │   ├── useSchedule.js
│   │   └── useTheme.js
│   ├── utils/
│   │   ├── conflicts.js
│   │   ├── exportIcal.js
│   │   ├── shareLink.js
│   │   └── colors.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── index.html
├── vite.config.js
├── tailwind.config.js
└── package.json
```
