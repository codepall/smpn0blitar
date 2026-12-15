import { useMemo, useRef, useState } from "react";
import { confirmDialog } from "../lib/dialog";
import {
  BookOpen, Plus, Copy, Pencil, Trash2, Tag, FileText, Filter, GraduationCap, Upload, FileDown, Package as PackageIcon, Layers,
} from "lucide-react";
import { downloadQuestionTemplate, parseQuestionExcel } from "../lib/questionTemplate";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, Field, SearchInput, SearchSelect, EmptyState } from "../components/ui";
import InsertBar from "../components/InsertBar";
import type { BankQuestion, QuestionPackage, QuestionType } from "../types";

const questionTypes: QuestionType[] = ["Pilihan Ganda", "PG Kompleks", "Benar/Salah", "Isian Singkat", "Uraian"];
const levels: BankQuestion["level"][] = ["Kelas 7", "Kelas 8", "Kelas 9"];
const difficulties: BankQuestion["difficulty"][] = ["Mudah", "Sedang", "Sulit"];
const subjects = [
  "Matematika", "Bahasa Indonesia", "IPA", "IPS", "Bahasa Inggris",
  "Pendidikan Agama", "PKn", "Seni Budaya", "PJOK", "Informatika", "Bahasa Jawa", "BK",
];

/** Isian yang dipakai lagi untuk soal berikutnya, agar guru tidak mengulang. */
type Common = Pick<BankQuestion, "subject" | "level" | "type" | "difficulty" | "points" | "author">;

const defaultCommon: Common = {
  subject: "Matematika",
  level: "Kelas 7",
  type: "Pilihan Ganda",
  difficulty: "Sedang",
  points: 10,
  author: "Guru SMPN 0 Blitar",
};

const blankPackage = (): QuestionPackage => ({
  id: "",
  name: "",
  subject: "Matematika",
  level: "Kelas 7",
  description: "",
  createdAt: new Date().toISOString(),
  duration: 60,
  scoringFormat: "Standar",
  weights: { pg: 10, pgKompleks: 10, uraian: 40, benarSalah: 25, isian: 15 },
});

const blank = (common: Common = defaultCommon, topic = "", packageId?: string): BankQuestion => ({
  id: "",
  packageId,
  ...common,
  text: "",
  options: ["", "", "", ""],
  answer: "A",
  topic,
});

const difficultyTone: Record<BankQuestion["difficulty"], "green" | "amber" | "red"> = {
  Mudah: "green",
  Sedang: "amber",
  Sulit: "red",
};

