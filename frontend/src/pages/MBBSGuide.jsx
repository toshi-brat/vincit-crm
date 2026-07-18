import { useState } from "react";
import api from "../api/client";
import { useVertical } from "../vertical/VerticalContext";

const INDIA_STATES = [
  "Andhra Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Puducherry", "Punjab",
  "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Other",
];

const ROUND_LABELS = {
  round1: "Round 1", round2: "Round 2", round3: "Round 3",
  stray: "Round 4 (Stray)", special_stray: "Round 5 (Spl Stray)", final: "Final Closing",
};

const ELIGIBILITY_LABEL = {
  meets: { text: "Data checks out", color: "#16A34A" },
  does_not_meet: { text: "Fails a criterion", color: "#DC2626" },
  verify_further: { text: "Verify with counsellor", color: "#D97706" },
};

const CHECK_STATUS = {
  pass: { icon: "✓", color: "#16A34A" },
  fail: { icon: "✕", color: "#DC2626" },
  unknown: { icon: "?", color: "#6B7280" },
  verify: { icon: "!", color: "#D97706" },
};

const BAND_LABEL = {
  comfortable: { text: "Comfortable — Round 1 reach", color: "#16A34A" },
  borderline: { text: "Borderline — later rounds likely", color: "#D97706" },
  unlikely: { text: "Unlikely this cycle", color: "#DC2626" },
};

const VERDICT_META = {
  govt_realistic: { color: "#16A34A", icon: "✅" },
  borderline: { color: "#D97706", icon: "⚖️" },
  state_quota_play: { color: "#0891B2", icon: "🗺️" },
  semi_govt_play: { color: "#EA580C", icon: "🏛️" },
  abroad_plan_b: { color: "#9333EA", icon: "🌍" },
};

// ---- DESIGN TOKENS (matches CRM white/gold-navy theme) -----------------------
const T = {
  card: "#FFFFFF",
  surface: "#F9FAFB",
  border: "#E5E7EB",
  gold: "#C9A227",
  goldLight: "#E9C767",
  teal: "#0D9488",
  purple: "#9333EA",
  orange: "#EA580C",
  cyan: "#0891B2",
  heading: "#1F2937",
  text: "#374151",
  muted: "#6B7280",
  danger: "#DC2626",
  success: "#16A34A",
  warn: "#D97706",
};

// ---- COUNTRY DATA ------------------------------------------------------------
const COUNTRIES = [
  {
    id: "russia", name: "Russia", flag: "🇷🇺", color: "#C0392B",
    tagline: "Most established & proven — 50+ years of Indian students",
    duration: "6 Years", medium: "English + Russian",
    annualFee: "₹3.5–7 L", totalFee: "₹25–50 L",
    minB: 25, maxB: 50, nmc: true, fmge: "15–25%",
    climate: "Very Cold (–30°C winters)", indians: "20,000+",
    colleges: [
      { name: "Sechenov First Moscow State Medical University", fee: "₹6–8 L/yr", tag: "Top Pick" },
      { name: "RUDN University, Moscow", fee: "₹5–7 L/yr", tag: "Top Pick" },
      { name: "Kazan Federal University", fee: "₹4–6 L/yr", tag: "Popular" },
      { name: "Kursk State Medical University", fee: "₹4–5.5 L/yr", tag: "Popular" },
      { name: "Bashkir State Medical University", fee: "₹3.5–5 L/yr", tag: "Budget" },
    ],
    pros: ["Most established (50+ yr track record)", "NMC recognized", "Largest Indian student community", "Strong clinical training", "All-inclusive hostel packages available"],
    cons: ["Russian language required after Year 1", "Harsh winters (mental health impact)", "Low FMGE pass rates historically", "Geopolitical uncertainty post-2022"],
    docs: ["NEET scorecard", "10th & 12th certificates + marksheets", "DOB certificate", "Passport (min 18 months validity)", "Medical fitness certificate", "HIV test certificate", "10 passport photos"],
    timeline: [
      { period: "Mar–Jun", task: "Shortlist universities, prepare documents" },
      { period: "Jul–Aug", task: "Apply & receive university invitation letter" },
      { period: "Aug–Sep", task: "Apply for Russian student visa at embassy" },
      { period: "Sep–Oct", task: "Travel, medical check, enrollment" },
      { period: "Oct onwards", task: "Orientation & classes begin" },
    ],
    bestFor: "Budget ₹25–45L | Any qualifying NEET score | Established infrastructure",
  },
  {
    id: "uzbekistan", name: "Uzbekistan", flag: "🇺🇿", color: "#16A085",
    tagline: "Fastest growing destination — warm climate, modern push",
    duration: "6 Years", medium: "English Medium",
    annualFee: "₹3–6 L", totalFee: "₹20–38 L",
    minB: 20, maxB: 38, nmc: true, fmge: "20–30%",
    climate: "Hot summers (40°C), mild winters", indians: "8,000+",
    colleges: [
      { name: "Tashkent Medical Academy", fee: "₹4–6 L/yr", tag: "Top Pick" },
      { name: "Samarkand State Medical University", fee: "₹3.5–5 L/yr", tag: "Popular" },
      { name: "Andijan State Medical Institute", fee: "₹3–4.5 L/yr", tag: "Budget" },
      { name: "Bukhara State Medical Institute", fee: "₹3–4 L/yr", tag: "Budget" },
    ],
    pros: ["Warm climate (less culture shock)", "Affordable total cost", "Growing NMC recognition", "Improving infrastructure", "Close to India geographically"],
    cons: ["Infrastructure still developing in some cities", "Limited clinical exposure in smaller colleges", "Verify NMC status per college before applying"],
    docs: ["NEET scorecard", "10th & 12th certificates", "Passport", "Medical fitness certificate", "8 passport photos"],
    timeline: [
      { period: "Apr–Jun", task: "Research & apply to universities" },
      { period: "Jul–Aug", task: "Receive official admission letter" },
      { period: "Aug–Sep", task: "Apply for Uzbekistan student visa" },
      { period: "Sep", task: "Travel, medical check, registration" },
      { period: "Sep–Oct", task: "Classes begin" },
    ],
    bestFor: "Budget ₹20–35L | Warm climate preference | Any qualifying score",
  },
  {
    id: "kyrgyzstan", name: "Kyrgyzstan", flag: "🇰🇬", color: "#8E44AD",
    tagline: "Most affordable abroad option — good value for money",
    duration: "6 Years", medium: "English Medium",
    annualFee: "₹2.5–4.5 L", totalFee: "₹18–28 L",
    minB: 18, maxB: 28, nmc: true, fmge: "18–28%",
    climate: "Cold winters, pleasant summers", indians: "5,000+",
    colleges: [
      { name: "Kyrgyz State Medical Academy (KSMA)", fee: "₹3–4.5 L/yr", tag: "Top Pick" },
      { name: "International School of Medicine (ISM)", fee: "₹3–4 L/yr", tag: "Popular" },
      { name: "Asian Medical Institute (ASMI)", fee: "₹2.5–3.5 L/yr", tag: "Budget" },
    ],
    pros: ["Cheapest abroad MBBS option", "Select NMC recognized colleges", "English medium throughout", "Peaceful country, good student life", "Low cost of living"],
    cons: ["Limited clinical case diversity", "Cold winters", "Smaller country = fewer opportunities", "Not all colleges NMC recognized — verify carefully"],
    docs: ["NEET scorecard", "10th & 12th certificates", "Passport", "Police clearance certificate", "Medical certificate", "8 photos"],
    timeline: [
      { period: "Apr–Jul", task: "Apply to universities" },
      { period: "Jul–Aug", task: "Receive admission offer" },
      { period: "Aug", task: "Visa application" },
      { period: "Sep", task: "Travel & enroll" },
      { period: "Sep–Oct", task: "Classes begin" },
    ],
    bestFor: "Budget ₹18–28L | Lowest cost priority | Any qualifying score",
  },
  {
    id: "kazakhstan", name: "Kazakhstan", flag: "🇰🇿", color: "#D4AC0D",
    tagline: "Modern infrastructure, balanced cost, growing popularity",
    duration: "6 Years", medium: "English Medium",
    annualFee: "₹3.5–6 L", totalFee: "₹22–38 L",
    minB: 22, maxB: 38, nmc: true, fmge: "20–30%",
    climate: "Extreme cold (–40°C possible)", indians: "4,000+",
    colleges: [
      { name: "Astana Medical University", fee: "₹5–7 L/yr", tag: "Top Pick" },
      { name: "Kazakh National Medical University", fee: "₹4–6 L/yr", tag: "Popular" },
      { name: "South Kazakhstan Medical Academy", fee: "₹3.5–5 L/yr", tag: "Budget" },
    ],
    pros: ["Modern city infrastructure", "Growing NMC recognition", "Good standard of living", "English medium", "Stable country"],
    cons: ["Extreme cold winters", "Smaller Indian community vs Russia", "Language adjustment needed"],
    docs: ["NEET scorecard", "10th & 12th certificates", "Passport", "Medical certificate", "8 photos"],
    timeline: [
      { period: "Apr–Jul", task: "Apply to university" },
      { period: "Jul–Aug", task: "Invitation letter" },
      { period: "Aug", task: "Student visa" },
      { period: "Sep", task: "Travel & enroll" },
    ],
    bestFor: "Budget ₹22–38L | Modern city preference | Any qualifying score",
  },
  {
    id: "philippines", name: "Philippines", flag: "🇵🇭", color: "#2980B9",
    tagline: "Best FMGE rates — English-first, American-style education",
    duration: "5.5 Years (BS + MD)", medium: "English (Primary)",
    annualFee: "₹4–8 L", totalFee: "₹28–50 L",
    minB: 28, maxB: 50, nmc: true, fmge: "35–50%",
    climate: "Tropical, hot & humid year-round", indians: "3,000+",
    colleges: [
      { name: "University of Santo Tomas (UST)", fee: "₹6–9 L/yr", tag: "Top Pick" },
      { name: "AMA School of Medicine", fee: "₹5–7 L/yr", tag: "Popular" },
      { name: "Our Lady of Fatima University", fee: "₹4.5–6 L/yr", tag: "Popular" },
      { name: "Davao Medical School Foundation", fee: "₹4–5.5 L/yr", tag: "Budget" },
    ],
    pros: ["Highest FMGE/NExT pass rates abroad", "100% English medium", "American-pattern clinical training", "Tropical climate (comfortable)", "Western cultural exposure"],
    cons: ["Typhoon risk (seasonal)", "Longer program (BS Biology yr 1 + MD yr 2–5)", "Some colleges need NMAT entrance", "Higher cost than CIS countries"],
    docs: ["NEET scorecard", "10th & 12th certificates", "Passport", "Medical certificate", "NMAT score (select colleges)", "8 photos"],
    timeline: [
      { period: "Nov–Mar", task: "Apply early (admissions open Nov)" },
      { period: "Mar–Apr", task: "NMAT entrance if required" },
      { period: "May–Jun", task: "Admission letter + student visa" },
      { period: "Jun–Jul", task: "Travel & begin BS Biology Year 1" },
      { period: "Year 2", task: "MD program begins" },
    ],
    bestFor: "Budget ₹28–50L | Best FMGE outcome | English comfort | Quality-focused",
  },
  {
    id: "georgia", name: "Georgia", flag: "🇬🇪", color: "#E74C3C",
    tagline: "European standard, scenic country, higher FMGE rates",
    duration: "6 Years", medium: "English Medium",
    annualFee: "₹4.5–8 L", totalFee: "₹30–52 L",
    minB: 30, maxB: 52, nmc: true, fmge: "30–45%",
    climate: "Mild Mediterranean, 4 seasons", indians: "2,500+",
    colleges: [
      { name: "Tbilisi State Medical University", fee: "₹6–9 L/yr", tag: "Top Pick" },
      { name: "David Tvildiani Medical University (DTMU)", fee: "₹5–8 L/yr", tag: "Popular" },
      { name: "New Vision University", fee: "₹5–7 L/yr", tag: "Modern" },
      { name: "Caucasus International University", fee: "₹4.5–6 L/yr", tag: "Budget" },
    ],
    pros: ["European-standard medical education", "Beautiful country, high safety", "Good quality of life", "Higher FMGE/NExT pass rates", "Pleasant climate"],
    cons: ["Higher cost vs CIS countries", "Smaller Indian community", "Limited hospital network outside Tbilisi"],
    docs: ["NEET scorecard", "10th & 12th certificates", "Passport", "Medical certificate", "8 photos"],
    timeline: [
      { period: "Apr–Aug", task: "Apply to universities" },
      { period: "Aug–Sep", task: "Admission letter + Georgian student visa" },
      { period: "Sep", task: "Travel & orientation" },
      { period: "Sep–Oct", task: "Classes begin" },
    ],
    bestFor: "Budget ₹30–52L | Quality + lifestyle focus | Better FMGE outcomes",
  },
  {
    id: "bangladesh", name: "Bangladesh", flag: "🇧🇩", color: "#27AE60",
    tagline: "Culturally closest — same food, language proximity, short program",
    duration: "5 Years", medium: "English Medium",
    annualFee: "₹4–7 L", totalFee: "₹22–38 L",
    minB: 22, maxB: 38, nmc: true, fmge: "35–50%",
    climate: "Tropical, same as India", indians: "2,000+",
    colleges: [
      { name: "Bangladesh Medical College, Dhaka", fee: "₹5–7 L/yr", tag: "Top Pick" },
      { name: "Holy Family Red Crescent Medical College", fee: "₹5–6 L/yr", tag: "Popular" },
      { name: "Green Life Medical College", fee: "₹4.5–6 L/yr", tag: "Popular" },
      { name: "Popular Medical College, Dhaka", fee: "₹4–5.5 L/yr", tag: "Budget" },
    ],
    pros: ["Zero cultural shock (same food, similar language)", "Shortest program (5 yrs)", "High FMGE pass rates", "No climate adjustment", "Close to home"],
    cons: ["Limited seats for Indian students (SAARC quota is competitive)", "Political instability risk", "Occasional visa complications", "Verify college recognition annually"],
    docs: ["NEET scorecard", "10th & 12th certificates", "Passport", "Medical certificate", "Indian citizenship proof", "8 photos"],
    timeline: [
      { period: "Apr–Jun", task: "Apply via SAARC quota or direct admission" },
      { period: "Jun–Jul", task: "Admission confirmation" },
      { period: "Jul–Aug", task: "Bangladesh student visa" },
      { period: "Aug–Sep", task: "Travel, orientation, classes" },
    ],
    bestFor: "Budget ₹22–38L | Cultural comfort | Shortest duration | Any qualifying score",
  },
];

