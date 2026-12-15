import { useMemo, useState } from "react";
import {
  ShieldAlert, Award, Plus, Trash2, BellRing, Users2, Search, AlertTriangle, Send, Download,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, Field, SearchSelect, SearchInput, EmptyState, Avatar, Progress, Tabs } from "../components/ui";
import { longDate } from "../lib/format";
import { todayJakarta, useToday } from "../lib/useToday";
import * as XLSX from "xlsx";
import type { ConductRecord } from "../types";

const tiers = [25, 50, 75, 100];

const violationPresets: [string, number][] = [
  ["Terlambat masuk kelas", 5],
  ["Tidak memakai atribut lengkap", 5],
  ["Tidak mengerjakan tugas", 3],
  ["Menggunakan HP saat KBM", 5],
  ["Berkata kasar", 10],
  ["Membolos jam pelajaran", 15],
  ["Merusak fasilitas sekolah", 15],
  ["Berkelahi", 25],
];

const achievementPresets: [string, number][] = [
  ["Petugas upacara", 5],
  ["Membantu guru", 5],
  ["Juara class meeting", 8],
  ["Pengurus OSIS", 10],
  ["Hafalan juz 30", 10],
  ["Juara lomba tingkat kota", 20],
];

const blank = (): ConductRecord => ({
  id: "",
  studentId: "",
  date: todayJakarta(),
  kind: "Pelanggaran",
  category: violationPresets[0][0],
  points: violationPresets[0][1],
  note: "",
  recordedBy: "Guru Piket",
});

