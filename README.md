
# 365 Days Savings Challenge

A personal savings tracker built with the MERN stack that helps users develop a consistent saving habit through a flexible 365-day savings challenge.

Save ₹1 on Day 1, ₹2 on Day 2, and continue increasing your daily savings until Day 365.

**Total savings target: ₹66,795**

---

## Features

### Authentication
- User registration and login
- Secure password hashing with bcrypt
- JWT-based authentication using HTTP-only cookies
- Logout functionality
- Profile management
- Password change

### Savings Challenge
- Create multiple independent savings challenges
- Each challenge contains 365 savings days
- Save any pending day in any order
- Complete future days whenever you want
- Prevent duplicate day completion
- Undo a completed savings day with confirmation
- Track individual challenge progress

### Dashboard
- Total amount saved
- Remaining savings amount
- Completed and pending days
- Savings progress overview
- Monthly savings chart
- Recent savings activity

### Savings History
- View completed savings transactions
- Filter by challenge and day
- Sort savings records
- Paginated history

### User Interface
- Responsive design
- Light theme
- Reusable UI components
- Interactive savings calendar

---

## Savings Calculation

The challenge follows this formula:

Day N = ₹N

| Day | Savings |
|---|---:|
| Day 1 | ₹1 |
| Day 2 | ₹2 |
| Day 3 | ₹3 |
| Day 30 | ₹30 |
| Day 100 | ₹100 |
| Day 365 | ₹365 |

**Total target:**

₹1 + ₹2 + ₹3 + ... + ₹365 = ₹66,795

Each challenge contains exactly 365 savings days.

---

## Technology Stack

### Frontend
- React.js
- Vite
- Tailwind CSS
- React Router
- Axios
- Recharts
- Lucide React

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- bcryptjs
- Express Validator
- Helmet
- Cookie Parser
- CORS

---

## Project Structure

```text
365-days-savings/
│
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── models.js
│   │   └── server.js
│   │
│   ├── .env
│   ├── package.json
│   └── package-lock.json
│
├── frontend/
│   ├── src/
│   │   ├── index.css
│   │   ├── lib.js
│   │   ├── main.jsx
│   │   ├── private.jsx
│   │   └── public.jsx
│   │
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

Install the following:

- Node.js 20 or later
- npm
- MongoDB Atlas account or local MongoDB installation
- Git

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

```bash
cd 365-days-savings
```

### 2. Backend setup

Navigate to the backend:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the backend directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

Replace the MongoDB URI and JWT secret with your own values.

Start the backend:

```bash
npm run dev
```

Backend runs at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### 3. Frontend setup

Open another terminal and navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

Frontend runs at:

```text
http://localhost:5173
```

---

## Environment Variables

| Variable | Description |
|---|---|
| PORT | Backend server port |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Secret used for JWT authentication |
| CLIENT_URL | Allowed frontend origin |
| NODE_ENV | Application environment |

Never commit your `.env` file or expose your database credentials.

---

## API Overview

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Current user |

### Challenges

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/challenges` | Create challenge |
| GET | `/api/challenges` | Get all challenges |
| GET | `/api/challenges/:id` | Get challenge |
| PUT | `/api/challenges/:id` | Update challenge |
| DELETE | `/api/challenges/:id` | Delete challenge |

### Savings

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/challenges/:id/savings` | Get savings days |
| POST | `/api/challenges/:id/savings/:dayNumber/complete` | Complete a day |
| POST | `/api/challenges/:id/savings/:dayNumber/undo` | Undo a day |

### Dashboard and History

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard/:id` | Dashboard statistics |
| GET | `/api/history` | Savings history |
| GET | `/api/health` | API health check |

---

## Security

- Password hashing using bcryptjs
- JWT authentication
- HTTP-only authentication cookies
- Express rate limiting
- Helmet security headers
- CORS origin restrictions
- Request validation
- User-specific challenge ownership checks

---

## Project Status

Under development.

Features, security checks, testing, and deployment configurations are being refined.

---

## License

This project is currently developed as a personal project.
