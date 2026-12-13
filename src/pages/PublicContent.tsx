import { useState } from "react";
import { confirmDialog } from "../lib/dialog";
import {
  Save, LayoutPanelTop, Globe2, ExternalLink, Plus, Pencil, Trash2, BookOpen, CalendarClock, HeartPulse, Users,
} from "lucide-react";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Field, Modal } from "../components/ui";
import type { HealthArticle, ServiceOfficer, ServiceSettings, UksDuty } from "../types";
import { DAYS } from "../lib/bell";

const serviceLabels: Record<keyof ServiceSettings, { title: string; sections: { key: string; label: string }[] }> = {
  uks: {
    title: "UKS",
    sections: [
      { key: "growth", label: "Tinggi, berat, dan IMT" },
      { key: "menstruation", label: "Catatan menstruasi" },
      { key: "healthyLunch", label: "Bekal sehat" },
      { key: "visits", label: "Kunjungan hari ini" },
      { key: "counseling", label: "Ruang curhat" },
      { key: "education", label: "Edukasi kesehatan" },
      { key: "schedule", label: "Jadwal piket UKS" },
    ],
  },
  canteen: {
    title: "Kantin",
    sections: [
      { key: "menu", label: "Menu hari ini" },
      { key: "bestSellers", label: "Paling banyak dibeli" },
      { key: "nutrition", label: "Info kantin sehat" },
    ],
  },
  library: {
    title: "Perpustakaan",
    sections: [
      { key: "catalog", label: "Katalog buku" },
      { key: "loans", label: "Peminjaman fisik" },
      { key: "digital", label: "Buku digital PDF" },
    ],
  },
};

const blankArticle = (): HealthArticle => ({
  id: "", title: "", category: "Kesehatan", body: "", date: "2026-12-12",
});

const blankDuty = (): UksDuty => ({
  id: "", day: "Senin", start: "07:00", end: "09:30", officer: "", note: "",
});

const blankOfficer = (service: ServiceOfficer["service"] = "uks"): ServiceOfficer => ({
  id: "", service, name: "", title: "", order: 1,
});

