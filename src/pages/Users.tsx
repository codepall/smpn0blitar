import { useMemo, useState } from "react";
import { Plus, Search, ShieldCheck, UserCog, Users2, UserX, KeyRound, Power, GraduationCap, Download } from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, Field, EmptyState, Avatar, SearchSelect } from "../components/ui";
import type { UserAccount, UserRole } from "../types";

const roles: UserRole[] = ["Admin", "Guru", "Murid"];
const roleTone: Record<UserRole, "violet" | "gold" | "blue" | "green" | "amber" | "red" | "slate"> = {
  Admin: "violet",
  "Kepala Sekolah": "gold",
  Guru: "blue",
  Bendahara: "green",
  "Petugas Kantin": "amber",
  "Petugas UKS": "red",
  Murid: "slate",
};
const services = ["Dasbor", "Akademik", "E-Ujian", "E-Presensi", "E-Rapor", "Perpustakaan", "Kantin", "UKS"];

/** Manajemen pengguna dipisah per aplikasi, tetap di satu halaman administrasi. */
const appTabs: { key: string; label: string; services: string[] }[] = [
  { key: "all", label: "Semua Akun", services: [] },
  { key: "Akademik", label: "Akademik", services: ["Dasbor", "Akademik", "E-Presensi", "E-Rapor"] },
  { key: "E-Ujian", label: "E-Ujian", services: ["E-Ujian"] },
  { key: "Perpustakaan", label: "Perpustakaan", services: ["Perpustakaan"] },
  { key: "Kantin", label: "Kantin", services: ["Kantin"] },
  { key: "UKS", label: "UKS", services: ["UKS"] },
];
const blankUser = (): UserAccount => ({
  id: "", name: "", email: "", role: "Guru", status: "Aktif", lastLogin: null,
  username: "", password: "12345678", services: services.slice(0, 5), classIds: [],
});

