import { useMemo, useState } from "react";
import {
  HeartPulse, Plus, Minus, Stethoscope, Package, AlertTriangle, CheckCircle2, ArrowRightCircle,
  ClipboardPlus, Ruler, CalendarHeart, Salad, Eye, Trash2, Download,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, SearchSelect, Field, Tabs, EmptyState, Progress, Avatar } from "../components/ui";
import { longDate } from "../lib/format";
import { todayJakarta, useToday } from "../lib/useToday";
import * as XLSX from "xlsx";
import { bmiStatus, bmiTone, bmiValue, lunchScore } from "../lib/bmi";
import ServicePreview from "../components/ServicePreview";
import type { HealthMeasurement, HealthVisit, HealthyLunch, Medicine, MenstrualRecord } from "../types";

const blankVisit = (): HealthVisit => ({
  id: "", studentId: "", date: todayJakarta(), complaint: "", treatment: "",
  medicine: "", officer: "Siti Aminah, S.Kep.", status: "Dirawat", note: "",
});
const blankMedicine = (): Medicine => ({ id: "", name: "", unit: "Tablet", stock: 0, minStock: 10 });
const blankMeasurement = (): HealthMeasurement => ({ id: "", studentId: "", date: todayJakarta(), height: 155, weight: 48, note: "" });
const blankMenstrual = (): MenstrualRecord => ({ id: "", studentId: "", date: todayJakarta(), duration: 5, cycle: "Teratur", complaint: "", note: "" });
const blankLunch = (): HealthyLunch => ({
  id: "", studentId: "", date: todayJakarta(), menu: "", carbohydrate: true, protein: true,
  vegetable: true, fruit: false, drink: "Air", note: "",
});
const officers = ["Siti Aminah, S.Kep.", "Rina Astuti, A.Md.Kep.", "Andi Prasetyo"];

type TabKey = "kunjungan" | "tumbuh" | "menstruasi" | "bekal" | "obat";