export default function PublicContent() {
  const { data, save, remove, setServices: commitServices, setPublicSite, notify } = useStore();
  const [services, setServices] = useState<ServiceSettings>(data.serviceSettings);
  const [article, setArticle] = useState<HealthArticle | null>(null);
  const [duty, setDuty] = useState<UksDuty | null>(null);
  const [officer, setOfficer] = useState<ServiceOfficer | null>(null);

  const saveServices = () => {
    commitServices(services);
    notify("Konten halaman layanan diperbarui.");
  };

  const toggleSection = (service: keyof ServiceSettings, key: string) =>
    setServices({
      ...services,
      [service]: { ...services[service], [key]: !(services[service] as unknown as Record<string, boolean>)[key] },
    });

  const setIntro = (service: keyof ServiceSettings, intro: string) =>
    setServices({ ...services, [service]: { ...services[service], intro } });

  const submitArticle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!article) return;
    if (!article.title.trim() || !article.body.trim()) return notify("Judul dan isi artikel wajib diisi.", "error");
    save("healthArticles", { ...article, id: article.id || uid("ha") });
    notify(article.id ? "Artikel diperbarui." : "Artikel edukasi ditambahkan.");
    setArticle(null);
  };

  const submitDuty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!duty) return;
    if (!duty.officer.trim()) return notify("Nama petugas wajib diisi.", "error");
    save("uksDuties", { ...duty, id: duty.id || uid("ud") });
    notify(duty.id ? "Jadwal piket diperbarui." : "Jadwal piket ditambahkan.");
    setDuty(null);
  };

  const submitOfficer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!officer) return;
    if (!officer.name.trim() || !officer.title.trim()) return notify("Nama dan jabatan wajib diisi.", "error");
    save("serviceOfficers", { ...officer, id: officer.id || uid("so") });
    notify(officer.id ? "Pengurus diperbarui." : "Pengurus ditambahkan.");
    setOfficer(null);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Sistem"
        title="Konten Publik"
        description="Atur isi halaman publik sekolah, artikel edukasi, dan jadwal piket UKS."
        action={
          <a
            href="/publik.html"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-gold-400 to-gold-600 px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110"
          >
            <Globe2 size={16} /> Buka Situs Publik
          </a>
        }
      />

      <Card className="p-5 mb-5">
        <div className="flex items-center gap-2 mb-1.5">
          <ExternalLink size={16} className="text-gold-400" />
          <p className="text-sm font-medium text-slate-100">Tautan Halaman Publik</p>
        </div>
        <p className="text-xs text-slate-500 mb-4">Setiap layanan punya situs sendiri dan bisa dibuka tanpa login. Siswa, guru, dan petugas dapat masuk dengan akun masing-masing.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            { href: "/publik.html", label: "Beranda sekolah", icon: Globe2, tone: "text-gold-300" },
            { href: "/publik-uks.html", label: "Situs UKS", icon: HeartPulse, tone: "text-rose-300" },
            { href: "/publik-kantin.html", label: "Situs Kantin", icon: LayoutPanelTop, tone: "text-amber-300" },
            { href: "/publik-perpustakaan.html", label: "Situs Perpustakaan", icon: BookOpen, tone: "text-sky-300" },
          ].map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3 text-sm text-slate-200 transition hover:border-gold-500/40 hover:bg-white/[0.04]"
            >
              <link.icon size={16} className={link.tone} />
              <span className="flex-1">{link.label}</span>
              <ExternalLink size={13} className="text-slate-500" />
            </a>
          ))}
        </div>
      </Card>

      <Card className="p-5 md:p-6 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <Globe2 size={17} className="text-gold-400" />
            <div>
              <h3 className="font-display text-xl text-slate-50">Teks Beranda Publik</h3>
              <p className="text-xs text-slate-500">Teks ini yang tampil di beranda situs publik. Perubahan langsung tersimpan.</p>
            </div>
          </div>
          <Button onClick={() => { setPublicSite(data.publicSite); notify("Beranda publik diperbarui."); }}>
            <Save size={15} /> Simpan Teks
          </Button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field label="Judul beranda">
            <input className="input" value={data.publicSite.heroTitle} onChange={(e) => setPublicSite({ ...data.publicSite, heroTitle: e.target.value })} />
          </Field>
          <Field label="Semboyan">
            <input className="input" value={data.publicSite.heroMotto} onChange={(e) => setPublicSite({ ...data.publicSite, heroMotto: e.target.value })} placeholder="CERIA" />
          </Field>
          <Field label="Teks pembuka beranda" className="lg:col-span-2">
            <textarea className="input min-h-[70px]" value={data.publicSite.heroText} onChange={(e) => setPublicSite({ ...data.publicSite, heroText: e.target.value })} />
          </Field>
          <Field label="Judul profil singkat">
            <input className="input" value={data.publicSite.aboutTitle} onChange={(e) => setPublicSite({ ...data.publicSite, aboutTitle: e.target.value })} />
          </Field>
          <Field label="Judul pengumuman">
            <input className="input" value={data.publicSite.announcementTitle} onChange={(e) => setPublicSite({ ...data.publicSite, announcementTitle: e.target.value })} />
          </Field>
          <Field label="Isi profil singkat" className="lg:col-span-2">
            <textarea className="input min-h-[90px]" value={data.publicSite.aboutText} onChange={(e) => setPublicSite({ ...data.publicSite, aboutText: e.target.value })} />
          </Field>
          <Field label="Teks kaki halaman">
            <input className="input" value={data.publicSite.footerNote} onChange={(e) => setPublicSite({ ...data.publicSite, footerNote: e.target.value })} />
          </Field>
          <div className="flex flex-wrap items-center gap-5 pt-5">
            {[
              ["showStats", "Tampilkan jumlah siswa, guru, kelas"],
              ["showServices", "Tampilkan daftar layanan"],
              ["showAnnouncements", "Tampilkan pengumuman"],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean((data.publicSite as unknown as Record<string, boolean>)[key])}
                  onChange={() => setPublicSite({ ...data.publicSite, [key]: !(data.publicSite as unknown as Record<string, boolean>)[key] })}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </Card>

      <Card className="p-5 md:p-6 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <LayoutPanelTop size={17} className="text-gold-400" />
            <div>
              <h3 className="font-display text-xl text-slate-50">Konten Halaman Layanan</h3>
              <p className="text-xs text-slate-500">Atur bagian yang tampil di halaman UKS, Kantin, dan Perpustakaan.</p>
            </div>
          </div>
          <Button onClick={saveServices}><Save size={15} /> Simpan Konten</Button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(Object.keys(serviceLabels) as (keyof ServiceSettings)[]).map((service) => (
            <div key={service} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-slate-100">{serviceLabels[service].title}</p>
                <Badge tone="gold">Halaman publik</Badge>
              </div>
              <div className="space-y-2">
                {serviceLabels[service].sections.map((section) => (
                  <label key={section.key} className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean((services[service] as unknown as Record<string, boolean>)[section.key])}
                      onChange={() => toggleSection(service, section.key)}
                    />
                    {section.label}
                  </label>
                ))}
              </div>
              <label className="block mt-3">
                <span className="label">Teks pembuka</span>
                <textarea
                  className="input min-h-[64px] text-xs"
                  value={services[service].intro}
                  onChange={(e) => setIntro(service, e.target.value)}
                />
              </label>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5 mb-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-gold-400" />
            <div>
              <p className="text-sm font-medium text-slate-100">Struktur Pengurus Layanan</p>
              <p className="text-[11px] text-slate-500">Pengurus tiap layanan publik. Nama dan jabatan dapat diketik manual.</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(["uks", "kantin", "perpustakaan"] as const).map((svc) => (
            <div key={svc} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-slate-100">{svc === "uks" ? "UKS" : svc === "kantin" ? "Kantin" : "Perpustakaan"}</p>
                <Button variant="outline" onClick={() => setOfficer(blankOfficer(svc))} className="px-2.5 py-1 text-xs"><Plus size={12} /> Tambah</Button>
              </div>
              <div className="space-y-2">
                {data.serviceOfficers.filter((o) => o.service === svc).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)).map((o) => (
                  <div key={o.id} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                    {o.photo ? (
                      <img src={o.photo} alt={o.name} className="h-9 w-9 rounded-full object-cover border border-white/10" />
                    ) : (
                      <div className="h-9 w-9 rounded-full grid place-items-center bg-white/[0.06] text-slate-400 text-xs font-semibold">{o.name.slice(0, 1).toUpperCase()}</div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-200 truncate">{o.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{o.title}{o.order ? ` · urutan ${o.order}` : ""}</p>
                    </div>
                    <button onClick={() => setOfficer(o)} className="text-slate-400 hover:text-sky-300 p-1"><Pencil size={12} /></button>
                    <button onClick={async () => { if (!(await confirmDialog({ title: `Hapus pengurus ${o.name}?`, tone: "danger", confirmLabel: "Hapus" }))) return; remove("serviceOfficers", o.id); notify("Pengurus dihapus.", "info"); }} className="text-slate-400 hover:text-rose-400 p-1"><Trash2 size={12} /></button>
                  </div>
                ))}
                {data.serviceOfficers.filter((o) => o.service === svc).length === 0 && <p className="text-xs text-slate-500">Belum ada pengurus.</p>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-emerald-400" />
              <div>
                <p className="text-sm font-medium text-slate-100">Edukasi Kesehatan</p>
                <p className="text-[11px] text-slate-500">Tampil di halaman publik UKS.</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => setArticle(blankArticle())} className="px-3 py-1.5 text-xs"><Plus size={13} /> Artikel</Button>
          </div>
          <div className="space-y-2">
            {data.healthArticles.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-200 truncate">{item.title}</p>
                    <p className="text-[10px] text-slate-500">{item.category} · {item.date}</p>
                  </div>
                  <button onClick={() => setArticle(item)} className="text-slate-400 hover:text-sky-300 p-1"><Pencil size={12} /></button>
                  <button onClick={async () => {
                    if (!(await confirmDialog({ title: `Hapus artikel "${item.title}"?`, tone: "danger", confirmLabel: "Hapus" }))) return;
                    remove("healthArticles", item.id);
                    notify("Artikel dihapus.", "info");
                  }} className="text-slate-400 hover:text-rose-400 p-1"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
            {data.healthArticles.length === 0 && <p className="text-xs text-slate-500">Belum ada artikel.</p>}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock size={16} className="text-rose-400" />
              <div>
                <p className="text-sm font-medium text-slate-100">Jadwal Piket UKS</p>
                <p className="text-[11px] text-slate-500">Petugas jaga setiap hari.</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => setDuty(blankDuty())} className="px-3 py-1.5 text-xs"><Plus size={13} /> Jadwal</Button>
          </div>
          <div className="space-y-2">
            {data.uksDuties.map((item) => (
              <div key={item.id} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-200">{item.day} · {item.start}–{item.end}</p>
                  <p className="text-[10px] text-slate-500 truncate">{item.officer}{item.note ? ` · ${item.note}` : ""}</p>
                </div>
                <button onClick={() => setDuty(item)} className="text-slate-400 hover:text-sky-300 p-1"><Pencil size={12} /></button>
                <button onClick={async () => {
                  if (!(await confirmDialog({ title: `Hapus jadwal piket ${item.day} (${item.officer})?`, tone: "danger", confirmLabel: "Hapus" }))) return;
                  remove("uksDuties", item.id);
                  notify("Jadwal piket dihapus.", "info");
                }} className="text-slate-400 hover:text-rose-400 p-1"><Trash2 size={12} /></button>
              </div>
            ))}
            {data.uksDuties.length === 0 && <p className="text-xs text-slate-500">Belum ada jadwal piket.</p>}
          </div>
        </Card>
      </div>

      <Modal open={!!article} onClose={() => setArticle(null)} title={article?.id ? "Ubah Artikel" : "Artikel Edukasi Baru"} subtitle="Artikel tampil di halaman publik UKS.">
        {article && (
          <form onSubmit={submitArticle} className="space-y-4">
            <Field label="Judul"><input className="input" value={article.title} onChange={(e) => setArticle({ ...article, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kategori">
                <select className="input" value={article.category} onChange={(e) => setArticle({ ...article, category: e.target.value as HealthArticle["category"] })}>
                  {["Gizi", "Kesehatan", "Kebersihan", "Mental"].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Tanggal"><input type="date" className="input" value={article.date} onChange={(e) => setArticle({ ...article, date: e.target.value })} /></Field>
            </div>
            <Field label="Isi Artikel"><textarea className="input min-h-[120px]" value={article.body} onChange={(e) => setArticle({ ...article, body: e.target.value })} /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setArticle(null)}>Batal</Button>
              <Button type="submit"><Save size={15} /> Simpan Artikel</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!duty} onClose={() => setDuty(null)} title={duty?.id ? "Ubah Jadwal Piket" : "Jadwal Piket Baru"} subtitle="Jadwal tampil di halaman publik UKS.">
        {duty && (
          <form onSubmit={submitDuty} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Hari">
                <select className="input" value={duty.day} onChange={(e) => setDuty({ ...duty, day: e.target.value as UksDuty["day"] })}>
                  {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label="Mulai"><input type="time" className="input" value={duty.start} onChange={(e) => setDuty({ ...duty, start: e.target.value })} /></Field>
              <Field label="Selesai"><input type="time" className="input" value={duty.end} onChange={(e) => setDuty({ ...duty, end: e.target.value })} /></Field>
            </div>
            <Field label="Petugas"><input className="input" value={duty.officer} onChange={(e) => setDuty({ ...duty, officer: e.target.value })} placeholder="Nama petugas UKS" /></Field>
            <Field label="Keterangan"><input className="input" value={duty.note} onChange={(e) => setDuty({ ...duty, note: e.target.value })} placeholder="Contoh: pemeriksaan bekal sehat" /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDuty(null)}>Batal</Button>
              <Button type="submit"><Save size={15} /> Simpan Jadwal</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!officer} onClose={() => setOfficer(null)} title={officer?.id ? "Ubah Pengurus" : "Pengurus Baru"} subtitle="Struktur pengurus layanan publik.">
        {officer && (
          <form onSubmit={submitOfficer} className="space-y-4">
            <Field label="Layanan">
              <select className="input" value={officer.service} onChange={(e) => setOfficer({ ...officer, service: e.target.value as ServiceOfficer["service"] })}>
                <option value="uks">UKS</option>
                <option value="kantin">Kantin</option>
                <option value="perpustakaan">Perpustakaan</option>
              </select>
            </Field>
            <Field label="Nama"><input className="input" value={officer.name} onChange={(e) => setOfficer({ ...officer, name: e.target.value })} placeholder="Nama Kepala Sekolah" /></Field>
            <Field label="Jabatan"><input className="input" value={officer.title} onChange={(e) => setOfficer({ ...officer, title: e.target.value })} placeholder="Kepala Sekolah" /></Field>
            <Field label="Urutan"><input type="number" className="input" value={officer.order ?? 1} onChange={(e) => setOfficer({ ...officer, order: Number(e.target.value) })} /></Field>
            <Field label="Foto (opsional)">
              <div className="flex items-center gap-3">
                {officer.photo && <img src={officer.photo} alt="Foto" className="h-12 w-12 rounded-full object-cover border border-white/10" />}
                <input
                  type="file"
                  accept="image/*"
                  className="text-xs text-slate-300"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setOfficer((prev) => (prev ? { ...prev, photo: String(reader.result) } : prev));
                    reader.readAsDataURL(file);
                  }}
                />
                {officer.photo && (
                  <button type="button" onClick={() => setOfficer((prev) => (prev ? { ...prev, photo: undefined } : prev))} className="text-xs text-rose-300 hover:underline">Hapus foto</button>
                )}
              </div>
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOfficer(null)}>Batal</Button>
              <Button type="submit"><Save size={15} /> Simpan Pengurus</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
