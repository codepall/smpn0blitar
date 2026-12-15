import { useMemo, useState } from "react";
import {
  Plus, BookOpen, BookMarked, Users2, Search, Undo2, BellRing, AlertTriangle, Library as LibraryIcon, ClipboardList,
  FileText, Eye, Upload, Trash2, Download,
} from "lucide-react";
import ServicePreview from "../components/ServicePreview";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, Field, Progress, EmptyState, Avatar, SearchSelect, Tabs } from "../components/ui";
import { longDate } from "../lib/format";
import { useToday } from "../lib/useToday";
import * as XLSX from "xlsx";
import type { Book, BookLoan } from "../types";

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const blank = (): Book => ({ id: "", title: "", author: "", category: "Pelajaran", code: "", stock: 1, borrowed: 0 });
const MAX_PDF = 2_000_000;
const categories = ["Novel", "Sains", "Pelajaran", "Sejarah", "Informatika", "Ekonomi", "Bahasa", "Biografi", "Pengembangan Diri"];

const loanStatus = (loan: BookLoan, today: string, dueSoon: string) => {
  if (loan.returnedAt) return "Kembali" as const;
  if (loan.dueAt < today) return "Terlambat" as const;
  if (loan.dueAt <= dueSoon) return "Jatuh tempo" as const;
  return "Dipinjam" as const;
};

const loanTone: Record<ReturnType<typeof loanStatus>, "green" | "red" | "amber" | "blue"> = {
  Kembali: "green",
  Terlambat: "red",
  "Jatuh tempo": "amber",
  Dipinjam: "blue",
};