export default function Conduct() {
  const { data, save, remove, notify } = useStore();
  const TODAY = useToday();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | "Pelanggaran" | "Prestasi">("all");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<ConductRecord>(blank());
  /** Kategori tata tertib yang diketik manual oleh guru. */
  const [manual, setManual] = useState(false);

  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);

  const totals = useMemo(() => {
    const map = new Map<string, { pelanggaran: number; prestasi: number }>();
    data.conductRecords.forEach((r) => {
      const row = map.get(r.studentId) ?? { pelanggaran: 0, prestasi: 0 };
      if (r.kind === "Pelanggaran") row.pelanggaran += r.points;
      else row.prestasi += r.points;
      map.set(r.studentId, row);
    });
    return map;
  }, [data.conductRecords]);

  const ranked = useMemo(() => {
    return data.students
      .map((s) => {
        const t = totals.get(s.id) ?? { pelanggaran: 0, prestasi: 0 };
        return { student: s, ...t, saldo: t.prestasi - t.pelanggaran };
      })
      .filter((s) => s.pelanggaran > 0 || s.prestasi > 0)
      .sort((a, b) => b.pelanggaran - a.pelanggaran);
  }, [data.students, totals]);

  const attention = ranked.filter((r) => r.pelanggaran >= tiers[0]).slice(0, 6);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...data.conductRecords]
      .filter((r) => {
        const s = studentById.get(r.studentId);
        const okQ = !t || (s?.name ?? "").toLowerCase().includes(t) || r.category.toLowerCase().includes(t);
        return okQ && (kind === "all" || r.kind === kind);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [data.conductRecords, q, kind, studentById]);

  const totalViolation = data.conductRecords.filter((r) => r.kind === "Pelanggaran").reduce((a, b) => a + b.points, 0);
  const totalAchievement = data.conductRecords.filter((r) => r.kind === "Prestasi").reduce((a, b) => a + b.points, 0);
  const notices = data.parentNotices.filter((n) => n.category === "Tata Tertib").length;

  const openAdd = (studentId = "") => {
    setDraft({ ...blank(), studentId });
    setManual(false);
    setAdding(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.studentId) return notify("Pilih siswa dulu.", "error");
    if (!draft.category.trim()) return notify("Kategori poin wajib diisi.", "error");
    if (draft.points <= 0) return notify("Poin harus lebih dari nol.", "error");

    const before = totals.get(draft.studentId)?.pelanggaran ?? 0;
    const record: ConductRecord = { ...draft, id: draft.id || uid("cr"), date: TODAY };
    save("conductRecords", record);

    const after = before + (record.kind === "Pelanggaran" ? record.points : 0);
    const crossed = record.kind === "Pelanggaran" && tiers.some((t) => before < t && after >= t);
    const student = studentById.get(record.studentId);
    if (crossed && student) {
      save("parentNotices", {
        id: uid("pn"),
        studentId: student.id,
        date: TODAY,
        channel: "WhatsApp",
        category: "Tata Tertib",
        message: `Yth. ${student.parentName || "Bapak/Ibu"}, total poin pelanggaran ${student.name} mencapai ${after} poin. Mohon hadir di sekolah untuk pembinaan bersama wali kelas. Terima kasih.`,
        status: "Terkirim",
      });
      notify(`${record.points} poin dicatat. Poin ${after} — notifikasi orang tua terkirim.`);
    } else {
      notify(`${record.points} poin ${record.kind.toLowerCase()} dicatat untuk ${student?.name ?? "siswa"}.`);
    }
    setAdding(false);
  };

  const sendNotice = (studentId: string) => {
    const student = studentById.get(studentId);
    const total = totals.get(studentId)?.pelanggaran ?? 0;
    if (!student) return;
    save("parentNotices", {
      id: uid("pn"),
      studentId,
      date: TODAY,
      channel: "WhatsApp",
      category: "Tata Tertib",
      message: `Yth. ${student.parentName || "Bapak/Ibu"}, ${student.name} memiliki total ${total} poin pelanggaran. Mohon kerja sama orang tua untuk pembinaan di rumah. Terima kasih.`,
      status: "Terkirim",
    });
    notify(`Notifikasi tata tertib terkirim ke orang tua ${student.name}.`);
  };

  const exportConduct = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const classById = new Map(data.classes.map((c) => [c.id, c.name]));
    const rows = data.conductRecords.map((r) => {
      const s = studentById.get(r.studentId);
      return {
        Tanggal: r.date, Siswa: s?.name ?? "", NIS: s?.nis ?? "",
        Kelas: s ? (classById.get(s.classId) ?? "") : "", Jenis: r.kind, Kategori: r.category,
        Poin: r.points, Petugas: r.recordedBy, Catatan: r.note,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Tata Tertib");
    XLSX.writeFile(wb, "poin-tata-tertib.xlsx");
    notify("Data tata tertib diekspor ke XLSX.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Kesiswaan"
        title="Poin Tata Tertib"
        description="Catat pelanggaran dan prestasi siswa. Sistem mengirim notifikasi orang tua otomatis saat poin pelanggaran menembus 25, 50, 75, atau 100."
        action={<><Button variant="ghost" onClick={exportConduct}><Download size={15} /> Ekspor</Button><Button onClick={() => openAdd()}><Plus size={16} /> Catat Poin</Button></>}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Poin Pelanggaran", v: String(totalViolation), i: ShieldAlert, tone: "text-rose-600" },
          { l: "Poin Prestasi", v: String(totalAchievement), i: Award, tone: "text-emerald-600" },
          { l: "Siswa ≥ 25 Poin", v: String(attention.length || ranked.filter((r) => r.pelanggaran >= 25).length), i: AlertTriangle, tone: "text-amber-600" },
          { l: "Notifikasi Terkirim", v: String(notices), i: BellRing, tone: "text-sky-600" },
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

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="space-y-5">
          <Card className="p-4 md:p-5">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
              <Tabs
                value={kind}
                onChange={setKind}
                tabs={[
                  { key: "all", label: "Semua", count: data.conductRecords.length },
                  { key: "Pelanggaran", label: "Pelanggaran" },
                  { key: "Prestasi", label: "Prestasi" },
                ]}
              />
              <SearchInput value={q} onChange={setQ} placeholder="Cari siswa atau kategori…" className="w-full lg:w-64 lg:ml-auto" />
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                    <th className="px-5 py-3.5 font-medium">Siswa</th>
                    <th className="px-4 py-3.5 font-medium">Kategori</th>
                    <th className="px-4 py-3.5 font-medium text-center">Poin</th>
                    <th className="px-4 py-3.5 font-medium">Tanggal</th>
                    <th className="px-4 py-3.5 font-medium">Petugas</th>
                    <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const s = studentById.get(r.studentId);
                    return (
                      <tr key={r.id} className="table-row">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={s?.name ?? "?"} size="sm" />
                            <div className="min-w-0">
                              <p className="text-slate-200 truncate">{s?.name ?? "—"}</p>
                              <p className="text-[11px] text-slate-500">{s ? className.get(s.classId) : "—"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={r.kind === "Pelanggaran" ? "red" : "green"}>{r.kind}</Badge>
                          <p className="text-[11px] text-slate-400 mt-1">{r.category}</p>
                        </td>
                        <td className={`px-4 py-3 text-center font-semibold ${r.kind === "Pelanggaran" ? "text-rose-600" : "text-emerald-600"}`}>
                          {r.kind === "Pelanggaran" ? "+" : "+"}{r.points}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{longDate(r.date)}</td>
                        <td className="px-4 py-3 text-xs text-slate-400">{r.recordedBy}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => { remove("conductRecords", r.id); notify("Catatan poin dihapus.", "info"); }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                            aria-label="Hapus catatan"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {shown.length === 0 && <EmptyState title="Belum ada catatan" description="Catat poin pelanggaran atau prestasi siswa." />}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><AlertTriangle size={15} className="text-amber-600" /> Perlu perhatian</p>
              <Badge tone="amber">≥ 25 poin</Badge>
            </div>
            <div className="mt-4 space-y-3">
              {attention.map((r) => (
                <div key={r.student.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.student.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-200 truncate">{r.student.name}</p>
                      <p className="text-[10px] text-slate-500">{className.get(r.student.classId)}</p>
                    </div>
                    <span className="text-sm font-semibold text-rose-600">{r.pelanggaran}</span>
                  </div>
                  <div className="mt-2">
                    <Progress value={Math.min(100, (r.pelanggaran / 100) * 100)} tone={r.pelanggaran >= 75 ? "red" : "gold"} />
                  </div>
                  <button
                    onClick={() => sendNotice(r.student.id)}
                    className="mt-2 inline-flex items-center gap-1 text-[10px] text-sky-700 hover:text-sky-800"
                  >
                    <Send size={11} /> Kirim notifikasi orang tua
                  </button>
                </div>
              ))}
              {attention.length === 0 && (
                <p className="text-xs text-slate-500">Belum ada siswa dengan poin 25 atau lebih.</p>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-medium text-slate-100 inline-flex items-center gap-2"><Award size={15} className="text-emerald-600" /> Prestasi teratas</p>
            <div className="mt-3 space-y-2.5">
              {[...ranked].filter((r) => r.prestasi > 0).sort((a, b) => b.prestasi - a.prestasi).slice(0, 5).map((r, i) => (
                <div key={r.student.id} className="flex items-center gap-2.5">
                  <span className="w-5 text-[11px] text-slate-500">{i + 1}</span>
                  <Avatar name={r.student.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-200 truncate">{r.student.name}</p>
                    <p className="text-[10px] text-slate-500">{className.get(r.student.classId)}</p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600">{r.prestasi}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-gold-500/25 bg-gold-500/[0.05] p-3">
              <p className="text-[11px] font-medium text-gold-300 inline-flex items-center gap-1.5"><Users2 size={12} /> Saldo poin</p>
              <p className="text-[10px] text-slate-500 mt-1">Saldo = poin prestasi dikurangi poin pelanggaran. Gunakan sebagai bahan pembinaan, bukan hukuman.</p>
            </div>
          </Card>
        </div>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Catat Poin Siswa" subtitle="Pilih jenis, kategori, dan jumlah poin.">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Siswa">
            <SearchSelect
              value={draft.studentId}
              onChange={(v) => setDraft({ ...draft, studentId: v })}
              options={data.students.filter((s) => s.status === "Aktif").map((s) => ({
                value: s.id,
                label: s.name,
                meta: `${className.get(s.classId) ?? "—"} · ${s.nis}`,
              }))}
              placeholder="Pilih siswa"
              searchPlaceholder="Cari nama atau NIS…"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            {(["Pelanggaran", "Prestasi"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  const presets = k === "Pelanggaran" ? violationPresets : achievementPresets;
                  setDraft({ ...draft, kind: k, category: presets[0][0], points: presets[0][1] });
                }}
                className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                  draft.kind === k
                    ? k === "Pelanggaran"
                      ? "border-rose-500 bg-rose-500/10 text-rose-700"
                      : "border-emerald-500 bg-emerald-500/10 text-emerald-700"
                    : "border-white/10 text-slate-400 hover:bg-white/[0.04]"
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_110px] gap-3">
            <Field label="Kategori">
              <select
                className="input"
                value={manual ? "__other" : draft.category}
                onChange={(e) => {
                  if (e.target.value === "__other") {
                    setManual(true);
                    setDraft({ ...draft, category: "" });
                    return;
                  }
                  const presets = draft.kind === "Pelanggaran" ? violationPresets : achievementPresets;
                  const found = presets.find(([name]) => name === e.target.value);
                  setManual(false);
                  setDraft({ ...draft, category: e.target.value, points: found?.[1] ?? draft.points });
                }}
              >
                {(draft.kind === "Pelanggaran" ? violationPresets : achievementPresets).map(([name]) => (
                  <option key={name} value={name}>{name}</option>
                ))}
                <option value="__other">Lainnya — ketik manual…</option>
              </select>
            </Field>
            <Field label="Poin">
              <input type="number" min={1} max={100} className="input" value={draft.points} onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })} />
            </Field>
          </div>

          {manual && (
            <Field label="Kategori manual">
              <input
                className="input"
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                placeholder="Contoh: Membawa sepeda ke sekolah tanpa izin"
              />
            </Field>
          )}

          <Field label="Catatan (opsional)">
            <textarea className="input min-h-[80px]" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Kronologi singkat…" />
          </Field>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] text-slate-400">
            <p className="inline-flex items-center gap-1.5 text-slate-300"><BellRing size={12} className="text-gold-400" /> Notifikasi otomatis</p>
            <p className="mt-1">Pesan ke orang tua dikirim saat total poin pelanggaran melewati 25, 50, 75, atau 100.</p>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Batal</Button>
            <Button type="submit"><Plus size={15} /> Simpan Poin</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
