import { useState } from "react";
import { Save, RotateCcw, ShieldCheck, Database, School, Info } from "lucide-react";
import { useStore } from "../store";
import { PageHeader, Card, Badge, Button, Field, Modal } from "../components/ui";

export default function Settings() {
  const { data, setProfile, reset, notify } = useStore();
  const [form, setForm] = useState(data.profile);
  const [confirmReset, setConfirmReset] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfile(form);
    notify("Profil sekolah diperbarui.");
  };

  return (
    <div>
      <PageHeader eyebrow="Sistem" title="Pengaturan" description="Atur identitas sekolah, tahun ajaran, dan data aplikasi." />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 p-5 md:p-6">
          <div className="flex items-center gap-2 mb-5">
            <School size={17} className="text-gold-400" />
            <h3 className="font-display text-xl text-slate-50">Profil Sekolah</h3>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Nama Sekolah"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Akreditasi"><input className="input" value={form.accreditation} onChange={(e) => setForm({ ...form, accreditation: e.target.value })} /></Field>
              <Field label="Kepala Sekolah" className="sm:col-span-2"><input className="input" value={form.headmaster} onChange={(e) => setForm({ ...form, headmaster: e.target.value })} /></Field>
              <Field label="Slogan" className="sm:col-span-2"><input className="input" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></Field>
              <Field label="Telepon"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="Email"><input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label="Alamat" className="sm:col-span-2"><textarea className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
              <Field label="Tahun Ajaran"><input className="input" value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} /></Field>
              <Field label="Semester">
                <select className="input" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
                  <option>Ganjil</option><option>Genap</option>
                </select>
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit"><Save size={15} /> Simpan Perubahan</Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Database size={17} className="text-gold-400" />
              <h3 className="font-display text-xl text-slate-50">Data Aplikasi</h3>
            </div>
            <div className="space-y-2.5 text-sm">
              {[
                ["Siswa", data.students.length], ["Guru", data.teachers.length], ["Kelas", data.classes.length],
                ["Jadwal", data.schedule.length], ["Nilai", data.grades.length], ["Presensi", data.attendance.length],
                ["Buku", data.books.length], ["Pengumuman", data.announcements.length],
              ].map(([k, v]) => (
                <div key={k as string} className="flex items-center justify-between">
                  <span className="text-slate-400">{k}</span>
                  <span className="text-slate-200">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-white/[0.06]">
              <Button variant="danger" className="w-full" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Kembalikan Data Contoh</Button>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck size={17} className="text-emerald-400" />
              <h3 className="font-display text-lg text-slate-50">Status Sistem</h3>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-400">Penyimpanan</span><Badge tone="green">Aktif</Badge></div>
              <div className="flex justify-between"><span className="text-slate-400">Versi</span><span className="text-slate-300">1.0.0</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Mode data</span><span className="text-slate-300">Lokal (browser)</span></div>
            </div>
            <div className="mt-4 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
              <Info size={13} className="mt-0.5 shrink-0" />
              Semua perubahan tersimpan otomatis di perangkat ini.
            </div>
          </Card>
        </div>
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Kembalikan data contoh?" subtitle="Seluruh data di server diganti data awal.">
        <p className="text-sm text-slate-300">
          Tindakan ini menghapus SEMUA data di server: siswa, guru, akun, nilai, ujian, soal, dan riwayat ujian.
          Data yang terhapus tidak bisa dikembalikan. Lanjutkan?
        </p>
        <div className="flex justify-end gap-2 mt-6">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>Batal</Button>
          <Button variant="danger" onClick={() => { reset(); notify("Data contoh dipulihkan.", "info"); setConfirmReset(false); }}>Ya, pulihkan</Button>
        </div>
      </Modal>
    </div>
  );
}
