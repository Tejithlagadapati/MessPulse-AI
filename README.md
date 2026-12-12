# 🍽️ MessPulse AI

### AI-Powered Hostel Mess Management & Food Waste Reduction Platform.

MessPulse AI is a smart hostel mess management platform designed to improve food planning, reduce food waste, and understand student food preferences through data-driven insights and AI-powered feedback analysis.

The platform connects students, kitchen staff, and administrators through role-based workspaces. Students can submit meal preferences and provide feedback, kitchen staff can manage meal preparation and record operational data, and administrators can monitor performance across multiple hostels.

The system combines historical meal participation data, current student responses, kitchen records, and AI-generated feedback insights to support better food management decisions.

---

## 🚀 Features

### 👨‍🎓 Student Workspace

- Student registration and secure authentication.
- View daily meal schedules.
- Submit EAT/SKIP responses for upcoming meals.
- Edit responses before the meal cutoff.
- View personal meal history.
- Submit meal ratings and feedback.
- Edit previously submitted feedback.
- View personal feedback history.

### 👨‍🍳 Kitchen Staff Workspace

- View daily meal operations for the assigned hostel.
- Create, update, and manage meal schedules.
- Monitor student EAT/SKIP responses.
- Generate preparation recommendations using current responses and historical participation.
- Configure preparation weights and safety buffers.
- Record prepared quantities and served quantities.
- Record leftovers, shortages, and operational notes.
- Independently record actual attendance.
- View meal feedback and student comments.
- Access AI-powered feedback digest functionality.

### 🛡️ Admin Workspace

- Monitor operations across multiple hostels.
- View campus-level dashboards and analytics.
- Manage hostel information and activation status.
- Create and manage meal schedules.
- Compare hostel-level operational performance.
- Monitor participation trends.
- Analyze meal-wise feedback and ratings.
- View kitchen preparation and leftover metrics.

### 🤖 AI-Powered Feedback Analysis

MessPulse AI integrates with the Groq API to analyze anonymous student meal feedback.

The AI feedback digest is designed to identify:

- Positive feedback themes.
- Negative feedback themes.
- Recurring student complaints.
- Actionable kitchen recommendations.
- Supporting feedback evidence.

The system also calculates deterministic rating statistics and validates the AI-generated response against a structured output format.

**AI Provider:** Groq  
**Model:** `openai/gpt-oss-120b`

### 📊 Smart Food Preparation Recommendations

The preparation recommendation engine uses:

- Current EAT responses.
- Historical meal participation.
- Configurable current and historical weights.
- A configurable safety buffer.
- Configured serving-size information.

The system provides quantity recommendations to help kitchen staff plan food preparation.

It distinguishes between planned student responses, estimated attendance, and independently recorded actual attendance.

---

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | CSS |
| Routing | React Router |
| Icons | Lucide React |
| Charts | Recharts |
| API Communication | Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT |
| Password Security | bcryptjs |
| Validation | Zod |
| AI Integration | Groq API |
| AI Model | GPT OSS 120B |
| Testing | Node.js Test Runner |
| Development Tools | Git, GitHub, Code0 |

---

## 🏗️ Application Architecture

MessPulse AI follows a client-server architecture with a role-based application design.

### High-Level Architecture

```text
                 ┌──────────────────────┐
                 │      React UI        │
                 │   Student / Kitchen  │
                 │        Admin         │
                 └──────────┬───────────┘
                            │
                            │ REST API
                            ▼
                 ┌──────────────────────┐
                 │    Express Server   │
                 │                      │
                 │ Authentication      │
                 │ Authorization       │
                 │ Validation          │
                 │ Controllers         │
                 │ Services            │
                 └──────────┬───────────┘
                            │
                 ┌──────────┴───────────┐
                 │                      │
                 ▼                      ▼
        ┌─────────────────┐    ┌─────────────────┐
        │  MongoDB Atlas  │    │   Groq API      │
        │                 │    │                 │
        │ Users           │    │ AI Feedback     │
        │ Hostels         │    │ Analysis        │
        │ Meals           │    │                 │
        │ Check-ins       │    └─────────────────┘
        │ Feedback        │
        │ Kitchen Records │
        └─────────────────┘
```

### Backend Structure

The backend follows a modular architecture that separates routes, controllers, services, models, middleware, and validation logic.

```text
server/
│
├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── services/
├── validators/
├── utils/
├── scripts/
│   └── seed.js
│
├── tests/
├── app.js
├── server.js
├── package.json
└── .env.example
```

### Frontend Structure

```text
client/
│
├── public/
├── src/
│   ├── api/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── layouts/
│   ├── pages/
│   ├── routes/
│   ├── styles/
│   └── App.jsx
│
├── index.html
├── package.json
└── vite.config.js
```

*The directory structures above represent the intended organization; adjust individual folder names if they differ in the current repository.*

---

## ⚙️ Installation and Setup

### Prerequisites

Install the following before running the application:

- Node.js (v20 or later recommended)
- npm
- Git
- MongoDB Atlas account or a local MongoDB instance
- Groq API account (required for live AI feedback generation)

### 1. Clone the Repository

```bash
git clone https://github.com/Tejithlagadapati/MessPulse-AI.git

cd MessPulse-AI
```

### 2. Backend Setup

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the `server` directory.

Configure the following environment variables:

```env
PORT=5000

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_jwt_secret

CLIENT_URL=http://localhost:5173

LLM_PROVIDER=groq
LLM_MODEL=openai/gpt-oss-120b
GROQ_API_KEY=your_groq_api_key
LLM_TIMEOUT_MS=15000
```

Replace the placeholder values with your own configuration.

