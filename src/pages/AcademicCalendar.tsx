import { useMemo, useState } from "react";
import {
  CalendarDays, ChevronLeft, ChevronRight, Plus, Clock, MapPin, Trash2, Trophy, Flag, PartyPopper,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, Field, EmptyState } from "../components/ui";
import { longDate } from "../lib/format";
import { todayJakarta, useToday } from "../lib/useToday";
import type { CalendarEvent } from "../types";

const categories: CalendarEvent["category"][] = ["Akademik", "Ujian", "Libur", "Kegiatan", "Rapat"];

const categoryTone: Record<CalendarEvent["category"], "blue" | "red" | "amber" | "green" | "violet"> = {
  Akademik: "blue",
  Ujian: "red",
  Libur: "amber",
  Kegiatan: "green",
  Rapat: "violet",
};

const categoryDot: Record<CalendarEvent["category"], string> = {
  Akademik: "#0EA5E9",
  Ujian: "#F43F5E",
  Libur: "#F59E0B",
  Kegiatan: "#10B981",
  Rapat: "#8B5CF6",
};

const blank = (): CalendarEvent => ({
  id: "",
  title: "",
  start: todayJakarta(),
  end: todayJakarta(),
  category: "Kegiatan",
  description: "",
  location: "",
});

const shiftMonth = (month: string, delta: number) => {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(year, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const dateRange = (start: string, end: string) => {
  if (!start) return "";
  if (!end || end === start) return longDate(start);
  return `${longDate(start)} – ${longDate(end)}`;
};

const daysBetween = (from: string, to: string) =>
  Math.round((new Date(to + "T00:00:00").getTime() - new Date(from + "T00:00:00").getTime()) / 86400000);

export default function AcademicCalendar() {
  const { data, save, remove, notify } = useStore();
  const TODAY = useToday();
  const [month, setMonth] = useState(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 7));
  const [selected, setSelected] = useState(TODAY);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<CalendarEvent>(blank());

  const [year, monthNo] = month.split("-").map(Number);
  const firstDay = new Date(year, monthNo - 1, 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const totalDays = new Date(year, monthNo, 0).getDate();

  const eventsOn = (date: string) =>
    data.calendarEvents.filter((e) => date >= e.start && date <= e.end);

  const monthEvents = useMemo(
    () => data.calendarEvents.filter((e) => e.start.slice(0, 7) === month || e.end.slice(0, 7) === month),
    [data.calendarEvents, month],
  );

  const nextExam = useMemo(
    () =>
      [...data.calendarEvents]
        .filter((e) => e.category === "Ujian" && e.end >= TODAY)
        .sort((a, b) => a.start.localeCompare(b.start))[0],
    [data.calendarEvents, TODAY],
  );
  const examDays = nextExam ? daysBetween(TODAY, nextExam.start) : 0;

  const selectedEvents = useMemo(
    () => eventsOn(selected).sort((a, b) => a.start.localeCompare(b.start)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.calendarEvents, selected],
  );

  const upcoming = useMemo(
    () =>
      [...data.calendarEvents]
        .filter((e) => e.end >= selected)
        .sort((a, b) => a.start.localeCompare(b.start))
        .slice(0, 8),
    [data.calendarEvents, selected],
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return notify("Nama agenda wajib diisi.", "error");
    if (!draft.start) return notify("Tanggal mulai wajib diisi.", "error");
    const start = draft.start;
    const end = draft.end && draft.end >= start ? draft.end : start;
    save("calendarEvents", { ...draft, id: draft.id || uid("ce"), title: draft.title.trim(), start, end });
    notify("Agenda kalender disimpan.");
    setAdding(false);
  };

  const monthLabel = firstDay.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div>
      <PageHeader
        eyebrow="Informasi"
        title="Kalender Akademik"
        description={`Agenda sekolah Tahun Pelajaran ${data.profile.academicYear}. Lihat ujian terdekat, libur, rapat, dan kegiatan siswa.`}
        action={<Button onClick={() => { setDraft({ ...blank(), start: selected, end: selected }); setAdding(true); }}><Plus size={16} /> Tambah Agenda</Button>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Agenda Bulan Ini", v: String(monthEvents.length), i: CalendarDays, tone: "text-slate-50" },
          { l: "Ujian Terdekat", v: nextExam ? `${Math.max(0, examDays)} hari` : "—", i: Flag, tone: "text-rose-600" },
          { l: "Hari Libur", v: String(data.calendarEvents.filter((e) => e.category === "Libur").length), i: PartyPopper, tone: "text-amber-600" },
          { l: "Kegiatan", v: String(data.calendarEvents.filter((e) => e.category === "Kegiatan").length), i: Trophy, tone: "text-emerald-600" },
        ].map((s) => (
          <Card key={s.l} className="px-5 py-4 animate-fadeUp">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
              <s.i size={15} className="text-slate-500" />
            </div>
            <p className={`text-xl font-semibold mt-1.5 ${s.tone}`}>{s.v}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <Card className="p-4 md:p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-sm font-medium text-slate-100 capitalize">{monthLabel}</p>
              <p className="text-[11px] text-slate-500">{monthEvents.length} agenda di bulan ini</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setMonth(shiftMonth(month, -1))} className="p-2 rounded-lg border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Bulan sebelumnya">
                <ChevronLeft size={15} />
              </button>
              <button onClick={() => { setMonth(TODAY.slice(0, 7)); setSelected(TODAY); }} className="px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-slate-400 hover:bg-white/[0.05]">
                Hari ini
              </button>
              <button onClick={() => setMonth(shiftMonth(month, 1))} className="p-2 rounded-lg border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Bulan berikutnya">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 md:gap-1.5 mb-1.5">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
              <div key={d} className="text-center text-[10px] uppercase tracking-[0.1em] text-slate-500 py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 md:gap-1.5">
            {cells.map((date, i) => {
              if (!date) return <div key={`empty-${i}`} className="min-h-[64px] md:min-h-[86px] rounded-lg" />;
              const events = eventsOn(date);
              const isToday = date === TODAY;
              const isSelected = date === selected;
              return (
                <button
                  key={date}
                  onClick={() => setSelected(date)}
                  className={`min-h-[64px] md:min-h-[86px] rounded-lg border p-1.5 text-left align-top transition ${
                    isSelected
                      ? "border-gold-500 bg-gold-500/[0.08]"
                      : "border-white/[0.06] hover:bg-white/[0.03]"
                  }`}
                >
                  <span className={`inline-grid place-items-center h-6 w-6 rounded-full text-[11px] font-medium ${
                    isToday ? "bg-gold-500 text-white" : "text-slate-300"
                  }`}>
                    {Number(date.slice(8))}
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {events.slice(0, 2).map((e) => (
                      <div key={e.id} className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: categoryDot[e.category] }} />
                        <span className="hidden md:block text-[9px] text-slate-400 truncate">{e.title}</span>
                      </div>
                    ))}
                    {events.length > 2 && <p className="text-[9px] text-slate-500 pl-2.5">+{events.length - 2}</p>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-slate-500">
            {categories.map((c) => (
              <span key={c} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: categoryDot[c] }} /> {c}
              </span>
            ))}
          </div>
        </Card>

        <div className="space-y-5">
          {nextExam && (
            <Card className="p-5 border border-rose-500/25 bg-rose-500/[0.04]">
              <div className="flex items-center justify-between">
                <Badge tone="red"><Flag size={12} /> Ujian terdekat</Badge>
                <span className="text-[11px] text-slate-500">{dateRange(nextExam.start, nextExam.end)}</span>
              </div>
              <p className="font-display text-xl text-slate-50 mt-3 leading-tight">{nextExam.title}</p>
              <div className="mt-3 flex items-end gap-2">
                <span className="font-display text-4xl text-rose-600 leading-none">{Math.max(0, examDays)}</span>
                <span className="text-xs text-slate-500 mb-1">hari lagi</span>
              </div>
              {nextExam.description && <p className="text-xs text-slate-400 mt-2">{nextExam.description}</p>}
            </Card>
          )}

          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-100">Agenda {longDate(selected)}</p>
                <p className="text-[11px] text-slate-500">{selectedEvents.length} agenda</p>
              </div>
              <button onClick={() => { setDraft({ ...blank(), start: selected, end: selected }); setAdding(true); }} className="p-2 rounded-lg border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Tambah agenda">
                <Plus size={15} />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {selectedEvents.map((e) => (
                <div key={e.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 group">
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone={categoryTone[e.category]}>{e.category}</Badge>
                    <button onClick={() => { remove("calendarEvents", e.id); notify("Agenda dihapus.", "info"); }} className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-600" aria-label="Hapus agenda">
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p className="text-sm text-slate-200 mt-2">{e.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{dateRange(e.start, e.end)}</p>
                  {e.location && <p className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1"><MapPin size={11} /> {e.location}</p>}
                  {e.description && <p className="text-[11px] text-slate-400 mt-1.5">{e.description}</p>}
                </div>
              ))}
              {selectedEvents.length === 0 && (
                <EmptyState title="Tidak ada agenda" description="Pilih tanggal lain atau tambah agenda baru." />
              )}
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><Clock size={15} className="text-gold-400" /> Agenda berikutnya</p>
            <div className="mt-3 space-y-2">
              {upcoming.map((e) => (
                <button key={e.id} onClick={() => { setSelected(e.start); setMonth(e.start.slice(0, 7)); }} className="w-full flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/[0.04] transition">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: categoryDot[e.category] }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-200 truncate">{e.title}</p>
                    <p className="text-[10px] text-slate-500">{dateRange(e.start, e.end)}</p>
                  </div>
                  <ChevronRight size={13} className="text-slate-500 shrink-0" />
                </button>
              ))}
              {upcoming.length === 0 && <p className="text-xs text-slate-500">Belum ada agenda berikutnya.</p>}
            </div>
          </Card>
        </div>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Tambah Agenda" subtitle="Agenda tampil di kalender dan daftar agenda berikutnya.">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nama Agenda">
            <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Contoh: Penilaian Akhir Semester" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mulai">
              <input type="date" className="input" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value, end: draft.end && draft.end < e.target.value ? e.target.value : draft.end })} />
            </Field>
            <Field label="Selesai">
              <input type="date" min={draft.start} className="input" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori">
              <select className="input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as CalendarEvent["category"] })}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Lokasi">
              <input className="input" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="Aula Sekolah" />
            </Field>
          </div>
          <Field label="Keterangan">
            <textarea className="input min-h-[80px]" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Keterangan singkat agenda…" />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Batal</Button>
            <Button type="submit"><Plus size={15} /> Simpan Agenda</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