export default function Library() {
  const { data, save, notify } = useStore();
  const TODAY = useToday();
  const DUE_SOON = addDays(TODAY, 3);
  const DEFAULT_DUE = addDays(TODAY, 7);
  const [tab, setTab] = useState<"katalog" | "peminjaman">("katalog");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState<Book | null>(null);
  const [borrowBook, setBorrowBook] = useState<Book | null>(null);
  const [borrowerId, setBorrowerId] = useState("");
  const [dueAt, setDueAt] = useState(DEFAULT_DUE);
  const [loanQ, setLoanQ] = useState("");
  const [showReturned, setShowReturned] = useState(false);
  const [reader, setReader] = useState<Book | null>(null);
  const [preview, setPreview] = useState(false);

  const attachPdf = (file: File | null | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return notify("File harus berformat PDF.", "error");
    }
    if (file.size > MAX_PDF) {
      return notify("Ukuran PDF maksimal 2 MB agar data tetap tersimpan.", "error");
    }
    const fileReader = new FileReader();
    fileReader.onload = () =>
      setEditing((prev) => (prev ? { ...prev, pdfName: file.name, pdfData: String(fileReader.result) } : prev));
    fileReader.readAsDataURL(file);
  };

  const className = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const studentById = useMemo(() => new Map(data.students.map((s) => [s.id, s])), [data.students]);
  const bookById = useMemo(() => new Map(data.books.map((b) => [b.id, b])), [data.books]);

  const activeLoans = useMemo(() => data.bookLoans.filter((l) => !l.returnedAt), [data.bookLoans]);
  const activeByBook = useMemo(() => {
    const map = new Map<string, number>();
    activeLoans.forEach((l) => map.set(l.bookId, (map.get(l.bookId) ?? 0) + 1));
    return map;
  }, [activeLoans]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.books.filter(
      (b) =>
        (!t || b.title.toLowerCase().includes(t) || b.author.toLowerCase().includes(t)) &&
        (cat === "all" || b.category === cat),
    );
  }, [data.books, q, cat]);

  const shownLoans = useMemo(() => {
    const t = loanQ.trim().toLowerCase();
    return [...data.bookLoans]
      .filter((l) => {
        const book = bookById.get(l.bookId);
        const student = studentById.get(l.studentId);
        const okQ = !t || (book?.title ?? "").toLowerCase().includes(t) || (student?.name ?? "").toLowerCase().includes(t);
        return okQ && (showReturned || !l.returnedAt);
      })
      .sort((a, b) => (a.returnedAt ? 1 : 0) - (b.returnedAt ? 1 : 0) || a.dueAt.localeCompare(b.dueAt));
  }, [data.bookLoans, loanQ, showReturned, bookById, studentById]);

  const overdue = activeLoans.filter((l) => l.dueAt < TODAY).length;
  const dueSoon = activeLoans.filter((l) => l.dueAt >= TODAY && l.dueAt <= DUE_SOON).length;
  const availableCopies = data.books.reduce((sum, b) => sum + Math.max(0, b.stock - (activeByBook.get(b.id) ?? 0)), 0);

  const submitBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.title || !editing.author) return notify("Judul dan penulis wajib diisi.", "error");
    save("books", { ...editing, id: editing.id || uid("b") });
    notify(editing.id ? "Data buku diperbarui." : "Buku baru ditambahkan.");
    setEditing(null);
  };

  const openBorrow = (book: Book) => {
    setBorrowBook(book);
    setBorrowerId("");
    setDueAt(DEFAULT_DUE);
  };

  const submitBorrow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowBook) return;
    if (!borrowerId) return notify("Pilih siswa peminjam.", "error");
    if (!dueAt || dueAt < TODAY) return notify("Tanggal jatuh tempo harus hari ini atau setelahnya.", "error");
    const available = borrowBook.stock - (activeByBook.get(borrowBook.id) ?? 0);
    if (available <= 0) return notify("Eksemplar buku ini sedang habis.", "error");
    save("bookLoans", {
      id: uid("bl"),
      bookId: borrowBook.id,
      studentId: borrowerId,
      borrowedAt: TODAY,
      dueAt,
      returnedAt: null,
      remindedAt: null,
    });
    save("books", { ...borrowBook, borrowed: borrowBook.borrowed + 1 });
    notify(`"${borrowBook.title}" dipinjam oleh ${studentById.get(borrowerId)?.name ?? "siswa"}.`);
    setBorrowBook(null);
  };

  const returnLoan = (loan: BookLoan) => {
    save("bookLoans", { ...loan, returnedAt: TODAY });
    const book = bookById.get(loan.bookId);
    if (book) save("books", { ...book, borrowed: Math.max(0, book.borrowed - 1) });
    notify(`"${bookById.get(loan.bookId)?.title ?? "Buku"}" dikembalikan.`, "info");
  };

  const remind = (loan: BookLoan) => {
    const student = studentById.get(loan.studentId);
    const book = bookById.get(loan.bookId);
    if (!student || !book) return;
    save("parentNotices", {
      id: uid("pn"),
      studentId: student.id,
      date: TODAY,
      channel: "WhatsApp",
      category: "Perpustakaan",
      message: `Yth. ${student.parentName || "Bapak/Ibu"}, buku "${book.title}" yang dipinjam ${student.name} telah jatuh tempo pada ${longDate(loan.dueAt)}. Mohon segera dikembalikan ke perpustakaan. Terima kasih.`,
      status: "Terkirim",
    });
    save("bookLoans", { ...loan, remindedAt: TODAY });
    notify(`Pengingat dikirim ke orang tua ${student.name}.`);
  };

  const exportLibrary = () => {
    const studentById = new Map(data.students.map((s) => [s.id, s]));
    const classById = new Map(data.classes.map((c) => [c.id, c.name]));
    if (tab === "katalog") {
      const rows = data.books.map((b) => ({
        Kode: b.code, Judul: b.title, Penulis: b.author, Kategori: b.category,
        Stok: b.stock, Dipinjam: b.borrowed,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Katalog");
      XLSX.writeFile(wb, "katalog-perpustakaan.xlsx");
    } else {
      const bookById = new Map(data.books.map((b) => [b.id, b]));
      const rows = data.bookLoans.map((l) => {
        const s = studentById.get(l.studentId);
        const b = bookById.get(l.bookId);
        return {
          Siswa: s?.name ?? "", NIS: s?.nis ?? "", Kelas: s ? (classById.get(s.classId) ?? "") : "",
          Buku: b?.title ?? "", Kode: b?.code ?? "", "Dipinjam": l.borrowedAt,
          "Jatuh Tempo": l.dueAt, Status: l.returnedAt ? "Kembali" : (l.dueAt < TODAY ? "Terlambat" : "Dipinjam"),
          "Kembali": l.returnedAt ?? "",
        };
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Peminjaman");
      XLSX.writeFile(wb, "peminjaman-perpustakaan.xlsx");
    }
    notify("Data perpustakaan diekspor ke XLSX.", "info");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Layanan Sekolah"
        title="Perpustakaan Digital"
        description="Katalog koleksi, stok, peminjaman, jatuh tempo, dan pengingat orang tua. Semua tercatat otomatis."
        action={
          <>
            <Button variant="ghost" onClick={exportLibrary}><Download size={15} /> Ekspor</Button>
            <Button variant="ghost" onClick={() => setPreview(true)}><Eye size={16} /> Pratinjau</Button>
            <Button onClick={() => setEditing(blank())}><Plus size={16} /> Tambah Buku</Button>
          </>
        }
      />

      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          { l: "Judul Koleksi", v: data.books.length, i: BookOpen, hint: `${availableCopies} eksemplar tersedia` },
          { l: "Sedang Dipinjam", v: activeLoans.length, i: BookMarked, hint: "peminjaman aktif" },
          { l: "Jatuh Tempo", v: dueSoon, i: AlertTriangle, hint: "dalam 3 hari" },
          { l: "Terlambat", v: overdue, i: BellRing, hint: "perlu pengingat" },
        ].map((s) => (
          <Card key={s.l} className="p-5 flex items-center gap-4 animate-fadeUp">
            <div className="h-12 w-12 rounded-xl border border-gold-500/25 bg-gold-500/[0.08] grid place-items-center shrink-0">
              <s.i size={20} className="text-gold-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 truncate">{s.l}</p>
              <p className="text-xl font-semibold text-slate-50">{s.v}</p>
              <p className="text-[11px] text-slate-500 truncate">{s.hint}</p>
            </div>
          </Card>
        ))}
      </section>

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { key: "katalog", label: "Katalog", count: data.books.length },
              { key: "peminjaman", label: "Peminjaman", count: activeLoans.length },
            ]}
          />
          {tab === "katalog" ? (
            <>
              <SearchInput value={q} onChange={setQ} placeholder="Cari judul atau penulis…" className="w-full lg:w-72" />
              <select value={cat} onChange={(e) => setCat(e.target.value)} className="input lg:w-48">
                <option value="all">Semua kategori</option>
                {[...new Set(data.books.map((b) => b.category))].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </>
          ) : (
            <>
              <SearchInput value={loanQ} onChange={setLoanQ} placeholder="Cari buku atau siswa…" className="w-full lg:w-72" />
              <button
                type="button"
                onClick={() => setShowReturned((v) => !v)}
                className={`status-pill ${showReturned ? "border-gold-500 bg-gold-500 text-white" : "border-white/10 text-slate-400 hover:bg-white/[0.05]"}`}
              >
                <Undo2 size={12} /> Tampilkan yang sudah kembali
              </button>
            </>
          )}
          <span className="lg:ml-auto text-[11px] text-slate-500">
            {tab === "katalog" ? `${filtered.length} judul` : `${shownLoans.length} transaksi`}
          </span>
        </div>
      </Card>

      {tab === "katalog" ? (
        filtered.length === 0 ? (
          <Card><EmptyState title="Buku tidak ditemukan" description="Coba kata kunci atau kategori lain." /></Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((b) => {
              const borrowed = activeByBook.get(b.id) ?? 0;
              const available = Math.max(0, b.stock - borrowed);
              return (
                <Card key={b.id} className="p-5 animate-fadeUp flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="gold">{b.category}</Badge>
                      {b.pdfData && <Badge tone="green"><FileText size={10} /> PDF</Badge>}
                    </div>
                    <span className="text-[10px] text-slate-500">{b.code}</span>
                  </div>
                  <h3 className="font-display text-xl text-slate-50 mt-3 leading-snug">{b.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{b.author}</p>
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1.5">
                      <span>Tersedia {available} dari {b.stock}</span>
                      <span>Dipinjam {borrowed}</span>
                    </div>
                    <Progress value={b.stock ? (available / b.stock) * 100 : 0} tone={available > 0 ? "gold" : "red"} />
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditing(b)} className="text-[11px] text-slate-400 hover:text-sky-700">Ubah data</button>
                      {b.pdfData && (
                        <button onClick={() => setReader(b)} className="text-[11px] inline-flex items-center gap-1 text-sky-700 hover:text-sky-800">
                          <FileText size={12} /> Baca PDF
                        </button>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      disabled={available === 0}
                      onClick={() => openBorrow(b)}
                      className="px-3 py-1.5 text-xs"
                    >
                      <BookMarked size={13} /> Pinjam
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Siswa</th>
                  <th className="px-4 py-3.5 font-medium">Buku</th>
                  <th className="px-4 py-3.5 font-medium">Dipinjam</th>
                  <th className="px-4 py-3.5 font-medium">Jatuh Tempo</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {shownLoans.map((loan) => {
                  const student = studentById.get(loan.studentId);
                  const book = bookById.get(loan.bookId);
                  const status = loanStatus(loan, TODAY, DUE_SOON);
                  return (
                    <tr key={loan.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={student?.name ?? "?"} size="sm" />
                          <div className="min-w-0">
                            <p className="text-slate-200 truncate">{student?.name ?? "—"}</p>
                            <p className="text-[11px] text-slate-500">{student ? className.get(student.classId) : "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs text-slate-200 truncate max-w-[220px]">{book?.title ?? "—"}</p>
                        <p className="text-[10px] text-slate-500">{book?.code}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{longDate(loan.borrowedAt)}</td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className={loan.dueAt < TODAY && !loan.returnedAt ? "text-rose-600 font-medium" : "text-slate-400"}>
                          {longDate(loan.dueAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={loanTone[status]}>{status}</Badge>
                        {loan.remindedAt && !loan.returnedAt && <p className="text-[10px] text-slate-500 mt-1">Diingatkan {longDate(loan.remindedAt)}</p>}
                      </td>
                      <td className="px-5 py-3">
                        {!loan.returnedAt ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => remind(loan)}
                              className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-sky-500/30 text-sky-700 px-2.5 py-1.5 hover:bg-sky-500/10"
                              title="Kirim pengingat ke orang tua"
                            >
                              <BellRing size={12} /> Ingatkan
                            </button>
                            <button
                              onClick={() => returnLoan(loan)}
                              className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 text-emerald-700 px-2.5 py-1.5 hover:bg-emerald-500/10"
                            >
                              <Undo2 size={12} /> Kembali
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 text-right">Kembali {loan.returnedAt ? longDate(loan.returnedAt) : ""}</p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {shownLoans.length === 0 && <EmptyState title="Belum ada peminjaman" description="Pinjam buku dari tab katalog." />}
        </Card>
      )}

      <Card className="mt-6 p-5 flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg bg-white/[0.04] border border-white/10 grid place-items-center shrink-0"><LibraryIcon size={15} className="text-slate-400" /></div>
        <div>
          <p className="text-sm text-slate-200">Pengingat jatuh tempo otomatis tercatat.</p>
          <p className="text-xs text-slate-500 mt-0.5">Tombol Ingatkan mengirim pesan ke orang tua dan menyimpan riwayat di halaman Notifikasi Orang Tua.</p>
        </div>
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Data Buku" : "Tambah Buku"}>
        {editing && (
          <form onSubmit={submitBook} className="space-y-4">
            <Field label="Judul"><input className="input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Penulis"><input className="input" value={editing.author} onChange={(e) => setEditing({ ...editing, author: e.target.value })} /></Field>
              <Field label="Kode"><input className="input" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value })} placeholder="BK-000" /></Field>
              <Field label="Kategori">
                <select className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Stok Eksemplar"><input type="number" min={1} className="input" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} /></Field>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-2">
              <p className="text-xs font-medium text-slate-200">Buku digital (PDF)</p>
              <p className="text-[11px] text-slate-500">Unggah PDF buku baru. Maksimal 2 MB. File disimpan di perangkat ini.</p>
              {editing.pdfData ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2">
                  <FileText size={14} className="text-emerald-600 shrink-0" />
                  <span className="text-xs text-slate-300 truncate flex-1">{editing.pdfName}</span>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, pdfName: undefined, pdfData: undefined })}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-500/10"
                    aria-label="Hapus PDF"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ) : (
                <label className="inline-flex items-center gap-2 rounded-xl border border-gold-500/40 text-gold-300 px-3.5 py-2 text-xs cursor-pointer hover:bg-gold-500/10">
                  <Upload size={14} /> Pilih file PDF
                  <input type="file" accept=".pdf,application/pdf" className="hidden" onChange={(e) => attachPdf(e.target.files?.[0])} />
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!reader} onClose={() => setReader(null)} title={reader?.title ?? "Buku PDF"} subtitle={reader?.pdfName} wide>
        {reader?.pdfData && (
          <div className="space-y-3">
            <iframe src={reader.pdfData} title={reader.title} className="w-full h-[62vh] rounded-xl border border-white/10 bg-white" />
            <div className="flex justify-end gap-2">
              <a
                href={reader.pdfData}
                download={reader.pdfName ?? `${reader.title}.pdf`}
                className="inline-flex items-center gap-2 rounded-xl border border-gold-500/40 text-gold-300 px-4 py-2.5 text-sm font-medium hover:bg-gold-500/10"
              >
                <FileText size={15} /> Unduh PDF
              </a>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={preview} onClose={() => setPreview(false)} title="Pratinjau Halaman Perpustakaan" subtitle="Atur isinya di Pengaturan → Konten Layanan." wide>
        <ServicePreview service="library" />
      </Modal>

      <Modal open={!!borrowBook} onClose={() => setBorrowBook(null)} title="Pinjam Buku" subtitle={borrowBook?.title}>
        {borrowBook && (
          <form onSubmit={submitBorrow} className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-gold-500/10 border border-gold-500/25 grid place-items-center">
                <BookOpen size={18} className="text-gold-400" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-slate-200 truncate">{borrowBook.title}</p>
                <p className="text-[11px] text-slate-500">{borrowBook.author} · tersedia {Math.max(0, borrowBook.stock - (activeByBook.get(borrowBook.id) ?? 0))} eksemplar</p>
              </div>
            </div>
            <Field label="Scan NIS siswa (opsional)">
              <div className="flex gap-2">
                <input
                  placeholder="Ketik NIS lalu Enter"
                  className="input py-2 text-xs"
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    const key = (e.target as HTMLInputElement).value.trim().toLowerCase();
                    const student = data.students.find((s) => s.nis.toLowerCase() === key || s.nisn?.toLowerCase() === key);
                    if (!student) {
                      notify(`Kartu "${key}" tidak dikenali.`, "error");
                      return;
                    }
                    setBorrowerId(student.id);
                    (e.target as HTMLInputElement).value = "";
                    notify(`${student.name} dipilih sebagai peminjam.`);
                  }}
                />
              </div>
            </Field>
            <Field label="Siswa Peminjam">
              <SearchSelect
                value={borrowerId}
                onChange={setBorrowerId}
                options={data.students.filter((s) => s.status === "Aktif").map((s) => ({ value: s.id, label: s.name, meta: `${className.get(s.classId)} · ${s.nis}` }))}
                placeholder="Pilih siswa"
                searchPlaceholder="Cari nama atau NIS…"
              />
            </Field>
            <Field label="Jatuh Tempo">
              <input type="date" min={TODAY} className="input" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setBorrowBook(null)}>Batal</Button>
              <Button type="submit"><ClipboardList size={15} /> Catat Peminjaman</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