export default function Users() {
  const { data, save, replace, notify } = useStore();
  const [q, setQ] = useState("");
  const [app, setApp] = useState("all");
  const [role, setRole] = useState<"all" | UserRole>("all");
  const [status, setStatus] = useState<"all" | UserAccount["status"]>("all");
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkClass, setBulkClass] = useState(data.classes[0]?.id ?? "");
  const [bulkScope, setBulkScope] = useState<"class" | "all">("class");

  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);

  const activeApp = appTabs.find((t) => t.key === app) ?? appTabs[0];

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.users.filter((u) => {
      const okQ = !t || u.name.toLowerCase().includes(t) || u.email.toLowerCase().includes(t) || (u.username ?? "").includes(t);
      const okR = role === "all" || u.role === role;
      const okS = status === "all" || u.status === status;
      const okApp = activeApp.services.length === 0 || (u.services ?? []).some((s) => activeApp.services.includes(s));
      return okQ && okR && okS && okApp;
    });
  }, [data.users, q, role, status, activeApp]);

  const aktif = data.users.filter((u) => u.status === "Aktif").length;
  const studentAccounts = data.users.filter((u) => u.role === "Murid").length;
  const neverLogin = data.users.filter((u) => !u.lastLogin).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) return notify("Nama pengguna wajib diisi.", "error");
    if (editing.role !== "Murid" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editing.email)) {
      return notify("Format email tidak valid.", "error");
    }
    if (!editing.username?.trim()) return notify("Username wajib diisi.", "error");
    if (!editing.password?.trim()) return notify("Kata sandi wajib diisi.", "error");
    const duplicateEmail = editing.email && data.users.some(
      (u) => u.email.toLowerCase() === editing.email.toLowerCase() && u.id !== editing.id,
    );
    if (duplicateEmail) return notify("Email sudah dipakai akun lain.", "error");
    const duplicateUser = data.users.some(
      (u) => (u.username ?? "").toLowerCase() === editing.username!.trim().toLowerCase() && u.id !== editing.id,
    );
    if (duplicateUser) return notify("Username sudah dipakai akun lain.", "error");
    save("users", { ...editing, id: editing.id || uid("u") });
    notify(editing.id ? "Akun pengguna diperbarui." : "Akun pengguna baru dibuat.");
    setEditing(null);
  };

  const toggleStatus = (u: UserAccount) => {
    const next = u.status === "Aktif" ? "Nonaktif" : "Aktif";
    save("users", { ...u, status: next });
    notify(`Akun ${u.name} ${next === "Aktif" ? "diaktifkan" : "dinonaktifkan"}.`, "info");
  };

  const resetPassword = (u: UserAccount) => {
    save("users", { ...u, password: "12345678" });
    notify(`Kata sandi ${u.name} direset menjadi 12345678.`, "info");
  };

  /** Buat akun siswa dari NISN: username 10 digit, kata sandi 12345678. */
  const createStudentAccounts = () => {
    const target = data.students.filter(
      (s) => s.status === "Aktif" && (bulkScope === "all" || s.classId === bulkClass),
    );
    const existing = new Set(data.users.map((u) => (u.username ?? "").toLowerCase()));
    const fresh: UserAccount[] = [];
    target.forEach((s) => {
      const username = s.nisn ?? `0111${s.nis.slice(-6)}`;
      if (existing.has(username.toLowerCase())) return;
      existing.add(username.toLowerCase());
      fresh.push({
        id: uid("us"),
        name: s.name,
        email: "",
        role: "Murid",
        status: "Aktif",
        lastLogin: null,
        username,
        password: "12345678",
        services: ["E-Ujian", "Perpustakaan", "Kantin", "UKS"],
        classIds: [s.classId],
        studentId: s.id,
      });
    });
    if (fresh.length === 0) return notify("Semua siswa pada pilihan ini sudah punya akun.", "info");
    replace("users", [...fresh, ...data.users]);
    notify(`${fresh.length} akun siswa dibuat. Username NISN, sandi 12345678.`);
    setBulkOpen(false);
  };

  const toggleService = (name: string) =>
    setEditing((prev) =>
      prev
        ? {
            ...prev,
            services: (prev.services ?? []).includes(name)
              ? (prev.services ?? []).filter((s) => s !== name)
              : [...(prev.services ?? []), name],
          }
        : prev,
    );

  const toggleClass = (id: string) =>
    setEditing((prev) =>
      prev
        ? {
            ...prev,
            classIds: (prev.classIds ?? []).includes(id)
              ? (prev.classIds ?? []).filter((c) => c !== id)
              : [...(prev.classIds ?? []), id],
          }
        : prev,
    );

  return (
    <div>
      <PageHeader
        eyebrow="Sistem"
        title="Manajemen Pengguna"
        description="Akun tiap aplikasi dipisah dengan tab, tetapi semuanya dikontrol dari satu halaman ini."
        action={
          <>
            <Button variant="ghost" onClick={() => setBulkOpen(true)}><GraduationCap size={16} /> Akun Siswa</Button>
            <Button onClick={() => setEditing({ ...blankUser(), services: activeApp.services.length ? activeApp.services : blankUser().services })}><Plus size={16} /> Tambah Pengguna</Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 mb-4">
        {appTabs.map((tab) => {
          const count = tab.services.length === 0
            ? data.users.length
            : data.users.filter((u) => (u.services ?? []).some((s) => tab.services.includes(s))).length;
          return (
            <button
              key={tab.key}
              onClick={() => setApp(tab.key)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                app === tab.key
                  ? "border-gold-500 bg-gold-500/10 text-gold-300"
                  : "border-white/10 text-slate-400 hover:bg-white/[0.04]"
              }`}
            >
              {tab.label} <span className="text-slate-500">({count})</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Total Akun", v: data.users.length, i: Users2, tone: "text-slate-50" },
          { l: "Aktif", v: aktif, i: ShieldCheck, tone: "text-emerald-300" },
          { l: "Akun Siswa", v: studentAccounts, i: GraduationCap, tone: "text-sky-300" },
          { l: "Belum Masuk", v: neverLogin, i: UserX, tone: "text-amber-300" },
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
        <div className="flex flex-col md:flex-row gap-3">
          <SearchInput value={q} onChange={setQ} placeholder="Cari nama, email, atau username…" className="w-full md:w-80" />
          <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} className="input md:w-52">
            <option value="all">Semua peran</option>
            {roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input md:w-44">
            <option value="all">Semua status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
          <span className="md:ml-auto self-center text-xs text-slate-500">{filtered.length} akun</span>
        </div>
      </Card>

      <Card className="overflow-hidden mb-5">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1000px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                <th className="px-5 py-3.5 font-medium">Pengguna</th>
                <th className="px-4 py-3.5 font-medium">Peran</th>
                <th className="px-4 py-3.5 font-medium">Layanan</th>
                <th className="px-4 py-3.5 font-medium">Kelas</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 100).map((u) => (
                <tr key={u.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0">
                        <p className="text-slate-200 truncate">{u.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {u.username ? `@${u.username}` : u.email}
                          {u.email && u.username ? ` · ${u.email}` : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><Badge tone={roleTone[u.role]}>{u.role}</Badge></td>
                  <td className="px-4 py-3">
                    <p className="text-[11px] text-slate-400 max-w-[180px] truncate">
                      {(u.services ?? []).length ? (u.services ?? []).join(", ") : "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-400">
                    {u.role === "Murid"
                      ? classById.get(studentById.get(u.studentId ?? "")?.classId ?? "") ?? "—"
                      : (u.classIds ?? []).length
                        ? (u.classIds ?? []).map((id) => classById.get(id) ?? id).join(", ")
                        : "Semua"}
                  </td>
                  <td className="px-4 py-3"><Badge tone={u.status === "Aktif" ? "green" : "slate"}>{u.status}</Badge></td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end items-center gap-1.5">
                      <button
                        onClick={() => resetPassword(u)}
                        className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]"
                      >
                        <KeyRound size={12} /> Reset
                      </button>
                      <button
                        onClick={() => toggleStatus(u)}
                        className={`text-[11px] inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
                          u.status === "Aktif"
                            ? "border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
                            : "border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
                        }`}
                      >
                        <Power size={12} /> {u.status === "Aktif" ? "Nonaktif" : "Aktifkan"}
                      </button>
                      <button onClick={() => setEditing({ ...u, services: u.services ?? [], classIds: u.classIds ?? [] })} className="text-[11px] rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]">Ubah</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <EmptyState title="Akun tidak ditemukan" description="Ubah kata kunci, peran, atau status." />}
        {filtered.length > 100 && (
          <p className="px-5 py-3 text-[11px] text-slate-500 border-t border-white/[0.06]">
            Menampilkan 100 dari {filtered.length} akun. Pakai pencarian untuk mempersempit.
          </p>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck size={16} className="text-gold-300" />
          <p className="text-[11px] uppercase tracking-[0.18em] text-gold-500/80">Hak akses per peran</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {roles.map((r) => (
            <div key={r} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between">
                <Badge tone={roleTone[r]}>{r}</Badge>
                <span className="text-[11px] text-slate-500">{data.users.filter((u) => u.role === r).length} akun</span>
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                {r === "Murid"
                  ? "Portal E-Ujian, perpustakaan, kantin, dan UKS sesuai kelasnya."
                  : "Atur layanan dan kelas yang boleh dibuka pada modal ubah akun."}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-5 flex items-start gap-3 text-xs text-slate-500">
        <Search size={14} className="mt-0.5 shrink-0" />
        <p>Akun siswa memakai username NISN 10 digit yang diawali 0111. Kata sandi bawaan 12345678.</p>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Akun" : "Tambah Akun"} subtitle="Atur layanan dan kelas yang boleh diakses." wide>
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Nama lengkap">
                <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nama pengguna" />
              </Field>
              <Field label={editing.role === "Murid" ? "Email (opsional)" : "Email"}>
                <input type="email" className="input" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} placeholder="nama@smpn2blitar.sch.id" />
              </Field>
              <Field label="Username">
                <input className="input" value={editing.username ?? ""} onChange={(e) => setEditing({ ...editing, username: e.target.value })} placeholder="NISN atau nama akun" />
              </Field>
              <Field label="Kata sandi">
                <input className="input" value={editing.password ?? ""} onChange={(e) => setEditing({ ...editing, password: e.target.value })} placeholder="12345678" />
              </Field>
              <Field label="Peran">
                <select
                  className="input"
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value as UserRole })}
                >
                  {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as UserAccount["status"] })}>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </Field>
            </div>

            <div>
              <p className="label">Layanan yang bisa diakses</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {services.map((s) => (
                  <label key={s} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-2 text-xs text-slate-300">
                    <input type="checkbox" checked={(editing.services ?? []).includes(s)} onChange={() => toggleService(s)} />
                    {s}
                  </label>
                ))}
              </div>
            </div>

            {editing.role === "Murid" ? (
              <div>
                <p className="label">Kelas siswa</p>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-sm text-slate-200">
                  {classById.get(studentById.get(editing.studentId ?? "")?.classId ?? "") ?? "Kelas mengikuti data siswa"}
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">Akun siswa otomatis mengikuti kelas tempat siswa berada.</p>
              </div>
            ) : (
              <div>
                <p className="label">Kelas yang bisa diakses</p>
                <p className="text-[11px] text-slate-500 mb-2">Kosongkan untuk semua kelas.</p>
                {data.classes.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2">
                    Belum ada kelas. Buat kelas di menu Kelas terlebih dahulu.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {data.classes.map((c) => {
                      const checked = (editing.classIds ?? []).includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs cursor-pointer select-none transition ${
                            checked
                              ? "border-gold-500 bg-gold-500/10 text-gold-300"
                              : "border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 accent-gold-500"
                            checked={checked}
                            onChange={() => toggleClass(c.id)}
                          />
                          {c.name}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan Akun</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Buat Akun Siswa" subtitle="Username NISN 10 digit, kata sandi 12345678.">
        <div className="space-y-4">
          <div className="flex gap-2">
            {(["class", "all"] as const).map((scope) => (
              <button
                key={scope}
                onClick={() => setBulkScope(scope)}
                className={`flex-1 rounded-xl border px-3 py-2.5 text-sm ${
                  bulkScope === scope ? "border-gold-500 bg-gold-500/10 text-gold-300" : "border-white/10 text-slate-400"
                }`}
              >
                {scope === "class" ? "Satu kelas" : "Semua siswa"}
              </button>
            ))}
          </div>
          {bulkScope === "class" && (
            <Field label="Kelas">
              <SearchSelect
                value={bulkClass}
                onChange={setBulkClass}
                options={data.classes.map((c) => ({ value: c.id, label: c.name, meta: c.room }))}
                placeholder="Pilih kelas"
              />
            </Field>
          )}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-slate-400">
            <p>Akun dibuat untuk siswa aktif yang belum punya akun. Username memakai NISN.</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setBulkOpen(false)}>Batal</Button>
            <Button onClick={createStudentAccounts}><Download size={15} /> Buat Akun</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
