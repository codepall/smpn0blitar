import { lazy, Suspense } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";

// Halaman lain dimuat saat dibuka, agar halaman awal lebih cepat.
const Students = lazy(() => import("./pages/Students"));
const Teachers = lazy(() => import("./pages/Teachers"));
const Classes = lazy(() => import("./pages/Classes"));
const Schedule = lazy(() => import("./pages/Schedule"));
const Grades = lazy(() => import("./pages/Grades"));
const Attendance = lazy(() => import("./pages/Attendance"));
const Library = lazy(() => import("./pages/Library"));
const Announcements = lazy(() => import("./pages/Announcements"));
const Settings = lazy(() => import("./pages/Settings"));
const Canteen = lazy(() => import("./pages/Canteen"));
const Health = lazy(() => import("./pages/Health"));
const Users = lazy(() => import("./pages/Users"));
const Exams = lazy(() => import("./pages/Exams"));
const ReportCards = lazy(() => import("./pages/ReportCards"));
const Presence = lazy(() => import("./pages/Presence"));
const ParentNotices = lazy(() => import("./pages/ParentNotices"));
const Conduct = lazy(() => import("./pages/Conduct"));
const QuestionBank = lazy(() => import("./pages/QuestionBank"));
const TeachingLoad = lazy(() => import("./pages/TeachingLoad"));
const AcademicCalendar = lazy(() => import("./pages/AcademicCalendar"));
const Mentors = lazy(() => import("./pages/Mentors"));
const PublicContent = lazy(() => import("./pages/PublicContent"));
const Extracurriculars = lazy(() => import("./pages/Extracurriculars"));

function PageFallback() {
  return (
    <div className="grid place-items-center py-24 text-sm text-slate-500">
      Memuat halaman…
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/siswa" element={<Students />} />
            <Route path="/guru" element={<Teachers />} />
            <Route path="/kelas" element={<Classes />} />
            <Route path="/jadwal" element={<Schedule />} />
            <Route path="/beban-mengajar" element={<TeachingLoad />} />
            <Route path="/guru-wali" element={<Mentors />} />
            <Route path="/bank-soal" element={<Navigate to="/e-ujian" replace />} />
            <Route path="/tata-tertib" element={<Conduct />} />
            <Route path="/kalender" element={<AcademicCalendar />} />
            <Route path="/nilai" element={<Grades />} />
            <Route path="/presensi" element={<Attendance />} />
            <Route path="/absensi" element={<Navigate to="/presensi" replace />} />
            <Route path="/perpustakaan" element={<Library />} />
            <Route path="/kantin" element={<Canteen />} />
            <Route path="/uks" element={<Health />} />
            <Route path="/e-ujian" element={<Exams />} />
            <Route path="/e-rapor" element={<ReportCards />} />
            <Route path="/e-presensi" element={<Presence />} />
            <Route path="/notifikasi-orang-tua" element={<ParentNotices />} />
            <Route path="/pengguna" element={<Users />} />
            <Route path="/pengumuman" element={<Announcements />} />
            <Route path="/pengaturan" element={<Settings />} />
            <Route path="/konten-publik" element={<PublicContent />} />
            <Route path="/ekstrakurikuler" element={<Extracurriculars />} />
            <Route path="*" element={<Dashboard />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
