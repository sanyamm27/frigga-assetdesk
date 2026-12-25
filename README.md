# AssetDesk

An Office Equipment Lending and Tracking System built with the MERN stack (MongoDB, Express.js, React, Node.js) for the Frigga Cloud Labs technical assessment.

## Tech Stack

- **Frontend:** React.js, Vite, Tailwind CSS, Axios, React Router
- **Backend:** Node.js, Express.js, MongoDB, Mongoose

## Project Structure

```text
frigga-assetdesk/
├── client/          # React + Vite frontend
├── server/          # Node.js + Express + Mongoose backend
├── docs/            # Documentation and screenshots
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- npm
- MongoDB connection string

### Backend Setup

1. Navigate to the server directory and install dependencies:
   ```bash
   cd server
   npm install
   ```
2. Copy `.env.example` to `.env` and update `MONGODB_URI`:
   ```bash
   cp .env.example .env
   ```
3. Start the backend server:
   ```bash
   npm run dev
   ```

### Frontend Setup

1. Navigate to the client directory and install dependencies:
   ```bash
   cd client
   npm install
   ```
2. Copy `.env.example` to `.env` if you need to customize the API URL:
   ```bash
   cp .env.example .env
   ```
3. Start the frontend development server:
   ```bash
   npm run dev
   ```