const INDIA_GOVT = [
  { name: "AIIMS New Delhi", type: "Central Govt", cutoff: "705+", fee: "₹1,628/yr", total: "~₹8,000 total", seats: 107, note: "Highest competition in India. AIQ via MCC." },
  { name: "All Other AIIMS (15 campuses)", type: "Central Govt", cutoff: "670–695", fee: "₹1,628/yr", total: "~₹8,000 total", seats: "~100 each", note: "Mumbai, Jodhpur, Bhopal, Patna etc. via MCC counselling." },
  { name: "Maulana Azad Medical College, Delhi", type: "State Govt", cutoff: "655–680", fee: "₹10–15K/yr", total: "~₹60–80K", seats: 250, note: "Delhi domicile preferred in state quota." },
  { name: "Grant Medical College, Mumbai", type: "State Govt", cutoff: "610–640", fee: "₹20–50K/yr", total: "~₹1–2.5L", seats: 200, note: "Maharashtra state counselling." },
  { name: "BJ Medical College, Ahmedabad", type: "State Govt", cutoff: "600–625", fee: "₹25K/yr", total: "~₹1.25L", seats: 250, note: "Gujarat ACPUGMEC counselling." },
  { name: "Stanley Medical College, Chennai", type: "State Govt", cutoff: "560–590", fee: "₹15K/yr", total: "~₹70K–1L", seats: 250, note: "Tamil Nadu state counselling." },
  { name: "SMS Medical College, Jaipur", type: "State Govt", cutoff: "550–580", fee: "₹30K/yr", total: "~₹1.5L", seats: 250, note: "Rajasthan state counselling." },
  { name: "MLN Medical College, Prayagraj", type: "State Govt", cutoff: "530–560", fee: "₹20K/yr", total: "~₹1L", seats: 150, note: "UP state counselling (DGME)." },
  { name: "Other State Govt Colleges", type: "State Govt", cutoff: "420–560", fee: "₹10–50K/yr", total: "₹50K–2.5L", seats: "150–250", note: "Varies widely by state and category. Always check home-state counselling." },
];

const INDIA_PRIVATE = [
  { name: "Christian Medical College (CMC), Vellore", fee: "₹1–2 L/yr", total: "₹5–10L", type: "Deemed", note: "Separate CMC entrance + interview. Merit-driven, not money-driven." },
  { name: "Kasturba Medical College, Manipal", fee: "₹13–15 L/yr", total: "₹65–75L", type: "Deemed", note: "MCC counselling. Top private brand in India." },
  { name: "Sri Ramachandra Institute, Chennai", fee: "₹15–18 L/yr", total: "₹75–90L", type: "Deemed", note: "Deemed university counselling." },
  { name: "Amrita Institute of Medical Sciences, Kochi", fee: "₹14–17 L/yr", total: "₹70–85L", type: "Deemed", note: "Strong clinical training." },
  { name: "JSS Medical College, Mysore", fee: "₹9–12 L/yr", total: "₹45–60L", type: "Deemed", note: "Karnataka domicile advantageous." },
  { name: "M.S. Ramaiah Medical College, Bengaluru", fee: "₹10–13 L/yr", total: "₹50–65L", type: "State Private", note: "Karnataka KCET counselling." },
  { name: "MGM Medical College, Aurangabad", fee: "₹8–11 L/yr", total: "₹40–55L", type: "State Private", note: "Maharashtra CET." },
  { name: "Meenakshi Medical College, Chennai", fee: "₹6–9 L/yr", total: "₹30–45L", type: "State Private", note: "Tamil Nadu counselling." },
];

const PLAYBOOK_SECTIONS = [
  { id: "intake", label: "Student Intake", icon: "📋" },
  { id: "screening", label: "Score Screening", icon: "📊" },
  { id: "counselling", label: "Counselling Flow", icon: "💬" },
  { id: "documents", label: "Document Checklist", icon: "📄" },
  { id: "fmge", label: "FMGE / NExT Guide", icon: "🎓" },
  { id: "redflags", label: "Red Flags & Frauds", icon: "⚠️" },
];

// ---- UI HELPERS -----------------------------------------------------------------
const Badge = ({ children, color = T.teal }) => (
  <span style={{ background: color + "15", color, border: `1px solid ${color}40`, borderRadius: 4, padding: "2px 8px", fontSize: 11, fontWeight: 700, letterSpacing: 0.5, whiteSpace: "nowrap" }}>
    {children}
  </span>
);

