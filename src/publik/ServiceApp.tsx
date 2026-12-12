import { useMemo, useState } from "react";
import {
  HeartPulse, ShoppingBasket, BookOpen, Send, Reply, FileText,
  Download, Clock, Sparkles, X, CheckCircle2, ShieldCheck,
} from "lucide-react";
import type { Book } from "../types";
import { bmiStatus, bmiValue } from "../lib/bmi";
import { longDate, rupiah } from "../lib/format";
import { BackLink, Empty, Section, SiteHero, SiteShell, todayISO, usePublicSite, type ServiceKey } from "./shared";

const config: Record<
  ServiceKey,
  {
    title: string;
    subtitle: string;
    eyebrow: string;
    headline: string;
    icon: typeof HeartPulse;
    tabs: { key: string; label: string }[];
  }
> = {
  uks: {
    title: "UKS",
    subtitle: "Unit Kesehatan Sekolah",
    eyebrow: "Unit Kesehatan Sekolah",
    headline: "Sehat, aman, dan didengar",
    icon: HeartPulse,
    tabs: [
      { key: "beranda", label: "Beranda" },
      { key: "kesehatan", label: "Kesehatan" },
      { key: "edukasi", label: "Edukasi" },
      { key: "piket", label: "Jadwal Piket" },
    ],
  },
  kantin: {
    title: "Kantin",
    subtitle: "Kantin Sehat Sekolah",
    eyebrow: "Kantin Sekolah",
    headline: "Makan bergizi setiap hari",
    icon: ShoppingBasket,
    tabs: [
      { key: "beranda", label: "Beranda" },
      { key: "menu", label: "Menu" },
      { key: "sehat", label: "Kantin Sehat" },
    ],
  },
  perpustakaan: {
    title: "Perpustakaan",
    subtitle: "Perpustakaan Sekolah",
    eyebrow: "Perpustakaan",
    headline: "Baca di mana saja",
    icon: BookOpen,
    tabs: [
      { key: "beranda", label: "Beranda" },
      { key: "katalog", label: "Katalog" },
      { key: "digital", label: "Buku Digital" },
      { key: "pinjam", label: "Peminjaman" },
    ],
  },
};