**Important:** Never commit `.env` files, database credentials, JWT secrets, or API keys to GitHub.

Start the backend development server:

```bash
npm run dev
```

The backend should be available at:

```text
http://localhost:5000
```

Health endpoint:

```text
http://localhost:5000/api/health
```

### 3. Frontend Setup

Open another terminal and navigate to the client directory:

```bash
cd client
```

Install dependencies:

```bash
npm install
```

Create a `.env` file if required:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

The frontend should be available at:

```text
http://localhost:5173
```

---

## ▶️ Running the Application

Start the backend and frontend in separate terminals.

**Terminal 1 — Backend**

```bash
cd server
npm run dev
```

**Terminal 2 — Frontend**

```bash
cd client
npm run dev
```

Open the frontend URL in your browser:

```text
http://localhost:5173
```

Register a student account or sign in using appropriately provisioned administrator and kitchen staff accounts.

---

## 🔐 Authentication and Authorization

MessPulse AI uses JWT-based authentication.

- Passwords are hashed using bcrypt.
- Protected API routes require valid authentication.
- Role-based authorization restricts access to specific workspaces and operations.
- Kitchen staff access is restricted to their assigned hostel.
- Administrators can access cross-hostel management and analytics functionality.
- Input validation is handled using Zod.

---

## 📡 Backend API Overview

The backend exposes RESTful APIs organized by functionality.

| Module | Example Endpoints | Purpose |
|---|---|---|
| Authentication | `/api/auth/login` | User authentication |
| Authentication | `/api/auth/register` | Student registration |
| Hostels | `/api/hostels` | Hostel management |
| Meals | `/api/meals` | Meal scheduling and management |
| Check-ins | `/api/checkins` | Student EAT/SKIP responses |
| Feedback | `/api/feedback` | Meal ratings and comments |
| AI Digest | `/api/feedback/meal/:mealId/digest` | AI feedback analysis |
| Kitchen | `/api/kitchen/records` | Kitchen operational records |
| Preparation | `/api/preparation/recommendations/:mealId` | Food preparation recommendations |
| Analytics | `/api/analytics/participation` | Participation analytics |
| Analytics | `/api/analytics/meals` | Meal analytics |
| Analytics | `/api/analytics/hostels` | Hostel comparisons |
| Analytics | `/api/analytics/kitchen` | Kitchen analytics |

---

## 🧠 AI-Assisted Development Experience — Code0

Code0 (CodeZero AI IDE) was used as an AI-assisted development environment during the development of MessPulse AI.

The AI coding workflow helped accelerate implementation, understand existing code, debug issues, improve code structure, and generate test coverage.

The project was developed through an iterative workflow:

1. Define the feature requirements.
2. Provide implementation instructions through Code0.
3. Review the generated code and changes.
4. Run the application and automated tests.
5. Identify issues and refine the implementation.
6. Verify the changes before proceeding to the next development milestone.

### Specific Development Tasks Assisted by Code0

**1. Role-Based Frontend Development**

Used Code0 to assist with implementing the React application structure, authentication context, protected routes, and separate workspaces for students, kitchen staff, and administrators.

**2. Student Meal Check-in and Feedback**

Used Code0 to assist with implementing EAT/SKIP responses, meal cutoff handling, feedback submission, and editing workflows.

**3. Kitchen Operations and Food Preparation Logic**

Used Code0 to assist with implementing meal management, kitchen records, preparation recommendations, shortage tracking, and actual attendance recording.

**4. Backend API Development**

Used Code0 to assist with developing Express routes, controllers, services, MongoDB models, request validation, JWT authentication, and role-based access control.

**5. AI Feedback Digest and Backend Testing**

Used Code0 to assist with integrating the Groq API, implementing structured AI feedback analysis, debugging backend functionality, and expanding automated test coverage.

The development process involved reviewing AI-generated changes, executing commands, testing functionality, and refining implementations rather than accepting generated code without verification.

---

## 📸 Screenshots and Demonstration

Screenshots and a demonstration video will be added here as the application reaches its final integrated state.

Suggested screenshots:

| Screen | Description |
|---|---|
| Login | Authentication interface |
| Student Dashboard | Meal schedule and EAT/SKIP responses |
| Student Feedback | Meal ratings and comments |
| Kitchen Dashboard | Daily kitchen operations |
| Preparation Recommendations | Food preparation estimates |
| AI Feedback Digest | AI-generated feedback insights |
| Admin Dashboard | Campus-wide analytics |
| Hostel Management | Multi-hostel administration |

*Replace this section with actual application screenshots or a demonstration video before final submission.*

---

## 🔒 Security Considerations

- JWT-based authentication.
- Password hashing.
- Role-based access control.
- Input validation.
- Rate limiting for sensitive endpoints.
- Security headers.
- Generic error responses.
- Environment-based secret management.
- Request logging designed to avoid sensitive user data and provider prompts.

---

## 🗺️ Project Development Status

MessPulse AI is being developed incrementally.

Completed development milestones include:

- Backend hostel management.
- Actual attendance recording.
- Campus analytics APIs.
- AI feedback digest integration.
- Backend hardening and pagination.
- Role-based student, kitchen staff, and admin frontend workspaces.

Live MongoDB integration testing, final AI provider verification, and end-to-end application validation are part of the remaining development work.

---

## 👨‍💻 Author

**Tejith Lagadapati**

Computer Science and Engineering Student

GitHub: [@Tejithlagadapati](https://github.com/Tejithlagadapati)

Project Repository: [MessPulse AI](https://github.com/Tejithlagadapati/MessPulse-AI)

---

## 📄 License

This project is currently available for educational and demonstration purposes. A formal open-source license can be added separately.
