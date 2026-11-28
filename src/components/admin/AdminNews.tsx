"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Eye, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import AdminLayout from "@/components/admin/AdminLayout";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

type NewsItem = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  author: string | null;
  category: string;
  tags: string[];
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
};

type NewsForm = {
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  category: string;
  tags: string;
  isFeatured: boolean;
  isActive: boolean;
};

type ImageMode = "none" | "upload" | "url";

const emptyForm: NewsForm = {
  title: "",
  excerpt: "",
  content: "",
  coverImage: "",
  author: "",
  category: "اخبار مدرسه",
  tags: "",
  isFeatured: false,
  isActive: true,
};

function makeSlug(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}\-]+/gu, "").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

function modeForImage(value: string | null): ImageMode {
  if (!value) return "none";
  return /^https?:\/\//i.test(value) ? "url" : "upload";
}

export default function AdminNews() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<NewsForm>(emptyForm);
  const [imageMode, setImageMode] = useState<ImageMode>("none");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [deleteItem, setDeleteItem] = useState<NewsItem | null>(null);

  async function loadNews() {
    try {
      setLoading(true);
      const response = await fetch("/api/news?activeOnly=false", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setNews(await response.json());
    } catch {
      setNews([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadNews(); }, []);

  const filtered = news.filter((item) => `${item.title} ${item.category}`.toLowerCase().includes(search.toLowerCase()));

  function openCreate() {
    setEditId(null);
    setForm(emptyForm);
    setImageMode("none");
    setImageFile(null);
    setDialogOpen(true);
  }

  function openEdit(item: NewsItem) {
    setEditId(item.id);
    setForm({
      title: item.title,
      excerpt: item.excerpt,
      content: item.content,
      coverImage: item.coverImage ?? "",
      author: item.author ?? "",
      category: item.category,
      tags: item.tags.join(", "),
      isFeatured: item.isFeatured,
      isActive: item.isActive,
    });
    setImageMode(modeForImage(item.coverImage));
    setImageFile(null);
    setDialogOpen(true);
  }

  async function uploadNewsImage() {
    if (!imageFile) {
      if (editId && form.coverImage.startsWith("/uploads/news/")) return form.coverImage;
      throw new Error("فایل تصویر خبر را انتخاب کنید.");
    }
    const body = new FormData();
    body.append("file", imageFile);
    const response = await fetch("/api/uploads/news", { method: "POST", body });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "بارگذاری تصویر خبر انجام نشد.");
    return result.url as string;
  }

  async function save() {
    if (!form.title.trim() || !form.excerpt.trim() || !form.content.trim()) {
      toast.error("عنوان، خلاصه و متن کامل خبر الزامی است.");
      return;
    }

    try {
      setSaving(true);
      const coverImage = imageMode === "upload"
        ? await uploadNewsImage()
        : imageMode === "url"
          ? form.coverImage.trim()
          : null;
      if (imageMode === "url" && !coverImage) throw new Error("آدرس تصویر را وارد کنید.");

      const payload = {
        ...form,
        ...(editId ? {} : { slug: makeSlug(form.title) || `news-${Date.now()}` }),
        coverImage,
        author: form.author.trim() || null,
        tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      };
      const response = await fetch(editId ? `/api/news/${editId}` : "/api/news", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "ذخیره خبر انجام نشد.");
      setDialogOpen(false);
      await loadNews();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ذخیره خبر انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: NewsItem) {
    const response = await fetch(`/api/news/${item.id}`, { method: "DELETE" });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      toast.error(result?.error || "حذف خبر انجام نشد.");
      return;
    }
    await loadNews();
  }

  return <AdminLayout>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold">اخبار</h1><p className="mt-1 text-sm text-muted-foreground">ایجاد، ویرایش و انتشار اخبار مدرسه</p></div><button type="button" onClick={openCreate} className={primaryButton}><Plus className="h-4 w-4" />افزودن خبر</button></div>
    <div className="relative mb-4 max-w-sm"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جستجوی خبر..." className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm" /></div>
    <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b bg-muted/30"><th className="px-4 py-3 text-right">عنوان</th><th className="text-right">دسته‌بندی</th><th>وضعیت</th><th>ویژه</th><th>عملیات</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} className="p-10 text-center">در حال دریافت...</td></tr> : filtered.length === 0 ? <tr><td colSpan={5} className="p-10 text-center">خبری پیدا نشد.</td></tr> : filtered.map((item) => <tr key={item.id} className="border-b last:border-0"><td className="px-4 py-3 font-medium">{item.title}</td><td>{item.category}</td><td className="text-center">{item.isActive ? "منتشرشده" : "پیش‌نویس"}</td><td className="text-center">{item.isFeatured ? <Star className="mx-auto h-4 w-4 fill-current text-amber-500" /> : "—"}</td><td><div className="flex justify-center gap-1"><a href={`/news/${item.slug}`} target="_blank" rel="noreferrer" className={iconButton}><Eye className="h-4 w-4" /></a><button type="button" onClick={() => openEdit(item)} className={iconButton}><Pencil className="h-4 w-4" /></button><button type="button" onClick={() => setDeleteItem(item)} className={`${iconButton} text-red-600`}><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>

    {dialogOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" dir="rtl"><div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6"><h2 className="mb-5 text-lg font-bold">{editId ? "ویرایش خبر" : "افزودن خبر"}</h2><div className="grid gap-4 md:grid-cols-2"><Field label="عنوان" wide><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></Field><Field label="دسته‌بندی"><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} /></Field><Field label="نویسنده"><input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} className={inputClass} /></Field><Field label="خلاصه" wide><textarea value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} rows={3} className={inputClass} /></Field><Field label="متن کامل" wide><textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={8} className={inputClass} /></Field><Field label="روش تصویر" wide><div className="mt-2 flex flex-wrap gap-4">{([['none','بدون تصویر'],['upload','آپلود از دستگاه'],['url','آدرس اینترنتی']] as const).map(([value,label]) => <label key={value} className="flex items-center gap-2"><input type="radio" checked={imageMode === value} onChange={() => { setImageMode(value); setImageFile(null); }} />{label}</label>)}</div></Field>{imageMode === "upload" && <Field label="فایل تصویر" wide><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm" />{form.coverImage.startsWith("/uploads/news/") && !imageFile && <p className="mt-1 text-xs text-muted-foreground">تصویر بارگذاری‌شده فعلی حفظ می‌شود.</p>}</Field>}{imageMode === "url" && <Field label="آدرس تصویر" wide><input value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} dir="ltr" placeholder="https://..." className={inputClass} /></Field>}<Field label="برچسب‌ها" wide><input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className={inputClass} /></Field></div><div className="mt-4 flex gap-5 text-sm"><label><input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} className="ml-2" />خبر ویژه</label><label><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="ml-2" />نمایش در سایت</label></div><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setDialogOpen(false)} className="rounded-lg border px-4 py-2 text-sm">انصراف</button><button type="button" disabled={saving} onClick={() => void save()} className={primaryButton}>{saving ? "در حال ذخیره..." : "ذخیره خبر"}</button></div></div></div>}
    <ConfirmDialog open={!!deleteItem} onOpenChange={(open) => { if (!open) setDeleteItem(null); }} title="حذف خبر" description={deleteItem ? `خبر «${deleteItem.title}» حذف شود؟ فایل تصویر محلی برای بازیابی احتمالی فعلاً نگهداری می‌شود.` : ""} confirmLabel="حذف" onConfirm={async () => { if (deleteItem) await remove(deleteItem); setDeleteItem(null); }} />
  </AdminLayout>;
}

const inputClass = "mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm";
const primaryButton = "inline-flex items-center gap-2 rounded-lg bg-[#194342] px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const iconButton = "rounded-md p-2 hover:bg-muted";

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={wide ? "text-sm md:col-span-2" : "text-sm"}>{label}{children}</label>;
}
