-- ==============================================================================
-- EduVoice AI — Supabase PostgreSQL Database Schema
-- Run this script in the Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)
-- ==============================================================================

-- 1. Create School Documents Table
CREATE TABLE IF NOT EXISTS school_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  file_name TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  content TEXT NOT NULL
);

-- 2. Create Document Chunks Table (for RAG Retrieval)
CREATE TABLE IF NOT EXISTS document_chunks (
  id TEXT PRIMARY KEY,
  doc_id TEXT REFERENCES school_documents(id) ON DELETE CASCADE,
  doc_title TEXT NOT NULL,
  category TEXT NOT NULL,
  header TEXT NOT NULL,
  content TEXT NOT NULL,
  keywords TEXT[] DEFAULT '{}'::TEXT[]
);

-- Index on keywords for fast array overlap searches
CREATE INDEX IF NOT EXISTS idx_document_chunks_keywords ON document_chunks USING GIN(keywords);

-- 3. Create School Settings Table
CREATE TABLE IF NOT EXISTS school_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary_settings',
  school_name TEXT NOT NULL DEFAULT 'Tulsi Academy',
  receptionist_name TEXT NOT NULL DEFAULT 'Ananya',
  greeting_message TEXT NOT NULL DEFAULT 'Good day! Thank you for contacting Tulsi Academy, Pratapgarh. I am Ananya, the virtual receptionist. How may I assist you today?',
  hindi_greeting_message TEXT NOT NULL DEFAULT 'नमस्ते! तुलसी एकेडमी, प्रतापगढ़ में आपका स्वागत है। मैं अनन्या बोल रही हूँ। बताइए मैं आज आपकी क्या सहायता कर सकती हूँ?',
  office_hours TEXT NOT NULL DEFAULT 'Monday–Saturday, 7:30 AM – 3:00 PM',
  phone TEXT NOT NULL DEFAULT '9451047718',
  email TEXT NOT NULL DEFAULT 'tulsiacademy2015@gmail.com',
  address TEXT NOT NULL DEFAULT 'Paschim Gaon, Kithawar Bazar, Pratapgarh, Uttar Pradesh, 230503 (Behind SBI Bank, Saibari Road)',
  gemini_api_key TEXT,
  model_name TEXT NOT NULL DEFAULT 'gemini-3.5-flash',
  enable_voice_response BOOLEAN NOT NULL DEFAULT TRUE,
  strict_mode BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Create Conversations Log Table
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  message_count INTEGER NOT NULL DEFAULT 0,
  detected_language TEXT NOT NULL DEFAULT 'en',
  student_name TEXT,
  target_class TEXT,
  topic_summary TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  messages JSONB NOT NULL DEFAULT '[]'::JSONB
);

-- Index for ordering conversations
CREATE INDEX IF NOT EXISTS idx_conversations_started_at ON conversations(started_at DESC);

