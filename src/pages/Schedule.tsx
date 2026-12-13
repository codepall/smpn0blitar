import { useMemo, useState } from "react";
import { confirmDialog } from "../lib/dialog";
import {
  CalendarDays, FileImage, FileText, Shuffle, Sparkles, Info, Clock, ChevronDown, Pencil, Save, RotateCcw, Plus, X,
} from "lucide-react";
import { useStore } from "../store";
import { PageHeader, Card, Badge, Button, Modal, Field } from "../components/ui";
import { DAYS, BELL, daySlotCount, slotsForDay } from "../lib/bell";
import { scheduleCells, SUBJECT_PLAN, subjectStyle, subjectLabel, generateSchedule, subjectPlanFrom, type SubjectPlan } from "../lib/scheduleGen";
import { downloadSchedulePdf, downloadSchedulePng } from "../lib/scheduleExport";
import type { Day } from "../types";

const TOTAL_JP = DAYS.reduce((sum, day) => sum + daySlotCount(day), 0);

export default function Schedule() {
  const { data, replace, setSubjectJp, notify } = useStore();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? "");
  const [genOpen, setGenOpen] = useState(false);
  const [scope, setScope] = useState<"all" | "this">("all");
  const [showBell, setShowBell] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [draftPlan, setDraftPlan] = useState<SubjectPlan[]>([]);

  const plan = useMemo(() => subjectPlanFrom(data.subjectJp), [data.subjectJp]);
  const planTotal = plan.reduce((sum, p) => sum + p.jp, 0);
  const draftTotal = draftPlan.reduce((sum, p) => sum + p.jp, 0);

  const activeClass = data.classes.find((c) => c.id === classId);
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);

  const classSchedule = useMemo(
    () => data.schedule.filter((s) => s.classId === classId),
    [data.schedule, classId],
  );
  const weekly = classSchedule.length;

  const regenerate = async () => {
    const targets = scope === "all" ? data.classes : data.classes.filter((c) => c.id === classId);
    if (targets.length === 0) return notify("Kelas belum dipilih.", "error");
    if (!(await confirmDialog({
      title: "Acak ulang jadwal?",
      message: `Jadwal ${scope === "all" ? `semua ${targets.length} kelas` : activeClass?.name} akan diacak ulang dan jadwal lama diganti.`,
      confirmLabel: "Acak ulang",
    }))) return;
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const { items, conflicts } = generateSchedule(targets, data.teachers, seed, plan);
    if (scope === "all") {
      replace("schedule", items);
    } else {
      replace("schedule", [...data.schedule.filter((s) => s.classId !== classId), ...items]);
    }
    const total = targets.reduce((sum, c) => sum + items.filter((i) => i.classId === c.id).length, 0);
    notify(
      `Jadwal baru dibuat: ${targets.length} kelas, ${total} JP${conflicts ? `, ${conflicts} benturan guru` : ", tanpa benturan guru"}.`,
    );
    setGenOpen(false);
  };

  const openPlan = () => {
    setDraftPlan(plan.map((p) => ({ ...p })));
    setPlanOpen(true);
  };

  const updateDraft = (index: number, patch: Partial<SubjectPlan>) =>
    setDraftPlan(draftPlan.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  const addSubject = () => setDraftPlan([...draftPlan, { subject: "", label: "", jp: 0 }]);

  const removeSubject = async (index: number) => {
    const name = draftPlan[index]?.subject || "mapel ini";
    if (!(await confirmDialog({ title: `Hapus ${name} dari sebaran jam?`, message: `Sisa JP harus tetap ${TOTAL_JP}.`, tone: "danger", confirmLabel: "Hapus" }))) return;
    setDraftPlan(draftPlan.filter((_, i) => i !== index));
  };

  const savePlan = () => {
    const names = draftPlan.map((p) => p.subject.trim());
    if (names.some((n) => !n)) return notify("Nama mapel tidak boleh kosong.", "error");
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
      return notify("Nama mapel tidak boleh sama.", "error");
    }
    if (draftTotal !== TOTAL_JP) {
      return notify(`Jumlah JP harus ${TOTAL_JP}. Sekarang ${draftTotal} JP.`, "error");
    }
    setSubjectJp(Object.fromEntries(names.map((n, i) => [n, draftPlan[i].jp])));
    notify("Sebaran jam per mapel disimpan. Buat jadwal baru agar berlaku.");
    setPlanOpen(false);
  };

  const downloadPng = () => {
    if (!activeClass) return;
    downloadSchedulePng(activeClass, data.schedule, data.teachers, data.profile.academicYear);
    notify(`Gambar jadwal ${activeClass.name} diunduh.`);
  };

  const downloadPdf = () => {
    downloadSchedulePdf(data.classes, data.schedule, data.teachers, data.profile.academicYear);
    notify(`PDF jadwal ${data.classes.length} kelas diunduh.`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Jadwal Pelajaran"
        description={`Tahun Pelajaran ${data.profile.academicYear} · ${weekly} JP per minggu untuk ${activeClass?.name ?? "kelas"}. Jadwal baru dibuat acak, tetap rapi dan bebas benturan guru.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={downloadPdf}><FileText size={15} /> PDF semua kelas</Button>
            <Button onClick={() => setGenOpen(true)}><Sparkles size={15} /> Jadwal baru</Button>
          </div>
        }
      />

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <select value={classId} onChange={(e) => setClassId(e.target.value)} className="input lg:w-48">
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="gold"><CalendarDays size={12} /> {weekly} JP</Badge>
            <Badge tone="green">{subjectsTaught(classSchedule, teacherName).teachers} guru</Badge>
            <Badge tone="blue">{subjectsTaught(classSchedule, teacherName).classes} mapel</Badge>
          </div>
          <div className="lg:ml-auto flex flex-wrap gap-2">
            <Button variant="outline" onClick={downloadPng}><FileImage size={15} /> PNG kelas ini</Button>
            <Button variant="ghost" onClick={() => setShowBell((v) => !v)}>
              <Clock size={15} /> Jam pelajaran <ChevronDown size={14} className={showBell ? "rotate-180 transition-transform" : "transition-transform"} />
            </Button>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden mb-5">
        <div className="overflow-x-auto">
          <div className="min-w-[920px]">
            <div className="grid border-b border-white/[0.07] bg-white/[0.02]" style={{ gridTemplateColumns: "86px repeat(8, minmax(0, 1fr))" }}>
              <div className="px-3 py-3 text-[10px] uppercase tracking-[0.14em] text-slate-500">Hari</div>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="px-2 py-3 text-center text-[11px] font-medium text-slate-400">
                  JP {i + 1}
                </div>
              ))}
            </div>

            {DAYS.map((day) => {
              const cells = scheduleCells(classSchedule, classId, day);
              return (
                <div key={day} className="grid border-b border-white/[0.05] last:border-b-0" style={{ gridTemplateColumns: "86px repeat(8, minmax(0, 1fr))" }}>
                  <div className="px-3 py-3 bg-white/[0.02] flex flex-col justify-center">
                    <p className="text-sm font-semibold text-slate-100">{day}</p>
                    <p className="text-[10px] text-slate-500">{daySlotCount(day)} JP</p>
                  </div>
                  {cells.map((cell) => {
                    const style = cell.item ? subjectStyle(cell.item.subject) : null;
                    return (
                      <div key={cell.no} className="p-1">
                        <div
                          className="h-[82px] rounded-lg px-2 py-1.5 flex flex-col justify-center text-center border border-black/5"
                          style={{ background: style?.bg ?? "#F4F6FB", color: style?.text ?? "#B3B9C9" }}
                          title={cell.item ? `${cell.item.subject} · ${teacherName.get(cell.item.teacherId) ?? ""} · ${cell.start}–${cell.end}` : "Jam kosong"}
                        >
                          {cell.item ? (
                            <>
                              <p className="text-[13px] font-bold leading-tight">{subjectLabel(cell.item.subject)}</p>
                              <p className="text-[10px] leading-tight mt-0.5 opacity-90 truncate">
                                {shortName(teacherName.get(cell.item.teacherId) ?? "—")}
                              </p>
                              <p className="text-[9px] leading-tight mt-1 opacity-80">{cell.start}–{cell.end}</p>
                            </>
                          ) : (
                            <span className="text-[10px]">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-100">Sebaran jam per mapel</p>
              <p className="text-xs text-slate-500 mt-0.5">Total {planTotal} JP setiap kelas. Klik ubah untuk mengatur sendiri.</p>
            </div>
            <Button variant="outline" onClick={openPlan} className="px-3 py-1.5 text-xs shrink-0"><Pencil size={13} /> Ubah</Button>
          </div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {plan.map((p) => {
              const style = subjectStyle(p.subject);
              return (
                <div key={p.subject} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                  <span className="h-8 w-8 rounded-lg grid place-items-center text-[10px] font-bold shrink-0" style={{ background: style.bg, color: style.text }}>
                    {p.label}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-200 truncate">{p.subject}</p>
                    <p className="text-[10px] text-slate-500">{p.jp} JP / minggu</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><Info size={15} className="text-gold-400" /> Cara pakai</p>
          <ol className="mt-3 space-y-2.5 text-xs text-slate-400 list-decimal list-inside">
            <li>Klik <span className="text-slate-200">Jadwal baru</span> untuk mengacak ulang jadwal.</li>
            <li>Pilih semua kelas atau satu kelas saja.</li>
            <li>Unduh <span className="text-slate-200">PDF semua kelas</span> dalam satu file, atau PNG per kelas.</li>
            <li>Guru dengan jam bentrok ditandai di halaman Beban Mengajar.</li>
          </ol>
          <div className="mt-4 rounded-xl border border-gold-500/25 bg-gold-500/[0.05] p-3">
            <p className="text-[11px] font-medium text-gold-300">Jadwal tersimpan otomatis</p>
            <p className="text-[10px] text-slate-500 mt-1">Setiap kelas mendapat 42 JP: 7 JP Senin, 8 JP Selasa–Kamis, 5 JP Jumat, dan 6 JP Sabtu.</p>
          </div>
        </Card>
      </div>

      {showBell && (
        <Card className="mt-5 p-5 animate-fadeUp">
          <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
            <div>
              <p className="text-sm font-medium text-slate-100">Jam Pembelajaran UPT SP SMPN 0 Blitar</p>
              <p className="text-xs text-slate-500 mt-0.5">Tahun Pelajaran {data.profile.academicYear} · Semester {data.profile.semester}</p>
            </div>
            <Badge tone="gold">42 JP / minggu</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {DAYS.map((day) => (
              <div key={day} className="rounded-xl border border-white/10 overflow-hidden">
                <div className="px-3.5 py-2.5 bg-white/[0.04] flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-100">{day}</p>
                  <span className="text-[10px] text-slate-500">{daySlotCount(day)} JP</span>
                </div>
                <div className="divide-y divide-white/[0.05]">
                  {BELL[day].map((row, i) => (
                    <div key={`${day}-${i}`} className={`flex items-center gap-2 px-3 py-1.5 text-[11px] ${row.kind === "jp" ? "bg-gold-500/[0.04]" : ""}`}>
                      <span className="w-[92px] shrink-0 text-slate-500 tabular-nums">{row.start}–{row.end}</span>
                      <span className={`w-8 shrink-0 ${row.kind === "jp" ? "text-gold-300 font-medium" : "text-slate-600"}`}>{row.kind === "jp" ? row.no : "•"}</span>
                      <span className={`flex-1 ${row.kind === "break" || row.kind === "event" ? "italic text-slate-400" : "text-slate-200"}`}>{row.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Ubah Sebaran Jam" subtitle={`Atur nama dan jumlah JP setiap mapel. Tambah atau kurangi mapel sesuai kebutuhan. Jumlah semua mapel harus ${TOTAL_JP} JP.`} wide>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {draftPlan.map((p, index) => (
            <div key={`${p.subject}-${index}`} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <input
                className="input min-w-0 flex-1 py-1.5 text-xs"
                value={p.subject}
                placeholder="Nama mapel"
                onChange={(e) => updateDraft(index, { subject: e.target.value })}
              />
              <input
                type="number"
                min={0}
                max={TOTAL_JP}
                className="input w-16 shrink-0 py-1.5 text-center"
                value={p.jp}
                aria-label={`JP ${p.subject || "mapel baru"}`}
                onChange={(e) =>
                  updateDraft(index, { jp: Math.max(0, Math.min(TOTAL_JP, Number(e.target.value) || 0)) })
                }
              />
              <button
                type="button"
                onClick={() => removeSubject(index)}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                aria-label={`Hapus ${p.subject || "mapel"}`}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <Button variant="outline" onClick={addSubject} className="px-3 py-1.5 text-xs"><Plus size={13} /> Tambah mapel</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
          <span className="text-xs text-slate-400">Jumlah JP</span>
          <span className={`text-sm font-semibold ${draftTotal === TOTAL_JP ? "text-emerald-600" : "text-rose-600"}`}>
            {draftTotal} / {TOTAL_JP} JP
          </span>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            onClick={async () => {
              if (!(await confirmDialog({ title: "Kembalikan sebaran jam?", message: "Perubahan yang belum disimpan akan hilang.", confirmLabel: "Kembalikan" }))) return;
              setDraftPlan(SUBJECT_PLAN.map((p) => ({ ...p })));
            }}
          >
            <RotateCcw size={14} /> Kembalikan awal
          </Button>
          <Button variant="ghost" onClick={() => setPlanOpen(false)}>Batal</Button>
          <Button onClick={savePlan}><Save size={15} /> Simpan Sebaran</Button>
        </div>
      </Modal>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Buat Jadwal Baru" subtitle="Jadwal diacak otomatis, tetap mengikuti 42 JP dan jam pelajaran sekolah.">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {([
              { key: "all", label: "Semua kelas", desc: `${data.classes.length} kelas` },
              { key: "this", label: "Kelas ini saja", desc: activeClass?.name ?? "—" },
            ] as const).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setScope(opt.key)}
                className={`rounded-xl border px-4 py-3 text-left transition ${
                  scope === opt.key
                    ? "border-gold-500 bg-gold-500/10"
                    : "border-white/10 hover:bg-white/[0.04]"
                }`}
              >
                <p className="text-sm font-medium text-slate-100">{opt.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-[11px] text-slate-400 space-y-1.5">
            <p className="text-slate-200 font-medium">Yang dijaga saat mengacak</p>
            <p>• Setiap kelas tetap 42 JP per minggu.</p>
            <p>• Maksimal 2 JP berurutan untuk mapel yang sama.</p>
            <p>• Guru tidak mengajar dua kelas pada jam yang sama.</p>
            <p>• Jadwal lama pada kelas terpilih akan diganti.</p>
          </div>

          <Field label="Jumlah kelas">
            <div className="input flex items-center justify-between">
              <span className="text-slate-300">{scope === "all" ? data.classes.length : 1} kelas</span>
              <span className="text-slate-500">{scope === "all" ? data.classes.length * 42 : 42} JP</span>
            </div>
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setGenOpen(false)}>Batal</Button>
            <Button onClick={regenerate}><Shuffle size={15} /> Acak sekarang</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

const shortName = (name: string) => {
  const clean = name.replace(/^(Dr\.|H\.|Hj\.)\s+/i, "").replace(/,\s*.*$/, "");
  const words = clean.split(" ").filter(Boolean);
  return words.slice(0, 2).join(" ");
};

const subjectsTaught = (items: { subject: string; teacherId: string }[], _teachers: Map<string, string>) => ({
  classes: new Set(items.map((i) => i.subject)).size,
  teachers: new Set(items.map((i) => i.teacherId)).size,
});
