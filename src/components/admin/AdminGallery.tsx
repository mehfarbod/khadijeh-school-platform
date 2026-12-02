"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";

import AdminLayout from "@/components/admin/AdminLayout";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

type Item = { id: string; title: string; category: string; categoryLabel: string; date: string; imageUrl: string; description: string | null; isActive: boolean };
type ImageMode = "upload" | "url";

const categories = [["school-activities", "فعالیت‌های مدرسه"], ["events", "مراسم و مناسبت‌ها"], ["trips", "اردوها و بازدیدها"]] as const;
const emptyForm = { title: "", category: "school-activities", categoryLabel: "فعالیت‌های مدرسه", date: "", imageUrl: "", description: "", isActive: true };

export default function AdminGallery() {
  const [items, setItems] = useState<Item[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [edit, setEdit] = useState<Item | null>(null);
  const [imageMode, setImageMode] = useState<ImageMode>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteItem, setDeleteItem] = useState<Item | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/gallery?activeOnly=false", { cache: "no-store" });
    if (response.ok) setItems(await response.json());
  }

  useEffect(() => { void load(); }, []);

  async function upload() {
    if (!file) {
      if (edit && form.imageUrl.startsWith("/uploads/gallery/")) return form.imageUrl;
      throw new Error("فایل تصویر را انتخاب کنید.");
    }
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/uploads/media", { method: "POST", body });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "بارگذاری تصویر ناموفق بود.");
    return result.url as string;
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!form.title.trim()) return setError("عنوان تصویر الزامی است.");
    if (!form.date.trim()) return setError("تاریخ تصویر الزامی است.");
    if (imageMode === "url" && !form.imageUrl.trim()) return setError("آدرس تصویر را وارد کنید.");

    setBusy(true);
    try {
      const imageUrl = imageMode === "upload" ? await upload() : form.imageUrl.trim();
      const response = await fetch(edit ? `/api/gallery/${edit.id}` : "/api/gallery", {
        method: edit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, title: form.title.trim(), date: form.date.trim(), imageUrl, description: form.description.trim() || null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "ذخیره تصویر ناموفق بود.");
      resetForm();
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "خطا در ذخیره تصویر");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteItem) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/gallery/${deleteItem.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("حذف تصویر ناموفق بود.");
      setDeleteItem(null);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "خطا در حذف تصویر");
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setForm(emptyForm);
    setEdit(null);
    setFile(null);
    setImageMode("upload");
  }

  function startEdit(item: Item) {
    setEdit(item);
    setForm({ ...item, description: item.description || "" });
    setFile(null);
    setImageMode(/^https?:\/\//i.test(item.imageUrl) ? "url" : "upload");
  }

  return <AdminLayout><div className="mx-auto max-w-6xl p-5 sm:p-7">
    <div className="mb-6"><h1 className="text-xl font-bold text-[#194342]">مدیریت گالری</h1><p className="mt-1 text-xs text-[#667085]">تصاویر فعالیت‌های مدرسه، مراسم و اردوها را مدیریت کنید.</p></div>
    <form onSubmit={save} noValidate className="mb-8 rounded-2xl border border-[#E7E2DA] bg-white p-5"><div className="grid gap-4 md:grid-cols-2">
      <label className={labelClass}>عنوان تصویر<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></label>
      <label className={labelClass}>دسته‌بندی<select value={form.category} onChange={(e) => { const selected = categories.find(([value]) => value === e.target.value); setForm({ ...form, category: e.target.value, categoryLabel: selected?.[1] || "" }); }} className={inputClass}>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className={labelClass}>تاریخ<input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="مثلاً ۱۵ شهریور ۱۴۰۵" className={inputClass} /></label>
      <div className={labelClass}>روش تصویر<div className="mt-2 flex gap-4"><label className="flex items-center gap-2"><input type="radio" checked={imageMode === "upload"} onChange={() => { setImageMode("upload"); setFile(null); }} />آپلود از دستگاه</label><label className="flex items-center gap-2"><input type="radio" checked={imageMode === "url"} onChange={() => { setImageMode("url"); setFile(null); }} />آدرس اینترنتی</label></div></div>
      {imageMode === "upload" ? <div className={`${labelClass} md:col-span-2`}>فایل تصویر<div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center"><input id="gallery-image-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="peer sr-only" /><label htmlFor="gallery-image-file" className="inline-flex w-fit cursor-pointer items-center justify-center rounded-lg border border-[#194342] px-4 py-2.5 text-xs font-semibold text-[#194342] transition hover:bg-[#F1F5E8] peer-focus-visible:ring-2 peer-focus-visible:ring-[#194342] peer-focus-visible:ring-offset-2">انتخاب فایل</label><span className="min-w-0 truncate text-xs text-[#667085]" title={file?.name}>{file?.name || "فایلی انتخاب نشده است"}</span></div>{edit && form.imageUrl.startsWith("/uploads/gallery/") && !file && <span className="mt-1 block text-xs text-[#667085]">تصویر فعلی حفظ می‌شود.</span>}</div> : <label className={`${labelClass} md:col-span-2`}>آدرس تصویر<input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} dir="ltr" placeholder="https://..." className={inputClass} /></label>}
      <label className={`${labelClass} md:col-span-2`}>توضیحات<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} /></label>
    </div>{error && <p className="mt-3 text-xs text-red-600">{error}</p>}<div className="mt-5 flex gap-2"><button disabled={busy} className={primaryButton}>{edit ? "ذخیره تغییرات" : "افزودن تصویر"}</button>{edit && <button type="button" onClick={resetForm} className="rounded-lg border px-4 py-2.5 text-xs">انصراف</button>}</div></form>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border bg-white"><img src={item.imageUrl} alt={item.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-48 w-full object-cover" /><div className="p-4"><p className="text-sm font-bold">{item.title}</p><p className="mt-1 text-xs text-[#667085]">{item.categoryLabel} · {item.date}</p><div className="mt-4 flex gap-2"><button type="button" onClick={() => startEdit(item)} className={smallButton}><Pencil className="h-3.5 w-3.5" />ویرایش</button><button type="button" onClick={() => setDeleteItem(item)} className={`${smallButton} border-red-200 text-red-600`}><Trash2 className="h-3.5 w-3.5" />حذف</button></div></div></article>)}</div>
  </div><ConfirmDialog open={!!deleteItem} onOpenChange={(open) => { if (!open) setDeleteItem(null); }} title="حذف تصویر" description={deleteItem ? `تصویر «${deleteItem.title}» حذف شود؟ فایل محلی برای بازیابی احتمالی فعلاً نگهداری می‌شود.` : ""} confirmLabel="حذف" onConfirm={remove} /></AdminLayout>;
}

const labelClass = "text-xs font-medium";
const inputClass = "mt-1.5 w-full rounded-lg border border-[#E7E2DA] bg-white px-3 py-2.5 text-sm";
const primaryButton = "rounded-lg bg-[#194342] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50";
const smallButton = "inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs";
