import { useState } from "react";
import { Plus, Pencil, Trash2, Download, Users, CalendarDays } from "lucide-react";
import { confirmDialog } from "../lib/dialog";
import { useStore, uid } from "../store";
import { PageHeader, Card, Button, Field, Modal, Badge } from "../components/ui";
import type { Extracurricular, ExtracurricularMember } from "../types";
import { DAYS } from "../lib/bell";
import * as XLSX from "xlsx";

const blankClub = (): Extracurricular => ({
  id: "", name: "", day: "Senin", start: "15:30", end: "17:00",
  location: "", coach: "", description: "",
});

const blankMember = (clubId = ""): ExtracurricularMember => ({
  id: "", extracurricularId: clubId, studentId: "", joined: new Date().toISOString().slice(0, 10), note: "",
});

export default function Extracurriculars() {
  const { data, save, remove, notify } = useStore();
  const [tab, setTab] = useState<"kegiatan" | "anggota" | "ekspor">("kegiatan");
  const [club, setClub] = useState<Extracurricular | null>(null);
  const [member, setMember] = useState<ExtracurricularMember | null>(null);
  const [filterClub, setFilterClub] = useState("");

  const submitClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!club) return;
    if (!club.name.trim()) return notify("Nama ekstrakurikuler wajib diisi.", "error");
    save("extracurriculars", { ...club, id: club.id || uid("ex") });
    notify(club.id ? "Ekstrakurikuler diperbarui." : "Ekstrakurikuler ditambahkan.");
    setClub(null);
  };

  const submitMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    if (!member.extracurricularId || !member.studentId) return notify("Pilih kegiatan dan siswa.", "error");
    const exists = data.extracurricularMembers.some(
      (m) => m.extracurricularId === member.extracurricularId && m.studentId === member.studentId,
    );
    if (exists && !member.id) return notify("Siswa sudah terdaftar di kegiatan ini.", "error");
    save("extracurricularMembers", { ...member, id: member.id || uid("em") });
    notify(member.id ? "Anggota diperbarui." : "Anggota ditambahkan.");
    setMember(null);
  };

  const exportStudents = () => {
    const classMap = new Map(data.classes.map((c) => [c.id, c.name]));
    const clubMap = new Map(data.extracurriculars.map((c) => [c.id, c.name]));
    const memberByStudent = new Map<string, string[]>();
    data.extracurricularMembers.forEach((m) => {
      const name = clubMap.get(m.extracurricularId);
      if (!name) return;
      const list = memberByStudent.get(m.studentId) ?? [];
      list.push(name);
      memberByStudent.set(m.studentId, list);
    });
    const memberStudentIds = new Set(data.extracurricularMembers.map((m) => m.studentId));
    const rows = data.students
      .filter((s) => memberStudentIds.has(s.id))
      .map((s) => ({
        Nama: s.name,
        Kelas: classMap.get(s.classId) ?? "",
        Ekstrakurikuler: (memberByStudent.get(s.id) ?? []).join(", "),
      }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Siswa");
    XLSX.writeFile(wb, "data-siswa-lengkap.xlsx");
    notify("Data siswa diekspor ke XLSX.");
  };

  const membersForClub = (clubId: string) =>
    data.extracurricularMembers.filter((m) => m.extracurricularId === clubId);

  return (
    <div>
      <PageHeader
        eyebrow="Kesiswaan"
        title="Ekstrakurikuler"
        description="Kelola jadwal ekstrakurikuler, anggota yang mengikuti, dan ekspor data siswa."
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { key: "kegiatan", label: "Kegiatan" },
          { key: "anggota", label: "Anggota" },
          { key: "ekspor", label: "Ekspor Data" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`rounded-xl px-4 py-2 text-sm ${tab === t.key ? "bg-gold-500 text-white" : "bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "kegiatan" && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays size={16} className="text-gold-400" />
              <p className="text-sm font-medium text-slate-100">Daftar Ekstrakurikuler</p>
            </div>
            <Button variant="outline" onClick={() => setClub(blankClub())} className="px-3 py-1.5 text-xs">
              <Plus size={13} /> Tambah
            </Button>
          </div>
          <div className="space-y-2">
            {data.extracurriculars.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-200">{c.name}</p>
                  <p className="text-[10px] text-slate-500">
                    {c.day} · {c.start}–{c.end} · {c.location || "Lokasi belum diisi"} · {c.coach || "Pelatih belum diisi"}
                  </p>
                  {c.description && <p className="text-[10px] text-slate-500 truncate">{c.description}</p>}
                </div>
                <Badge tone="gold">{membersForClub(c.id).length} anggota</Badge>
                <button onClick={() => setClub(c)} className="text-slate-400 hover:text-sky-300 p-1"><Pencil size={12} /></button>
                <button onClick={async () => {
                  if (!(await confirmDialog({ title: `Hapus ekstrakurikuler ${c.name}?`, tone: "danger", confirmLabel: "Hapus" }))) return;
                  remove("extracurriculars", c.id);
                  notify("Ekstrakurikuler dihapus.", "info");
                }} className="text-slate-400 hover:text-rose-400 p-1"><Trash2 size={12} /></button>
              </div>
            ))}
            {data.extracurriculars.length === 0 && <p className="text-xs text-slate-500">Belum ada ekstrakurikuler.</p>}
          </div>
        </Card>
      )}

      {tab === "anggota" && (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-gold-400" />
              <p className="text-sm font-medium text-slate-100">Anggota Ekstrakurikuler</p>
            </div>
            <Button variant="outline" onClick={() => setMember(blankMember(filterClub))} className="px-3 py-1.5 text-xs">
              <Plus size={13} /> Tambah Anggota
            </Button>
          </div>

          <label className="mb-3 block">
            <span className="label">Filter kegiatan</span>
            <select className="input" value={filterClub} onChange={(e) => setFilterClub(e.target.value)}>
              <option value="">Semua kegiatan</option>
              {data.extracurriculars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>

          <div className="space-y-2">
            {data.extracurricularMembers
              .filter((m) => !filterClub || m.extracurricularId === filterClub)
              .map((m) => {
                const clubItem = data.extracurriculars.find((c) => c.id === m.extracurricularId);
                const student = data.students.find((s) => s.id === m.studentId);
                return (
                  <div key={m.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-200">{student?.name ?? "Siswa"} · {clubItem?.name ?? "Kegiatan"}</p>
                      <p className="text-[10px] text-slate-500">{m.joined}{m.note ? ` · ${m.note}` : ""}</p>
                    </div>
                    <button onClick={() => setMember(m)} className="text-slate-400 hover:text-sky-300 p-1"><Pencil size={12} /></button>
                    <button onClick={async () => {
                      if (!(await confirmDialog({ title: "Hapus anggota ini?", tone: "danger", confirmLabel: "Hapus" }))) return;
                      remove("extracurricularMembers", m.id);
                      notify("Anggota dihapus.", "info");
                    }} className="text-slate-400 hover:text-rose-400 p-1"><Trash2 size={12} /></button>
                  </div>
                );
              })}
            {data.extracurricularMembers.filter((m) => !filterClub || m.extracurricularId === filterClub).length === 0 && (
              <p className="text-xs text-slate-500">Belum ada anggota.</p>
            )}
          </div>
        </Card>
      )}

      {tab === "ekspor" && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Download size={16} className="text-gold-400" />
            <p className="text-sm font-medium text-slate-100">Ekspor Data Siswa Lengkap</p>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Mengekspor seluruh data siswa, termasuk ekstrakurikuler yang diikuti, ke file XLSX.
          </p>
          <Button onClick={exportStudents}><Download size={15} /> Ekspor XLSX</Button>
        </Card>
      )}

      <Modal open={!!club} onClose={() => setClub(null)} title={club?.id ? "Ubah Ekstrakurikuler" : "Ekstrakurikuler Baru"} subtitle="Jadwal dan data kegiatan.">
        {club && (
          <form onSubmit={submitClub} className="space-y-4">
            <Field label="Nama kegiatan"><input className="input" value={club.name} onChange={(e) => setClub({ ...club, name: e.target.value })} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Hari">
                <select className="input" value={club.day} onChange={(e) => setClub({ ...club, day: e.target.value as Extracurricular["day"] })}>
                  {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label="Mulai"><input type="time" className="input" value={club.start} onChange={(e) => setClub({ ...club, start: e.target.value })} /></Field>
              <Field label="Selesai"><input type="time" className="input" value={club.end} onChange={(e) => setClub({ ...club, end: e.target.value })} /></Field>
            </div>
            <Field label="Lokasi"><input className="input" value={club.location} onChange={(e) => setClub({ ...club, location: e.target.value })} placeholder="Lapangan / ruang" /></Field>
            <Field label="Pelatih"><input className="input" value={club.coach} onChange={(e) => setClub({ ...club, coach: e.target.value })} placeholder="Nama pelatih" /></Field>
            <Field label="Keterangan"><textarea className="input min-h-[70px]" value={club.description} onChange={(e) => setClub({ ...club, description: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setClub(null)}>Batal</Button>
              <Button type="submit"><Plus size={15} /> Simpan</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!member} onClose={() => setMember(null)} title={member?.id ? "Ubah Anggota" : "Tambah Anggota"} subtitle="Daftarkan siswa ke ekstrakurikuler.">
        {member && (
          <form onSubmit={submitMember} className="space-y-4">
            <Field label="Kegiatan">
              <select className="input" value={member.extracurricularId} onChange={(e) => setMember({ ...member, extracurricularId: e.target.value })}>
                <option value="">Pilih kegiatan</option>
                {data.extracurriculars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Siswa">
              <select className="input" value={member.studentId} onChange={(e) => setMember({ ...member, studentId: e.target.value })}>
                <option value="">Pilih siswa</option>
                {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.nis})</option>)}
              </select>
            </Field>
            <Field label="Tanggal bergabung"><input type="date" className="input" value={member.joined} onChange={(e) => setMember({ ...member, joined: e.target.value })} /></Field>
            <Field label="Keterangan"><input className="input" value={member.note} onChange={(e) => setMember({ ...member, note: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setMember(null)}>Batal</Button>
              <Button type="submit"><Plus size={15} /> Simpan</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}