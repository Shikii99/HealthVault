# 🏥 HealthVault – Health Data Information and Management System

### Your Personal Health Information, Organized in One Place.

HealthVault is a web-based health data information and management system designed to simplify how users organize and manage their personal healthcare information. It provides a centralized platform for maintaining health profiles, accessing medical records, managing medical documents, and organizing healthcare appointments.

The application focuses on making personal health information management more accessible, structured, and convenient through a user-friendly interface.

---

## 🎯 Problem Statement

Healthcare-related information is often scattered across physical documents, digital files, and different platforms. Managing medical records, health profiles, and appointments separately can become inconvenient and time-consuming.

HealthVault aims to address this problem by bringing essential health information management features together in one centralized digital platform.

## 💡 Project Objectives

- Provide a centralized platform for personal health information.
- Simplify medical record organization and management.
- Enable convenient access to medical documents.
- Maintain personal health profile information.
- Organize healthcare appointments.
- Deliver a user-friendly and structured experience.

## ✨ Key Features

### 1. User Authentication
- User registration and login.
- Authentication integration with Supabase.

### 2. Dashboard
- Centralized overview of health-related information.
- Organized navigation to application features.

### 3. Health Profile Management
- Maintain personal health profile information.
- Access and manage health-related details.

### 4. Medical Records Management
- Organize and manage medical records.
- Access relevant health information.

### 5. Medical Documents Management
- Manage healthcare-related documents.
- Provide an organized document management interface.

### 6. Appointment Management
- Manage healthcare appointments.
- Keep appointment-related information organized.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| TypeScript | Type-safe application development |
| CSS | User interface styling |
| Vite | Development and build tooling |
| Supabase | Backend services and authentication integration |
| Git | Version control |
| GitHub | Source code hosting and project collaboration |

## 🏗️ Project Architecture

The project follows a component-based structure with separate folders for application pages, reusable components, services, context, and type definitions.

```text
HealthVault/
│
├── public/
│
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   └── layout/
│   │
│   ├── context/
│   ├── lib/
│   ├── pages/
│   │   └── Auth/
│   │
│   ├── services/
│   ├── types/
│   │
│   ├── App.tsx
│   ├── App.css
│   ├── index.css
│   └── main.tsx
│
├── .env.example
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## ⚙️ Installation and Setup

Follow these steps to run HealthVault locally.

### Prerequisites

- Node.js
- npm
- Git
- A Supabase project

### Step 1: Clone the Repository

```bash
git clone https://github.com/Shikii99/HealthVault.git
```

### Step 2: Navigate to the Project

```bash
cd HealthVault
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Configure Environment Variables

Create a `.env.local` file in the project root using `.env.example` as a reference.

Configure the required Supabase environment variables:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Use the actual variable names specified in your project configuration if they differ.

Never commit `.env.local` or expose Supabase secret/service-role keys.

### Step 5: Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in your terminal.

## 🔐 Security Considerations

- Environment variables are used for project configuration.
- Sensitive environment files are excluded through `.gitignore`.
- Supabase is integrated for authentication and backend services.
- Actual credentials and secret keys should never be committed to the repository.

## 🚀 Future Enhancements

- Health analytics and visual reports.
- Enhanced medical document organization.
- Appointment reminders and notifications.
- Additional health information management features.
- Improved user experience and accessibility.

## 🎓 Project Information

| Detail | Description |
|---|---|
| Project Name | HealthVault |
| Project Category | Web Development |
| Domain | Healthcare Technology |
| Project Type | Web Application |
| Frontend | React.js, TypeScript |
| Backend Services | Supabase |

## 👩‍💻 Developer

**HealthVault – Health Data Information and Management System**

GitHub Repository: https://github.com/Shikii99/HealthVault

---

*HealthVault – Making personal health information management simpler, smarter, and more organized.*
