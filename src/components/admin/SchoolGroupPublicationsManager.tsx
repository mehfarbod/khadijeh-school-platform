"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import JalaliDatePicker from "@/components/ui/JalaliDatePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { gregorianToJalali, jalaliToGregorian } from "@/lib/date/jalali";

type GroupType = "family-counseling" | "parents-meetings" | "student-council";
type Program = { id: string; title: string; description: string; content: string | null; isActive: boolean };
type Publication = {
  id: string;
  type: "MINUTES" | "REPORT" | "INFORMATION";
  title: string;
  heldOn: string | null;
  topics: string | null;
  decisions: string | null;
  content: string;
  status: "DRAFT" | "PUBLISHED";
  displayOrder: number;
};
type PublicationForm = Omit<Publication, "id" | "heldOn" | "topics" | "decisions" | "displayOrder"> & {
  heldOn: string;
  topics: string;
  decisions: string;
  displayOrder: string;
};

const typeLabels = { MINUTES: "صورت‌جلسه", REPORT: "گزارش جلسه", INFORMATION: "محتوای اطلاع‌رسانی" } as const;
const emptyPublication: PublicationForm = { type: "MINUTES", title: "", heldOn: "", topics: "", decisions: "", content: "", status: "DRAFT", displayOrder: "0" };

