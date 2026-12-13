import {
  HeartPulse, ShoppingBasket, BookOpen, ArrowUpRight, MapPin, Phone, Mail, FileText, ShieldCheck,
} from "lucide-react";
import { longDate } from "../lib/format";
import { DEFAULT_PUBLIC_SITE } from "../types";
import { usePublicSite } from "./shared";

const services = [
  {
    href: "/publik-uks.html",
    icon: HeartPulse,
    title: "UKS",
    desc: "Kesehatan siswa, edukasi, jadwal piket, dan ruang curhat.",
  },
  {
    href: "/publik-kantin.html",
    icon: ShoppingBasket,
    title: "Kantin",
    desc: "Menu hari ini, pilihan favorit, dan kantin sehat.",
  },
  {
    href: "/publik-perpustakaan.html",
    icon: BookOpen,
    title: "Perpustakaan",
    desc: "Katalog buku, peminjaman, dan buku digital PDF.",
  },
  {
    href: "/portal-e-ujian.html",
    icon: FileText,
    title: "E-Ujian",
    desc: "Siswa mengerjakan ujian, guru menginput soal dan nilai.",
  },
];

export default function Home() {
  const { data } = usePublicSite();
  const profile = data.profile;
  const site = { ...DEFAULT_PUBLIC_SITE, ...(data.publicSite ?? {}) };

  return (
    <div className="ref-site">
      <header className="border-b ref-line">
        <div className="ref-wrap flex min-h-[93px] flex-col gap-3 py-4 lg:flex-row lg:items-center">
          <a href="/publik.html" className="flex shrink-0 items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full border ref-line bg-[#FFFFFF] text-lg font-bold ref-accent">
              S2
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">SMPN 0 Blitar</span>
              <span className="ref-muted block text-[11px]">Kota Blitar, Jawa Timur</span>
            </span>
          </a>
          <nav className="flex flex-wrap items-center gap-1 lg:ml-4">
            {[
              ["#profil", "Profil"],
              ["#layanan", "Layanan"],
              ["#pengumuman", "Pengumuman"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="ref-muted rounded-md px-2.5 py-1.5 text-[13px] hover:text-[#5B60D6]">
                {label}
              </a>
            ))}
            <a href="/portal-e-ujian.html" className="ref-muted rounded-md px-2.5 py-1.5 text-[13px] hover:text-[#5B60D6]">
              E-Ujian
            </a>
          </nav>
          <div className="flex items-center gap-2 lg:ml-auto">
            <a href="/admin.html" className="ref-btn ref-btn-soft text-xs">Masuk Pengelola</a>
          </div>
        </div>
      </header>

      <main className="ref-wrap">
        <section className="grid items-center gap-8 py-9 md:py-12 lg:grid-cols-2">
          <div>
            <p className="ref-accent text-[11px] font-semibold uppercase tracking-[0.24em]">
              Tahun Pelajaran {profile.academicYear}
            </p>
            <h1 className="mt-3 text-4xl md:text-6xl">{site.heroTitle}</h1>
            <p className="ref-muted mt-5 max-w-xl text-sm leading-relaxed">
              {site.heroMotto && <strong className="ref-accent mr-1">{site.heroMotto}</strong>}
              {site.heroText}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <a href="#profil" className="ref-btn ref-btn-primary">Profil Sekolah</a>
              <a href="#pengumuman" className="ref-btn">Lihat Pengumuman</a>
            </div>
          </div>

          <figure className="ref-card relative overflow-hidden">
            <div className="relative grid h-[240px] place-items-center bg-[radial-gradient(circle_at_30%_20%,#EFF1F7,#F7F8FC_70%)] md:h-[320px]">
              <div className="text-center">
                <span className="mx-auto grid h-20 w-20 place-items-center rounded-full border ref-line bg-[#FFFFFF] text-3xl font-bold ref-accent">
                  S2
                </span>
                <p className="mt-4 text-lg font-semibold">SMPN 0 Blitar</p>
                <p className="ref-muted text-xs">Akreditasi {profile.accreditation}</p>
              </div>
            </div>
            {site.showStats && (
              <figcaption className="ref-muted flex items-center justify-between gap-3 border-t ref-line px-4 py-2.5 text-[12px]">
                <span>{site.studentsCount ?? data.students.length} siswa · {site.teachersCount ?? data.teachers.length} guru</span>
                <span>{site.classesCount ?? data.classes.length} kelas</span>
              </figcaption>
            )}
          </figure>
        </section>

        {site.showServices && (
        <section id="layanan" className="border-t ref-line py-7">
          <h2 className="text-2xl">Jelajahi layanan sekolah</h2>
          <p className="ref-muted mt-1 text-sm">Setiap layanan punya halaman sendiri dan bisa dibuka tanpa login.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((item) => (
              <a key={item.href} href={item.href} className="ref-card group flex flex-col p-4 transition hover:border-[#5B60D6]">
                <item.icon size={20} className="ref-accent" />
                <p className="mt-3 text-base font-semibold">{item.title}</p>
                <p className="ref-muted mt-1 flex-1 text-xs leading-relaxed">{item.desc}</p>
                <span className="ref-accent mt-3 inline-flex items-center gap-1 text-[11px] font-semibold">
                  Buka <ArrowUpRight size={12} />
                </span>
              </a>
            ))}
          </div>
        </section>
        )}

        <section id="profil" className="grid gap-4 border-t ref-line py-7 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <h2 className="text-2xl">{site.aboutTitle}</h2>
            <p className="ref-muted mt-2 max-w-2xl text-sm leading-relaxed">{site.aboutText}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {[
                ["Akreditasi", profile.accreditation],
                ["Kepala Sekolah", profile.headmaster],
                ["Semester", profile.semester],
              ].map(([label, value]) => (
                <div key={label} className="ref-card px-3.5 py-3">
                  <p className="ref-muted text-[10px] uppercase tracking-[0.14em]">{label}</p>
                  <p className="mt-1 text-sm font-semibold">{value}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="ref-card space-y-2.5 p-4 text-xs">
            <p className="inline-flex items-start gap-2"><MapPin size={14} className="ref-accent mt-0.5 shrink-0" /> {profile.address}</p>
            <p className="inline-flex items-center gap-2"><Phone size={14} className="ref-accent" /> {profile.phone}</p>
            <p className="inline-flex items-center gap-2"><Mail size={14} className="ref-accent" /> {profile.email}</p>
          </div>
        </section>

        {site.showAnnouncements && (
        <section id="pengumuman" className="border-t ref-line py-7">
          <h2 className="text-2xl">{site.announcementTitle}</h2>
          <div className="mt-4 divide-y divide-[#E2E5EE]">
            {data.announcements.slice(0, 5).map((a) => (
              <article key={a.id} className="py-3">
                <p className="ref-muted text-[11px]">{longDate(a.date)} · {a.category}</p>
                <h3 className="mt-1 text-base font-semibold">{a.title}</h3>
                <p className="ref-muted mt-1 max-w-3xl text-xs leading-relaxed">{a.body}</p>
              </article>
            ))}
            {data.announcements.length === 0 && (
              <p className="ref-muted py-3 text-xs">Belum ada pengumuman. Tambahkan dari menu Pengumuman di aplikasi pengelola.</p>
            )}
          </div>
        </section>
        )}
      </main>

      <footer className="border-t ref-line">
        <div className="ref-wrap flex flex-col gap-2 py-5 text-[12px] ref-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 {profile.name}</p>
          <p className="inline-flex items-center gap-1.5"><ShieldCheck size={13} /> {site.footerNote}</p>
        </div>
      </footer>
    </div>
  );
}