export default function Health() {
  const { data, save, remove, notify } = useStore();
  const TODAY = useToday();
  const [view, setView] = useState<TabKey>("kunjungan");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | HealthVisit["status"]>("all");
  const [visit, setVisit] = useState<HealthVisit | null>(null);
  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [measurement, setMeasurement] = useState<HealthMeasurement | null>(null);
  const [menstrual, setMenstrual] = useState<MenstrualRecord | null>(null);
  const [lunch, setLunch] = useState<HealthyLunch | null>(null);
  const [preview, setPreview] = useState(false);
  const [scan, setScan] = useState("");

  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);
  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const studentOptions = useMemo(
    () => data.students.filter((s) => s.status === "Aktif").map((s) => ({ value: s.id, label: s.name, meta: s.nis })),
    [data.students],
  );
  const femaleOptions = useMemo(
    () => data.students.filter((s) => s.status === "Aktif" && s.gender === "P").map((s) => ({ value: s.id, label: s.name, meta: `${classById.get(s.classId)} · ${s.nis}` })),
    [data.students, classById],
  );

  const todayVisits = data.healthVisits.filter((v) => v.date === TODAY);
  const treating = data.healthVisits.filter((v) => v.status === "Dirawat");
  const referrals = data.healthVisits.filter((v) => v.status === "Rujukan");
  const lowStock = data.medicines.filter((m) => m.stock <= m.minStock);

  const visits = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.healthVisits
      .filter((v) => {
        const name = studentById.get(v.studentId)?.name.toLowerCase() ?? "";
        const okQ = !t || name.includes(t) || v.complaint.toLowerCase().includes(t) || v.officer.toLowerCase().includes(t);
        return okQ && (status === "all" || v.status === status);
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [data.healthVisits, studentById, q, status]);

  const medicines = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.medicines.filter((m) => !t || m.name.toLowerCase().includes(t));
  }, [data.medicines, q]);

  /** Pengukuran terakhir tiap siswa, untuk tabel tumbuh kembang. */
  const latestMeasurements = useMemo(() => {
    const map = new Map<string, HealthMeasurement>();
    [...data.healthMeasurements]
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((m) => map.set(m.studentId, m));
    const t = q.trim().toLowerCase();
    return Array.from(map.values())
      .filter((m) => {
        const s = studentById.get(m.studentId);
        return !t || (s?.name.toLowerCase().includes(t) ?? false);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.healthMeasurements, studentById, q]);

  const menstrualShown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...data.menstrualRecords]
      .filter((m) => {
        const s = studentById.get(m.studentId);
        return !t || (s?.name.toLowerCase().includes(t) ?? false);
      })
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 60);
  }, [data.menstrualRecords, studentById, q]);

  const lunchToday = data.healthyLunch.filter((l) => l.date === TODAY);
  const lunchShown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...data.healthyLunch]
      .filter((l) => {
        const s = studentById.get(l.studentId);
        return !t || (s?.name.toLowerCase().includes(t) ?? false);
      })
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 60);
  }, [data.healthyLunch, studentById, q]);

  const scanStudent = (raw: string) => {
    const key = raw.trim().toLowerCase();
    if (!key) return;
    const student = data.students.find((s) => s.nis.toLowerCase() === key || s.nisn?.toLowerCase() === key);
    if (!student) {
      notify(`Kartu "${raw}" tidak dikenali.`, "error");
      return;
    }
    setVisit({ ...blankVisit(), studentId: student.id, date: TODAY });
    notify(`${student.name} dipilih untuk kunjungan UKS.`);
    setScan("");
  };

  const saveVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visit) return;
    if (!visit.studentId) return notify("Pilih siswa pasien.", "error");
    if (!visit.complaint.trim()) return notify("Keluhan wajib diisi.", "error");
    save("healthVisits", { ...visit, id: visit.id || uid("hv") });
    notify(visit.id ? "Data kunjungan diperbarui." : "Kunjungan UKS dicatat.");
    setVisit(null);
  };

  const saveMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medicine) return;
    if (!medicine.name.trim()) return notify("Nama obat wajib diisi.", "error");
    save("medicines", { ...medicine, id: medicine.id || uid("md") });
    notify(medicine.id ? "Data obat diperbarui." : "Obat baru ditambahkan.");
    setMedicine(null);
  };

  const saveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!measurement) return;
    if (!measurement.studentId) return notify("Pilih siswa.", "error");
    if (measurement.height < 80 || measurement.height > 220) return notify("Tinggi badan tidak wajar.", "error");
    if (measurement.weight < 20 || measurement.weight > 150) return notify("Berat badan tidak wajar.", "error");
    save("healthMeasurements", { ...measurement, id: measurement.id || uid("hm") });
    notify("Data tinggi dan berat badan disimpan.");
    setMeasurement(null);
  };

  const saveMenstrual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!menstrual) return;
    if (!menstrual.studentId) return notify("Pilih siswa perempuan.", "error");
    if (menstrual.duration < 1 || menstrual.duration > 15) return notify("Lama menstruasi 1–15 hari.", "error");
    save("menstrualRecords", { ...menstrual, id: menstrual.id || uid("mr") });
    notify("Catatan menstruasi disimpan.");
    setMenstrual(null);
  };

  const saveLunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lunch) return;
    if (!lunch.studentId) return notify("Pilih siswa.", "error");
    if (!lunch.menu.trim()) return notify("Isi menu bekal.", "error");
    save("healthyLunch", { ...lunch, id: lunch.id || uid("hl") });
    notify(`Bekal sehat dicatat. Skor gizi ${lunchScore(lunch)}.`);
    setLunch(null);
  };

  const setVisitStatus = (v: HealthVisit, next: HealthVisit["status"]) => {
    save("healthVisits", { ...v, status: next });
    notify(next === "Selesai" ? "Pasien dinyatakan selesai." : "Pasien dirujuk ke puskesmas.", next === "Selesai" ? "success" : "info");
  };

  const adjustStock = (m: Medicine, delta: number) => {
    if (m.stock + delta < 0) return notify("Stok tidak boleh negatif.", "error");
    save("medicines", { ...m, stock: m.stock + delta });
  };

  const tabAction = () => {
    if (view === "kunjungan") return <Button onClick={() => setVisit(blankVisit())}><ClipboardPlus size={16} /> Catat Kunjungan</Button>;
    if (view === "tumbuh") return <Button onClick={() => setMeasurement(blankMeasurement())}><Ruler size={16} /> Ukur Siswa</Button>;
    if (view === "menstruasi") return <Button onClick={() => setMenstrual(blankMenstrual())}><CalendarHeart size={16} /> Catat Menstruasi</Button>;
    if (view === "bekal") return <Button onClick={() => setLunch(blankLunch())}><Salad size={16} /> Periksa Bekal</Button>;
    return <Button onClick={() => setMedicine(blankMedicine())}><Plus size={16} /> Tambah Obat</Button>;
  };

  const exportHealth = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const classById = new Map(data.classes.map((c) => [c.id, c.name]));
    const studentRow = (id: string) => {
      const s = studentById.get(id);
      return { Siswa: s?.name ?? "", NIS: s?.nis ?? "", Kelas: s ? (classById.get(s.classId) ?? "") : "" };
    };
    let rows: any[] = [];
    let sheet = "Data";
    let file = "kesehatan.xlsx";
    if (view === "kunjungan") {
      rows = data.healthVisits.map((v) => ({
        Tanggal: v.date, ...studentRow(v.studentId), Keluhan: v.complaint, Tindakan: v.treatment,
        Obat: v.medicine, Status: v.status, Petugas: v.officer, Catatan: v.note,
      }));
      sheet = "Kunjungan"; file = "kunjungan-uks.xlsx";
    } else if (view === "tumbuh") {
      rows = data.healthMeasurements.map((m) => ({
        Tanggal: m.date, ...studentRow(m.studentId), "Tinggi (cm)": m.height, "Berat (kg)": m.weight, Catatan: m.note,
      }));
      sheet = "Tumbuh"; file = "tumbuh-kembang.xlsx";
    } else if (view === "menstruasi") {
      rows = data.menstrualRecords.map((m) => ({
        Tanggal: m.date, ...studentRow(m.studentId), "Lama (hari)": m.duration, Siklus: m.cycle,
        Keluhan: m.complaint, Catatan: m.note,
      }));
      sheet = "Menstruasi"; file = "menstruasi.xlsx";
    } else if (view === "bekal") {
      rows = data.healthyLunch.map((l) => ({
        Tanggal: l.date, ...studentRow(l.studentId), Menu: l.menu,
        Karbohidrat: l.carbohydrate ? "Ya" : "Tidak", Protein: l.protein ? "Ya" : "Tidak",
        Sayur: l.vegetable ? "Ya" : "Tidak", Buah: l.fruit ? "Ya" : "Tidak", Minuman: l.drink, Catatan: l.note,
      }));
      sheet = "Bekal"; file = "bekal-sehat.xlsx";
    } else {
      rows = data.medicines.map((m) => ({
        Nama: m.name, Satuan: m.unit, Stok: m.stock, "Stok Minimum": m.minStock,
      }));
      sheet = "Obat"; file = "stok-obat.xlsx";
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheet);
    XLSX.writeFile(wb, file);
    notify("Data kesehatan diekspor ke XLSX.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Layanan"
        title="Unit Kesehatan Sekolah"
        description="Kunjungan, tumbuh kembang, menstruasi, bekal sehat, dan stok obat dalam satu tempat."
        action={
          <>
            <Button variant="ghost" onClick={exportHealth}><Download size={15} /> Ekspor</Button>
            <Button variant="ghost" onClick={() => setPreview(true)}><Eye size={16} /> Pratinjau</Button>
            {tabAction()}
          </>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Kunjungan Hari Ini", v: String(todayVisits.length), i: Stethoscope, tone: "text-sky-300" },
          { l: "Siswa Diukur", v: String(new Set(data.healthMeasurements.map((m) => m.studentId)).size), i: Ruler, tone: "text-emerald-300" },
          { l: "Bekal Sehat Hari Ini", v: String(lunchToday.length), i: Salad, tone: "text-amber-300" },
          { l: "Obat Menipis", v: String(lowStock.length), i: AlertTriangle, tone: "text-rose-300" },
        ].map((s) => (
          <Card key={s.l} className="px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
              <s.i size={15} className="text-slate-500" />
            </div>
            <p className={`text-xl font-semibold mt-1.5 ${s.tone}`}>{s.v}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <Tabs
            value={view}
            onChange={(v) => { setView(v); setQ(""); }}
            tabs={[
              { key: "kunjungan", label: "Kunjungan", count: data.healthVisits.length },
              { key: "tumbuh", label: "Tinggi & Berat" },
              { key: "menstruasi", label: "Menstruasi" },
              { key: "bekal", label: "Bekal Sehat", count: data.healthyLunch.length },
              { key: "obat", label: "Stok Obat", count: data.medicines.length },
            ]}
          />
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder={view === "obat" ? "Cari obat…" : "Cari siswa…"}
            className="w-full lg:w-64 lg:ml-auto"
          />
          {view === "kunjungan" && (
            <form onSubmit={(e) => { e.preventDefault(); scanStudent(scan); }} className="flex gap-2 lg:w-64">
              <input value={scan} onChange={(e) => setScan(e.target.value)} placeholder="Scan NIS siswa" className="input py-2 text-xs" inputMode="numeric" />
              <Button type="submit" variant="ghost" className="shrink-0 px-3 py-2 text-xs">Catat</Button>
            </form>
          )}
          {view === "kunjungan" && (
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input lg:w-40">
              <option value="all">Semua status</option>
              <option value="Dirawat">Dirawat</option>
              <option value="Selesai">Selesai</option>
              <option value="Rujukan">Rujukan</option>
            </select>
          )}
        </div>
      </Card>

      {view === "kunjungan" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[960px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Tanggal</th>
                  <th className="px-4 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">Keluhan</th>
                  <th className="px-4 py-3.5 font-medium">Tindakan</th>
                  <th className="px-4 py-3.5 font-medium">Obat</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visits.slice(0, 60).map((v) => {
                  const s = studentById.get(v.studentId);
                  return (
                    <tr key={v.id} className="table-row">
                      <td className="px-5 py-3 text-slate-400 whitespace-nowrap">{longDate(v.date)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={s?.name ?? "?"} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate">{s?.name ?? "—"}</p>
                            <p className="text-[11px] text-slate-500">{s ? `${s.nis} · ${classById.get(s.classId) ?? ""}` : ""}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{v.complaint}</td>
                      <td className="px-4 py-3 text-slate-400">{v.treatment}</td>
                      <td className="px-4 py-3 text-slate-400">{v.medicine || "—"}</td>
                      <td className="px-4 py-3"><Badge tone={v.status === "Selesai" ? "green" : v.status === "Dirawat" ? "amber" : "red"}>{v.status}</Badge></td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {v.status !== "Selesai" && (
                            <button onClick={() => setVisitStatus(v, "Selesai")} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 text-emerald-300 px-2.5 py-1.5 hover:bg-emerald-500/10">
                              <CheckCircle2 size={12} /> Selesai
                            </button>
                          )}
                          {v.status !== "Rujukan" && (
                            <button onClick={() => setVisitStatus(v, "Rujukan")} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-rose-500/30 text-rose-300 px-2.5 py-1.5 hover:bg-rose-500/10">
                              <ArrowRightCircle size={12} /> Rujuk
                            </button>
                          )}
                          <button onClick={() => setVisit(v)} className="text-[11px] rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]">Ubah</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {visits.length === 0 && <EmptyState title="Belum ada kunjungan" description="Catat kunjungan baru atau ubah filter." />}
        </Card>
      )}

      {view === "tumbuh" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">Tanggal Ukur</th>
                  <th className="px-4 py-3.5 font-medium text-right">Tinggi</th>
                  <th className="px-4 py-3.5 font-medium text-right">Berat</th>
                  <th className="px-4 py-3.5 font-medium">IMT</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {latestMeasurements.slice(0, 60).map((m) => {
                  const s = studentById.get(m.studentId);
                  const bmi = bmiValue(m.height, m.weight);
                  const state = bmiStatus(bmi);
                  return (
                    <tr key={m.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={s?.name ?? "?"} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate">{s?.name ?? "—"}</p>
                            <p className="text-[11px] text-slate-500">{s ? `${classById.get(s.classId)} · ${s.gender === "P" ? "Perempuan" : "Laki-laki"}` : ""}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{longDate(m.date)}</td>
                      <td className="px-4 py-3 text-right text-slate-200">{m.height} cm</td>
                      <td className="px-4 py-3 text-right text-slate-200">{m.weight} kg</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-100 font-medium">{bmi}</span>
                          <Badge tone={bmiTone[state]}>{state}</Badge>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end">
                          <button
                            onClick={() => { remove("healthMeasurements", m.id); notify("Data pengukuran dihapus.", "info"); }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                            aria-label="Hapus pengukuran"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {latestMeasurements.length === 0 && <EmptyState title="Belum ada pengukuran" description="Catat tinggi dan berat badan siswa." />}
          <p className="px-5 py-3 text-[11px] text-slate-500 border-t border-white/[0.06]">
            IMT = berat (kg) ÷ tinggi (m)². Status Kurus &lt; 18,5; Normal 18,5–24,9; Gemuk 25–29,9; Obesitas ≥ 30.
          </p>
        </Card>
      )}

      {view === "menstruasi" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">Tanggal</th>
                  <th className="px-4 py-3.5 font-medium text-center">Lama</th>
                  <th className="px-4 py-3.5 font-medium">Siklus</th>
                  <th className="px-4 py-3.5 font-medium">Keluhan</th>
                  <th className="px-4 py-3.5 font-medium">Catatan</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {menstrualShown.map((m) => {
                  const s = studentById.get(m.studentId);
                  return (
                    <tr key={m.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={s?.name ?? "?"} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate">{s?.name ?? "—"}</p>
                            <p className="text-[11px] text-slate-500">{s ? classById.get(s.classId) : ""}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{longDate(m.date)}</td>
                      <td className="px-4 py-3 text-center text-slate-300">{m.duration} hari</td>
                      <td className="px-4 py-3"><Badge tone={m.cycle === "Teratur" ? "green" : "amber"}>{m.cycle}</Badge></td>
                      <td className="px-4 py-3 text-slate-400">{m.complaint || "—"}</td>
                      <td className="px-4 py-3 text-slate-500">{m.note || "—"}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => { remove("menstrualRecords", m.id); notify("Catatan menstruasi dihapus.", "info"); }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                          aria-label="Hapus catatan menstruasi"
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
          {menstrualShown.length === 0 && <EmptyState title="Belum ada catatan" description="Catat menstruasi siswa perempuan." />}
          <p className="px-5 py-3 text-[11px] text-slate-500 border-t border-white/[0.06]">
            Catatan ini bersifat rahasia. Hanya petugas UKS yang boleh membuka.
          </p>
        </Card>
      )}

      {view === "bekal" && (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                    <th className="px-5 py-3.5 font-medium">Siswa</th>
                    <th className="px-4 py-3.5 font-medium">Tanggal</th>
                    <th className="px-4 py-3.5 font-medium">Menu</th>
                    <th className="px-4 py-3.5 font-medium">Isi Bekal</th>
                    <th className="px-4 py-3.5 font-medium text-right">Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {lunchShown.map((l) => {
                    const s = studentById.get(l.studentId);
                    const score = lunchScore(l);
                    return (
                      <tr key={l.id} className="table-row">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar name={s?.name ?? "?"} size="sm" />
                            <div className="min-w-0">
                              <p className="text-slate-200 truncate">{s?.name ?? "—"}</p>
                              <p className="text-[11px] text-slate-500">{s ? classById.get(s.classId) : ""}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{longDate(l.date)}</td>
                        <td className="px-4 py-3 text-slate-300">{l.menu}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {l.carbohydrate && <Badge tone="amber">Karbohidrat</Badge>}
                            {l.protein && <Badge tone="blue">Protein</Badge>}
                            {l.vegetable && <Badge tone="green">Sayur</Badge>}
                            {l.fruit && <Badge tone="violet">Buah</Badge>}
                            <Badge tone="slate">{l.drink}</Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={`font-semibold ${score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-rose-600"}`}>{score}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {lunchShown.length === 0 && <EmptyState title="Belum ada bekal diperiksa" description="Catat bekal sehat siswa hari ini." />}
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Salad size={16} className="text-emerald-600" />
              <p className="text-sm font-medium text-slate-100">Bekal sehat hari ini</p>
            </div>
            <p className="text-3xl font-semibold text-slate-50 mt-3">{lunchToday.length}</p>
            <p className="text-xs text-slate-500">bekal diperiksa</p>
            <div className="mt-4 space-y-2.5">
              {[
                ["Karbohidrat", lunchToday.filter((l) => l.carbohydrate).length],
                ["Protein", lunchToday.filter((l) => l.protein).length],
                ["Sayur", lunchToday.filter((l) => l.vegetable).length],
                ["Buah", lunchToday.filter((l) => l.fruit).length],
                ["Air putih", lunchToday.filter((l) => l.drink === "Air").length],
              ].map(([label, value]) => (
                <div key={label as string}>
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>{label}</span>
                    <span>{value} siswa</span>
                  </div>
                  <Progress value={lunchToday.length ? (Number(value) / lunchToday.length) * 100 : 0} tone="green" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {view === "obat" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Nama Obat</th>
                  <th className="px-4 py-3.5 font-medium">Satuan</th>
                  <th className="px-4 py-3.5 font-medium">Stok</th>
                  <th className="px-4 py-3.5 font-medium">Batas Minimum</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {medicines.map((m) => {
                  const low = m.stock <= m.minStock;
                  return (
                    <tr key={m.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg border border-white/10 bg-white/[0.03] grid place-items-center"><Package size={15} className="text-slate-400" /></div>
                          <p className="text-slate-200">{m.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{m.unit}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => adjustStock(m, -1)} className="h-6 w-6 grid place-items-center rounded-md border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Kurangi stok"><Minus size={12} /></button>
                          <span className={`w-12 text-center text-sm ${low ? "text-rose-300 font-semibold" : "text-slate-200"}`}>{m.stock}</span>
                          <button onClick={() => adjustStock(m, 1)} className="h-6 w-6 grid place-items-center rounded-md border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Tambah stok"><Plus size={12} /></button>
                        </div>
                        <div className="mt-1.5 w-32"><Progress value={Math.min(100, (m.stock / Math.max(1, m.minStock * 4)) * 100)} tone={low ? "red" : "green"} /></div>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{m.minStock} {m.unit}</td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end items-center gap-2">
                          {low && <Badge tone="red">Menipis</Badge>}
                          <button onClick={() => setMedicine(m)} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]">Ubah</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {medicines.length === 0 && <EmptyState title="Obat tidak ditemukan" description="Coba kata kunci lain." />}
        </Card>
      )}

      <Modal open={!!visit} onClose={() => setVisit(null)} title={visit?.id ? "Ubah Kunjungan UKS" : "Catat Kunjungan UKS"} wide>
        {visit && (
          <form onSubmit={saveVisit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Siswa">
                <SearchSelect value={visit.studentId} onChange={(v) => setVisit({ ...visit, studentId: v })} options={studentOptions} placeholder="Pilih siswa" searchPlaceholder="Cari nama atau NIS siswa…" />
              </Field>
              <Field label="Tanggal">
                <input type="date" className="input" value={visit.date} onChange={(e) => setVisit({ ...visit, date: e.target.value })} />
              </Field>
              <Field label="Keluhan">
                <input className="input" value={visit.complaint} onChange={(e) => setVisit({ ...visit, complaint: e.target.value })} placeholder="Contoh: Demam tinggi" />
              </Field>
              <Field label="Tindakan">
                <input className="input" value={visit.treatment} onChange={(e) => setVisit({ ...visit, treatment: e.target.value })} placeholder="Contoh: Kompres dan istirahat" />
              </Field>
              <Field label="Obat diberikan">
                <select className="input" value={visit.medicine} onChange={(e) => setVisit({ ...visit, medicine: e.target.value })}>
                  <option value="">Tidak ada</option>
                  {data.medicines.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Petugas">
                <select className="input" value={visit.officer} onChange={(e) => setVisit({ ...visit, officer: e.target.value })}>
                  {officers.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select className="input" value={visit.status} onChange={(e) => setVisit({ ...visit, status: e.target.value as HealthVisit["status"] })}>
                  <option value="Dirawat">Dirawat</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Rujukan">Rujukan</option>
                </select>
              </Field>
              <Field label="Catatan">
                <input className="input" value={visit.note} onChange={(e) => setVisit({ ...visit, note: e.target.value })} placeholder="Catatan tambahan" />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setVisit(null)}>Batal</Button>
              <Button type="submit">Simpan Kunjungan</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!measurement} onClose={() => setMeasurement(null)} title="Catat Tinggi & Berat Badan" subtitle="IMT dihitung otomatis.">
        {measurement && (
          <form onSubmit={saveMeasurement} className="space-y-4">
            <Field label="Siswa">
              <SearchSelect value={measurement.studentId} onChange={(v) => setMeasurement({ ...measurement, studentId: v })} options={studentOptions} placeholder="Pilih siswa" searchPlaceholder="Cari nama atau NIS…" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tinggi (cm)">
                <input type="number" min={80} max={220} className="input" value={measurement.height} onChange={(e) => setMeasurement({ ...measurement, height: Number(e.target.value) })} />
              </Field>
              <Field label="Berat (kg)">
                <input type="number" min={20} max={150} className="input" value={measurement.weight} onChange={(e) => setMeasurement({ ...measurement, weight: Number(e.target.value) })} />
              </Field>
              <Field label="Tanggal">
                <input type="date" className="input" value={measurement.date} onChange={(e) => setMeasurement({ ...measurement, date: e.target.value })} />
              </Field>
              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5">
                <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">IMT</p>
                <p className="text-lg font-semibold text-slate-50">
                  {bmiValue(measurement.height, measurement.weight)}
                  <span className="ml-2 text-xs font-normal text-slate-500">{bmiStatus(bmiValue(measurement.height, measurement.weight))}</span>
                </p>
              </div>
            </div>
            <Field label="Catatan (opsional)">
              <input className="input" value={measurement.note} onChange={(e) => setMeasurement({ ...measurement, note: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setMeasurement(null)}>Batal</Button>
              <Button type="submit">Simpan Pengukuran</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!menstrual} onClose={() => setMenstrual(null)} title="Catat Menstruasi" subtitle="Data rahasia, hanya untuk petugas UKS.">
        {menstrual && (
          <form onSubmit={saveMenstrual} className="space-y-4">
            <Field label="Siswa perempuan">
              <SearchSelect value={menstrual.studentId} onChange={(v) => setMenstrual({ ...menstrual, studentId: v })} options={femaleOptions} placeholder="Pilih siswa" searchPlaceholder="Cari nama siswa…" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal mulai">
                <input type="date" className="input" value={menstrual.date} onChange={(e) => setMenstrual({ ...menstrual, date: e.target.value })} />
              </Field>
              <Field label="Lama (hari)">
                <input type="number" min={1} max={15} className="input" value={menstrual.duration} onChange={(e) => setMenstrual({ ...menstrual, duration: Number(e.target.value) })} />
              </Field>
              <Field label="Siklus">
                <select className="input" value={menstrual.cycle} onChange={(e) => setMenstrual({ ...menstrual, cycle: e.target.value as MenstrualRecord["cycle"] })}>
                  <option value="Teratur">Teratur</option>
                  <option value="Tidak teratur">Tidak teratur</option>
                </select>
              </Field>
              <Field label="Keluhan">
                <select className="input" value={menstrual.complaint} onChange={(e) => setMenstrual({ ...menstrual, complaint: e.target.value })}>
                  <option value="">Tidak ada</option>
                  <option value="Nyeri perut">Nyeri perut</option>
                  <option value="Pusing">Pusing</option>
                  <option value="Lemas">Lemas</option>
                </select>
              </Field>
            </div>
            <Field label="Catatan">
              <input className="input" value={menstrual.note} onChange={(e) => setMenstrual({ ...menstrual, note: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setMenstrual(null)}>Batal</Button>
              <Button type="submit">Simpan Catatan</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!lunch} onClose={() => setLunch(null)} title="Periksa Bekal Sehat" subtitle="Centang isi bekal siswa.">
        {lunch && (
          <form onSubmit={saveLunch} className="space-y-4">
            <Field label="Siswa">
              <SearchSelect value={lunch.studentId} onChange={(v) => setLunch({ ...lunch, studentId: v })} options={studentOptions} placeholder="Pilih siswa" searchPlaceholder="Cari nama atau NIS…" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Menu bekal">
                <input className="input" value={lunch.menu} onChange={(e) => setLunch({ ...lunch, menu: e.target.value })} placeholder="Contoh: Nasi + ayam + sayur" />
              </Field>
              <Field label="Minuman">
                <select className="input" value={lunch.drink} onChange={(e) => setLunch({ ...lunch, drink: e.target.value as HealthyLunch["drink"] })}>
                  <option value="Air">Air putih</option>
                  <option value="Susu">Susu</option>
                  <option value="Manis">Minuman manis</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([
                ["carbohydrate", "Karbohidrat"],
                ["protein", "Protein"],
                ["vegetable", "Sayur"],
                ["fruit", "Buah"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5 text-sm text-slate-300">
                  <input type="checkbox" checked={lunch[key]} onChange={(e) => setLunch({ ...lunch, [key]: e.target.checked })} />
                  {label}
                </label>
              ))}
            </div>
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-slate-400">Skor gizi bekal</span>
              <span className="text-lg font-semibold text-emerald-700">{lunchScore(lunch)}</span>
            </div>
            <Field label="Catatan (opsional)">
              <input className="input" value={lunch.note} onChange={(e) => setLunch({ ...lunch, note: e.target.value })} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setLunch(null)}>Batal</Button>
              <Button type="submit">Simpan Bekal</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!medicine} onClose={() => setMedicine(null)} title={medicine?.id ? "Ubah Data Obat" : "Tambah Obat"}>
        {medicine && (
          <form onSubmit={saveMedicine} className="space-y-4">
            <Field label="Nama obat">
              <input className="input" value={medicine.name} onChange={(e) => setMedicine({ ...medicine, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Satuan">
                <input className="input" value={medicine.unit} onChange={(e) => setMedicine({ ...medicine, unit: e.target.value })} />
              </Field>
              <Field label="Stok">
                <input type="number" min={0} className="input" value={medicine.stock} onChange={(e) => setMedicine({ ...medicine, stock: Number(e.target.value) })} />
              </Field>
              <Field label="Minimum">
                <input type="number" min={0} className="input" value={medicine.minStock} onChange={(e) => setMedicine({ ...medicine, minStock: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setMedicine(null)}>Batal</Button>
              <Button type="submit">Simpan Obat</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={preview} onClose={() => setPreview(false)} title="Pratinjau Halaman UKS" subtitle="Ini tampilan yang dilihat siswa. Atur isinya di Pengaturan → Konten Layanan." wide>
        <ServicePreview service="uks" />
      </Modal>
    </div>
  );
}