export default function QuestionBank() {
  const { data, save, remove, replace, notify } = useStore();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("all");
  const [level, setLevel] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [packageId, setPackageId] = useState("all");
  const [packageEditing, setPackageEditing] = useState<QuestionPackage | null>(null);
  const [editing, setEditing] = useState<BankQuestion | null>(null);
  const [common, setCommon] = useState<Common>(defaultCommon);
  const [lastTopic, setLastTopic] = useState("");
  const [useQuestion, setUseQuestion] = useState<BankQuestion | null>(null);
  const [examId, setExamId] = useState(data.exams[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);

  const activePackage = data.questionPackages.find((p) => p.id === packageId) ?? null;

  const importDocx = async (file: File) => {
    if (!activePackage) return notify("Pilih paket soal dulu sebelum mengunggah.", "error");
    setBusy(true);
    try {
      const parsed = await parseQuestionExcel(file, "Guru SMPN 0 Blitar", activePackage.scoringFormat ?? "Standar");
      if (parsed.questions.length === 0) {
        return notify(parsed.failed > 0 ? `Semua ${parsed.failed} baris gagal: ${parsed.errors[0] ?? "periksa format"}` : "Tidak ada soal yang terbaca. Periksa format template.", "error");
      }
      replace("bankQuestions", [
        ...parsed.questions.map((q) => ({
          ...q,
          id: uid("bq"),
          packageId: activePackage.id,
          subject: activePackage.subject,
          level: activePackage.level,
        })),
        ...data.bankQuestions,
      ]);
      notify(parsed.failed > 0
        ? `${parsed.questions.length} soal masuk ke paket "${activePackage.name}". ${parsed.failed} baris gagal: ${parsed.errors.slice(0, 2).join("; ")}${parsed.errors.length > 2 ? "…" : ""}`
        : `${parsed.questions.length} soal masuk ke paket "${activePackage.name}".`,
        parsed.failed > 0 ? "error" : "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "File gagal dibaca.", "error");
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.bankQuestions.filter(
      (item) =>
        (!t || item.text.toLowerCase().includes(t)) &&
        (packageId === "all" || item.packageId === packageId) &&
        (subject === "all" || item.subject === subject) &&
        (level === "all" || item.level === level),
    );
  }, [data.bankQuestions, q, subject, level, packageId]);

  const counts = {
    mudah: data.bankQuestions.filter((b) => b.difficulty === "Mudah").length,
    sedang: data.bankQuestions.filter((b) => b.difficulty === "Sedang").length,
    sulit: data.bankQuestions.filter((b) => b.difficulty === "Sulit").length,
  };

  const submit = (e: React.FormEvent, keepOpen = false) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.text.trim()) return notify("Teks soal wajib diisi.", "error");
    const options = editing.options.map((o) => o.trim()).filter(Boolean);
    if ((editing.type === "Pilihan Ganda" || editing.type === "PG Kompleks") && options.length < 2) {
      return notify("Isi minimal dua pilihan jawaban.", "error");
    }
    if (editing.type !== "Uraian" && !editing.answer.trim()) {
      return notify("Kunci jawaban wajib diisi.", "error");
    }
    const selectedPackage = data.questionPackages.find((p) => p.id === editing.packageId);
    if (selectedPackage?.scoringFormat === "IRT" && editing.type === "Uraian") {
      return notify("Tipe Essay tidak tersedia pada paket format IRT.", "error");
    }
    save("bankQuestions", {
      ...editing,
      id: editing.id || uid("bq"),
      packageId: selectedPackage?.id ?? editing.packageId,
      subject: selectedPackage?.subject ?? editing.subject,
      level: selectedPackage?.level ?? editing.level,
      text: editing.text.trim(),
      topic: editing.subject,
      options,
      answer: editing.answer.trim(),
    });
    setCommon({
      subject: editing.subject,
      level: editing.level,
      type: editing.type,
      difficulty: editing.difficulty,
      points: editing.points,
      author: editing.author,
    });
    setLastTopic(editing.topic.trim());
    notify(editing.id ? "Soal diperbarui." : "Soal masuk ke bank soal.");
    if (keepOpen && !editing.id) {
      setEditing(blank({ ...common, subject: editing.subject, level: editing.level, type: editing.type, difficulty: editing.difficulty, points: editing.points, author: editing.author }, editing.topic.trim()));
      notify("Soal tersimpan. Isian mapel, kelas, dan topik dipakai lagi.");
      return;
    }
    setEditing(null);
  };

  const copyToExam = () => {
    if (!useQuestion) return;
    if (!examId) return notify("Pilih ujian tujuan.", "error");
    const exam = data.exams.find((e) => e.id === examId);
    save("examQuestions", {
      id: uid("eq"),
      examId,
      type: useQuestion.type,
      text: useQuestion.text,
      options: useQuestion.options,
      answer: useQuestion.answer,
      points: useQuestion.points,
      irtScore: useQuestion.irtScore,
    });
    notify(`Soal disalin ke "${exam?.title ?? "ujian"}".`);
    setUseQuestion(null);
  };

  const submitPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageEditing) return;
    if (!packageEditing.name.trim()) return notify("Nama paket wajib diisi.", "error");
    if (!packageEditing.duration || packageEditing.duration < 1) return notify("Durasi paket minimal 1 menit.", "error");
    const saved: QuestionPackage = {
      ...packageEditing,
      id: packageEditing.id || uid("qp"),
      name: packageEditing.name.trim(),
      description: packageEditing.description.trim(),
      createdAt: packageEditing.createdAt || new Date().toISOString(),
      duration: packageEditing.duration || 60,
      scoringFormat: packageEditing.scoringFormat ?? "Standar",
    };
    save("questionPackages", saved);
    if (packageEditing.id) {
      replace("bankQuestions", data.bankQuestions.map((b) =>
        b.packageId === saved.id ? { ...b, subject: saved.subject, level: saved.level } : b,
      ));
    }
    setPackageId(saved.id);
    setPackageEditing(null);
    notify(packageEditing.id ? "Paket soal diperbarui." : "Paket soal dibuat.");
  };

  const deletePackage = async (pkg: QuestionPackage) => {
    const count = data.bankQuestions.filter((b) => b.packageId === pkg.id).length;
    if (!(await confirmDialog({ title: `Hapus paket "${pkg.name}"?`, message: `${count ? `${count} soal di dalamnya ikut terhapus. ` : ""}Tindakan ini tidak bisa dikembalikan.`, tone: "danger", confirmLabel: "Hapus" }))) return;
    if (count) replace("bankQuestions", data.bankQuestions.filter((b) => b.packageId !== pkg.id));
    remove("questionPackages", pkg.id);
    if (packageId === pkg.id) setPackageId("all");
    notify("Paket soal dihapus.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Layanan E-Sekolah"
        title="Bank Soal Bersama"
        description={`Kumpulan soal semua guru, lengkap dengan mapel, kelas, tingkat kesulitan, dan topik. Pakai ulang soal ke ujian mana pun.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => downloadQuestionTemplate()}><FileDown size={15} /> Template Excel</Button>
            <Button variant="ghost" disabled={busy || !activePackage} onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> {busy ? "Membaca…" : "Unggah Excel"}
            </Button>
            <Button variant="ghost" onClick={() => setPackageEditing(blankPackage())}><Layers size={15} /> Paket Baru</Button>
            <Button
              disabled={!activePackage}
              onClick={() => setEditing(blank(activePackage ? { ...common, subject: activePackage.subject, level: activePackage.level } : common, lastTopic, activePackage?.id))}
            >
              <Plus size={16} /> Soal Baru
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importDocx(file);
                e.target.value = "";
              }}
            />
          </div>
        }
      />

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><PackageIcon size={15} className="text-gold-300" /> Paket Soal</p>
            <p className="text-[11px] text-slate-500">Pilih paket untuk melihat soal, mengunggah Excel, atau membuat soal baru.</p>
          </div>
          <Button variant="outline" onClick={() => setPackageEditing(blankPackage())}><Plus size={14} /> Buat Paket</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          <button
            onClick={() => setPackageId("all")}
            className={`rounded-xl border px-3.5 py-3 text-left transition ${packageId === "all" ? "border-gold-500/40 bg-gold-500/10" : "border-white/10 bg-white/[0.02] hover:bg-white/[0.04]"}`}
          >
            <p className="text-sm font-medium text-slate-100">Semua paket</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{data.bankQuestions.length} soal</p>
          </button>
          {data.questionPackages.map((pkg) => {
            const count = data.bankQuestions.filter((b) => b.packageId === pkg.id).length;
            const active = packageId === pkg.id;
            return (
              <div
                key={pkg.id}
                className={`rounded-xl border px-3.5 py-3 transition ${active ? "border-gold-500/40 bg-gold-500/10" : "border-white/10 bg-white/[0.02]"}`}
              >
                <button onClick={() => setPackageId(pkg.id)} className="w-full text-left">
                  <p className="text-sm font-medium text-slate-100">{pkg.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{pkg.subject} · {pkg.level} · {count} soal</p>
                  {pkg.description && <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{pkg.description}</p>}
                </button>
                <div className="flex gap-2 mt-2 pt-2 border-t border-white/[0.06]">
                  <button onClick={() => setPackageEditing(pkg)} className="text-[11px] text-slate-400 hover:text-sky-300 inline-flex items-center gap-1"><Pencil size={11} /> Ubah</button>
                  <button onClick={() => deletePackage(pkg)} className="ml-auto text-[11px] text-slate-400 hover:text-rose-300 inline-flex items-center gap-1"><Trash2 size={11} /> Hapus</button>
                </div>
              </div>
            );
          })}
        </div>
        {data.questionPackages.length === 0 && (
          <p className="text-[11px] text-amber-300 mt-3">Belum ada paket. Buat paket dulu agar soal bisa dikelompokkan.</p>
        )}
      </Card>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Total Soal", v: String(data.bankQuestions.length), i: BookOpen, tone: "text-slate-50" },
          { l: "Mata Pelajaran", v: String(new Set(data.bankQuestions.map((b) => b.subject)).size), i: GraduationCap, tone: "text-sky-600" },
          { l: "Soal Mudah", v: String(counts.mudah), i: Tag, tone: "text-emerald-600" },
          { l: "Soal Sulit", v: String(counts.sulit), i: Filter, tone: "text-rose-600" },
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

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col lg:flex-row gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Cari isi soal atau topik…" className="w-full lg:w-80" />
          <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className="input lg:w-52">
            <option value="all">Semua paket</option>
            {data.questionPackages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className="input lg:w-48">
            <option value="all">Semua mapel</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="input lg:w-36">
            <option value="all">Semua kelas</option>
            {levels.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <span className="lg:ml-auto self-center text-[11px] text-slate-500">{filtered.length} soal tampil</span>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card><EmptyState title="Soal tidak ditemukan" description="Ubah filter, atau tambah soal baru ke bank." /></Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <Card key={item.id} className="p-5 animate-fadeUp flex flex-col">
              <div className="flex flex-wrap items-center gap-1.5">
                {item.packageId && <Badge tone="violet">{data.questionPackages.find((p) => p.id === item.packageId)?.name ?? "Paket"}</Badge>}
                <Badge tone="gold">{item.subject}</Badge>
                <Badge tone="slate">{item.level}</Badge>
                <Badge tone="blue">{item.type}</Badge>
                <span className="ml-auto text-[10px] text-slate-500">{item.points} poin</span>
              </div>

              <p className="text-sm text-slate-200 mt-3 leading-relaxed">{item.text}</p>

              {item.options.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {item.options.map((opt, i) => (
                    <p key={i} className="text-[11px] text-slate-400 flex gap-1.5">
                      <span className="text-slate-500">{String.fromCharCode(65 + i)}.</span>
                      <span className="min-w-0">{opt}</span>
                    </p>
                  ))}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1"><GraduationCap size={11} /> {item.author}</span>
                {item.answer && <span className="text-emerald-600">Kunci: {item.answer}</span>}
              </div>

              <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => { setUseQuestion(item); setExamId(data.exams[0]?.id ?? ""); }} className="px-3 py-1.5 text-xs">
                  <Copy size={13} /> Pakai di ujian
                </Button>
                <button onClick={() => setEditing(item)} className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-sky-700 px-2 py-1.5">
                  <Pencil size={12} /> Ubah
                </button>
                <button
                  onClick={async () => {
                    if (!(await confirmDialog({ title: "Hapus soal dari bank soal?", message: "Tindakan ini tidak bisa dikembalikan.", tone: "danger", confirmLabel: "Hapus" }))) return;
                    remove("bankQuestions", item.id);
                    notify("Soal dihapus dari bank.", "info");
                  }}
                  className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-rose-600 px-2 py-1.5"
                >
                  <Trash2 size={12} /> Hapus
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Soal" : "Tambah Soal"} subtitle="Soal tersimpan di bank dan bisa dipakai semua guru." wide>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.05] px-3.5 py-2.5 text-[11px] text-slate-400">
              Mapel, kelas, kesulitan, tipe, dan topik dipakai lagi untuk soal berikutnya. Guru tidak perlu mengisi ulang.
            </div>
            <Field label="Paket soal">
              <select
                className="input"
                value={editing.packageId ?? ""}
                onChange={(e) => {
                  const pkg = data.questionPackages.find((p) => p.id === e.target.value);
                  setEditing({
                    ...editing,
                    packageId: e.target.value || undefined,
                    subject: pkg?.subject ?? editing.subject,
                    level: pkg?.level ?? editing.level,
                  });
                }}
              >
                <option value="">Tanpa paket</option>
                {data.questionPackages.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.level}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Field label="Mapel">
                <select className="input" value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })}>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Kelas">
                <select className="input" value={editing.level} onChange={(e) => setEditing({ ...editing, level: e.target.value as BankQuestion["level"] })}>
                  {levels.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
              <Field label="Poin">
                <input type="number" min={1} className="input" value={editing.points} onChange={(e) => setEditing({ ...editing, points: Number(e.target.value) })} />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Jenis Soal">
                <select className="input" value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as QuestionType })}>
                  {questionTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
            </div>

            <Field label="Teks Soal">
              <textarea
                ref={questionRef}
                className="input min-h-[100px]"
                value={editing.text}
                onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                placeholder="Tulis pertanyaan…"
              />
              <InsertBar
                textareaRef={questionRef}
                value={editing.text}
                onChange={(text) => setEditing({ ...editing, text })}
              />
            </Field>

            {(editing.type === "Pilihan Ganda" || editing.type === "PG Kompleks") && (
              <Field label="Pilihan Jawaban (satu per baris)">
                <textarea
                  className="input min-h-[100px] font-mono text-xs"
                  value={editing.options.join("\n")}
                  onChange={(e) => setEditing({ ...editing, options: e.target.value.split("\n") })}
                  placeholder={"Pilihan A\nPilihan B\nPilihan C\nPilihan D"}
                />
              </Field>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label={editing.type === "PG Kompleks" ? "Kunci (contoh: A|C)" : "Kunci Jawaban"}>
                <input className="input" value={editing.answer} onChange={(e) => setEditing({ ...editing, answer: e.target.value })} placeholder={editing.type === "Benar/Salah" ? "Benar / Salah" : "A"} />
              </Field>
              <Field label="Penulis">
                <input className="input" value={editing.author} onChange={(e) => setEditing({ ...editing, author: e.target.value })} />
              </Field>
              {data.questionPackages.find((p) => p.id === editing.packageId)?.scoringFormat === "IRT" && (
                <Field label="Skor IRT (1–5)">
                  <input type="number" min={1} max={5} step={1} className="input" value={editing.irtScore ?? 1} onChange={(e) => setEditing({ ...editing, irtScore: Math.min(5, Math.max(1, Math.round(Number(e.target.value) || 1))) })} />
                </Field>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              {!editing.id && (
                <Button type="button" variant="outline" onClick={(e) => submit(e, true)}>
                  <Plus size={15} /> Simpan & Soal Berikutnya
                </Button>
              )}
              <Button type="submit"><FileText size={15} /> Simpan Soal</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!useQuestion} onClose={() => setUseQuestion(null)} title="Pakai Soal di Ujian" subtitle="Soal disalin ke ujian yang dipilih.">
        {useQuestion && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex flex-wrap gap-1.5 mb-2">
                <Badge tone="gold">{useQuestion.subject}</Badge>
                <Badge tone="slate">{useQuestion.level}</Badge>
                <Badge tone={difficultyTone[useQuestion.difficulty]}>{useQuestion.difficulty}</Badge>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{useQuestion.text}</p>
            </div>
            <Field label="Ujian Tujuan">
              <SearchSelect
                value={examId}
                onChange={setExamId}
                options={data.exams.map((ex) => ({ value: ex.id, label: ex.title, meta: `${ex.type} · ${ex.subject}` }))}
                placeholder="Pilih ujian"
                searchPlaceholder="Cari ujian…"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setUseQuestion(null)}>Batal</Button>
              <Button onClick={copyToExam}><Copy size={15} /> Salin Soal</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!packageEditing} onClose={() => setPackageEditing(null)} title={packageEditing?.id ? "Ubah Paket Soal" : "Buat Paket Soal"} subtitle="Satu paket berisi soal untuk satu mapel dan satu jenjang.">
        {packageEditing && (
          <form onSubmit={submitPackage} className="space-y-4">
            <Field label="Nama paket">
              <input className="input" value={packageEditing.name} onChange={(e) => setPackageEditing({ ...packageEditing, name: e.target.value })} placeholder="Contoh: IPS Kelas 8 Semester 1" />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Mata pelajaran">
                <select className="input" value={packageEditing.subject} onChange={(e) => setPackageEditing({ ...packageEditing, subject: e.target.value })}>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Tujuan / jenjang">
                <select className="input" value={packageEditing.level} onChange={(e) => setPackageEditing({ ...packageEditing, level: e.target.value as QuestionPackage["level"] })}>
                  {levels.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Durasi pengerjaan (menit)">
                <input type="number" min={1} className="input" value={packageEditing.duration ?? 60} onChange={(e) => setPackageEditing({ ...packageEditing, duration: Number(e.target.value) || 1 })} />
              </Field>
              <Field label="Format penilaian">
                <select className="input" value={packageEditing.scoringFormat ?? "Standar"} onChange={(e) => setPackageEditing({ ...packageEditing, scoringFormat: e.target.value as QuestionPackage["scoringFormat"] })}>
                  <option value="Standar">Standar (bobot per tipe / poin)</option>
                  <option value="SNMPTN">Try Out SNMPTN/CPNS (+4 benar, -1 salah, 0 kosong)</option>
                  <option value="IRT">IRT (skor butir 1–5)</option>
                </select>
              </Field>
            </div>
            {(packageEditing.scoringFormat ?? "Standar") === "Standar" && (
              <Field label="Bobot tipe soal (%) — kosongkan untuk memakai poin">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {([["pg", "PG"], ["pgKompleks", "PG Multi"], ["uraian", "Essay"], ["benarSalah", "Benar/Salah"], ["isian", "Isian"]] as const).map(([key, label]) => (
                    <label key={key} className="text-[11px] text-slate-400">
                      {label}
                      <input type="number" min={0} className="input mt-1 py-1.5 text-xs" value={packageEditing.weights?.[key] ?? ""} onChange={(e) => setPackageEditing({ ...packageEditing, weights: { ...packageEditing.weights, [key]: e.target.value === "" ? undefined : Number(e.target.value) } })} />
                    </label>
                  ))}
                </div>
              </Field>
            )}
            <Field label="Keterangan (opsional)">
              <textarea className="input min-h-[70px]" value={packageEditing.description} onChange={(e) => setPackageEditing({ ...packageEditing, description: e.target.value })} placeholder="Contoh: Dipakai untuk PTS semester ganjil." />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setPackageEditing(null)}>Batal</Button>
              <Button type="submit"><FileText size={15} /> Simpan Paket</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
