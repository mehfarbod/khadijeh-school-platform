"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Pencil, Play, Trash2, X } from "lucide-react";

import AdminLayout from "@/components/admin/AdminLayout";

type Video = {
  id: string;
  title: string;
  subject: string;
  grade: string;
  duration: string;
  instructor: string;
  videoUrl: string;
  embedUrl: string | null;
  isActive: boolean;
};

const grades = [
  ["grade-10", "پایه دهم"],
  ["grade-11", "پایه یازدهم"],
  ["grade-12", "پایه دوازدهم"],
] as const;

const emptyForm = {
  title: "",
  subject: "",
  grade: "grade-10",
  duration: "",
  instructor: "",
  videoUrl: "",
  isActive: true,
};

export default function AdminVideosPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [previewVideo, setPreviewVideo] = useState<Video | null>(null);

  async function loadVideos() {
    const response = await fetch("/api/videos?activeOnly=false", { cache: "no-store" });
    if (response.ok) setVideos(await response.json());
    setLoading(false);
  }

  useEffect(() => {
    loadVideos().catch(() => setLoading(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (form.title.trim().length < 2) return setMessage("عنوان ویدئو باید حداقل ۲ کاراکتر باشد.");
    if (!form.subject.trim()) return setMessage("نام درس را وارد کنید.");
    if (!form.duration.trim()) return setMessage("مدت ویدئو را وارد کنید.");
    if (form.instructor.trim().length < 2) return setMessage("نام مدرس معتبر نیست.");
    if (!form.videoUrl.trim()) return setMessage("آدرس ویدئو در آپارات را وارد کنید.");

    setSubmitting(true);
    try {
      const response = await fetch("/api/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "افزودن ویدئو ناموفق بود.");
      setForm(emptyForm);
      setMessage("ویدئو با موفقیت اضافه شد.");
      await loadVideos();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ارتباط با سرور برقرار نشد.");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveEdit() {
    if (!editingVideo) return;
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch(`/api/videos?id=${editingVideo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editingVideo.title,
          subject: editingVideo.subject,
          grade: editingVideo.grade,
          duration: editingVideo.duration,
          instructor: editingVideo.instructor,
          videoUrl: editingVideo.videoUrl,
          isActive: editingVideo.isActive,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "ویرایش ویدئو ناموفق بود.");
      setEditingVideo(null);
      setMessage("اطلاعات ویدئو ذخیره شد.");
      await loadVideos();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ویرایش ویدئو ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteVideo(video: Video) {
    if (!window.confirm(`ویدئو «${video.title}» حذف شود؟`)) return;
    const response = await fetch(`/api/videos?id=${video.id}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) return setMessage(result.error || "حذف ویدئو ناموفق بود.");
    if (previewVideo?.id === video.id) setPreviewVideo(null);
    setMessage("ویدئو حذف شد.");
    await loadVideos();
  }

  async function toggleActive(video: Video) {
    const response = await fetch(`/api/videos?id=${video.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !video.isActive }),
    });
    if (response.ok) await loadVideos();
  }

  return (
    <AdminLayout>
      <div dir="rtl" className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#194342]">ویدئوهای آموزشی</h1>
          <p className="mt-1 text-xs text-[#667085]">مدیریت ویدئوهای آموزشی میزبانی‌شده در Aparat</p>
        </div>

        <form noValidate onSubmit={submit} className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
          <h2 className="text-sm font-bold text-[#194342]">افزودن ویدئو</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Input label="عنوان ویدئو" value={form.title} onChange={(value) => setForm({ ...form, title: value })} />
            <Input label="درس" value={form.subject} onChange={(value) => setForm({ ...form, subject: value })} />
            <label className="text-xs font-medium text-[#475467]">پایه تحصیلی<select value={form.grade} onChange={(event) => setForm({ ...form, grade: event.target.value })} className={inputClass}>{grades.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <Input label="مدت ویدئو" value={form.duration} onChange={(value) => setForm({ ...form, duration: value })} />
            <Input label="مدرس" value={form.instructor} onChange={(value) => setForm({ ...form, instructor: value })} />
            <Input label="آدرس ویدئو در Aparat" value={form.videoUrl} onChange={(value) => setForm({ ...form, videoUrl: value })} dir="ltr" placeholder="https://www.aparat.com/v/..." />
          </div>
          <p className="mt-2 text-[11px] text-[#667085]">فقط لینک مستقیم صفحه ویدئو در Aparat پذیرفته می‌شود؛ کد iframe وارد نکنید.</p>
          <label className="mt-4 flex items-center gap-2 text-xs"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> انتشار در سایت</label>
          {message && <p className="mt-4 text-xs font-medium text-[#194342]">{message}</p>}
          <button disabled={submitting} className="mt-5 rounded-lg bg-[#194342] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{submitting ? "در حال ذخیره..." : "افزودن ویدئو"}</button>
        </form>

        <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
          <h2 className="text-sm font-bold text-[#194342]">ویدئوهای ثبت‌شده</h2>
          {loading ? <p className="mt-5 text-xs text-[#667085]">در حال دریافت...</p> : <div className="mt-4 space-y-2">
            {videos.map((video) => <div key={video.id} className="flex flex-col gap-3 rounded-xl border border-[#EEEAE3] p-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{video.title}</p><p className="mt-1 text-[11px] text-[#667085]">{video.instructor} • {video.duration} • {video.grade}</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setPreviewVideo(video)} className={smallButton}><Play className="h-3.5 w-3.5" />مشاهده</button><button type="button" onClick={() => setEditingVideo({ ...video })} className={smallButton}><Pencil className="h-3.5 w-3.5" />ویرایش</button><button type="button" onClick={() => void toggleActive(video)} className={smallButton}>{video.isActive ? "غیرفعال کردن" : "فعال کردن"}</button><button type="button" onClick={() => void deleteVideo(video)} className={`${smallButton} border-red-200 text-red-600`}><Trash2 className="h-3.5 w-3.5" />حذف</button></div></div>)}
            {!videos.length && <p className="py-8 text-center text-xs text-[#98A2B3]">هنوز ویدئویی ثبت نشده است.</p>}
          </div>}
        </section>

        {editingVideo && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"><div className="w-full max-w-xl rounded-2xl bg-white p-5" dir="rtl"><div className="mb-5 flex items-center justify-between"><h2 className="font-bold">ویرایش ویدئو</h2><button type="button" onClick={() => setEditingVideo(null)}><X className="h-5 w-5" /></button></div><div className="grid gap-4 sm:grid-cols-2"><Input label="عنوان" value={editingVideo.title} onChange={(value) => setEditingVideo({ ...editingVideo, title: value })} /><Input label="درس" value={editingVideo.subject} onChange={(value) => setEditingVideo({ ...editingVideo, subject: value })} /><Input label="مدت" value={editingVideo.duration} onChange={(value) => setEditingVideo({ ...editingVideo, duration: value })} /><Input label="مدرس" value={editingVideo.instructor} onChange={(value) => setEditingVideo({ ...editingVideo, instructor: value })} /><div className="sm:col-span-2"><Input label="آدرس Aparat" value={editingVideo.videoUrl} onChange={(value) => setEditingVideo({ ...editingVideo, videoUrl: value })} dir="ltr" /></div></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setEditingVideo(null)} className="rounded-lg border px-4 py-2 text-xs">انصراف</button><button type="button" onClick={() => void saveEdit()} disabled={submitting} className="rounded-lg bg-[#194342] px-4 py-2 text-xs text-white">ذخیره تغییرات</button></div></div></div>}

        {previewVideo && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="w-full max-w-4xl rounded-2xl bg-black p-3"><div className="mb-2 flex items-center justify-between text-white"><p>{previewVideo.title}</p><button type="button" onClick={() => setPreviewVideo(null)}><X className="h-5 w-5" /></button></div>{previewVideo.embedUrl ? <div className="aspect-video overflow-hidden rounded-xl"><iframe src={previewVideo.embedUrl} title={previewVideo.title} className="h-full w-full border-0" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" /></div> : <p className="p-8 text-center text-sm text-white">لینک Aparat این ویدئو معتبر نیست.</p>}</div></div>}
      </div>
    </AdminLayout>
  );
}

const inputClass = "mt-1.5 w-full rounded-lg border border-[#E7E2DA] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#194342]";
const smallButton = "inline-flex items-center gap-1.5 rounded-lg border border-[#E7E2DA] px-3 py-2 text-[11px]";

function Input({ label, value, onChange, dir, placeholder }: { label: string; value: string; onChange: (value: string) => void; dir?: "ltr" | "rtl"; placeholder?: string }) {
  return <label className="text-xs font-medium text-[#475467]">{label}<input value={value} onChange={(event) => onChange(event.target.value)} dir={dir} placeholder={placeholder} className={inputClass} /></label>;
}
