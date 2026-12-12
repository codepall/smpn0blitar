import { useMemo, useState } from "react";
import { Plus, Minus, Wallet, Package, ShoppingCart, TrendingUp, Download, Pencil, AlertTriangle, Eye } from "lucide-react";
import ServicePreview from "../components/ServicePreview";
import { useStore, uid } from "../store";
import { PageHeader, Card, Badge, Button, Modal, SearchInput, SearchSelect, Field, Tabs, EmptyState, Progress } from "../components/ui";
import * as XLSX from "xlsx";
import { rupiah, shortRupiah, shortDate } from "../lib/format";
import type { CanteenItem, CanteenSale } from "../types";

const TODAY = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const categories: CanteenItem["category"][] = ["Makanan", "Minuman", "Snack"];
const blankItem = (): CanteenItem => ({ id: "", name: "", category: "Makanan", price: 5000, stock: 10, sold: 0 });

export default function Canteen() {
  const { data, save, notify } = useStore();
  const [view, setView] = useState<"menu" | "transaksi">("menu");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"all" | CanteenItem["category"]>("all");
  const [onlyLow, setOnlyLow] = useState(false);
  const [editing, setEditing] = useState<CanteenItem | null>(null);
  const [selling, setSelling] = useState<CanteenItem | null>(null);
  const [draft, setDraft] = useState({ studentId: "", qty: 1, method: "Tunai" as CanteenSale["method"] });
  const [period, setPeriod] = useState<"all" | "today">("all");
  const [preview, setPreview] = useState(false);

  const itemById = useMemo(() => new Map(data.canteen.map((c) => [c.id, c])), [data.canteen]);
  const nameById = useMemo(() => new Map(data.students.map((s) => [s.id, s.name])), [data.students]);
  const studentOptions = useMemo(
    () =>
      data.students
        .filter((s) => s.status === "Aktif")
        .map((s) => ({ value: s.id, label: s.name, meta: s.nis })),
    [data.students],
  );

  const todaySales = data.canteenSales.filter((s) => s.date === TODAY);
  const revenueToday = todaySales.reduce((a, b) => a + b.total, 0);
  const itemsSold = todaySales.reduce((a, b) => a + b.qty, 0);
  const lowStock = data.canteen.filter((c) => c.stock <= 5);
  const revenueAll = data.canteenSales.reduce((a, b) => a + b.total, 0);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.canteen.filter((c) => {
      const okQ = !t || c.name.toLowerCase().includes(t);
      const okC = cat === "all" || c.category === cat;
      const okL = !onlyLow || c.stock <= 5;
      return okQ && okC && okL;
    });
  }, [data.canteen, q, cat, onlyLow]);

  const sales = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.canteenSales
      .filter((s) => {
        const item = itemById.get(s.itemId);
        const okQ = !t || (item?.name.toLowerCase().includes(t) ?? false) || (nameById.get(s.studentId)?.toLowerCase().includes(t) ?? false);
        const okP = period === "all" || s.date === TODAY;
        return okQ && okP;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [data.canteenSales, itemById, nameById, q, period]);

  const saveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) return notify("Nama produk wajib diisi.", "error");
    if (editing.price <= 0) return notify("Harga harus lebih dari nol.", "error");
    save("canteen", { ...editing, id: editing.id || uid("cf") });
    notify(editing.id ? "Produk diperbarui." : "Produk baru ditambahkan.");
    setEditing(null);
  };

  const adjustStock = (item: CanteenItem, delta: number) => {
    const next = item.stock + delta;
    if (next < 0) return notify("Stok tidak boleh negatif.", "error");
    save("canteen", { ...item, stock: next });
  };

  const recordSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selling) return;
    if (!draft.studentId) return notify("Pilih siswa pembeli.", "error");
    if (draft.qty < 1) return notify("Jumlah minimal 1.", "error");
    if (draft.qty > selling.stock) return notify(`Stok tersisa ${selling.stock}.`, "error");
    save("canteenSales", {
      id: uid("cs"),
      itemId: selling.id,
      studentId: draft.studentId,
      qty: draft.qty,
      total: selling.price * draft.qty,
      date: TODAY,
      method: draft.method,
    });
    save("canteen", { ...selling, stock: selling.stock - draft.qty, sold: selling.sold + draft.qty });
    notify(`Penjualan ${selling.name} tercatat: ${rupiah(selling.price * draft.qty)}.`);
    setSelling(null);
    setDraft({ studentId: "", qty: 1, method: "Tunai" });
  };

  const exportCsv = () => {
    const rows = sales.map((s) => ({
      Tanggal: s.date,
      Produk: itemById.get(s.itemId)?.name ?? "—",
      Siswa: nameById.get(s.studentId) ?? "—",
      Jumlah: s.qty,
      Total: s.total,
      Metode: s.method,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Penjualan");
    XLSX.writeFile(wb, "penjualan-kantin.xlsx");
    notify("Laporan penjualan kantin diekspor.", "info");
  };

  const stats = [
    { l: "Omzet Hari Ini", v: shortRupiah(revenueToday), i: Wallet },
    { l: "Transaksi Hari Ini", v: String(todaySales.length), i: ShoppingCart },
    { l: "Produk Terjual", v: String(itemsSold), i: TrendingUp },
    { l: "Stok Menipis", v: String(lowStock.length), i: AlertTriangle },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Layanan"
        title="Kantin Sekolah"
        description={`Kelola menu, stok, dan catat penjualan kantin. Total omzet tercatat ${shortRupiah(revenueAll)}.`}
        action={
          <>
            <Button variant="ghost" onClick={() => setPreview(true)}><Eye size={15} /> Pratinjau</Button>
            <Button variant="ghost" onClick={exportCsv}><Download size={15} /> Ekspor</Button>
            <Button onClick={() => setEditing(blankItem())}><Plus size={16} /> Tambah Produk</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {stats.map((s) => (
          <Card key={s.l} className="px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{s.l}</p>
              <s.i size={15} className="text-slate-500" />
            </div>
            <p className="text-xl font-semibold text-slate-50 mt-1.5">{s.v}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4 md:p-5 mb-5">
        <div className="flex flex-col lg:flex-row gap-3">
          <Tabs
            value={view}
            onChange={setView}
            tabs={[{ key: "menu", label: "Menu & Stok", count: data.canteen.length }, { key: "transaksi", label: "Transaksi", count: data.canteenSales.length }]}
          />
          <SearchInput value={q} onChange={setQ} placeholder={view === "menu" ? "Cari produk…" : "Cari produk atau siswa…"} className="w-full lg:w-72 lg:ml-auto" />
          {view === "menu" ? (
            <>
              <select value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} className="input lg:w-40">
                <option value="all">Semua kategori</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <Button variant={onlyLow ? "gold" : "ghost"} onClick={() => setOnlyLow((v) => !v)}>
                <AlertTriangle size={14} /> Menipis
              </Button>
            </>
          ) : (
            <select value={period} onChange={(e) => setPeriod(e.target.value as typeof period)} className="input lg:w-40">
              <option value="all">Semua tanggal</option>
              <option value="today">Hari ini</option>
            </select>
          )}
        </div>
      </Card>

      {view === "menu" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Produk</th>
                  <th className="px-4 py-3.5 font-medium">Kategori</th>
                  <th className="px-4 py-3.5 font-medium text-right">Harga</th>
                  <th className="px-4 py-3.5 font-medium">Stok</th>
                  <th className="px-4 py-3.5 font-medium text-center">Terjual</th>
                  <th className="px-5 py-3.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const low = c.stock <= 5;
                  return (
                    <tr key={c.id} className="table-row">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg border border-gold-500/20 bg-gold-500/[0.07] grid place-items-center">
                            <Package size={15} className="text-gold-300" />
                          </div>
                          <p className="text-slate-200">{c.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3"><Badge tone={c.category === "Makanan" ? "amber" : c.category === "Minuman" ? "blue" : "violet"}>{c.category}</Badge></td>
                      <td className="px-4 py-3 text-right text-slate-100 whitespace-nowrap">{rupiah(c.price)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => adjustStock(c, -1)} className="h-6 w-6 grid place-items-center rounded-md border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Kurangi stok"><Minus size={12} /></button>
                          <span className={`w-10 text-center text-sm ${low ? "text-rose-300 font-semibold" : "text-slate-200"}`}>{c.stock}</span>
                          <button onClick={() => adjustStock(c, 1)} className="h-6 w-6 grid place-items-center rounded-md border border-white/10 text-slate-400 hover:bg-white/[0.05]" aria-label="Tambah stok"><Plus size={12} /></button>
                        </div>
                        <div className="mt-1.5 w-28"><Progress value={Math.min(100, (c.stock / 40) * 100)} tone={low ? "red" : "green"} /></div>
                      </td>
                      <td className="px-4 py-3 text-center text-slate-400">{c.sold}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            disabled={c.stock === 0}
                            onClick={() => { setSelling(c); setDraft({ studentId: "", qty: 1, method: "Tunai" }); }}
                            className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-gold-500/30 text-gold-300 px-2.5 py-1.5 hover:bg-gold-500/10 disabled:opacity-40 disabled:pointer-events-none"
                          >
                            <ShoppingCart size={12} /> Jual
                          </button>
                          <button onClick={() => setEditing(c)} className="text-[11px] inline-flex items-center gap-1 rounded-lg border border-white/10 text-slate-300 px-2.5 py-1.5 hover:bg-white/[0.05]">
                            <Pencil size={12} /> Ubah
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <EmptyState title="Produk tidak ditemukan" description="Ubah kata kunci, kategori, atau filter stok." />}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-slate-500 border-b border-white/[0.06]">
                  <th className="px-5 py-3.5 font-medium">Tanggal</th>
                  <th className="px-4 py-3.5 font-medium">Produk</th>
                  <th className="px-4 py-3.5 font-medium">Pembeli</th>
                  <th className="px-4 py-3.5 font-medium text-center">Qty</th>
                  <th className="px-4 py-3.5 font-medium text-right">Total</th>
                  <th className="px-5 py-3.5 font-medium">Metode</th>
                </tr>
              </thead>
              <tbody>
                {sales.slice(0, 80).map((s) => (
                  <tr key={s.id} className="table-row">
                    <td className="px-5 py-3 text-slate-400 whitespace-nowrap">{shortDate(s.date)}</td>
                    <td className="px-4 py-3 text-slate-200">{itemById.get(s.itemId)?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-400">{nameById.get(s.studentId) ?? "—"}</td>
                    <td className="px-4 py-3 text-center text-slate-300">{s.qty}</td>
                    <td className="px-4 py-3 text-right text-slate-100 whitespace-nowrap">{rupiah(s.total)}</td>
                    <td className="px-5 py-3"><Badge tone={s.method === "Tunai" ? "amber" : s.method === "QRIS" ? "blue" : "violet"}>{s.method}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sales.length === 0 && <EmptyState title="Belum ada transaksi" description="Catat penjualan dari tab Menu & Stok." />}
          {sales.length > 80 && <p className="px-5 py-3 text-[11px] text-slate-500 border-t border-white/[0.06]">Menampilkan 80 dari {sales.length} transaksi.</p>}
          <p className="px-5 py-3 text-[11px] text-slate-500 border-t border-white/[0.06]">Total omzet seluruh transaksi: {rupiah(revenueAll)}</p>
        </Card>
      )}

      {/* Produk */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Ubah Produk" : "Tambah Produk"}>
        {editing && (
          <form onSubmit={saveItem} className="space-y-4">
            <Field label="Nama produk">
              <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Contoh: Nasi Ayam Geprek" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Kategori">
                <select className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as CanteenItem["category"] })}>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Harga (Rp)">
                <input type="number" min={0} className="input" value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
              </Field>
              <Field label="Stok">
                <input type="number" min={0} className="input" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} />
              </Field>
              <Field label="Terjual">
                <input type="number" min={0} className="input" value={editing.sold} onChange={(e) => setEditing({ ...editing, sold: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit">Simpan Produk</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={preview} onClose={() => setPreview(false)} title="Pratinjau Halaman Kantin" subtitle="Atur isinya di Pengaturan → Konten Layanan." wide>
        <ServicePreview service="canteen" />
      </Modal>

      {/* Penjualan */}
      <Modal open={!!selling} onClose={() => setSelling(null)} title="Catat Penjualan" subtitle={selling ? `${selling.name} · stok ${selling.stock} · ${rupiah(selling.price)}` : undefined}>
        {selling && (
          <form onSubmit={recordSale} className="space-y-4">
            <Field label="Siswa pembeli">
              <SearchSelect
                value={draft.studentId}
                onChange={(v) => setDraft({ ...draft, studentId: v })}
                options={studentOptions}
                placeholder="Pilih siswa"
                searchPlaceholder="Cari nama atau NIS siswa…"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Jumlah">
                <input type="number" min={1} max={selling.stock} className="input" value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: Number(e.target.value) })} />
              </Field>
              <Field label="Metode bayar">
                <select className="input" value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value as CanteenSale["method"] })}>
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Saldo">Saldo kantin</option>
                </select>
              </Field>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-slate-400">Total bayar</span>
              <span className="text-lg font-semibold text-slate-50">{rupiah(selling.price * draft.qty)}</span>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setSelling(null)}>Batal</Button>
              <Button type="submit"><ShoppingCart size={15} /> Simpan Transaksi</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