export default function ServiceApp({ service }: { service: ServiceKey }) {
  const site = usePublicSite();
  const { data, update, user, student, classById, teacherById, studentById } = site;
  const meta = config[service];
  const uks = data.serviceSettings.uks;
  const canteen = data.serviceSettings.canteen;
  const library = data.serviceSettings.library;
  const intro = service === "uks" ? uks.intro : service === "kantin" ? canteen.intro : library.intro;

  const [page, setPage] = useState("beranda");
  const [reader, setReader] = useState<Book | null>(null);
  const [topic, setTopic] = useState("Belajar");
  const [message, setMessage] = useState("");
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const nav = [...meta.tabs];
  if (student) nav.push({ key: "kartu", label: "Kartu Saya" });
  if (user) nav.push({ key: "curhat", label: "Curhat" });

  const go = (key: string) => {
    setPage(key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isStaff = user && user.role !== "Murid";
  const canSeeAllCurhat = user?.role === "Admin" || user?.role === "Kepala Sekolah" || user?.role === "Petugas UKS";
  const canReply = Boolean(isStaff);

  const myMeasurements = student
    ? data.healthMeasurements.filter((m) => m.studentId === student.id).sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const latest = myMeasurements[0];
  const myLunch = student ? data.healthyLunch.filter((l) => l.studentId === student.id).slice(0, 3) : [];
  const myLoans = student ? data.bookLoans.filter((l) => l.studentId === student.id) : [];
  const todayVisits = data.healthVisits.filter((v) => v.date === todayISO());
  const digital = data.books.filter((b) => b.pdfData);
  const bestSellers = [...data.canteen].sort((a, b) => b.sold - a.sold).slice(0, 6);
  const lowStock = data.canteen.filter((c) => c.stock <= 5);

  const curhatList = useMemo(() => {
    if (!user) return [];
    if (user.role === "Murid" && student) return data.counseling.filter((c) => c.studentId === student.id);
    if (canSeeAllCurhat) return data.counseling;
    const teacher = data.teachers.find((t) => t.name === user.name);
    if (teacher) {
      const ids = new Set(data.students.filter((s) => s.mentorId === teacher.id).map((s) => s.id));
      return data.counseling.filter((c) => ids.has(c.studentId));
    }
    return [];
  }, [data.counseling, data.students, data.teachers, user, student, canSeeAllCurhat]);

  const sendCurhat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !message.trim()) return;
    update({
      ...data,
      counseling: [
        {
          id: `cm${Date.now()}`,
          studentId: student.id,
          date: todayISO(),
          topic,
          message: message.trim(),
          reply: "",
          repliedBy: "",
          status: "Baru",
        },
        ...data.counseling,
      ],
    });
    setMessage("");
    setSent(true);
  };

  const sendReply = (id: string) => {
    const text = (replyDraft[id] ?? "").trim();
    if (!text) return;
    update({
      ...data,
      counseling: data.counseling.map((c) =>
        c.id === id ? { ...c, reply: text, repliedBy: user?.name ?? "Petugas", status: "Dibalas" } : c,
      ),
    });
    setReplyDraft({ ...replyDraft, [id]: "" });
  };

  return (
    <SiteShell
      title={meta.title}
      subtitle={meta.subtitle}
      nav={nav}
      active={page}
      onNavigate={go}
      site={site}
    >
      <BackLink />

      {page === "beranda" && (
        <div className="space-y-4">
          <SiteHero
            eyebrow={meta.eyebrow}
            title={meta.headline}
            intro={intro}
          />

          <Section title="Struktur pengurus" desc="Pengurus layanan ini.">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data.serviceOfficers
                .filter((o) => o.service === service)
                .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
                .map((o) => (
                  <div key={o.id} className="flex items-center gap-2.5 rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                    {o.photo ? (
                      <img src={o.photo} alt={o.name} className="h-9 w-9 rounded-full object-cover border ref-line" />
                    ) : (
                      <div className="h-9 w-9 rounded-full grid place-items-center bg-[#EFF1F7] text-[#5B60D6] text-xs font-semibold">{o.name.slice(0, 1).toUpperCase()}</div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">{o.name}</p>
                      <p className="ref-muted text-[10px]">{o.title}</p>
                    </div>
                  </div>
                ))}
              {data.serviceOfficers.filter((o) => o.service === service).length === 0 && <Empty>Belum ada pengurus.</Empty>}
            </div>
          </Section>

          {service === "uks" && (
            <>
              {student && uks.growth && (
                <Section title="Kesehatan saya" desc="Tinggi, berat, dan IMT milikmu.">
                  {latest ? (
                    <div className="grid gap-2 sm:grid-cols-4">
                      {[
                        ["Tinggi", `${latest.height} cm`],
                        ["Berat", `${latest.weight} kg`],
                        ["IMT", String(bmiValue(latest.height, latest.weight))],
                        ["Status", bmiStatus(bmiValue(latest.height, latest.weight))],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                          <p className="ref-muted text-[10px] uppercase tracking-wide">{label}</p>
                          <p className="mt-0.5 text-sm font-semibold">{value}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty>Belum ada pengukuran. Silakan datang ke UKS.</Empty>
                  )}
                </Section>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {uks.visits && (
                  <Section title="Kunjungan hari ini" desc={`${todayVisits.length} siswa berkunjung.`}>
                    {user?.role === "Petugas UKS" || user?.role === "Admin" ? (
                      todayVisits.length ? (
                        <div className="space-y-1.5">
                          {todayVisits.slice(0, 8).map((v) => (
                            <div key={v.id} className="flex items-center justify-between gap-2 border-b ref-line pb-1.5 text-xs last:border-0">
                              <span className="truncate">{studentById.get(v.studentId)?.name ?? "Siswa"}</span>
                              <span className="ref-muted shrink-0">{v.complaint} · {v.status}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <Empty>Belum ada kunjungan hari ini.</Empty>
                      )
                    ) : (
                      <Empty>Data rinci kunjungan hanya untuk petugas UKS.</Empty>
                    )}
                  </Section>
                )}

                {uks.healthyLunch && (
                  <Section title="Bekal sehat" desc="Ringkasan bekal sehat siswa.">
                    {student && myLunch.length ? (
                      <div className="space-y-1.5">
                        {myLunch.map((l) => (
                          <p key={l.id} className="text-xs">{longDate(l.date)} · {l.menu}</p>
                        ))}
                      </div>
                    ) : (
                      <Empty>Isi bekal: karbohidrat, protein, sayur, dan buah.</Empty>
                    )}
                  </Section>
                )}
              </div>
            </>
          )}

          {service === "kantin" && canteen.menu && (
            <Section title="Menu hari ini" desc={`${data.canteen.length} pilihan makanan dan minuman.`}>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.canteen.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{item.name}</p>
                      <p className="ref-muted text-[10px]">{item.category} · stok {item.stock}</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold ref-accent">{rupiah(item.price)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {service === "perpustakaan" && library.catalog && (
            <Section title="Katalog buku" desc={`${data.books.length} judul koleksi.`}>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.books.map((b) => (
                  <div key={b.id} className="rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold">{b.title}</p>
                    <p className="ref-muted text-[10px]">{b.author} · {b.category}</p>
                    <p className="ref-muted mt-1 text-[10px]">Tersedia {Math.max(0, b.stock - b.borrowed)} dari {b.stock}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      )}

      {page === "kesehatan" && service === "uks" && (
        <div className="space-y-4">
          <Section title="Catatan kesehatan" desc="Data pribadi hanya tampil untuk pemilik akun dan petugas UKS.">
            {student ? (
              myMeasurements.length ? (
                <div className="divide-y divide-[#E2E5EE]">
                  {myMeasurements.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                      <span>{longDate(m.date)}</span>
                      <span className="ref-muted">{m.height} cm · {m.weight} kg · IMT {bmiValue(m.height, m.weight)} ({bmiStatus(bmiValue(m.height, m.weight))})</span>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty>Belum ada catatan. Kunjungi UKS untuk pengukuran.</Empty>
              )
            ) : (
              <Empty>Masuk dengan akun siswa untuk melihat catatan kesehatanmu.</Empty>
            )}
          </Section>

          {uks.schedule && (
            <Section title="Jadwal piket UKS">
              <div className="grid gap-2 sm:grid-cols-2">
                {data.uksDuties.map((d) => (
                  <div key={d.id} className="flex items-center gap-2.5 rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5 text-xs">
                    <Clock size={14} className="ref-accent shrink-0" />
                    <span className="font-semibold">{d.day}</span>
                    <span className="ref-muted">{d.start}–{d.end}</span>
                    <span className="ml-auto truncate">{d.officer}</span>
                  </div>
                ))}
              </div>
              {data.uksDuties.length === 0 && <Empty>Belum ada jadwal piket.</Empty>}
            </Section>
          )}

          {uks.menstruation && (
            <Section title="Catatan menstruasi" desc="Data pribadi siswa perempuan.">
              <p className="ref-muted text-xs leading-relaxed">
                Pencatatan dilakukan petugas UKS perempuan. Siswa dapat berkonsultasi langsung atau lewat ruang curhat.
              </p>
            </Section>
          )}
        </div>
      )}

      {page === "edukasi" && service === "uks" && uks.education && (
        <Section title="Edukasi kesehatan" desc="Bacaan singkat untuk siswa dan orang tua.">
          <div className="grid gap-2 md:grid-cols-2">
            {data.healthArticles.map((a) => (
              <article key={a.id} className="rounded-xl border ref-line bg-[#F7F8FC] p-3.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border ref-line px-2 py-0.5 text-[10px] ref-accent">{a.category}</span>
                  <span className="ref-muted text-[10px]">{longDate(a.date)}</span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold">{a.title}</h3>
                <p className="ref-muted mt-1 text-[11px] leading-relaxed">{a.body}</p>
              </article>
            ))}
            {data.healthArticles.length === 0 && <Empty>Belum ada artikel.</Empty>}
          </div>
        </Section>
      )}

      {page === "piket" && service === "uks" && (
        <Section title="Jadwal piket UKS" desc="Petugas jaga setiap hari.">
          <div className="divide-y divide-[#E2E5EE]">
            {data.uksDuties.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <span className="font-semibold">{d.day} · {d.start}–{d.end}</span>
                <span className="ref-muted">{d.officer}{d.note ? ` · ${d.note}` : ""}</span>
              </div>
            ))}
          </div>
          {data.uksDuties.length === 0 && <Empty>Belum ada jadwal piket.</Empty>}
        </Section>
      )}

      {page === "menu" && service === "kantin" && (
        <Section title="Daftar menu" desc={`${data.canteen.length} pilihan makanan dan minuman.`}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.canteen.map((item) => (
              <div key={item.id} className="rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold">{item.name}</p>
                  <span className="shrink-0 text-xs font-semibold ref-accent">{rupiah(item.price)}</span>
                </div>
                <p className="ref-muted mt-0.5 text-[10px]">{item.category} · stok {item.stock}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {page === "sehat" && service === "kantin" && (
        <div className="grid gap-4 md:grid-cols-2">
          {canteen.bestSellers && (
            <Section title="Menu favorit">
              <div className="space-y-1.5">
                {bestSellers.map((item, i) => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <span>{i + 1}. {item.name}</span>
                    <span className="ref-muted">{item.sold} porsi</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
          {canteen.nutrition && (
            <Section title="Kantin sehat">
              <p className="ref-muted text-xs leading-relaxed">
                Pilih makanan bergizi: karbohidrat, protein, sayur, dan buah. Kurangi minuman manis. Bawa botol air sendiri.
              </p>
              {user?.role === "Petugas Kantin" && (
                <div className="mt-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3">
                  <p className="text-[11px] font-semibold text-[#9A3412]">Stok menipis ({lowStock.length})</p>
                  <p className="mt-1 text-[11px] text-[#9A3412]/80">
                    {lowStock.length ? lowStock.map((c) => `${c.name} (${c.stock})`).join(", ") : "Semua stok aman."}
                  </p>
                </div>
              )}
            </Section>
          )}
        </div>
      )}

      {page === "katalog" && service === "perpustakaan" && (
        <Section title="Katalog buku" desc={`${data.books.length} judul koleksi.`}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.books.map((b) => (
              <div key={b.id} className="rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                <p className="truncate text-xs font-semibold">{b.title}</p>
                <p className="ref-muted text-[10px]">{b.author} · {b.category}</p>
                <p className="ref-muted mt-1 text-[10px]">Tersedia {Math.max(0, b.stock - b.borrowed)} dari {b.stock}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {page === "digital" && service === "perpustakaan" && library.digital && (
        <Section title="Buku digital" desc="Baca PDF langsung di browser.">
          {digital.length === 0 ? (
            <Empty>Belum ada buku PDF. Petugas perpustakaan dapat mengunggahnya.</Empty>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {digital.map((b) => (
                <div key={b.id} className="flex items-center gap-2 rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2.5">
                  <FileText size={16} className="ref-accent shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{b.title}</p>
                    <p className="ref-muted truncate text-[10px]">{b.pdfName}</p>
                  </div>
                  <button onClick={() => setReader(b)} className="ref-btn ref-btn-primary px-2.5 py-1.5 text-[10px]">Baca</button>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {page === "pinjam" && service === "perpustakaan" && library.loans && (
        <Section title="Peminjaman" desc={`${data.bookLoans.filter((l) => !l.returnedAt).length} buku sedang dipinjam.`}>
          {student ? (
            myLoans.length ? (
              <div className="divide-y divide-[#E2E5EE]">
                {myLoans.slice(0, 8).map((l) => {
                  const book = data.books.find((b) => b.id === l.bookId);
                  return (
                    <div key={l.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <span className="truncate">{book?.title ?? "Buku"}</span>
                      <span className={l.returnedAt ? "ref-accent" : "ref-muted"}>
                        {l.returnedAt ? "Dikembalikan" : `Jatuh tempo ${longDate(l.dueAt)}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty>Kamu belum meminjam buku.</Empty>
            )
          ) : (
            <Empty>Peminjaman dan pengembalian dicatat petugas perpustakaan.</Empty>
          )}
        </Section>
      )}

      {page === "kartu" && student && (
        <div className="mx-auto max-w-xl space-y-4">
          <div className="ref-card overflow-hidden">
            <div className="ref-line border-b p-5">
              <p className="ref-accent text-[10px] uppercase tracking-[0.22em]">Kartu Siswa</p>
              <p className="mt-1 text-lg font-bold">{data.profile.name}</p>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-start gap-4">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border ref-line bg-[#F7F8FC] text-xl font-bold ref-accent">
                  {student.name.split(" ").slice(0, 2).map((w) => w[0]).join("")}
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold">{student.name}</p>
                  <p className="ref-muted text-xs">Kelas {classById.get(student.classId)} · NIS {student.nis}</p>
                  <p className="ref-muted text-xs">NISN {student.nisn ?? "—"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2">
                  <p className="ref-muted text-[10px]">Guru Wali</p>
                  <p className="font-semibold">{teacherById.get(student.mentorId ?? "") ?? "—"}</p>
                </div>
                <div className="rounded-xl border ref-line bg-[#F7F8FC] px-3 py-2">
                  <p className="ref-muted text-[10px]">Tahun Ajaran</p>
                  <p className="font-semibold">{data.profile.academicYear}</p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-dashed ref-line px-3 py-2">
                <span className="font-mono text-[11px] tracking-[0.2em] ref-muted">{student.nisn ?? student.nis}</span>
                <span className="ref-muted text-[10px]">Kartu digital</span>
              </div>
              <button onClick={() => window.print()} className="ref-btn ref-btn-primary w-full">
                <Download size={14} /> Cetak kartu
              </button>
            </div>
          </div>
        </div>
      )}

      {page === "kartu" && !student && (
        <Section title="Kartu siswa">
          <Empty>Kartu siswa hanya untuk akun siswa. Masuk dengan NISN dan kata sandi dari sekolah.</Empty>
        </Section>
      )}

      {page === "curhat" && user && (
        <div className="mx-auto max-w-3xl space-y-4">
          <SiteHero
            eyebrow="Ruang Curhat"
            title="Cerita aman, didengar dengan baik"
            intro={
              student
                ? "Tulis ceritamu. Guru wali dan petugas UKS akan membaca dan membalas."
                : "Curhat siswa binaanmu tampil di sini."
            }
          />

          {student && (
            <Section title="Tulis curhat" desc="Pesan hanya dibaca guru wali dan petugas UKS.">
              <form onSubmit={sendCurhat} className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {["Belajar", "Pertemanan", "Kesehatan", "Keluarga", "Lainnya"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className={`rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                        topic === t ? "border-[#5B60D6] bg-[#EFF1F7] ref-accent" : "ref-line ref-muted"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <textarea
                  className="ref-input min-h-[110px]"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tulis ceritamu di sini…"
                />
                {sent && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] ref-accent">
                    <CheckCircle2 size={13} /> Curhat terkirim. Tunggu balasan guru wali.
                  </p>
                )}
                <button type="submit" className="ref-btn ref-btn-primary">
                  <Send size={14} /> Kirim curhat
                </button>
              </form>
            </Section>
          )}

          <Section
            title={student ? "Curhat saya" : "Curhat siswa binaan"}
            desc={`${curhatList.length} pesan.`}
          >
            <div className="space-y-2.5">
              {curhatList.map((c) => {
                const owner = studentById.get(c.studentId);
                return (
                  <article key={c.id} className="rounded-xl border ref-line bg-[#F7F8FC] p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border ref-line px-2 py-0.5 text-[10px] ref-accent">{c.topic}</span>
                      {!student && (
                        <span className="text-[11px] font-semibold">
                          {owner?.name ?? "Siswa"} · {classById.get(owner?.classId ?? "")}
                        </span>
                      )}
                      <span className="ref-muted text-[10px]">{longDate(c.date)}</span>
                      <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] ${c.status === "Dibalas" ? "bg-[#EFF1F7] ref-accent" : "bg-[#FFF7ED] text-[#9A3412]"}`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed">{c.message}</p>
                    {c.reply && (
                      <div className="mt-2 rounded-lg border border-[#E2E5EE] bg-[#EFF1F7] px-3 py-2">
                        <p className="inline-flex items-center gap-1 text-[10px] font-semibold ref-accent">
                          <Reply size={10} /> {c.repliedBy || "Petugas"}
                        </p>
                        <p className="mt-0.5 text-xs text-[#E0E7FF]">{c.reply}</p>
                      </div>
                    )}
                    {canReply && !c.reply && (
                      <div className="mt-2 flex gap-2">
                        <input
                          className="ref-input flex-1 py-1.5 text-xs"
                          placeholder="Tulis balasan…"
                          value={replyDraft[c.id] ?? ""}
                          onChange={(e) => setReplyDraft({ ...replyDraft, [c.id]: e.target.value })}
                        />
                        <button onClick={() => sendReply(c.id)} className="ref-btn ref-btn-primary px-3 py-1.5 text-[11px]">Balas</button>
                      </div>
                    )}
                  </article>
                );
              })}
              {curhatList.length === 0 && <Empty>Belum ada curhat.</Empty>}
            </div>
          </Section>
        </div>
      )}

      {reader && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div className="absolute inset-0 bg-black/70" onClick={() => setReader(null)} />
          <div className="relative flex h-[85vh] w-full max-w-4xl flex-col rounded-2xl border ref-line bg-[#FFFFFF]">
            <div className="flex items-center gap-3 border-b ref-line px-4 py-3">
              <FileText size={16} className="ref-accent" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{reader.title}</p>
                <p className="ref-muted truncate text-[10px]">{reader.pdfName}</p>
              </div>
              <button onClick={() => setReader(null)} className="rounded-md p-1.5 ref-muted hover:text-white" aria-label="Tutup">
                <X size={16} />
              </button>
            </div>
            <iframe title={reader.title} src={reader.pdfData} className="h-full w-full rounded-b-2xl bg-white" />
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t ref-line pt-4 text-[11px] ref-muted">
        <span className="inline-flex items-center gap-1.5"><Sparkles size={12} /> {meta.title} · {data.profile.academicYear}</span>
        <span className="inline-flex items-center gap-1.5"><ShieldCheck size={12} /> Situs layanan sekolah</span>
      </div>
    </SiteShell>
  );
}