export default function SchoolGroupPublicationsManager({ groupType, label }: { groupType: GroupType; label: string }) {
  const [program, setProgram] = useState<Program | null>(null);
  const [intro, setIntro] = useState({ title: label, description: "", content: "", isActive: true });
  const [items, setItems] = useState<Publication[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<PublicationForm>(emptyPublication);
  const [busy, setBusy] = useState(false);

  const loadPublications = useCallback(async (programId: string, targetPage: number) => {
    const response = await fetch(`/api/programs/publications?programId=${encodeURIComponent(programId)}&includeDrafts=true&page=${targetPage}&pageSize=10`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت محتواهای گروه انجام نشد.");
    setItems(data.items);
    setTotalPages(data.pagination.totalPages);
  }, []);

  const load = useCallback(async (targetPage = page) => {
    const response = await fetch(`/api/programs?type=${encodeURIComponent(groupType)}&activeOnly=false`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت اطلاعات گروه انجام نشد.");
    const selected: Program | null = data[0] ?? null;
    setProgram(selected);
    if (selected) {
      setIntro({ title: selected.title, description: selected.description, content: selected.content ?? "", isActive: selected.isActive });
      await loadPublications(selected.id, targetPage);
    } else {
      setItems([]);
      setTotalPages(1);
    }
  }, [groupType, loadPublications, page]);

  useEffect(() => {
    void load().catch((error) => toast.error(error instanceof Error ? error.message : "دریافت اطلاعات گروه انجام نشد."));
  }, [load]);

  const saveIntro = async () => {
    if (intro.title.trim().length < 2 || intro.description.trim().length < 2) return toast.error("عنوان و توضیح گروه الزامی است.");
    setBusy(true);
    try {
      const response = await fetch(program ? `/api/programs?id=${program.id}` : "/api/programs", {
        method: program ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: groupType, title: intro.title.trim(), description: intro.description.trim(), content: intro.content.trim() || undefined, isActive: intro.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره اطلاعات گروه انجام نشد.");
      setProgram(data);
      await load(1);
      toast.success("اطلاعات عمومی گروه ذخیره شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ذخیره اطلاعات گروه انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyPublication);
  };

  const edit = (item: Publication) => {
    setEditingId(item.id);
    setForm({
      type: item.type,
      title: item.title,
      heldOn: item.heldOn ? gregorianToJalali(item.heldOn) : "",
      topics: item.topics ?? "",
      decisions: item.decisions ?? "",
      content: item.content,
      status: item.status,
      displayOrder: String(item.displayOrder),
    });
  };

  const savePublication = async () => {
    if (!program) return toast.error("ابتدا اطلاعات عمومی گروه را ذخیره کنید.");
    if (!form.title.trim() || !form.content.trim()) return toast.error("عنوان و متن کامل الزامی است.");
    let heldOn: string | null = null;
    try {
      heldOn = form.heldOn ? jalaliToGregorian(form.heldOn) : null;
    } catch (error) {
      return toast.error(error instanceof Error ? error.message : "تاریخ جلسه معتبر نیست.");
    }
    setBusy(true);
    try {
      const response = await fetch(editingId ? `/api/programs/publications/${editingId}` : "/api/programs/publications", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, ...(editingId ? {} : { programId: program.id }), heldOn, topics: form.topics.trim() || null, decisions: form.decisions.trim() || null, title: form.title.trim(), content: form.content.trim(), displayOrder: Number(form.displayOrder) || 0 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره محتوای گروه انجام نشد.");
      resetForm();
      setPage(1);
      await loadPublications(program.id, 1);
      toast.success(editingId ? "محتوا ویرایش شد." : "محتوای جدید ثبت شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ذخیره محتوای گروه انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleteId || !program) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/programs/publications/${deleteId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "حذف محتوا انجام نشد.");
      setDeleteId(null);
      await loadPublications(program.id, page);
      toast.success("محتوا حذف شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حذف محتوا انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
        <h2 className="text-sm font-bold text-[#194342]">اطلاعات عمومی {label}</h2>
        <div className="mt-5 grid gap-4"><label><Label>عنوان</Label><Input value={intro.title} onChange={(event) => setIntro((current) => ({ ...current, title: event.target.value }))} className="mt-1.5" /></label><label><Label>معرفی کوتاه</Label><textarea value={intro.description} onChange={(event) => setIntro((current) => ({ ...current, description: event.target.value }))} className="mt-1.5 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" /></label><label><Label>متن معرفی و اطلاعات ثابت</Label><textarea value={intro.content} onChange={(event) => setIntro((current) => ({ ...current, content: event.target.value }))} className="mt-1.5 min-h-28 w-full rounded-md border bg-background px-3 py-2 text-sm" /></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={intro.isActive} onChange={(event) => setIntro((current) => ({ ...current, isActive: event.target.checked }))} />نمایش صفحه عمومی گروه</label></div>
        <Button onClick={() => void saveIntro()} disabled={busy} className="mt-4 bg-[#194342]">ذخیره اطلاعات گروه</Button>
      </section>

      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-[#194342]">محتواها و صورت‌جلسات</h2><p className="mt-1 text-xs text-[#667085]">پیش‌نویس‌ها در سایت عمومی نمایش داده نمی‌شوند. اطلاعیه جلسه آینده را در بخش رویدادها ثبت کنید.</p></div>{editingId && <Button variant="outline" size="sm" onClick={resetForm}>محتوای جدید</Button>}</div>
        {!program && <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">برای افزودن محتوا، ابتدا اطلاعات عمومی گروه را ذخیره کنید.</p>}
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><label><Label>نوع محتوا</Label><select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as Publication["type"] }))} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="MINUTES">صورت‌جلسه</option><option value="REPORT">گزارش جلسه</option><option value="INFORMATION">محتوای اطلاع‌رسانی</option></select></label><label><Label>وضعیت انتشار</Label><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as Publication["status"] }))} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="DRAFT">پیش‌نویس</option><option value="PUBLISHED">منتشرشده</option></select></label><label className="sm:col-span-2"><Label>عنوان</Label><Input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="mt-1.5" /></label><label><Label>تاریخ جلسه</Label><div className="mt-1.5 [&_.rmdp-container]:w-full"><JalaliDatePicker value={form.heldOn} onChange={(value) => setForm((current) => ({ ...current, heldOn: value }))} placeholder="اختیاری" className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div></label><label><Label>ترتیب نمایش</Label><Input type="number" min="0" value={form.displayOrder} onChange={(event) => setForm((current) => ({ ...current, displayOrder: event.target.value }))} className="mt-1.5" /></label><label className="sm:col-span-2"><Label>موضوعات مطرح‌شده</Label><textarea value={form.topics} onChange={(event) => setForm((current) => ({ ...current, topics: event.target.value }))} className="mt-1.5 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" /></label><label className="sm:col-span-2"><Label>تصمیم‌ها و نتایج</Label><textarea value={form.decisions} onChange={(event) => setForm((current) => ({ ...current, decisions: event.target.value }))} className="mt-1.5 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm" /></label><label className="sm:col-span-2"><Label>متن کامل</Label><textarea value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className="mt-1.5 min-h-40 w-full rounded-md border bg-background px-3 py-2 text-sm" /></label></div>
        <Button onClick={() => void savePublication()} disabled={busy || !program} className="mt-4 gap-2 bg-[#194342]"><Plus className="h-4 w-4" />{editingId ? "ذخیره ویرایش" : "ثبت محتوا"}</Button>
      </section>

      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
        <h2 className="text-sm font-bold text-[#194342]">محتواهای ثبت‌شده</h2>
        {items.length === 0 ? <p className="mt-4 rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">هنوز محتوایی ثبت نشده است.</p> : <div className="mt-4 space-y-3">{items.map((item) => <article key={item.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#F1F5E8] px-2 py-1 text-[11px] text-[#194342]">{typeLabels[item.type]}</span><span className={`rounded-full px-2 py-1 text-[11px] ${item.status === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{item.status === "PUBLISHED" ? "منتشرشده" : "پیش‌نویس"}</span></div><h3 className="mt-2 text-sm font-semibold">{item.title}</h3>{item.heldOn && <p className="mt-1 text-xs text-muted-foreground">{new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium" }).format(new Date(item.heldOn))}</p>}</div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => edit(item)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(item.id)}><Trash2 className="h-4 w-4" /></Button></div></article>)}</div>}
        {totalPages > 1 && <div className="mt-4 flex items-center justify-center gap-3"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>صفحه قبل</Button><span className="text-xs text-muted-foreground">صفحه {page} از {totalPages}</span><Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>صفحه بعد</Button></div>}
      </section>

      <ConfirmDialog open={!!deleteId} title="حذف محتوا" description="آیا از حذف این محتوا اطمینان دارید؟" confirmLabel="حذف" destructive onOpenChange={(open) => !open && setDeleteId(null)} onConfirm={remove} />
    </div>
  );
}