-- 5. Create Parent Callbacks Table
CREATE TABLE IF NOT EXISTS callbacks (
  id TEXT PRIMARY KEY,
  conversation_id TEXT,
  parent_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  student_name TEXT,
  target_class TEXT,
  inquiry TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_callbacks_status ON callbacks(status);
CREATE INDEX IF NOT EXISTS idx_callbacks_created_at ON callbacks(created_at DESC);

-- 6. Enable Row Level Security (RLS)
ALTER TABLE school_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE callbacks ENABLE ROW LEVEL SECURITY;

-- Allow public read access to documents & chunks for receptionist queries
CREATE POLICY "Allow public read access on school_documents" ON school_documents FOR SELECT USING (true);
CREATE POLICY "Allow public read access on document_chunks" ON document_chunks FOR SELECT USING (true);
CREATE POLICY "Allow public read access on school_settings" ON school_settings FOR SELECT USING (true);

-- Allow public insert on callbacks and conversations from calling agent
CREATE POLICY "Allow public insert on callbacks" ON callbacks FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public insert on conversations" ON conversations FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on conversations" ON conversations FOR UPDATE USING (true);

-- Allow full access to service_role admin
CREATE POLICY "Allow service_role full access on school_documents" ON school_documents FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Allow service_role full access on document_chunks" ON document_chunks FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Allow service_role full access on school_settings" ON school_settings FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Allow service_role full access on conversations" ON conversations FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Allow service_role full access on callbacks" ON callbacks FOR ALL USING (auth.role() = 'service_role');

-- 7. Seed Initial Default Settings (if not exists)
INSERT INTO school_settings (
  id, school_name, receptionist_name, greeting_message, hindi_greeting_message, office_hours, phone, email, address, model_name, enable_voice_response, strict_mode
) VALUES (
  'primary_settings',
  'Tulsi Academy',
  'Ananya',
  'Good day! Thank you for contacting Tulsi Academy, Pratapgarh. I am Ananya, the virtual receptionist. How may I assist you today?',
  'नमस्ते! तुलसी एकेडमी, प्रतापगढ़ में आपका स्वागत है। मैं अनन्या बोल रही हूँ। बताइए मैं आज आपकी क्या सहायता कर सकती हूँ?',
  'Monday–Saturday, 7:30 AM – 3:00 PM',
  '9451047718',
  'tulsiacademy2015@gmail.com',
  'Paschim Gaon, Kithawar Bazar, Pratapgarh, Uttar Pradesh, 230503 (Behind SBI Bank, Saibari Road)',
  'gemini-3.5-flash',
  TRUE,
  TRUE
) ON CONFLICT (id) DO NOTHING;

-- 8. Seed Initial Knowledge Base Documents (Tulsi Academy)
INSERT INTO school_documents (id, title, category, file_name, updated_at, content) VALUES
(
  'doc-overview-1',
  'Tulsi Academy - School Overview & Contact Directory',
  'General',
  'school_overview_directory.md',
  NOW(),
  '# Tulsi Academy — School Overview & Contact Directory

## School Identification & Board Affiliation
- **Full Name**: Tulsi Academy
- **Board Affiliation**: CBSE (Central Board of Secondary Education)
- **Established**: 2012
- **Medium of Instruction**: English Medium

## Location & Directions
- **Address**: Paschim Gaon, Kithawar Bazar, Pratapgarh, Uttar Pradesh, PIN: 230503
- **Landmark / Directions**: From Kithawar Chauraha, take Sagra Road, turn left, then take Saibari Road — the school campus is located directly behind the SBI Bank.

## Official Contact Directory
- **Website**: https://tulsiacademy.netlify.app/
- **Official Email**: tulsiacademy2015@gmail.com
- **Principal / Director**: Samar Sir (Mobile: 9005037440)
- **Front Office Contact Number**: 9451047718

## Human Escalation & Staff Transfers
Transfer callers to the school office or Principal Samar Sir (9005037440) for fee disputes, formal complaints, medical emergencies, TC approvals, legal questions, or matters not covered in official records.'
),
(
  'doc-timings-classes-2',
  'School & Office Timings & Classes Offered',
  'Timings',
  'timings_and_classes.md',
  NOW(),
  '# Tulsi Academy — Timings and Classes Offered

## Office Timings
- **Days**: Monday to Saturday
- **Working Hours**: 7:30 AM to 3:00 PM
- **Closed**: Sundays and Gazetted Public Holidays

## Student School Timings
- **Classes**: Play KG to Class 10
- **Daily Hours**: 7:30 AM to 1:00 PM (Monday to Saturday)

## Classes Offered & Section Structure
- **Grades Available**: Play KG, LKG, UKG, Class 1 to Class 10 (English Medium).
- **Class Capacity**: Maximum 40 students per section.
- **Two Sections**: LKG, UKG, Class 1, Class 2, Class 3, Class 5, Class 7.
- **Single Section**: Play KG, Class 4, Class 6, Class 8, Class 9, Class 10.'
),
(
  'doc-admissions-3',
  'Admissions 2026-2027 Guidelines & Procedure',
  'Admissions',
  'admissions_guide_2026_27.md',
  NOW(),
  '# Tulsi Academy — Admissions 2026–2027

## Admission Session & Dates
- **Academic Session**: 2026–2027
- **Admission Window**: 1st April 2026 to 1st August 2026
- **Seat Availability**: Very limited seats per grade (max 40 students per section). Early application recommended.

## Step-by-Step Admission Process
1. **Step 1**: Collect and fill the official Admission Form at the school front office.
2. **Step 2**: Student undergoes an age-appropriate Ability / Readiness Assessment Test.
3. **Step 3**: Document verification and submission.
4. **Step 4**: Payment of Admission Fee to confirm seat allocation.

## Required Documents for Admission
- Duly filled Admission Form
- Student Aadhaar Card copy & Parent Aadhaar Card copies
- Previous school Report Card / Marks Sheet
- Original Transfer Certificate (TC) from previous school
- Passport-sized student color photographs
- Proof of Address (Electricity bill, Ration card, or Voter ID)'
),
(
  'doc-fees-4',
  'Official Fee Structure & Payment Policies 2026-2027',
  'Fees',
  'fee_structure_2026_27.md',
  NOW(),
  '# Tulsi Academy — Official Fee Structure 2026–2027

## One-Time & Annual Fees
- **Admission Fee (New Students)**: ₹1,450 (one-time fee at the time of admission)
- **Annual Charges (Continuing Students)**: ₹950 per year

## Monthly Tuition Fee Schedule
- **Play KG, LKG, UKG**: ₹400 per month
- **Class 1 to Class 5**: ₹500 per month
- **Class 6 to Class 8**: ₹550 per month
- **Class 9 and Class 10**: ₹600 per month

## Fee Payment Rules & Guidelines
- **Payment Frequency**: Monthly.
- **Due Date**: Due on or before the 15th day of every calendar month.
- **Late Payment Surcharge**: ₹10 per day after the 15th.
- **Payment Modes**: All payment modes accepted (UPI, Net Banking, Debit/Credit Card, Bank Transfer, and Cash at school accounts counter).
- **Sibling Policy**: Sibling fee concession details can be confirmed directly with the accounts office.'
),
(
  'doc-facilities-policies-5',
  'Campus Facilities, Transport & School Policies',
  'Rules',
  'campus_facilities_policies.md',
  NOW(),
  '# Tulsi Academy — Campus Facilities, Transport & Policies

## Campus Facilities
- Smart Interactive Classrooms with digital learning boards
- Well-stocked School Library and Reading Room
- Science, Mathematics, and Computer Technology Laboratories
- Sports ground and outdoor athletics facilities
- First Aid & Medical room with trained staff
- 24/7 CCTV surveillance security across campus

## Transport Facility
- School bus and van transportation is available across Pratapgarh, Kithawar Bazar, and surrounding routes.
- Specific route stops, pickup timings, and transport fees can be enquired at the school office.

## School Policies
- **Uniform**: Prescribed CBSE school uniform is mandatory for all students on weekdays.
- **Attendance**: Minimum 75% attendance is required as per CBSE guidelines.
- **Leave Policy**: In case of illness or planned absence, parents must submit a signed leave application to the class teacher.
- **Campus Visits**: Parents can visit the school office Monday to Saturday between 7:30 AM and 3:00 PM.'
)
ON CONFLICT (id) DO NOTHING;
