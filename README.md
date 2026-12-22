PulsePitch
PulsePitch is a cutting-edge sports analytics platform designed to streamline team management, tactical planning, and AI-powered video analysis. It empowers coaches, analysts, and sports organizations to gain actionable insights and optimize performance.

🔧 Tech Stack
🖥️ Frontend (React + Vite)
UI & Styling: Tailwind CSS, Flatpickr, Lucide React

State/Data: React Query, Immer, use-immer, Lodash

Calendar & Scheduling: FullCalendar (DayGrid, TimeGrid, Interaction)

Other: Axios, React Toastify, Rabonajs, Date-fns

⚙️ Backend (.NET 8.0)
Framework: ASP.NET Core

ORM: Entity Framework Core (PostgreSQL via Npgsql)

Utilities: AutoMapper, Swashbuckle (Swagger Docs)

🧠 AI Module (Python)
Framework: FastAPI

Video & ML: OpenCV, Ultralytics, Torch, Deep SORT

Data Science: NumPy, Matplotlib, Seaborn, Scikit-learn

Utilities: Pydantic, Uvicorn

🚀 Features
👥 Team Management: Create, edit, and organize teams and rosters.

📊 Tactical View: Design and analyze formations with interactive soccer pitch diagrams.

📅 Calendar: Schedule matches, training sessions, and track team availability.

📹 Video Analysis (AI): Upload match videos for automatic player detection and tracking

🔐 User Authentication: Secure user sign-up and login system.

## Setup: pre-push checks

Every `git push` runs `.githooks/pre-push`, which blocks the push if it finds secret files (`.env`, keys, certificates), secrets inside files (gitleaks), or blocking problems from an AI code review (`claude -p`). Git only runs the hook after this one-time setup in each clone:

```bash
git config core.hooksPath .githooks
```

Requirements:
- [gitleaks](https://github.com/gitleaks/gitleaks): `winget install gitleaks` (Windows) or `brew install gitleaks` (Mac)
- The `claude` CLI, logged in. The diff being pushed is sent to Anthropic for the review.
- Mac only: `brew install coreutils`, for the `timeout` command