// ---- MAIN COMPONENT ---------------------------------------------------------------
export default function MBBSGuide() {
  const { currentId } = useVertical();
  const [tab, setTab] = useState("screener");
  const [air, setAir] = useState("");
  const [score, setScore] = useState("");
  const [neetYear, setNeetYear] = useState(2025);
  const [budget, setBudget] = useState("");
  const [category, setCategory] = useState("General");
  const [homeState, setHomeState] = useState("");
  const [preference, setPreference] = useState("both");
  const [results, setResults] = useState(null);
  const [screenError, setScreenError] = useState("");
  const [screening, setScreening] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [indiaView, setIndiaView] = useState("govt");
  const [pbSection, setPbSection] = useState("intake");
  const [reportName, setReportName] = useState("");
  const [downloadingReport, setDownloadingReport] = useState(false);

  const handleScreen = async () => {
    const a = parseInt(air);
    const s = parseInt(score);
    const b = parseInt(budget);
    if (!a && (!s || s < 1 || s > 720)) {
      setScreenError("Enter an AIR (rank) or a valid NEET score (1-720).");
      return;
    }
    setScreenError("");
    setScreening(true);
    try {
      const { data } = await api.post(
        "/counselling/screen",
        {
          air: a || null,
          score: a ? null : s,
          neet_year: neetYear,
          category,
          home_state: homeState || null,
          budget_lakh: b || null,
          preference,
        },
        { params: { vertical_id: currentId } }
      );
      setResults({ ...data, air: a || null, score: a ? null : s, budget: b || null, home_state: homeState || null, preference });
      setTimeout(() => {
        document.getElementById("results-section")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (err) {
      setScreenError(err?.response?.data?.detail || "Screening failed — try again.");
    } finally {
      setScreening(false);
    }
  };

  const downloadReport = async () => {
    if (!results) return;
    setDownloadingReport(true);
    try {
      const res = await api.post(
        "/counselling/screen/report",
        {
          air: results.air,
          score: results.score,
          neet_year: neetYear,
          category,
          home_state: results.home_state,
          budget_lakh: results.budget,
          preference,
          student_name: reportName || null,
        },
        { params: { vertical_id: currentId }, responseType: "blob" }
      );
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `NEET_Screening_Report_${(reportName || "student").replace(/\s+/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Failed to generate report PDF");
    } finally {
      setDownloadingReport(false);
    }
  };

  const tabs = [
    { id: "screener", label: "🎯 Screener", sub: "Find Your Options" },
    { id: "countries", label: "🌍 Abroad", sub: "7 Destinations" },
    { id: "india", label: "🇮🇳 India Guide", sub: "Govt, Private & Quota" },
    { id: "playbook", label: "📘 Team Playbook", sub: "Internal Counselling Guide" },
  ];

  return (
    <div>
      {/* HEADER */}
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-800 mb-1">MBBS Admissions Guide</h1>
        <p className="text-gray-500 text-sm">Abroad-first admissions assist — India government/private shown for comparison.</p>
      </div>

      {/* TABS */}
      <div className="bg-white rounded-xl shadow p-1.5 mb-5 flex gap-1 flex-wrap">
        {tabs.map(t => (
          <button key={t.id} onClick={() => { setTab(t.id); setSelectedCountry(null); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex flex-col items-center gap-0.5 ${
              tab === t.id
                ? "bg-gradient-to-r from-[#E9C767] to-[#C9A227] text-slate-900 font-semibold shadow-sm"
                : "text-gray-500 hover:bg-gray-50"
            }`}>
            <span>{t.label}</span>
            <span className="text-[10px] opacity-70">{t.sub}</span>
          </button>
        ))}
      </div>

      {/* -- SCREENER TAB -- */}
      {tab === "screener" && (
        <div>
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-1">Find the Best Abroad Path</h2>
            <p className="text-gray-500 text-sm">Enter AIR (rank) if results are out — most accurate. Budget is optional; India options shown for comparison.</p>
          </div>

          {/* INPUT CARD */}
          <div className="bg-white rounded-xl shadow p-6 max-w-3xl mx-auto mb-6">
            <div className="grid sm:grid-cols-3 gap-4 mb-5">
              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1.5 tracking-wide">ALL INDIA RANK (AIR)</label>
                <input type="number" placeholder="e.g. 27360" value={air} onChange={e => setAir(e.target.value)} min={1}
                  className="w-full border rounded-md px-3 py-2 text-sm font-semibold" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1.5 tracking-wide">OR NEET SCORE (OUT OF 720)</label>
                <div className="flex gap-2">
                  <input type="number" placeholder="e.g. 520" value={score} onChange={e => setScore(e.target.value)} min={0} max={720} disabled={!!air}
                    className="flex-1 min-w-0 border rounded-md px-3 py-2 text-sm font-semibold disabled:opacity-40 disabled:bg-gray-50" />
                  <select value={neetYear} onChange={e => setNeetYear(parseInt(e.target.value))} disabled={!!air} title="NEET exam year (marks→rank differs by year)"
                    className="border rounded-md px-2 py-2 text-sm font-semibold disabled:opacity-40 disabled:bg-gray-50">
                    <option value={2025}>2025</option>
                    <option value={2024}>2024</option>
                  </select>
                </div>
                {!air && <div className="text-[10px] text-gray-400 mt-1">Score → estimated rank via published {neetYear} NEET anchors.</div>}
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1.5 tracking-wide">BUDGET (₹ LAKHS, OPTIONAL)</label>
                <input type="number" placeholder="Leave blank for all" value={budget} onChange={e => setBudget(e.target.value)} min={1}
                  className="w-full border rounded-md px-3 py-2 text-sm font-semibold" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1.5 tracking-wide">CATEGORY</label>
                <select value={category} onChange={e => setCategory(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm">
                  <option>General</option>
                  <option>OBC</option>
                  <option>SC</option>
                  <option>ST</option>
                  <option>EWS</option>
                  <option>PwD</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1.5 tracking-wide">HOME STATE</label>
                <select value={homeState} onChange={e => setHomeState(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm">
                  <option value="">— All India (AIQ) —</option>
                  {INDIA_STATES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-semibold mb-1.5 tracking-wide">PREFERENCE</label>
                <select value={preference} onChange={e => setPreference(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm">
                  <option value="both">Both (India + Abroad)</option>
                  <option value="india_only">India only</option>
                  <option value="abroad_only">Abroad only</option>
                </select>
              </div>
            </div>
            {screenError && (
              <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {screenError}
              </div>
            )}
            <button onClick={handleScreen} disabled={screening}
              className="w-full bg-indigo-600 text-white rounded-md py-3 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
              {screening ? "Screening…" : "Get My Recommendations →"}
            </button>
          </div>

          {/* RESULTS */}
          {results && (
            <div id="results-section">
              {/* Score Banner */}
              <div className="bg-white rounded-xl shadow p-5 mb-3 flex items-center gap-6 flex-wrap">
                <div className="text-center">
                  <div className="text-3xl font-black" style={{ color: T.gold }}>{results.air ?? results.score}</div>
                  <div className="text-[11px] text-gray-400 tracking-wide">{results.air ? "AIR" : `NEET SCORE (${results.score_estimate?.neet_year ?? neetYear})`}</div>
                </div>
                {results.score_estimate && (
                  <>
                    <div className="text-gray-300 text-2xl font-light">→</div>
                    <div className="text-center">
                      <div className="text-3xl font-black" style={{ color: T.teal }}>~{results.score_estimate.estimated_air.toLocaleString()}</div>
                      <div className="text-[11px] text-gray-400 tracking-wide">EST. AIR</div>
                    </div>
                  </>
                )}
                {results.budget && (
                  <>
                    <div className="w-px h-10 bg-gray-200" />
                    <div className="text-center">
                      <div className="text-3xl font-black" style={{ color: T.teal }}>₹{results.budget}L</div>
                      <div className="text-[11px] text-gray-400 tracking-wide">BUDGET</div>
                    </div>
                  </>
                )}
                {results.india_outlook && (
                  <>
                    <div className="w-px h-10 bg-gray-200" />
                    <div className="flex-1 min-w-[220px]">
                      <div className="text-xs text-gray-400 mb-0.5">
                        India Govt Outlook · {results.india_outlook.category}
                      </div>
                      <div className="text-sm font-bold" style={{ color: VERDICT_META[results.india_outlook.verdict]?.color || T.heading }}>
                        {VERDICT_META[results.india_outlook.verdict]?.icon} {results.india_outlook.verdict_label}
                      </div>
                    </div>
                  </>
                )}
                <div className="ml-auto flex items-center gap-2 flex-wrap">
                  <input
                    value={reportName}
                    onChange={(e) => setReportName(e.target.value)}
                    placeholder="Student name (for PDF)"
                    className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs w-40"
                  />
                  <button
                    onClick={downloadReport}
                    disabled={downloadingReport}
                    className="text-xs bg-indigo-600 text-white rounded-lg px-3 py-1.5 font-semibold hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {downloadingReport ? "Generating…" : "⬇ Download report"}
                  </button>
                  <button onClick={() => setShowLegend(v => !v)}
                    className="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-50">
                    {showLegend ? "Hide" : "What does this mean?"}
                  </button>
                </div>
              </div>

              {results.score_estimate && (
                <div className="bg-teal-50 border border-teal-100 rounded-lg px-4 py-2.5 mb-3 text-xs text-teal-900 flex items-start gap-2">
                  <span>📐</span>
                  <span>
                    <b>{results.score_estimate.score}/720 (NEET {results.score_estimate.neet_year})</b> converts to an estimated <b>AIR ~{results.score_estimate.estimated_air.toLocaleString()}</b>
                    {results.score_estimate.out_of_range ? (
                      <> — score is outside the published anchor range, so this is clamped to the nearest anchor ({results.score_estimate.anchor_low_marks} marks → AIR {results.score_estimate.anchor_low_air.toLocaleString()}). Treat as very rough.</>
                    ) : (
                      <>, interpolated between anchors <b>{results.score_estimate.anchor_high_marks}→{results.score_estimate.anchor_high_air.toLocaleString()}</b> and <b>{results.score_estimate.anchor_low_marks}→{results.score_estimate.anchor_low_air.toLocaleString()}</b>. Colleges below are matched on this estimated rank — get the official AIR for a precise list.</>
                    )}
                  </span>
                </div>
              )}

              {showLegend && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-5 text-xs text-gray-700 leading-relaxed space-y-2">
                  <div><b style={{ color: T.gold }}>AIR vs Score:</b> AIR (rank) is the precise match key — most verified data is published as AIR. Score-only matching only works against 5 category-level pooled figures, not individual colleges.</div>
                  <div><b style={{ color: T.gold }}>Round tags:</b> Round 1 = tightest/best-case. Each later round (2 → 3 → Stray → Special Stray) admits a wider rank band as earlier allottees upgrade out or don't report. A college tagged "Round 3" means this student is expected to get in only from Round 3 onward, not Round 1.</div>
                  <div><b style={{ color: T.gold }}>Category Pool (not a specific college):</b> Some categories only have a nationwide AIQ closing figure loaded, not a per-college breakdown — it confirms "a govt seat exists" but not which college.</div>
                  <div><b style={{ color: T.gold }}>Band:</b> Comfortable = clears Round 1 somewhere. Borderline = clears only in a later round or via the pooled figure. Unlikely = no verified match this cycle at all.</div>
                </div>
              )}

              <div className={`grid gap-5 ${results.preference !== "india_only" && results.preference !== "abroad_only" ? "md:grid-cols-2" : "md:grid-cols-1"}`}>
                {/* Abroad Options — primary focus, shown first */}
                {results.preference !== "india_only" && (
                <div>
                  <div className="flex items-center gap-2 mb-1 text-base font-bold text-gray-800">
                    🌍 <span>Abroad (our catalog)</span>
                    <Badge color={T.gold}>{results.abroad.length} matched</Badge>
                  </div>
                  <div className="text-[11px] text-gray-400 mb-3">
                    NMC publishes no official "recognized institutions" list — checklist below is FMGL 2021 criteria only, verify further before advising.
                  </div>
                  {results.abroad.length === 0 ? (
                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5 text-gray-400 text-sm">
                      No products matched this budget/country preference.
                    </div>
                  ) : results.abroad.map(a => {
                    const elig = ELIGIBILITY_LABEL[a.eligibility];
                    return (
                      <div key={a.product_id} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 mb-2.5">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="font-bold text-[15px] text-gray-800">{a.name}</div>
                          <Badge color={elig.color}>{elig.text}</Badge>
                        </div>
                        <div className="text-xs text-gray-500 mb-2">{a.country} {a.price ? `· ${a.price}` : ""}</div>
                        <div className="grid grid-cols-2 gap-2 mb-2.5 text-xs">
                          <div><span className="text-gray-400">Budget band: </span><span className="font-bold" style={{ color: T.success }}>{a.budget_min_lakh ? `₹${a.budget_min_lakh}–${a.budget_max_lakh}L` : "not set"}</span></div>
                          <div><span className="text-gray-400">Duration: </span><span className="font-semibold text-gray-700">{a.duration_months ? `${a.duration_months / 12} yrs` : "—"}</span></div>
                          <div><span className="text-gray-400">FMGE Rate: </span><span className="font-bold" style={{ color: T.gold }}>{a.fmge_pass_rate || "—"}</span></div>
                          <div><span className="text-gray-400">Medium: </span><span className="text-gray-700">{a.medium || "—"}</span></div>
                        </div>
                        {a.eligibility_checks.length > 0 && (
                          <div className="border-t border-gray-100 pt-2">
                            <div className="text-[10px] text-gray-400 mb-1.5 tracking-wide">FMGL 2021 CHECKLIST</div>
                            {a.eligibility_checks.map(c => {
                              const s = CHECK_STATUS[c.status];
                              return (
                                <div key={c.key} className="flex items-center gap-1.5 text-[11px] text-gray-600 mb-0.5">
                                  <span style={{ color: s.color, fontWeight: 700 }} className="w-3 text-center">{s.icon}</span>
                                  {c.label}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}

                {/* India Options — secondary, for comparison */}
                {results.preference !== "abroad_only" && (
                <div>
                  <div className="flex items-center gap-2 mb-3 text-base font-bold text-gray-800">
                    🇮🇳 <span>India Government</span>
                    <Badge color={T.teal}>{results.india_govt.length} matched</Badge>
                  </div>

                  {/* India Outlook: verdict + verified cutoff trends for this category */}
                  {results.india_outlook && (
                    <div className="mb-4">
                      <div
                        className="rounded-lg px-3 py-2.5 mb-3 text-sm font-semibold flex items-start gap-2"
                        style={{
                          backgroundColor: (VERDICT_META[results.india_outlook.verdict]?.color || T.muted) + "15",
                          border: `1px solid ${(VERDICT_META[results.india_outlook.verdict]?.color || T.muted)}40`,
                          color: VERDICT_META[results.india_outlook.verdict]?.color || T.heading,
                        }}
                      >
                        <span>{VERDICT_META[results.india_outlook.verdict]?.icon || "ℹ️"}</span>
                        <span>
                          {results.india_outlook.verdict_label}
                          {results.india_outlook.rank_margin != null && (
                            <span className="block text-[11px] font-normal mt-0.5 opacity-80">
                              {results.india_outlook.rank_margin >= 0
                                ? `${results.india_outlook.rank_margin.toLocaleString()} ranks inside last year's ${results.india_outlook.category} closing`
                                : `${Math.abs(results.india_outlook.rank_margin).toLocaleString()} ranks outside last year's ${results.india_outlook.category} closing`}
                            </span>
                          )}
                          {results.india_outlook.basis === "score" && (
                            <span className="block text-[11px] font-normal mt-0.5 opacity-80">
                              Score-based estimate — get the AIR for a precise match.
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-3.5 mb-2.5">
                        <div className="text-[11px] font-bold text-gray-500 mb-2 uppercase tracking-wide">
                          Last govt seat (AIQ) — {results.india_outlook.category} category
                        </div>
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-gray-400 text-left">
                              <th className="pb-1 font-medium">Year</th>
                              <th className="pb-1 font-medium text-right">Closing AIR</th>
                              <th className="pb-1 font-medium text-right">≈ Marks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {results.india_outlook.aiq_trend.map((t) => (
                              <tr key={t.year} className="border-t border-gray-50">
                                <td className="py-1 text-gray-700 font-medium">{t.year}</td>
                                <td className="py-1 text-right text-gray-800 font-semibold">{t.closing_rank.toLocaleString()}</td>
                                <td className="py-1 text-right text-gray-500">{t.closing_score}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {results.india_outlook.state_trend.length > 0 && (
                        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-3.5">
                          <div className="text-[11px] font-bold text-gray-500 mb-2 uppercase tracking-wide">
                            {results.home_state || "Home state"} govt colleges — AIQ closing (General)
                          </div>
                          <table className="w-full text-xs">
                            <tbody>
                              {results.india_outlook.state_trend.map((t) => (
                                <tr key={t.year} className="border-t border-gray-50 first:border-0">
                                  <td className="py-1 text-gray-700 font-medium">{t.year}</td>
                                  <td className="py-1 text-right text-gray-800 font-semibold">{t.closing_rank.toLocaleString()}</td>
                                  <td className="py-1 text-right text-gray-500">{t.closing_score}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {results.india_outlook.state_trend_note && (
                            <div className="text-[10px] text-gray-400 mt-1.5 italic">
                              {results.india_outlook.state_trend_note}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {!results.india_govt_data_available && (
                    <div className="bg-amber-50 border border-amber-100 text-amber-800 rounded-lg px-3 py-2 mb-3 text-xs">
                      No verified India closing-rank data loaded yet.
                    </div>
                  )}
                  {results.india_govt.length === 0 ? (
                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5 text-gray-400 text-sm mb-4">
                      {results.india_govt_data_available
                        ? "No verified government college matches this score/category/state."
                        : "Cutoff dataset not loaded yet."}
                    </div>
                  ) : (
                    <>
                      {results.india_govt.every(r => !r.is_specific_college) && (
                        <div className="bg-amber-50 border border-amber-100 text-amber-800 rounded-lg px-3 py-2 mb-3 text-xs">
                          Only a category-pool match found for {category} — confirms a govt seat exists nationally via AIQ, but no per-college breakdown is loaded for this category yet.
                        </div>
                      )}
                      {results.india_govt.map((r, i) => (
                        <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 mb-2.5">
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="font-bold text-sm text-gray-800 flex-1">{r.college_name}</div>
                            <div className="flex gap-1.5 flex-wrap justify-end">
                              {!r.is_specific_college && <Badge color={T.muted}>Category pool</Badge>}
                              <Badge color={r.round_tag === "round1" ? T.success : r.round_tag === "round2" ? T.teal : T.warn}>
                                {ROUND_LABELS[r.round_tag] || r.round_tag}
                              </Badge>
                            </div>
                          </div>
                          <div className="text-xs text-gray-500 mb-1.5">
                            {r.quota} {r.state ? `· ${r.state}` : ""} {r.annual_fee ? `· ${r.annual_fee}` : ""}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {(results.air || results.score_estimate) ? `Closing AIR ${r.closing_rank?.toLocaleString() ?? "—"}` : `Closing score ${r.closing_score ?? "—"}`} ({r.year})
                          </div>
                          {r.source_note && (
                            <div className="text-[10px] text-gray-400 mt-1 italic">{r.source_note}</div>
                          )}
                        </div>
                      ))}
                    </>
                  )}

                  {results.india_private.length > 0 && (
                    <>
                      <div className="text-sm font-bold mt-4 mb-2" style={{ color: T.goldLight }}>India Private / Deemed</div>
                      {results.india_private.map((r, i) => (
                        <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-100 p-3.5 mb-2">
                          <div className="font-bold text-sm text-gray-800">{r.college_name}</div>
                          <div className="text-xs mt-1" style={{ color: T.warn }}>{r.annual_fee}</div>
                        </div>
                      ))}
                    </>
                  )}

                  {results.india_guidance && (
                    <div className="mt-5 bg-gray-50 rounded-xl p-4">
                      <div className="font-bold text-xs mb-3" style={{ color: T.gold }}>Counselling round-by-round</div>
                      {results.india_guidance.rounds.map((rd, i) => (
                        <div key={i} className={`mb-2.5 pb-2.5 ${i < results.india_guidance.rounds.length - 1 ? "border-b border-gray-200" : ""}`}>
                          <div className="flex justify-between mb-1">
                            <span className="font-bold text-xs text-gray-700">{rd.round_label}</span>
                            {rd.typical_window && <Badge color={T.gold}>{rd.typical_window}</Badge>}
                          </div>
                          <div className="text-[11px] text-gray-500 mb-1">{rd.what_happens}</div>
                          <div className="text-[11px] text-gray-700">{rd.what_changes}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                )}
              </div>

              {/* On-call talk track — tailored Q&A for THIS candidate */}
              {results.india_outlook?.talk_track?.length > 0 && (
                <div className="bg-white rounded-xl shadow p-5 mt-5">
                  <div className="text-xs font-bold mb-1" style={{ color: T.teal }}>
                    🗣️ ON-CALL TALK TRACK — tailored to this candidate
                  </div>
                  <p className="text-[11px] text-gray-400 mb-3">
                    The questions this family will ask, with the answer in their numbers. Click to expand.
                  </p>
                  {results.india_outlook.talk_track.map((t, i) => (
                    <details
                      key={i}
                      className="group border border-gray-100 rounded-lg mb-2 overflow-hidden"
                    >
                      <summary className="cursor-pointer list-none px-3.5 py-2.5 text-sm font-semibold text-gray-800 bg-gray-50/60 hover:bg-gray-50 flex items-center justify-between gap-2">
                        <span>“{t.q}”</span>
                        <span className="text-gray-300 group-open:rotate-90 transition-transform shrink-0">›</span>
                      </summary>
                      <div className="px-3.5 py-3 text-sm text-gray-700 leading-relaxed border-t border-gray-100">
                        {t.a}
                      </div>
                    </details>
                  ))}
                </div>
              )}

              {/* Talking points */}
              {results.talking_points.length > 0 && (
                <div className="bg-green-50 border border-green-100 rounded-xl p-5 mt-5">
                  <div className="text-xs font-bold mb-2" style={{ color: T.success }}>💡 COUNSELLOR TALKING POINTS</div>
                  {results.talking_points.map((tp, i) => (
                    <div key={i} className="text-sm text-gray-700 leading-relaxed mb-1">• {tp}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* -- COUNTRIES TAB (abroad, shown second — primary focus area) -- */}
      {tab === "countries" && !selectedCountry && (
        <div>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-800 mb-1">🌍 MBBS Abroad — Country Deep Dives</h2>
            <p className="text-gray-500 text-sm">Click any country for detailed breakdown, colleges, timeline & documents</p>
          </div>

          {/* Summary comparison */}
          <div className="bg-white rounded-xl shadow overflow-x-auto mb-6">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-left">
                <tr>
                  {["Country", "Duration", "Total Cost", "FMGE Rate", "Climate", "Indian Students", "Best For"].map(h => (
                    <th key={h} className="px-4 py-3 text-[11px] font-semibold tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COUNTRIES.map(c => (
                  <tr key={c.id} onClick={() => setSelectedCountry(c)} className="border-t hover:bg-gray-50 cursor-pointer">
                    <td className="px-4 py-3 font-bold text-gray-800">{c.flag} {c.name}</td>
                    <td className="px-4 py-3">{c.duration}</td>
                    <td className="px-4 py-3 font-bold" style={{ color: T.success }}>{c.totalFee}</td>
                    <td className="px-4 py-3 font-bold" style={{ color: T.gold }}>{c.fmge}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{c.climate}</td>
                    <td className="px-4 py-3">{c.indians}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{c.bestFor.split("|")[0]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {COUNTRIES.map(c => (
              <div key={c.id} onClick={() => setSelectedCountry(c)}
                className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 cursor-pointer hover:shadow-md transition relative overflow-hidden"
                style={{ borderColor: undefined }}>
                <div style={{ position: "absolute", top: 0, right: 0, width: 80, height: 80, background: c.color + "0F", borderRadius: "0 12px 0 80px" }} />
                <div className="text-3xl mb-2">{c.flag}</div>
                <div className="font-bold text-[17px] text-gray-800 mb-1">{c.name}</div>
                <div className="text-xs text-gray-500 mb-3.5">{c.tagline}</div>
                <div className="grid grid-cols-2 gap-2 mb-3.5">
                  <div className="bg-gray-50 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] text-gray-400 mb-0.5">TOTAL COST</div>
                    <div className="font-bold text-[15px]" style={{ color: T.success }}>{c.totalFee}</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg px-2.5 py-2">
                    <div className="text-[10px] text-gray-400 mb-0.5">FMGE RATE</div>
                    <div className="font-bold text-[15px]" style={{ color: T.gold }}>{c.fmge}</div>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">{c.duration} • {c.medium}</span>
                  <span className="text-xs font-bold" style={{ color: c.color }}>Deep Dive →</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* -- COUNTRY DETAIL -- */}
      {tab === "countries" && selectedCountry && (() => {
        const c = selectedCountry;
        return (
          <div>
            <button onClick={() => setSelectedCountry(null)}
              className="bg-white border border-gray-200 text-gray-600 px-4 py-2 rounded-lg text-sm mb-5 hover:bg-gray-50">
              ← Back to Countries
            </button>

            {/* Header */}
            <div className="bg-white rounded-xl shadow p-6 mb-5" style={{ borderTop: `3px solid ${c.color}` }}>
              <div className="flex items-start gap-5 flex-wrap">
                <div className="text-5xl">{c.flag}</div>
                <div className="flex-1">
                  <h2 className="text-2xl font-black text-gray-800 mb-1">MBBS in {c.name}</h2>
                  <p className="text-gray-500 mb-4">{c.tagline}</p>
                  <div className="flex gap-2.5 flex-wrap">
                    {c.nmc && <Badge color={T.success}>✓ NMC Recognized</Badge>}
                    <Badge color={T.teal}>{c.duration}</Badge>
                    <Badge color={T.gold}>FMGE: {c.fmge}</Badge>
                    <Badge color={T.purple}>{c.indians} Indian Students</Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3" style={{ minWidth: 260 }}>
                  {[
                    { label: "Annual Fee", value: c.annualFee, color: T.warn },
                    { label: "Total Cost", value: c.totalFee, color: T.success },
                    { label: "Medium", value: c.medium, color: T.heading },
                    { label: "Climate", value: c.climate.split(",")[0], color: T.heading },
                  ].map(s => (
                    <div key={s.label} className="bg-gray-50 rounded-lg px-3.5 py-3">
                      <div className="text-[10px] text-gray-400 mb-1 tracking-wide">{s.label}</div>
                      <div className="font-bold text-sm" style={{ color: s.color }}>{s.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              {/* Left col */}
              <div>
                <div className="bg-white rounded-xl shadow p-5 mb-5">
                  <h3 className="text-[15px] font-bold mb-4" style={{ color: T.gold }}>🏫 Top Colleges</h3>
                  {c.colleges.map((col, i) => (
                    <div key={i} className={`flex justify-between items-center py-2.5 ${i < c.colleges.length - 1 ? "border-b border-gray-100" : ""}`}>
                      <div>
                        <div className="font-semibold text-sm text-gray-700">{col.name}</div>
                        <div className="text-xs text-gray-400 mt-0.5">{col.fee}</div>
                      </div>
                      <Badge color={col.tag === "Top Pick" ? T.success : col.tag === "Budget" ? T.warn : T.teal}>{col.tag}</Badge>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-green-50 border border-green-100 rounded-xl p-4">
                    <div className="font-bold text-xs mb-3" style={{ color: T.success }}>✅ Advantages</div>
                    {c.pros.map((p, i) => <div key={i} className="text-xs text-gray-700 mb-1.5 leading-relaxed">• {p}</div>)}
                  </div>
                  <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                    <div className="font-bold text-xs mb-3" style={{ color: T.danger }}>⚠️ Challenges</div>
                    {c.cons.map((p, i) => <div key={i} className="text-xs text-gray-700 mb-1.5 leading-relaxed">• {p}</div>)}
                  </div>
                </div>
              </div>

              {/* Right col */}
              <div>
                <div className="bg-white rounded-xl shadow p-5 mb-5">
                  <h3 className="text-[15px] font-bold mb-4" style={{ color: T.teal }}>✅ Eligibility Requirements</h3>
                  {[
                    { label: "NEET", value: "Must qualify NEET (no score cutoff for abroad — only qualifying marks required)" },
                    { label: "Age", value: "17–25 years as of 31st December of admission year" },
                    { label: "Academic", value: "50% in PCB in Class 12 (General) | 40% for SC/ST/OBC" },
                    { label: "Passport", value: "Valid passport (minimum 18 months validity recommended)" },
                  ].map((r, i) => (
                    <div key={i} className="flex gap-2.5 mb-3">
                      <div className="font-bold text-[11px] pt-0.5" style={{ minWidth: 70, color: T.gold }}>{r.label}</div>
                      <div className="text-sm text-gray-700 leading-relaxed flex-1">{r.value}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-xl shadow p-5 mb-5">
                  <h3 className="text-[15px] font-bold mb-4" style={{ color: T.gold }}>📅 Application Timeline</h3>
                  {c.timeline.map((t, i) => (
                    <div key={i} className="flex gap-3 mb-3">
                      <Badge color={T.gold}>{t.period}</Badge>
                      <div className="text-sm text-gray-700 leading-relaxed">{t.task}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-xl shadow p-5">
                  <h3 className="text-[15px] font-bold mb-4" style={{ color: T.purple }}>📄 Document Checklist</h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {c.docs.map((d, i) => (
                      <div key={i} className="text-xs text-gray-700 px-2.5 py-1.5 bg-gray-50 rounded">✓ {d}</div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Best For */}
            <div className="bg-white rounded-xl shadow p-5 mt-5" style={{ borderLeft: `4px solid ${c.color}` }}>
              <div className="font-bold text-sm mb-2" style={{ color: c.color }}>🎯 BEST FIT PROFILE</div>
              <div className="text-sm text-gray-700 leading-relaxed">{c.bestFor}</div>
            </div>
          </div>
        );
      })()}

      {/* -- INDIA GUIDE TAB -- */}
      {tab === "india" && (
        <div>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-800 mb-1">🇮🇳 India MBBS Admission Guide</h2>
            <p className="text-gray-500 text-sm">Government, Private, Deemed & Management Quota — complete breakdown</p>
          </div>

          {/* Counselling Overview */}
          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            {[
              { label: "All India Quota (AIQ)", pct: "15%", seats: "~10,000 seats", body: "MCC (mcc.nic.in)", rounds: "Round 1 → 2 → 3 → Stray → Spl Stray", color: T.teal },
              { label: "State Quota", pct: "85%", seats: "~55,000 seats", body: "State Counselling Authority", rounds: "Varies by state — 2–4 rounds", color: T.gold },
              { label: "Private / Deemed", pct: "100% of pvt seats", seats: "~90,000 seats", body: "NEET rank based", rounds: "AIQ 15% + State 85% + Mgmt 15%", color: T.orange },
            ].map(c => (
              <div key={c.label} className="bg-white rounded-xl shadow p-5" style={{ borderTop: `3px solid ${c.color}` }}>
                <div className="text-2xl font-black" style={{ color: c.color }}>{c.pct}</div>
                <div className="font-bold text-[15px] mb-3 text-gray-800">{c.label}</div>
                <div className="text-xs text-gray-500 mb-1">Total seats: <span className="text-gray-700">{c.seats}</span></div>
                <div className="text-xs text-gray-500 mb-1">Body: <span className="text-gray-700">{c.body}</span></div>
                <div className="text-xs text-gray-500">Rounds: {c.rounds}</div>
              </div>
            ))}
          </div>

          {/* Sub-tabs */}
          <div className="flex gap-2 mb-5 flex-wrap">
            {[{ id: "govt", label: "🏛️ Government Colleges" }, { id: "private", label: "🏥 Private Colleges" }, { id: "mgmt", label: "💼 Management Quota" }, { id: "process", label: "📝 Counselling Process" }].map(s => (
              <button key={s.id} onClick={() => setIndiaView(s.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold border ${
                  indiaView === s.id ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                }`}>
                {s.label}
              </button>
            ))}
          </div>

          {/* Government Colleges */}
          {indiaView === "govt" && (
            <div>
              <div className="text-sm text-gray-600 mb-4 px-4 py-3 bg-white rounded-lg shadow-sm" style={{ borderLeft: `3px solid ${T.teal}` }}>
                ℹ️ Government medical colleges have near-zero fees (₹1K–50K/year). The competition is entirely NEET score based. Category reservation (OBC/SC/ST) reduces effective cutoff significantly.
              </div>
              <div className="bg-white rounded-xl shadow overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-left">
                    <tr>
                      {["College", "Type", "Approx. Cutoff (General)", "Annual Fee", "5.5yr Total", "Seats", "Notes"].map(h => (
                        <th key={h} className="px-4 py-3 text-[11px] font-semibold tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {INDIA_GOVT.map((c, i) => (
                      <tr key={i} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3 font-bold text-gray-800">{c.name}</td>
                        <td className="px-4 py-3"><Badge color={T.teal}>{c.type}</Badge></td>
                        <td className="px-4 py-3 font-bold" style={{ color: T.gold }}>{c.cutoff}</td>
                        <td className="px-4 py-3" style={{ color: T.success }}>{c.fee}</td>
                        <td className="px-4 py-3" style={{ color: T.success }}>{c.total}</td>
                        <td className="px-4 py-3">{c.seats}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{c.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 px-4 py-3 bg-amber-50 border border-amber-100 rounded-lg text-sm text-amber-800">
                ⚠️ Cutoffs are approximate based on NEET 2024 data. Actual cutoffs vary by year, category, and state domicile. Always verify with official MCC / state authority counselling brochures.
              </div>
            </div>
          )}

          {/* Private Colleges */}
          {indiaView === "private" && (
            <div>
              <div className="text-sm text-gray-600 mb-4 px-4 py-3 bg-white rounded-lg shadow-sm" style={{ borderLeft: `3px solid ${T.gold}` }}>
                ℹ️ Private & Deemed universities form 60%+ of India's MBBS seats. Fee range: ₹5L–100L+ for full course. 85% seats via state/MCC counselling. 15% management quota.
              </div>
              <div className="bg-white rounded-xl shadow overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-left">
                    <tr>
                      {["College", "Annual Fee", "5.5yr Total", "Type", "Notes"].map(h => (
                        <th key={h} className="px-4 py-3 text-[11px] font-semibold tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {INDIA_PRIVATE.map((c, i) => (
                      <tr key={i} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3 font-bold text-gray-800">{c.name}</td>
                        <td className="px-4 py-3" style={{ color: T.warn }}>{c.fee}</td>
                        <td className="px-4 py-3 font-bold" style={{ color: T.danger }}>{c.total}</td>
                        <td className="px-4 py-3"><Badge color={T.goldLight}>{c.type}</Badge></td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{c.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Management Quota */}
          {indiaView === "mgmt" && (
            <div className="grid md:grid-cols-2 gap-5">
              <div>
                <h3 className="text-[15px] font-bold mb-4" style={{ color: T.gold }}>What is Management Quota?</h3>
                {[
                  { q: "What is it?", a: "15% of seats in every private medical college are reserved as 'management quota' — filled directly by the college/trust without state counselling rank dependency." },
                  { q: "Who qualifies?", a: "Any NEET-qualified student (above cutoff mark). No rank restriction — just NEET qualifying marks (50th percentile General, 40th for reserved)." },
                  { q: "How is fee different?", a: "Management quota fees are typically 1.5x–3x of merit seat fees. Can range from ₹15–25 Lakh/year at many colleges." },
                  { q: "Total India cost via Mgmt Quota?", a: "₹70–130 Lakh for full MBBS at most private colleges. This is HIGHER than most abroad options." },
                  { q: "How to apply?", a: "Directly contact the college trust/management cell. No online portal — usually requires physical visit or direct agent contact." },
                  { q: "NRI Quota?", a: "15% NRI quota exists in many private colleges. Fee: $35,000–70,000 USD total. Open to Indian citizens with NRI sponsor." },
                ].map((item, i) => (
                  <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 mb-3">
                    <div className="font-bold mb-1.5 text-sm" style={{ color: T.gold }}>Q: {item.q}</div>
                    <div className="text-sm text-gray-700 leading-relaxed">{item.a}</div>
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-[15px] font-bold mb-4" style={{ color: T.warn }}>India vs Abroad — Cost Comparison</h3>
                <div className="bg-white rounded-xl shadow p-5 mb-4">
                  {[
                    { label: "India Govt College", cost: "₹50K–2.5L", note: "Need 550+ score", color: T.success },
                    { label: "India Top Private (CMC)", cost: "₹5–10L", note: "Separate entrance", color: T.teal },
                    { label: "India Private (Deemed)", cost: "₹50–90L", note: "NEET rank based", color: T.gold },
                    { label: "India Mgmt Quota", cost: "₹70–130L", note: "No rank cap", color: T.warn },
                    { label: "Russia / Uzbekistan", cost: "₹20–45L", note: "Any qualifying score", color: T.cyan },
                    { label: "Philippines / Georgia", cost: "₹28–52L", note: "Better FMGE rates", color: T.purple },
                  ].map((r, i) => (
                    <div key={i} className={`flex justify-between items-center py-2.5 ${i < 5 ? "border-b border-gray-100" : ""}`}>
                      <div>
                        <div className="font-bold text-sm text-gray-700">{r.label}</div>
                        <div className="text-[11px] text-gray-400">{r.note}</div>
                      </div>
                      <div className="font-black text-[15px]" style={{ color: r.color }}>{r.cost}</div>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-3.5 bg-green-50 border border-green-100 rounded-lg text-sm text-gray-700 leading-relaxed">
                  💡 <strong>Key Insight:</strong> When India private + management quota costs exceed ₹60L, abroad (Russia, Uzbekistan, Philippines) becomes a <strong>financially superior choice</strong> with comparable or better career outcomes after clearing FMGE/NExT.
                </div>
              </div>
            </div>
          )}

          {/* Process */}
          {indiaView === "process" && (
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-[15px] font-bold mb-4" style={{ color: T.teal }}>MCC AIQ Counselling Timeline</h3>
                {[
                  { step: "1", event: "NEET Result", when: "June", detail: "Results published on nta.ac.in. Download scorecard immediately." },
                  { step: "2", event: "MCC Registration", when: "June–July", detail: "Register at mcc.nic.in. Pay ₹1,000 (General) / ₹500 (SC/ST). Upload documents." },
                  { step: "3", event: "AIQ Round 1", when: "July–August", detail: "Fill choices (lock carefully). Allotment published. Report to college or upgrade in Round 2." },
                  { step: "4", event: "AIQ Round 2", when: "August", detail: "If upgraded, report to new college. Previous allotment cancelled automatically." },
                  { step: "5", event: "AIQ Round 3", when: "August–September", detail: "Further round on remaining seats." },
                  { step: "6", event: "Stray / Special Stray", when: "September–October", detail: "Final rounds. Seats from reporting defaults." },
                  { step: "7", event: "State Counselling", when: "Aug–November", detail: "Runs in parallel. Don't miss state counselling registration deadline." },
                ].map((s, i) => (
                  <div key={i} className="flex gap-3 mb-3.5">
                    <div className="rounded-full flex items-center justify-center text-[13px] font-black text-white shrink-0" style={{ minWidth: 28, height: 28, background: T.teal }}>{s.step}</div>
                    <div className="bg-white rounded-lg shadow-sm px-3.5 py-3 flex-1">
                      <div className="flex justify-between mb-1">
                        <span className="font-bold text-sm text-gray-800">{s.event}</span>
                        <Badge color={T.gold}>{s.when}</Badge>
                      </div>
                      <div className="text-xs text-gray-500 leading-relaxed">{s.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-[15px] font-bold mb-4" style={{ color: T.gold }}>Critical Counselling Rules</h3>
                {[
                  { rule: "Don't miss registration window", detail: "MCC registration opens only once. Missing it = no AIQ participation. Register as soon as NEET results arrive." },
                  { rule: "Fill maximum choices", detail: "Fill every college you're even remotely willing to attend. More choices = higher allotment probability." },
                  { rule: "Floating vs Sliding", detail: "Floating: keeps current seat if better not available. Sliding: upgrades within same college. Choose based on your goal." },
                  { rule: "Document readiness", detail: "Keep originals ready: 10th, 12th, NEET scorecard, category certificate, photo ID, medical fitness cert." },
                  { rule: "Reporting deadline is strict", detail: "If allotted, report within 2–3 days. Missing = automatic seat cancellation. No extensions given." },
                  { rule: "State counselling parallelly", detail: "Register for home-state counselling simultaneously. These are separate processes. Don't depend on AIQ alone." },
                ].map((r, i) => (
                  <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-100 p-3.5 mb-3">
                    <div className="font-bold text-gray-800 text-sm mb-1">⚡ {r.rule}</div>
                    <div className="text-xs text-gray-500 leading-relaxed">{r.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* -- TEAM PLAYBOOK TAB -- */}
      {tab === "playbook" && (
        <div>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-800 mb-1">📘 Internal Counsellor Playbook</h2>
            <p className="text-gray-500 text-sm">Step-by-step guide for your admissions team — from lead intake to seat lock</p>
          </div>

          <div className="grid gap-5" style={{ gridTemplateColumns: "220px 1fr" }}>
            {/* Section nav */}
            <div>
              {PLAYBOOK_SECTIONS.map(s => (
                <button key={s.id} onClick={() => setPbSection(s.id)}
                  className={`flex items-center gap-2.5 w-full px-3.5 py-2.5 rounded-lg text-sm mb-1.5 text-left ${
                    pbSection === s.id ? "bg-[#C9A227]/15 text-[#8a6d14] font-semibold border border-[#C9A227]/40" : "text-gray-500 hover:bg-gray-50 border border-transparent"
                  }`}>
                  <span>{s.icon}</span><span>{s.label}</span>
                </button>
              ))}
            </div>

            {/* Section content */}
            <div className="bg-white rounded-xl shadow p-6">

              {pbSection === "intake" && (
                <div>
                  <h3 className="text-[17px] font-bold text-gray-800 mb-2">📋 Student Intake Framework</h3>
                  <p className="text-gray-500 text-sm mb-5">Capture these details in EVERY initial conversation. Do not skip any field.</p>
                  {[
                    { category: "Personal Details", fields: ["Full name + date of birth", "State of residence (critical for state quota)", "Contact number + parent contact", "Class 12 board & year of passing"] },
                    { category: "Academic Profile", fields: ["NEET score (current year or past)", "NEET attempt number (1st/2nd/3rd)", "Class 12 PCB aggregate %", "Class 10 marks (some colleges ask)", "Any other entrance exams appeared (AIIMS, JIPMER pre-2019)"] },
                    { category: "Financial Profile", fields: ["Total budget available (be specific — get a number)", "Is loan an option? Pre-approved or needs arranging?", "Lump-sum available vs installment preference", "Any existing EMIs or financial obligations?"] },
                    { category: "Preferences & Goals", fields: ["India only / Open to abroad / Abroad only", "Country preference if abroad (climate, culture)", "Language comfort (English only vs okay with local)", "Career goal (India practice, PG, abroad practice?)", "Timeline urgency (this year only or willing to wait for next NEET?)"] },
                    { category: "Decision Makers", fields: ["Who makes the final call — student, parents, or both?", "Is there resistance from family to abroad options?", "Have they already consulted other consultancies?"] },
                  ].map((sec, i) => (
                    <div key={i} className="mb-5">
                      <div className="font-bold text-xs mb-2.5 px-3 py-1.5 rounded inline-block" style={{ color: T.teal, background: T.teal + "15" }}>{sec.category}</div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {sec.fields.map((f, j) => (
                          <div key={j} className="text-sm text-gray-700 px-3 py-2 bg-gray-50 rounded-lg flex gap-2 items-start">
                            <span style={{ color: T.gold }} className="mt-0.5">✓</span> {f}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {pbSection === "screening" && (
                <div>
                  <h3 className="text-[17px] font-bold text-gray-800 mb-2">📊 Score-Based Screening Matrix</h3>
                  <p className="text-gray-500 text-sm mb-5">Use this to instantly categorize every student and align their expectations.</p>
                  {[
                    { band: "700–720", tier: "Elite", india: "AIIMS Delhi + All AIIMS + Top Govt", abroad: "Not needed unless student prefers", action: "Focus 100% on AIQ counselling. Help with choice filling strategy.", color: T.success },
                    { band: "650–699", tier: "Strong", india: "All AIIMS + Top State Govt Colleges", abroad: "Present as backup only", action: "Aggressive AIQ + home-state counselling. Abroad as backup after final round.", color: T.teal },
                    { band: "580–649", tier: "Good", india: "State Govt + Good Private", abroad: "Viable option, present comparison", action: "Check home-state counselling realistic cutoffs. Compare govt vs private vs abroad cost.", color: T.gold },
                    { band: "480–579", tier: "Moderate", india: "Private colleges + management quota", abroad: "Strong recommendation", action: "India private will cost ₹50–80L. Compare with Russia/Uzbekistan at ₹25–40L. FMGE conversation essential.", color: T.warn },
                    { band: "360–479", tier: "Below Average", india: "Management quota only (very expensive)", abroad: "Primary recommendation", action: "India options are ₹70–130L via management quota. Abroad is financially superior. Push quality abroad options.", color: T.orange },
                    { band: "Below 360", tier: "Low", india: "Extremely limited", abroad: "Only viable option", action: "Must re-appear for NEET to improve score. Meanwhile, explore abroad options that need only qualifying marks.", color: T.danger },
                  ].map((r, i) => (
                    <div key={i} className={`grid gap-3 py-3.5 items-start ${i < 5 ? "border-b border-gray-100" : ""}`} style={{ gridTemplateColumns: "100px 90px 1fr 1fr 1.5fr" }}>
                      <div className="font-black text-base" style={{ color: r.color }}>{r.band}</div>
                      <Badge color={r.color}>{r.tier}</Badge>
                      <div className="text-xs text-gray-700">{r.india}</div>
                      <div className="text-xs text-gray-700">{r.abroad}</div>
                      <div className="text-xs text-gray-500 italic">{r.action}</div>
                    </div>
                  ))}
                </div>
              )}

              {pbSection === "counselling" && (
                <div>
                  <h3 className="text-[17px] font-bold text-gray-800 mb-5">💬 Counselling Conversation Flow</h3>
                  {[
                    { phase: "Phase 1: Discovery (10 min)", color: T.teal, steps: ["Start with open-ended: 'Tell me about your NEET score and what you're hoping for.'", "Listen for: unrealistic expectations, family pressure, financial uncertainty.", "Validate first: 'That's a solid score / That's a common challenge many students face.'", "Never immediately say 'you can't get India govt college.' Let numbers do the talking."] },
                    { phase: "Phase 2: Education (15 min)", color: T.gold, steps: ["Present India options realistically: Show cutoffs vs their score. Be honest.", "Introduce cost reality: 'Government is almost free. Private India is ₹50–80L. Abroad is ₹25–45L.'", "Explain FMGE/NExT: 'Every doctor who studies abroad must clear this exam to practice in India. Pass rates vary.'", "Share success stories from your own students (or well-known case studies)."] },
                    { phase: "Phase 3: Needs Alignment (10 min)", color: T.warn, steps: ["Ask: 'What matters most — cost, quality, climate, or being close to home?'", "Ask: 'Do you want to practice in India or are you open to abroad practice?'", "Ask: 'What does your family think about studying abroad?'", "Identify the real decision-maker in the family."] },
                    { phase: "Phase 4: Recommendation (10 min)", color: T.success, steps: ["Give a clear top-3 recommendations with reasoning.", "Show written comparison: India option vs your top abroad recommendation.", "Address objections proactively: language, climate, recognition, FMGE.", "Don't hard-sell. Say: 'I want you to make the best decision with complete information.'"] },
                    { phase: "Phase 5: Next Steps (5 min)", color: T.purple, steps: ["If interested: Book a follow-up call with parents within 3 days.", "Share written summary of options discussed (WhatsApp/email).", "Assign deadline: 'Applications for Russia/Uzbekistan close by August. Let's not miss the window.'", "Add to CRM with status: Prospect / Interested / Parent Approval Pending / Ready to Apply."] },
                  ].map((p, i) => (
                    <div key={i} className="mb-5 bg-gray-50 rounded-xl p-4.5" style={{ borderLeft: `4px solid ${p.color}` }}>
                      <div className="font-bold text-sm mb-3" style={{ color: p.color }}>{p.phase}</div>
                      {p.steps.map((s, j) => (
                        <div key={j} className="text-sm text-gray-700 mb-2 flex gap-2.5 leading-relaxed">
                          <span style={{ color: p.color, fontWeight: 700 }}>{j + 1}.</span> {s}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {pbSection === "documents" && (
                <div>
                  <h3 className="text-[17px] font-bold text-gray-800 mb-5">📄 Master Document Checklist</h3>
                  {[
                    { section: "For All Students (India + Abroad)", color: T.teal, docs: ["NEET 2024 admit card + scorecard (both originals)", "Class 10 marksheet + passing certificate", "Class 12 marksheet + passing certificate", "School Leaving Certificate / Transfer Certificate", "Date of Birth proof (Aadhaar/Birth Certificate)", "Aadhaar card (original + 4 copies)", "Passport (valid 18 months minimum) — front & back", "10 recent passport-size photos (white background)", "Medical Fitness Certificate (from registered MBBS doctor)", "Category certificate if SC/ST/OBC/EWS (notarized)"] },
                    { section: "Additional for Abroad Students", color: T.gold, docs: ["HIV/AIDS test report (within 3 months)", "Police Clearance Certificate (from local police station)", "Gap year affidavit (if applicable — notarized)", "Bank statement showing adequate funds (some countries)", "Visa application form (country-specific)", "Medical insurance (some universities mandate this)"] },
                    { section: "For India Counselling (MCC/State)", color: T.success, docs: ["NEET scorecard (original must be submitted at college)", "Class 12 certificate from board (not school)", "Domicile/Residence proof for state counselling", "OBC non-creamy layer certificate (if OBC, annual)", "State counselling registration acknowledgement"] },
                  ].map((sec, i) => (
                    <div key={i} className="mb-5">
                      <div className="font-bold mb-3 text-sm" style={{ color: sec.color }}>{sec.section}</div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {sec.docs.map((d, j) => (
                          <div key={j} className="text-xs px-3 py-2 bg-gray-50 rounded-lg flex gap-2">
                            <span style={{ color: sec.color }}>✓</span> {d}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {pbSection === "fmge" && (
                <div>
                  <h3 className="text-[17px] font-bold text-gray-800 mb-5">🎓 FMGE / NExT — Complete Guide for Counsellors</h3>
                  <div className="grid md:grid-cols-2 gap-5">
                    <div>
                      <div className="bg-gray-50 rounded-xl p-4.5 mb-4">
                        <div className="font-bold mb-2.5" style={{ color: T.gold }}>What is FMGE?</div>
                        <div className="text-sm text-gray-700 leading-relaxed">Foreign Medical Graduates Examination (FMGE) is a mandatory screening test conducted by NBE (National Board of Examinations) for doctors with foreign MBBS degrees who want to practice in India. <strong>Without clearing FMGE/NExT, a foreign MBBS cannot practice in India.</strong></div>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-4.5 mb-4">
                        <div className="font-bold mb-2.5" style={{ color: T.teal }}>FMGE → NExT Transition</div>
                        <div className="text-sm text-gray-700 leading-relaxed">FMGE is being replaced by NExT (National Exit Test) for <strong>all</strong> MBBS graduates (Indian + Foreign). NExT will be a unified licensing exam. Students starting MBBS from 2024-25 will appear for NExT. Existing students will continue with FMGE.</div>
                      </div>
                      <div className="bg-gray-50 rounded-xl p-4.5">
                        <div className="font-bold mb-2.5" style={{ color: T.purple }}>FMGE Pass Rates by Country</div>
                        {[
                          { country: "Philippines", rate: "35–50%", color: T.success },
                          { country: "Bangladesh", rate: "35–50%", color: T.success },
                          { country: "Georgia", rate: "30–45%", color: T.teal },
                          { country: "Uzbekistan", rate: "20–30%", color: T.gold },
                          { country: "Kazakhstan", rate: "20–30%", color: T.gold },
                          { country: "Russia", rate: "15–25%", color: T.warn },
                          { country: "Kyrgyzstan", rate: "18–28%", color: T.warn },
                        ].map((r, i) => (
                          <div key={i} className={`flex justify-between py-1.5 ${i < 6 ? "border-b border-gray-200" : ""}`}>
                            <span className="text-sm text-gray-700">{r.country}</span>
                            <span className="font-bold text-sm" style={{ color: r.color }}>{r.rate}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="bg-gray-50 rounded-xl p-4.5 mb-4">
                        <div className="font-bold mb-2.5" style={{ color: T.danger }}>⚠️ What to Tell Every Student</div>
                        {["FMGE pass rate overall is 15–18% historically. Most students fail on first attempt.", "Language barrier (Russian/Chinese degree) is a major factor in failure.", "Students must prepare for FMGE DURING their MBBS, not after.", "Minimum 3–5 attempts are common before clearing.", "Without FMGE clearance = no India medical license = cannot practice.", "Philippines & Bangladesh historically produce highest pass rates for Indian students."].map((p, i) => (
                          <div key={i} className="text-xs text-gray-700 mb-2 leading-relaxed flex gap-2">
                            <span style={{ color: T.danger }}>!</span> {p}
                          </div>
                        ))}
                      </div>
                      <div className="bg-gray-50 rounded-xl p-4.5">
                        <div className="font-bold mb-2.5" style={{ color: T.success }}>FMGE Preparation Advice for Students</div>
                        {["Start subject-wise MCQ practice from Year 2 itself", "Use Marrow / DAMS / Dr. Bhatia Medical Coaching resources", "Join FMGE-focused batches in Year 4 and 5", "Complete USMLE First Aid (for Philippines students — dual benefit)", "Attempt NBE mock tests 6 months before graduation", "Join online FMGE communities (Telegram groups, MedBridge etc.)"].map((p, i) => (
                          <div key={i} className="text-xs text-gray-700 mb-2 leading-relaxed flex gap-2">
                            <span style={{ color: T.success }}>✓</span> {p}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {pbSection === "redflags" && (
                <div>
                  <h3 className="text-[17px] font-bold text-gray-800 mb-5">⚠️ Red Flags, Fraud Warnings & Compliance</h3>
                  <div className="grid md:grid-cols-2 gap-5">
                    <div>
                      <div className="font-bold mb-3.5 text-sm" style={{ color: T.danger }}>🚩 Red Flags in Colleges</div>
                      {[
                        { flag: "Not on NMC approved list", detail: "Always verify on nmc.org.in. If college is not listed, student cannot practice in India. Non-negotiable check." },
                        { flag: "'Guaranteed FMGE pass'", detail: "No one can guarantee exam results. This is a false promise — major red flag of fraud." },
                        { flag: "No physical campus photos/videos", detail: "Demand verified proof. Many fake agents sell admissions to ghost colleges." },
                        { flag: "Extremely low fee vs peers", detail: "If Uzbekistan college is offering ₹1L/year when others charge ₹3–5L, something is wrong." },
                        { flag: "No official LOI/Admission letter", detail: "Every legitimate university issues an official Letter of Invitation on letterhead. Fake agents provide fake letters." },
                        { flag: "Asks for cash-only payments", detail: "All legitimate college fees are paid via bank wire transfer. No cash, no informal payments." },
                      ].map((r, i) => (
                        <div key={i} className="bg-red-50 border border-red-100 rounded-lg p-3.5 mb-2.5">
                          <div className="font-bold text-sm mb-1" style={{ color: T.danger }}>🚩 {r.flag}</div>
                          <div className="text-xs text-gray-700 leading-relaxed">{r.detail}</div>
                        </div>
                      ))}
                    </div>
                    <div>
                      <div className="font-bold mb-3.5 text-sm" style={{ color: T.warn }}>✅ Compliance Checklist for Your Agency</div>
                      {[
                        "Verify every college on NMC approved list before recommending",
                        "Never guarantee seats or exam results in writing",
                        "Always provide written cost breakdown (fee + living + travel)",
                        "Disclose your service fee / commission structure clearly",
                        "Keep signed parent consent for minors (under 18)",
                        "Maintain copy of all student documents submitted",
                        "Use formal service agreements with every student",
                        "Don't promise 'easy admission' — set realistic FMGE expectations",
                        "Recommend only colleges you have verified partnerships with",
                        "Keep emergency contact of India liaison in each country",
                      ].map((c, i) => (
                        <div key={i} className="text-xs text-gray-700 px-3 py-2 bg-gray-50 rounded-lg mb-2 flex gap-2">
                          <span style={{ color: T.success }}>✓</span> {c}
                        </div>
                      ))}
                      <div className="mt-4 px-3.5 py-3 bg-green-50 border border-green-100 rounded-lg text-sm text-gray-700 leading-relaxed">
                        💡 Your reputation is built on honest counselling. One student who fails FMGE because you oversold a low-quality college = dozens of negative referrals. Play the long game.
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <div className="border-t border-gray-200 pt-4 mt-6 text-center text-gray-400 text-xs">
        MBBS Admissions Intelligence System • For internal team use and student counselling • Data based on 2024–25 admission cycle
      </div>
    </div>
  );
}
