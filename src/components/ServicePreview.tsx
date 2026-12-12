import { BookOpen, HeartPulse, ShoppingBasket, Ruler, CalendarHeart, Salad, FileText, TrendingUp } from "lucide-react";
import { useStore } from "../store";
import { longDate, rupiah, shortRupiah } from "../lib/format";
import { bmiStatus, bmiValue, lunchScore } from "../lib/bmi";
import type { ServiceSettings } from "../types";

const TODAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

const Box = ({ title, icon: Icon, children }: { title: string; icon: typeof BookOpen; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex items-center gap-2 mb-3 text-slate-800">
      <Icon size={16} className="text-indigo-600" />
      <h3 className="text-sm font-semibold">{title}</h3>
    </div>
    {children}
  </section>
);

export default function ServicePreview({ service }: { service: keyof ServiceSettings }) {
  const { data } = useStore();
  const settings = data.serviceSettings[service];
  const studentById = new Map(data.students.map((s) => [s.id, s]));
  const className = new Map(data.classes.map((c) => [c.id, c.name]));

  if (service === "uks") {
    const s = data.serviceSettings.uks;
    const latest = [...data.healthMeasurements].sort((a, b) => a.date.localeCompare(b.date));
    const recent = latest.slice(-4).reverse();
    const todayLunch = data.healthyLunch.filter((l) => l.date === TODAY);
    const lastPeriod = [...data.menstrualRecords].sort((a, b) => b.date.localeCompare(a.date))[0];
    const todayVisits = data.healthVisits.filter((v) => v.date === TODAY);
    return (
      <div className="rounded-2xl bg-slate-50 p-4 md:p-5 space-y-4 text-slate-700">
        <div className="rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 p-5 text-white">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/80"><HeartPulse size={14} /> Layanan UKS</div>
          <h2 className="text-2xl font-bold mt-1">{data.profile.name}</h2>
          <p className="text-sm text-white/90 mt-2 max-w-lg">{s.intro}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {s.growth && (
            <Box title="Tinggi, berat, dan IMT" icon={Ruler}>
              <div className="space-y-2">
                {recent.map((m) => {
                  const bmi = bmiValue(m.height, m.weight);
                  const student = studentById.get(m.studentId);
                  return (
                    <div key={m.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5 last:border-0">
                      <span className="truncate text-slate-600">{student?.name ?? "Siswa"}</span>
                      <span className="text-slate-500 shrink-0 ml-2">{m.height} cm · {m.weight} kg · <b className="text-slate-700">IMT {bmi} ({bmiStatus(bmi)})</b></span>
                    </div>
                  );
                })}
                {recent.length === 0 && <p className="text-xs text-slate-400">Belum ada data pengukuran.</p>}
              </div>
            </Box>
          )}
          {s.menstruation && (
            <Box title="Pencatatan menstruasi" icon={CalendarHeart}>
              <p className="text-xs text-slate-500">Data rahasia siswa perempuan. Petugas UKS mencatat tanggal, lama, siklus, dan keluhan.</p>
              <p className="text-sm text-slate-700 mt-2">{data.menstrualRecords.length} catatan tersimpan</p>
              {lastPeriod && (
                <p className="text-xs text-slate-500 mt-1">
                  Terakhir: {studentById.get(lastPeriod.studentId)?.name} · {longDate(lastPeriod.date)} · {lastPeriod.duration} hari · {lastPeriod.cycle}
                </p>
              )}
            </Box>
          )}
          {s.healthyLunch && (
            <Box title="Bekal sehat" icon={Salad}>
              <p className="text-xs text-slate-500">Bekal diperiksa petugas UKS setiap pagi.</p>
              <p className="text-2xl font-semibold text-slate-800 mt-1">{todayLunch.length}</p>
              <p className="text-xs text-slate-500">bekal diperiksa hari ini</p>
              <div className="mt-2 space-y-1">
                {todayLunch.slice(0, 3).map((l) => (
                  <p key={l.id} className="text-[11px] text-slate-600">
                    {studentById.get(l.studentId)?.name} · {l.menu} · skor {lunchScore(l)}
                  </p>
                ))}
              </div>
            </Box>
          )}
          {s.visits && (
            <Box title="Kunjungan hari ini" icon={HeartPulse}>
              <p className="text-2xl font-semibold text-slate-800">{todayVisits.length}</p>
              <p className="text-xs text-slate-500">siswa berkunjung</p>
              <div className="mt-2 space-y-1">
                {todayVisits.slice(0, 3).map((v) => (
                  <p key={v.id} className="text-[11px] text-slate-600">
                    {studentById.get(v.studentId)?.name} · {v.complaint} · {v.status}
                  </p>
                ))}
              </div>
            </Box>
          )}
        </div>
        <p className="text-[11px] text-slate-400">Halaman ini diatur administrator sekolah. Aktifkan atau matikan bagian di Konten Publik.</p>
      </div>
    );
  }

  if (service === "canteen") {
    const s = data.serviceSettings.canteen;
    const best = [...data.canteen].sort((a, b) => b.sold - a.sold).slice(0, 5);
    return (
      <div className="rounded-2xl bg-slate-50 p-4 md:p-5 space-y-4 text-slate-700">
        <div className="rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 p-5 text-white">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/80"><ShoppingBasket size={14} /> Kantin Sekolah</div>
          <h2 className="text-2xl font-bold mt-1">{data.profile.name}</h2>
          <p className="text-sm text-white/90 mt-2 max-w-lg">{s.intro}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {s.menu && (
            <Box title="Menu hari ini" icon={ShoppingBasket}>
              <div className="space-y-1.5">
                {data.canteen.slice(0, 6).map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5 last:border-0">
                    <span className="text-slate-600">{item.name}</span>
                    <span className="text-slate-800 font-medium">{rupiah(item.price)}</span>
                  </div>
                ))}
              </div>
            </Box>
          )}
          {s.bestSellers && (
            <Box title="Paling banyak dibeli" icon={TrendingUp}>
              <div className="space-y-1.5">
                {best.map((item, i) => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{i + 1}. {item.name}</span>
                    <span className="text-slate-500">{item.sold} porsi</span>
                  </div>
                ))}
              </div>
            </Box>
          )}
          {s.nutrition && (
            <Box title="Kantin sehat" icon={Salad}>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pilih makanan bergizi: karbohidrat, protein, sayur, dan buah. Kurangi minuman manis. Omzet tercatat {shortRupiah(data.canteenSales.reduce((a, b) => a + b.total, 0))}.
              </p>
            </Box>
          )}
        </div>
        <p className="text-[11px] text-slate-400">Halaman ini diatur administrator sekolah.</p>
      </div>
    );
  }

  const s = data.serviceSettings.library;
  const digital = data.books.filter((b) => b.pdfData);
  const activeLoans = data.bookLoans.filter((l) => !l.returnedAt).length;
  return (
    <div className="rounded-2xl bg-slate-50 p-4 md:p-5 space-y-4 text-slate-700">
      <div className="rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 p-5 text-white">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/80"><BookOpen size={14} /> Perpustakaan</div>
        <h2 className="text-2xl font-bold mt-1">{data.profile.name}</h2>
        <p className="text-sm text-white/90 mt-2 max-w-lg">{s.intro}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {s.catalog && (
          <Box title="Katalog buku" icon={BookOpen}>
            <p className="text-2xl font-semibold text-slate-800">{data.books.length}</p>
            <p className="text-xs text-slate-500">judul koleksi</p>
            <div className="mt-2 space-y-1">
              {data.books.slice(0, 4).map((b) => (
                <p key={b.id} className="text-[11px] text-slate-600 truncate">{b.title} — {b.author}</p>
              ))}
            </div>
          </Box>
        )}
        {s.loans && (
          <Box title="Peminjaman fisik" icon={FileText}>
            <p className="text-2xl font-semibold text-slate-800">{activeLoans}</p>
            <p className="text-xs text-slate-500">buku sedang dipinjam</p>
            <p className="text-[11px] text-slate-500 mt-2">Pinjam dan kembali dicatat petugas perpustakaan.</p>
          </Box>
        )}
        {s.digital && (
          <Box title="Buku digital (PDF)" icon={FileText}>
            <div className="space-y-1">
              {digital.slice(0, 4).map((b) => (
                <p key={b.id} className="text-[11px] text-slate-600 truncate">{b.title} · {b.pdfName}</p>
              ))}
              {digital.length === 0 && <p className="text-xs text-slate-400">Belum ada PDF diunggah.</p>}
            </div>
          </Box>
        )}
      </div>
      <p className="text-[11px] text-slate-400">Halaman ini diatur administrator sekolah.</p>
    </div>
  );
}
