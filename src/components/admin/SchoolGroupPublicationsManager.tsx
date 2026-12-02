"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import JalaliDatePicker from "@/components/ui/JalaliDatePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { gregorianToJalali, jalaliToGregorian } from "@/lib/date/jalali";

type GroupType = "family-counseling" | "parents-meetings" | "student-council" | "islamic-association" | "student-basij";
type Program = { id: string; title: string; description: string; content: string | null; isActive: boolean };
type Publication = { id: string; type: "MINUTES" | "REPORT" | "INFORMATION"; title: string | null; heldOn: string | null; topics: string | null; decisions: string | null; content: string | null; imageUrls: string[]; status: "DRAFT" | "PUBLISHED"; displayOrder: number };
type PublicationForm = { type: Publication["type"]; title: string; heldOn: string; topics: string; decisions: string; content: string; imageUrls: string[]; status: Publication["status"]; displayOrder: string };

const typeLabels = { MINUTES: "صورت‌جلسه", REPORT: "گزارش", INFORMATION: "اطلاع‌رسانی" } as const;
const emptyPublication: PublicationForm = { type: "MINUTES", title: "", heldOn: "", topics: "", decisions: "", content: "", imageUrls: [], status: "DRAFT", displayOrder: "0" };

export default function SchoolGroupPublicationsManager({ groupType, label }: { groupType: GroupType; label: string }) {
  const [program, setProgram] = useState<Program | null>(null);
  const [intro, setIntro] = useState({ title: label, description: "", content: "", isActive: true });
  const [items, setItems] = useState<Publication[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<PublicationForm>(emptyPublication);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  const loadPublications = useCallback(async (programId: string) => {
    const response = await fetch(`/api/programs/publications?programId=${encodeURIComponent(programId)}&includeDrafts=true&page=1&pageSize=50`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت گزارش‌ها انجام نشد.");
    setItems(data.items);
  }, []);
  const load = useCallback(async () => {
    const response = await fetch(`/api/programs?type=${encodeURIComponent(groupType)}&activeOnly=false`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت اطلاعات بخش انجام نشد.");
    const selected: Program | null = data[0] ?? null;
    setProgram(selected);
    if (!selected) { setItems([]); return; }
    setIntro({ title: selected.title, description: selected.description, content: selected.content ?? "", isActive: selected.isActive });
    await loadPublications(selected.id);
  }, [groupType, loadPublications]);
  useEffect(() => { void load().catch((error) => toast.error(error instanceof Error ? error.message : "دریافت اطلاعات بخش انجام نشد.")); }, [load]);

  const saveIntro = async () => {
    if (intro.title.trim().length < 2 || intro.description.trim().length < 2) return toast.error("عنوان و معرفی کوتاه بخش الزامی است.");
    setBusy(true);
    try {
      const response = await fetch(program ? `/api/programs?id=${program.id}` : "/api/programs", { method: program ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: groupType, title: intro.title.trim(), description: intro.description.trim(), content: intro.content.trim() || undefined, isActive: intro.isActive }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره اطلاعات بخش انجام نشد.");
      setProgram(data); await load(); toast.success("اطلاعات عمومی بخش ذخیره شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ذخیره اطلاعات بخش انجام نشد."); } finally { setBusy(false); }
  };
  const resetForm = () => { setEditingId(null); setForm(emptyPublication); setImageFiles([]); };
  const edit = (item: Publication) => { setEditingId(item.id); setImageFiles([]); setForm({ type: item.type, title: item.title ?? "", heldOn: item.heldOn ? gregorianToJalali(item.heldOn) : "", topics: item.topics ?? "", decisions: item.decisions ?? "", content: item.content ?? "", imageUrls: item.imageUrls, status: item.status, displayOrder: String(item.displayOrder) }); };
  const uploadImages = async () => Promise.all(imageFiles.map(async (file) => { const body = new FormData(); body.set("file", file); const response = await fetch("/api/uploads", { method: "POST", body }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "بارگذاری تصویر انجام نشد."); return data.url as string; }));
  const savePublication = async () => {
    if (!program) return toast.error("ابتدا اطلاعات عمومی بخش را ذخیره کنید.");
    let heldOn: string | null = null;
    try { heldOn = form.heldOn ? jalaliToGregorian(form.heldOn) : null; } catch (error) { return toast.error(error instanceof Error ? error.message : "تاریخ معتبر نیست."); }
    setBusy(true);
    try {
      const uploaded = await uploadImages();
      const payload = { ...form, ...(editingId ? {} : { programId: program.id }), title: form.title.trim() || null, content: form.content.trim() || null, topics: form.topics.trim() || null, decisions: form.decisions.trim() || null, heldOn, imageUrls: [...form.imageUrls, ...uploaded], displayOrder: Number(form.displayOrder) || 0 };
      const response = await fetch(editingId ? `/api/programs/publications/${editingId}` : "/api/programs/publications", { method: editingId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره گزارش انجام نشد.");
      resetForm(); await loadPublications(program.id); toast.success(editingId ? "گزارش ویرایش شد." : "گزارش جدید ثبت شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ذخیره گزارش انجام نشد."); } finally { setBusy(false); }
  };
  const remove = async () => { if (!deleteId || !program) return; setBusy(true); try { const response = await fetch(`/api/programs/publications/${deleteId}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "حذف گزارش انجام نشد."); setDeleteId(null); await loadPublications(program.id); toast.success("گزارش حذف شد."); } catch (error) { toast.error(error instanceof Error ? error.message : "حذف گزارش انجام نشد."); } finally { setBusy(false); } };

  return <div className="space-y-5"><section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-[#194342]">اطلاعات عمومی {label}</h2><div className="mt-5 grid gap-4"><Field label="عنوان"><Input value={intro.title} onChange={(event) => setIntro((current) => ({ ...current, title: event.target.value }))} /></Field><Field label="معرفی کوتاه"><textarea value={intro.description} onChange={(event) => setIntro((current) => ({ ...current, description: event.target.value }))} className="min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field><Field label="متن معرفی و اطلاعات ثابت"><textarea value={intro.content} onChange={(event) => setIntro((current) => ({ ...current, content: event.target.value }))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={intro.isActive} onChange={(event) => setIntro((current) => ({ ...current, isActive: event.target.checked }))} />نمایش صفحه عمومی بخش</label></div><Button onClick={() => void saveIntro()} disabled={busy} className="mt-4 bg-[#194342]">ذخیره اطلاعات بخش</Button></section>
    <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-[#194342]">گزارش‌ها و فعالیت‌ها</h2><p className="mt-1 text-xs text-[#667085]">همهٔ فیلدهای گزارش اختیاری هستند.</p></div>{editingId && <Button variant="outline" size="sm" onClick={resetForm}>گزارش جدید</Button>}</div>{!program && <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">ابتدا اطلاعات عمومی بخش را ذخیره کنید.</p>}<div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="نوع محتوا"><select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as Publication["type"] }))} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="MINUTES">صورت‌جلسه</option><option value="REPORT">گزارش</option><option value="INFORMATION">اطلاع‌رسانی</option></select></Field><Field label="وضعیت انتشار"><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as Publication["status"] }))} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="DRAFT">پیش‌نویس</option><option value="PUBLISHED">منتشرشده</option></select></Field><Field label="عنوان" className="sm:col-span-2"><Input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} /></Field><Field label="تاریخ" ><JalaliDatePicker value={form.heldOn} onChange={(value) => setForm((current) => ({ ...current, heldOn: value }))} placeholder="اختیاری" className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></Field><Field label="ترتیب نمایش"><Input type="number" min="0" value={form.displayOrder} onChange={(event) => setForm((current) => ({ ...current, displayOrder: event.target.value }))} /></Field><Field label="موضوعات" className="sm:col-span-2"><textarea value={form.topics} onChange={(event) => setForm((current) => ({ ...current, topics: event.target.value }))} className="min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field><Field label="تصمیم‌ها" className="sm:col-span-2"><textarea value={form.decisions} onChange={(event) => setForm((current) => ({ ...current, decisions: event.target.value }))} className="min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field><Field label="متن" className="sm:col-span-2"><textarea value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className="min-h-40 w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field><Field label="تصاویر" className="sm:col-span-2"><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setImageFiles(Array.from(event.target.files || []).slice(0, 8))} className="block w-full text-xs" /><div className="mt-3 flex flex-wrap gap-2">{form.imageUrls.map((url) => <div key={url} className="relative"><img src={url} alt="تصویر گزارش" className="h-20 w-20 rounded-md border object-cover" /><button type="button" onClick={() => setForm((current) => ({ ...current, imageUrls: current.imageUrls.filter((item) => item !== url) }))} className="absolute -left-2 -top-2 rounded-full bg-white p-1 shadow" aria-label="حذف تصویر"><X className="h-3 w-3" /></button></div>)}{imageFiles.map((file) => <span key={`${file.name}-${file.lastModified}`} className="inline-flex h-20 max-w-32 items-center rounded-md border px-2 text-xs"><ImagePlus className="ml-1 h-4 w-4" />{file.name}</span>)}</div></Field></div><Button onClick={() => void savePublication()} disabled={busy || !program} className="mt-4 gap-2 bg-[#194342]"><Plus className="h-4 w-4" />{editingId ? "ذخیره ویرایش" : "ثبت گزارش"}</Button></section>
    <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-[#194342]">گزارش‌های ثبت‌شده</h2>{items.length === 0 ? <p className="mt-4 rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">هنوز گزارشی ثبت نشده است.</p> : <div className="mt-4 space-y-3">{items.map((item) => <article key={item.id} className="flex items-start gap-3 rounded-xl border p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#F1F5E8] px-2 py-1 text-[11px] text-[#194342]">{typeLabels[item.type]}</span><span className={`rounded-full px-2 py-1 text-[11px] ${item.status === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{item.status === "PUBLISHED" ? "منتشرشده" : "پیش‌نویس"}</span></div>{item.title && <h3 className="mt-2 text-sm font-semibold">{item.title}</h3>}{item.heldOn && <p className="mt-1 text-xs text-muted-foreground">{new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium" }).format(new Date(item.heldOn))}</p>}{item.imageUrls.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{item.imageUrls.length} تصویر</p>}</div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => edit(item)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(item.id)}><Trash2 className="h-4 w-4" /></Button></div></article>)}</div>}</section><ConfirmDialog open={!!deleteId} title="حذف گزارش" description="آیا از حذف این گزارش اطمینان دارید؟" confirmLabel="حذف" destructive onOpenChange={(open) => !open && setDeleteId(null)} onConfirm={remove} /></div>;
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) { return <label className={className}><Label>{label}</Label><div className="mt-1.5">{children}</div></label>; }
