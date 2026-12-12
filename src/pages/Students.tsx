import { useMemo, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Eye, Download, ChevronLeft, ChevronRight, Phone } from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, Field, Avatar, EmptyState, Progress, Tabs } from "../components/ui";
import * as XLSX from "xlsx";
import { importStudentWorkbook } from "../lib/studentImport";
import { longDate, shortRupiah } from "../lib/format";
import { finalScore, gradeLetter, type Student } from "../types";

const blank = (): Student => ({
  id: "", nis: "", name: "", gender: "L", classId: "", birthDate: "", phone: "",
  address: "", parentName: "", status: "Aktif", joined: "2025-07-15",
});

export default function Students() {
  const { data, save, remove, replace, notify } = useStore();
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [statusTab, setStatusTab] = useState<"Semua" | "Aktif" | "Lulus" | "Pindah" | "Cuti">("Semua");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Student | null>(null);
  const [detail, setDetail] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const perPage = 10;

  const filtered = useMemo(() => {
    const term = q.toLowerCase();
    return data.students.filter((s) => {
      const okQ = !term || s.name.toLowerCase().includes(term) || s.nis.includes(term) || s.parentName.toLowerCase().includes(term);
      const okC = classFilter === "all" || s.classId === classFilter;
      const okS = statusTab === "Semua" || s.status === statusTab;
      return okQ && okC && okS;
    });
  }, [data.students, q, classFilter, statusTab]);

  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = filtered.slice((Math.min(page, pages) - 1) * perPage, Math.min(page, pages) * perPage);
  const className = (id: string) => data.classes.find((c) => c.id === id)?.name ?? "—";

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name || !editing.nis || !editing.classId) {
      notify("Nama, NIS, dan kelas wajib diisi.", "error");
      return;
    }
    save("students", { ...editing, id: editing.id || uid("s") });
    notify(editing.id ? "Data siswa diperbarui." : "Siswa baru ditambahkan.");
    setEditing(null);
  };

  const detailGrades = detail ? data.grades.filter((g) => g.studentId === detail.id) : [];
  const detailAvg = detailGrades.length ? detailGrades.reduce((a, b) => a + finalScore(b), 0) / detailGrades.length : 0;
  const detailAtt = detail ? data.attendance.filter((a) => a.studentId === detail.id) : [];
  const detailAttRate = detailAtt.length
    ? Math.round((detailAtt.filter((a) => a.status === "Hadir").length / detailAtt.length) * 100)
    : 0;

  const exportCsv = () => {
    const rows = filtered.map((s) => ({
      NIS: s.nis, Nama: s.name, Kelas: className(s.classId), "L/P": s.gender,
      "Orang Tua": s.parentName, Telepon: s.phone, Status: s.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Siswa");
    XLSX.writeFile(wb, "data-siswa.xlsx");
    notify("Data siswa diekspor ke XLSX.", "info");
  };

  const importExcel = async (file: File) => {
    setBusy(true);
    try {
      await importStudentWorkbook(file, data, replace, notify);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Gagal membaca file.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akademik"
        title="Data Siswa"
        description="Kelola profil, kelas, orang tua, dan status seluruh siswa dalam satu tempat."
        action={
          <>
            <Button variant="ghost" onClick={exportCsv}><Download size={15} /> Ekspor</Button>
            <Button variant="ghost" disabled={busy} onClick={() => fileRef.current?.click()}><Download size={15} /> {busy ? "Membaca…" : "Impor Excel"}</Button>
            <Button onClick={() => setEditing(blank())}><Plus size={16} /> Tambah Siswa</Button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importExcel(f);
                e.target.value = "";
              }}
            />
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { l: "Total Terdaftar", v: data.students.length },
          { l: "Siswa Aktif", v: data.students.filter((s) => s.status === "Aktif").length },
          { l: "Laki-laki", v: data.students.filter((s) => s.gender === "L").length },
          { l: "Perempuan", v: data.students.filter((s) => s.gender === "P").length },
        ].map((s) => (
          <Card key={s.l} className="px-5 py-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
            <p className="text-2xl font-semibold text-slate-50 mt-1">{s.v}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 md:p-5 flex flex-col xl:flex-row xl:items-center gap-3 border-b border-white/[0.06]">
          <Tabs
            value={statusTab}
            onChange={(v) => { setStatusTab(v); setPage(1); }}
            tabs={[
              { key: "Semua", label: "Semua", count: data.students.length },
              { key: "Aktif", label: "Aktif", count: data.students.filter((s) => s.status === "Aktif").length },
              { key: "Lulus", label: "Lulus", count: data.students.filter((s) => s.status === "Lulus").length },
              { key: "Pindah", label: "Pindah", count: data.students.filter((s) => s.status === "Pindah").length },
            ]}
          />
          <div className="flex flex-col sm:flex-row gap-3 xl:ml-auto">
            <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Cari nama, NIS, orang tua…" className="w-full sm:w-72" />
            <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setPage(1); }} className="input sm:w-44">
              <option value="all">Semua kelas</option>
              {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[880px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                <th className="px-5 py-3.5 font-medium">Siswa</th>
                <th className="px-4 py-3.5 font-medium">Kelas</th>
                <th className="px-4 py-3.5 font-medium">Orang Tua</th>
                <th className="px-4 py-3.5 font-medium">Kontak</th>
                <th className="px-4 py-3.5 font-medium">Terdaftar</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {current.map((s) => (
                <tr key={s.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} size="sm" />
                      <div>
                        <p className="text-slate-100">{s.name}</p>
                        <p className="text-[11px] text-slate-500">{s.nis} · {s.gender === "L" ? "Laki-laki" : "Perempuan"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300 whitespace-nowrap">{className(s.classId)}</td>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{s.parentName}</td>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{s.phone}</td>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{longDate(s.joined)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={s.status === "Aktif" ? "green" : s.status === "Lulus" ? "blue" : s.status === "Pindah" ? "amber" : "slate"}>{s.status}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setDetail(s)} className="p-2 rounded-lg text-slate-400 hover:text-gold-300 hover:bg-white/[0.06]" title="Lihat"><Eye size={15} /></button>
                      <button onClick={() => setEditing(s)} className="p-2 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-white/[0.06]" title="Ubah"><Pencil size={15} /></button>
                      <button onClick={() => setDeleting(s)} className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-white/[0.06]" title="Hapus"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && <EmptyState title="Tidak ada siswa" description="Ubah kata kunci atau filter, lalu coba lagi." />}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-4 border-t border-white/[0.06]">
          <p className="text-xs text-slate-500">
            Menampilkan {filtered.length ? (Math.min(page, pages) - 1) * perPage + 1 : 0}–{Math.min(Math.min(page, pages) * perPage, filtered.length)} dari {filtered.length} siswa
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1} className="p-2 rounded-lg border border-white/10 text-slate-400 disabled:opacity-40 hover:bg-white/[0.05]"><ChevronLeft size={15} /></button>
            <span className="text-xs text-slate-400 min-w-16 text-center">{Math.min(page, pages)} / {pages}</span>
            <button onClick={() => setPage(Math.min(pages, page + 1))} disabled={page >= pages} className="p-2 rounded-lg border border-white/10 text-slate-400 disabled:opacity-40 hover:bg-white/[0.05]"><ChevronRight size={15} /></button>
          </div>
        </div>
      </Card>

      {/* Form modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Data Siswa" : "Tambah Siswa"} subtitle="Lengkapi data pokok siswa." wide>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Nama Lengkap"><input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nama siswa" /></Field>
              <Field label="NIS"><input className="input" value={editing.nis} onChange={(e) => setEditing({ ...editing, nis: e.target.value })} placeholder="Nomor induk siswa" /></Field>
              <Field label="Kelas">
                <select className="input" value={editing.classId} onChange={(e) => setEditing({ ...editing, classId: e.target.value })}>
                  <option value="">Pilih kelas</option>
                  {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Jenis Kelamin">
                <select className="input" value={editing.gender} onChange={(e) => setEditing({ ...editing, gender: e.target.value as "L" | "P" })}>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </Field>
              <Field label="Tanggal Lahir"><input type="date" className="input" value={editing.birthDate} onChange={(e) => setEditing({ ...editing, birthDate: e.target.value })} /></Field>
              <Field label="Telepon"><input className="input" value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="08xx" /></Field>
              <Field label="Nama Orang Tua"><input className="input" value={editing.parentName} onChange={(e) => setEditing({ ...editing, parentName: e.target.value })} /></Field>
              <Field label="Status">
                <select className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as Student["status"] })}>
                  {["Aktif", "Lulus", "Pindah", "Cuti"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Alamat"><textarea className="input min-h-20" value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Profil Siswa" subtitle={detail?.nis} wide>
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={detail.name} size="lg" />
              <div>
                <p className="font-display text-2xl text-slate-50">{detail.name}</p>
                <p className="text-sm text-slate-400">{className(detail.classId)} · {detail.gender === "L" ? "Laki-laki" : "Perempuan"}</p>
              </div>
              <Badge tone={detail.status === "Aktif" ? "green" : "amber"}>{detail.status}</Badge>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Rata-rata</p>
                <p className="text-xl text-gold-300 mt-1">{detailAvg.toFixed(1)} <span className="text-xs text-slate-500">({gradeLetter(detailAvg)})</span></p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Kehadiran</p>
                <p className="text-xl text-emerald-300 mt-1">{detailAttRate}%</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Guru Wali</p>
                <p className="mt-1 truncate text-sm text-slate-200">
                  {data.teachers.find((t) => t.id === detail.mentorId)?.name ?? "—"}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ["NIS", detail.nis], ["Tanggal lahir", longDate(detail.birthDate)],
                ["Orang tua", detail.parentName], ["Telepon", detail.phone],
                ["Alamat", detail.address], ["Terdaftar", longDate(detail.joined)],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">{k}</p>
                  <p className="text-slate-200 mt-0.5">{v}</p>
                </div>
              ))}
            </div>

            <div>
              <p className="label">Nilai per Mata Pelajaran</p>
              <div className="space-y-2.5">
                {detailGrades.map((g) => {
                  const f = finalScore(g);
                  return (
                    <div key={g.id} className="flex items-center gap-3">
                      <span className="text-xs text-slate-400 w-32 shrink-0 truncate">{g.subject}</span>
                      <Progress value={f} tone={f >= 80 ? "green" : f >= 70 ? "gold" : "red"} />
                      <span className="text-xs text-slate-200 w-8 text-right">{f}</span>
                    </div>
                  );
                })}
                {detailGrades.length === 0 && <p className="text-sm text-slate-500">Belum ada nilai.</p>}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDetail(null)}>Tutup</Button>
              <Button variant="outline" onClick={() => { setEditing(detail); setDetail(null); }}><Phone size={14} /> Ubah Data</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete confirm */}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Hapus siswa?" subtitle="Tindakan ini tidak dapat dibatalkan.">
        {deleting && (
          <div>
            <p className="text-sm text-slate-300">Data <span className="text-slate-100 font-medium">{deleting.name}</span> akan dihapus dari sistem.</p>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="ghost" onClick={() => setDeleting(null)}>Batal</Button>
              <Button variant="danger" onClick={() => { remove("students", deleting.id); notify("Siswa dihapus.", "info"); setDeleting(null); }}>Hapus</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
