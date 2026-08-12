# EduVoice AI – Complete User & Administrator Guide

Welcome to **EduVoice AI**, the AI-powered Human School Virtual Receptionist system. This guide covers everything you need to run, configure, share, and deploy EduVoice AI in production.

---

## 🚀 Quick Start (Running the App)

### 1. Start the Production Server
```bash
# Build the optimized production bundle
npm run build

# Start the server (runs on port 3000)
npm start
```
- Local URL: **`http://localhost:3000`**
- Calling Agent: **`http://localhost:3000/call`**
- Admin Portal: **`http://localhost:3000/admin`**

---

## 📱 How to Use: For Parents & Callers (`/call`)

The public calling interface is built to feel like an authentic phone call on mobile and desktop:

1. **Open the Calling Link**:
   - Go to `http://localhost:3000/call`.
2. **Start the Call**:
   - Tap the large green **"Start Call with Receptionist"** button.
   - You will hear a telephone connect chime followed by **Ananya's greeting**:
     > *"Good day! Thank you for contacting Tulsi Academy. I am Ananya, the virtual receptionist. How may I assist you today?"*
3. **Speak Hands-Free**:
   - Speak naturally into your microphone.
   - Ananya auto-detects **English**, **Hindi** (*"नमस्ते, मुझे क्लास 5 के एडमिशन के बारे में जानना है"*), or **Hinglish**.
   - Ananya looks up the school's official documents and replies in 2-3 crisp sentences.
4. **Voice & Accent Customization**:
   - Use the **Voice Selector dropdown** and the **"🔊 Test Voice Audio"** button to preview Indian lady voices (*Microsoft Neerja, Google Indian English, Samantha, Lekha*).
5. **In-Call Controls**:
   - **Mute Microphone**: Toggle the mic button.
   - **Live Captions**: Expand the captions tray to read what is being spoken in real-time.
   - **End Call**: Tap the red telephone button to hang up and see your call summary.

---

## ⚙️ How to Use: For School Administrators (`/admin`)

The Admin Portal is the mission control center for school coordinators:

### 1. Share the Calling Agent with Parents
- At the top of `/admin`, find the **"Public Calling Agent Shareable Link"** card.
- Click **"Copy Link"** to copy `http://localhost:3000/call` (or your domain URL).
- Share this link via WhatsApp, email circulars, or embed it on your school website as a "Call Front Desk" button.

### 2. Upload School PDFs to Knowledge Base
- Go to the **Knowledge Base (PDFs & Guides)** tab.
- Click **"Upload PDF / Document"**.
- Drag and drop any official `.pdf`, `.txt`, or `.md` file (e.g., *Admissions Guide, Bus Routes & Slabs, Fee Schedule, Exam Dates, Holidays, Sports Policies*).
- Text is automatically extracted, sectioned into chunks, and indexed into the RAG database instantly.
- Click **"Update"** on any document card to edit the extracted text or upload a revised PDF.

### 3. Manage Parent Callback Requests
- Go to the **Parent Callbacks** tab.
- When Ananya cannot answer an off-record query or a parent requests human assistance, a ticket is created with the parent's phone number, student name, and question.
- School staff can change ticket status: **Pending &rarr; Contacted &rarr; Resolved**.

### 4. Conversation Transcripts & Knowledge Gaps
- **Conversation Logs**: Read full transcripts of recent calls.
- **Analytics & Missing Gaps**: View frequent questions, caller language distribution, and a list of unanswered topics so you know what new PDFs to upload!

### 5. AI & School Settings
- Customize **School Name**, **Receptionist Name**, **Office Phone**, **Office Hours**, and **Default Greeting**.
- **Gemini API Key (Optional)**: Provide a Google Gemini API key for cloud LLM reasoning, or leave blank to use the built-in offline hybrid semantic engine.

---

## 🗄️ Supabase Cloud Database Setup (Optional & Recommended)

EduVoice AI works seamlessly with both local storage and **Supabase Cloud PostgreSQL**. When Supabase credentials are provided, data (documents, chunks, callbacks, conversations, settings) is stored persistently in the cloud.

### 1. Create a Supabase Project
1. Go to [supabase.com](https://supabase.com) and create a free account.
2. Click **"New Project"**, name it (e.g. `eduvoice-db`), and set a strong database password.

### 2. Run Database Schema & Initial Data
1. In your Supabase Dashboard, go to **SQL Editor** (`/sql`).
2. Click **"New query"**.
3. Open [`supabase/schema.sql`](file:///Users/abhishtsingh/Desktop/Projects/Eduvoice/supabase/schema.sql) from this repository, paste the entire SQL code, and click **Run**.
4. This creates all tables (`school_documents`, `document_chunks`, `school_settings`, `callbacks`, `conversations`), indexes, Row Level Security policies, and seeds the initial school knowledge base.

### 3. Add Environment Variables
1. In Supabase Dashboard, go to **Project Settings &rarr; API**.
2. Copy **Project URL**, **anon public key**, and **service_role secret key**.
3. Paste them into your `.env` file (or Vercel Environment Variables):
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

---

## 🌐 Production Deployment (Vercel / Cloud Server)

### Deploy to Vercel (Recommended 1-Click)
1. Push this repository to GitHub / GitLab.
2. Import the project into **Vercel** (`https://vercel.com`).
3. Set Environment Variables:
   - `GEMINI_API_KEY`: *(Your Google AI Studio API key)*
   - `NEXT_PUBLIC_SUPABASE_URL`: *(Your Supabase project URL)*
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: *(Your Supabase anon key)*
   - `SUPABASE_SERVICE_ROLE_KEY`: *(Your Supabase service role key)*
4. Click **Deploy**.

Your public calling URL will be: **`https://your-school-app.vercel.app/call`**  
Your admin portal will be: **`https://your-school-app.vercel.app/admin`**

