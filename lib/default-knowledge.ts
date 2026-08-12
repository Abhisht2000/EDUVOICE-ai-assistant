export interface SchoolDocument {
  id: string;
  title: string;
  category: 'Admissions' | 'Fees' | 'Timings' | 'Transport' | 'Academics' | 'Holidays' | 'Rules' | 'Staff' | 'General';
  fileName: string;
  updatedAt: string;
  content: string;
}

export const DEFAULT_SCHOOL_DOCUMENTS: SchoolDocument[] = [
  {
    id: 'doc-overview-1',
    title: 'Tulsi Academy - School Overview & Contact Directory',
    category: 'General',
    fileName: 'school_overview_directory.md',
    updatedAt: new Date().toISOString(),
    content: `# Tulsi Academy — School Overview & Contact Directory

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
Transfer callers to the school office or Principal Samar Sir (9005037440) for fee disputes, formal complaints, medical emergencies, TC approvals, legal questions, or matters not covered in official records.`,
  },
  {
    id: 'doc-timings-classes-2',
    title: 'School & Office Timings & Classes Offered',
    category: 'Timings',
    fileName: 'timings_and_classes.md',
    updatedAt: new Date().toISOString(),
    content: `# Tulsi Academy — Timings and Classes Offered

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
- **Single Section**: Play KG, Class 4, Class 6, Class 8, Class 9, Class 10.`,
  },
  {
    id: 'doc-admissions-3',
    title: 'Admissions 2026-2027 Guidelines & Procedure',
    category: 'Admissions',
    fileName: 'admissions_guide_2026_27.md',
    updatedAt: new Date().toISOString(),
    content: `# Tulsi Academy — Admissions 2026–2027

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
- Proof of Address (Electricity bill, Ration card, or Voter ID)`,
  },
  {
    id: 'doc-fees-4',
    title: 'Official Fee Structure & Payment Policies 2026-2027',
    category: 'Fees',
    fileName: 'fee_structure_2026_27.md',
    updatedAt: new Date().toISOString(),
    content: `# Tulsi Academy — Official Fee Structure 2026–2027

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
- **Sibling Policy**: Sibling fee concession details can be confirmed directly with the accounts office.`,
  },
  {
    id: 'doc-facilities-policies-5',
    title: 'Campus Facilities, Transport & School Policies',
    category: 'Rules',
    fileName: 'campus_facilities_policies.md',
    updatedAt: new Date().toISOString(),
    content: `# Tulsi Academy — Campus Facilities, Transport & Policies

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
- **Campus Visits**: Parents can visit the school office Monday to Saturday between 7:30 AM and 3:00 PM.`,
  },
];
