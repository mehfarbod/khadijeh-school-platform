"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SchoolEntityAvatar from "@/components/ui/SchoolEntityAvatar";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { formatStaffPosition } from "@/lib/staff-position-labels";
import JalaliDatePicker from "@/components/ui/JalaliDatePicker";
import {
  gregorianToJalali,
  isValidJalaliDate,
} from "@/lib/date/jalali";

type Staff = {
  id: string;
  firstName: string;
  lastName: string;
  position: string;
  subject: string | null;
  category: string;
  bio: string | null;
  education: string | null;
  photo: string | null;
  phone: string | null;
  email: string | null;
  nationalId: string | null;
  birthDate: string | null;
  isActive: boolean;
};

type StaffForm = {
  firstName: string;
  lastName: string;
  position: string;
  category: string;
  subject: string;
  nationalId: string;
  birthDate: string;
  phone: string;
  email: string;
  photo: string;
  temporaryPassword: string;
  confirmPassword: string;
  isActive: boolean;
};

const emptyForm: StaffForm = {
  firstName: "",
  lastName: "",
  position: "",
  category: "",
  subject: "",
  nationalId: "",
  birthDate: "",
  phone: "",
  email: "",
  photo: "",
  temporaryPassword: "",
  confirmPassword: "",
  isActive: true,
};

const POSITIONS_BY_CATEGORY: Record<string, string[]> = {
  "مدیریت": ["مدیر"],
  "کادر آموزشی": ["معلم"],
  "مشاوره": ["مشاور"],
  "کادر اجرایی": ["مسئول آموزش", "مسئول اجرایی", "معاون پرورشی"],
  "خدمات": ["خدمتگزار"],
};

const CATEGORIES = Object.keys(POSITIONS_BY_CATEGORY);

const isTeacherPosition = (position: string) => position.trim() === "معلم";

export default function AdminStaff() {
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [form, setForm] = useState<StaffForm>(emptyForm);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const loadStaff = async () => {
    try {
      const response = await fetch("/api/staff?activeOnly=false", { cache: "no-store" });
      if (!response.ok) throw new Error("خطا در دریافت اطلاعات کادر");
      const data: Staff[] = await response.json();
      setStaff(data);
    } catch (error) {
      console.error("Failed to load staff:", error);
      setStaff([]);
      toast.error(error instanceof Error ? error.message : "خطا در دریافت اطلاعات کادر مدرسه");
    }
  };

  useEffect(() => {
    void loadStaff();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return staff ?? [];
    return staff?.filter((member) =>
      [member.firstName, member.lastName, member.position, member.category, member.subject ?? "", member.nationalId ?? "", member.phone ?? "", member.email ?? ""]
        .join(" ").toLowerCase().includes(query)
    ) ?? [];
  }, [search, staff]);

  const teacher = isTeacherPosition(form.position);

  const positionOptions = useMemo(() => {
    const options = form.category ? [...(POSITIONS_BY_CATEGORY[form.category] ?? [])] : [];
    if (form.position && !options.includes(form.position)) {
      options.push(form.position);
    }
    return options;
  }, [form.category, form.position]);

  const updateForm = <K extends keyof StaffForm>(key: K, value: StaffForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleCategoryChange = (category: string) => {
    const allowedPositions = POSITIONS_BY_CATEGORY[category] ?? [];
    setForm((current) => ({
      ...current,
      category,
      position: allowedPositions.includes(current.position) ? current.position : "",
      subject: allowedPositions.includes(current.position) && isTeacherPosition(current.position) ? current.subject : "",
    }));
  };

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setDialogOpen(true);
  };

  const openEdit = (member: Staff) => {
    setEditId(member.id);
    setForm({
      firstName: member.firstName,
      lastName: member.lastName,
      position: member.position,
      category: member.category,
      subject: member.subject ?? "",
      nationalId: member.nationalId ?? "",
      birthDate: member.birthDate ? gregorianToJalali(member.birthDate) : "",
      phone: member.phone ?? "",
      email: member.email ?? "",
      photo: member.photo ?? "",
      temporaryPassword: "",
      confirmPassword: "",
      isActive: member.isActive,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.firstName.trim() || !form.lastName.trim() || !form.position.trim() || !form.category.trim()) {
      toast.error("نام، نام خانوادگی، سمت و دسته‌بندی الزامی است.");
      return;
    }
    if (!editId && !form.nationalId.trim()) {
      toast.error("کد ملی برای ساخت حساب ورود الزامی است.");
      return;
    }
    if (!editId && !/^09\d{9}$/.test(form.phone.trim())) {
      toast.error("شماره همراه معتبر برای بازیابی رمز عبور الزامی است.");
      return;
    }
    if (!editId && form.temporaryPassword.length < 8) {
      toast.error("رمز موقت باید حداقل ۸ نویسه باشد.");
      return;
    }
    if (!editId && form.temporaryPassword !== form.confirmPassword) {
      toast.error("رمز موقت و تکرار آن یکسان نیستند.");
      return;
    }
    if (!editId && form.temporaryPassword === form.nationalId.trim()) {
      toast.error("رمز موقت نباید با کد ملی یکسان باشد.");
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast.error("فرمت ایمیل معتبر نیست.");
      return;
    }
    if (form.birthDate.trim() && !isValidJalaliDate(form.birthDate)) {
      toast.error("تاریخ تولد معتبر نیست.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        position: form.position.trim(),
        category: form.category,
        nationalId: form.nationalId.trim() || undefined,
        birthDate: form.birthDate.trim() || null,
        subject: teacher && form.subject.trim() ? form.subject.trim() : null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        photo: form.photo.trim() || null,
        isActive: form.isActive,
        ...(!editId && { temporaryPassword: form.temporaryPassword }),
      };

      const response = await fetch(editId ? `/api/staff/${editId}` : "/api/staff", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "خطا در ذخیره اطلاعات");

      toast.success(editId
        ? "اطلاعات کادر ویرایش شد"
        : "عضو و حساب ورود ساخته شد؛ کاربر باید در اولین ورود رمز موقت را تغییر دهد.");
      setDialogOpen(false);
      await loadStaff();
    } catch (error) {
      console.error("Failed to save staff:", error);
      toast.error(error instanceof Error ? error.message : "خطا در ذخیره اطلاعات");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member: Staff) => {
    try {
      const response = await fetch(`/api/staff/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !member.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "خطا در تغییر وضعیت");
      toast.success(member.isActive ? "عضو کادر غیرفعال شد" : "عضو کادر فعال شد");
      await loadStaff();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "خطا در تغییر وضعیت");
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      const response = await fetch(`/api/staff/${deleteId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "خطا در حذف کادر");
      setDeleteId(null);
      toast.success("عضو کادر حذف شد");
      await loadStaff();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "خطا در حذف کادر");
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-foreground">کادر مدرسه</h1>
              <span className="rounded-full bg-[#F1F5E8] px-2.5 py-1 text-xs font-medium text-[#194342]">{staff?.length ?? 0} نفر</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">مدیریت اطلاعات کادر آموزشی و اداری مدرسه</p>
          </div>
          <Button onClick={openCreate} className="gap-2"><Plus className="h-4 w-4" />افزودن عضو کادر</Button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input placeholder="جستجو بر اساس نام، سمت، دسته‌بندی، درس..." value={search} onChange={(event) => setSearch(event.target.value)} className="pr-9" />
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border/60 bg-background shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-sm">
              <thead><tr className="border-b border-border/60 bg-[#FAF8F5]">
                {["نام و نام خانوادگی","سمت","دسته‌بندی","درس","تماس","وضعیت","عملیات"].map((title) => <th key={title} className="px-5 py-3.5 text-right font-medium text-muted-foreground">{title}</th>)}
              </tr></thead>
              <tbody>
                {!staff ? Array.from({ length: 5 }).map((_, index) => <tr key={index} className="border-b border-border/30">{Array.from({ length: 7 }).map((__, columnIndex) => <td key={columnIndex} className="px-5 py-4"><div className="h-4 animate-pulse rounded bg-muted" /></td>)}</tr>)
                : filtered.length === 0 ? <tr><td colSpan={7} className="px-5 py-16 text-center text-sm text-muted-foreground">موردی برای نمایش پیدا نشد.</td></tr>
                : filtered.map((member) => <tr key={member.id} className="border-b border-border/30 last:border-0 hover:bg-muted/20">
                  <td className="px-5 py-4"><button type="button" onClick={() => setSelectedStaff(member)} className="flex items-center gap-3 rounded-lg text-right transition-colors hover:text-[#194342] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><SchoolEntityAvatar variant="staff" entityId={member.id} alt={`تصویر ${member.firstName} ${member.lastName}`} className="h-9 w-9" /><span className="font-medium underline-offset-4 hover:underline">{member.firstName} {member.lastName}</span></button></td>
                  <td className="px-5 py-4">{formatStaffPosition(member.position)}</td>
                  <td className="px-5 py-4"><span className="rounded-full bg-[#F1F5E8] px-2.5 py-1 text-xs text-[#194342]">{member.category}</span></td>
                  <td className="px-5 py-4">{member.subject || "—"}</td>
                  <td className="px-5 py-4"><div className="space-y-0.5"><div>{member.phone || "—"}</div>{member.email && <div className="max-w-[190px] truncate text-xs text-muted-foreground">{member.email}</div>}</div></td>
                  <td className="px-5 py-4"><button type="button" onClick={() => toggleActive(member)} className="inline-flex items-center gap-1.5 text-xs font-medium">{member.isActive ? <><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /><span className="text-green-700">فعال</span></> : <><XCircle className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-muted-foreground">غیرفعال</span></>}</button></td>
                  <td className="px-5 py-4"><div className="flex items-center gap-1"><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(member)} title="ویرایش"><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(member.id)} title="حذف"><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Dialog open={!!selectedStaff} onOpenChange={(open) => !open && setSelectedStaff(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto" dir="rtl">
          <DialogHeader><DialogTitle>جزئیات عضو کادر</DialogTitle></DialogHeader>
          {selectedStaff && <div className="grid gap-5 py-2 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2 flex items-center gap-3"><SchoolEntityAvatar variant="staff" entityId={selectedStaff.id} alt={`تصویر ${selectedStaff.firstName} ${selectedStaff.lastName}`} className="h-12 w-12" /><div><p className="font-medium">{selectedStaff.firstName} {selectedStaff.lastName}</p><p className="mt-1 text-xs text-muted-foreground">{formatStaffPosition(selectedStaff.position)}</p></div></div>
            <Detail label="دسته‌بندی" value={selectedStaff.category} />
            <Detail label="درس" value={selectedStaff.subject} />
            <Detail label="تحصیلات" value={selectedStaff.education} />
            <Detail label="تاریخ تولد" value={selectedStaff.birthDate ? gregorianToJalali(selectedStaff.birthDate) : null} />
            <Detail label="شماره تلفن همراه" value={selectedStaff.phone} />
            <Detail label="ایمیل" value={selectedStaff.email} />
            <Detail label="وضعیت" value={selectedStaff.isActive ? "فعال" : "غیرفعال"} />
            <Detail label="شرح سوابق" value={selectedStaff.bio} className="sm:col-span-2" multiline />
          </div>}
          <DialogFooter><Button variant="outline" onClick={() => setSelectedStaff(null)}>بستن</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto" dir="rtl">
          <DialogHeader><DialogTitle>{editId ? "ویرایش عضو کادر" : "افزودن عضو کادر"}</DialogTitle></DialogHeader>
          <div className="space-y-6 py-2">
            <section>
              <div className="mb-4 flex items-center gap-2"><div className="rounded-lg bg-[#F1F5E8] p-2 text-[#194342]"><UserRound className="h-4 w-4" /></div><div><h2 className="text-sm font-semibold">اطلاعات اصلی</h2><p className="text-xs text-muted-foreground">اطلاعات پایه عضو کادر مدرسه</p></div></div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><Label>نام</Label><Input value={form.firstName} onChange={(event) => updateForm("firstName", event.target.value)} className="mt-1.5" placeholder="مثلاً مریم" /></div>
                <div><Label>نام خانوادگی</Label><Input value={form.lastName} onChange={(event) => updateForm("lastName", event.target.value)} className="mt-1.5" placeholder="مثلاً احمدی" /></div>
                <div className="sm:col-span-2">
                  <Label>کد ملی (شناسه ورود)</Label>
                  <Input value={form.nationalId} onChange={(event) => updateForm("nationalId", event.target.value)} className="mt-1.5" placeholder="کد ملی ۱۰ رقمی" inputMode="numeric" dir="ltr" />
                  <p className="mt-1 text-xs text-muted-foreground">برای عضو جدید و نام کاربری ورود الزامی است.</p>
                </div>
                <div className="sm:col-span-2">
                  <Label>تاریخ تولد</Label>
                  <div className="mt-1.5">
                    <JalaliDatePicker value={form.birthDate} onChange={(value) => updateForm("birthDate", value)} placeholder="تاریخ تولد" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" disabled={saving} />
                  </div>
                </div>
                <div>
                  <Label>دسته‌بندی</Label>
                  <select value={form.category} onChange={(event) => handleCategoryChange(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring">
                    <option value="">انتخاب دسته‌بندی</option>
                    {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </div>
                <div>
                  <Label>سمت</Label>
                  <select value={form.position} onChange={(event) => { const position = event.target.value; updateForm("position", position); if (!isTeacherPosition(position)) updateForm("subject", ""); }} disabled={!form.category} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60">
                    <option value="">{form.category ? "انتخاب سمت" : "ابتدا دسته‌بندی را انتخاب کنید"}</option>
                    {positionOptions.map((position) => <option key={position} value={position}>{formatStaffPosition(position)}</option>)}
                  </select>
                </div>
                {teacher && <div className="sm:col-span-2"><Label>درس</Label><Input value={form.subject} onChange={(event) => updateForm("subject", event.target.value)} className="mt-1.5" placeholder="مثلاً ریاضی" /><p className="mt-1 text-xs text-muted-foreground">این فیلد فقط برای سمت «معلم» نمایش داده می‌شود.</p></div>}
              </div>
            </section>

            <section>
              <div className="mb-4 flex items-center gap-2"><div className="rounded-lg bg-[#F1F5E8] p-2 text-[#194342]"><ShieldCheck className="h-4 w-4" /></div><div><h2 className="text-sm font-semibold">اطلاعات تماس</h2><p className="text-xs text-muted-foreground">اطلاعات تماس در صورت نیاز قابل ثبت است.</p></div></div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><Label>شماره همراه</Label><Input value={form.phone} onChange={(event) => updateForm("phone", event.target.value)} className="mt-1.5" placeholder="09xxxxxxxxx" dir="ltr" inputMode="tel" /><p className="mt-1 text-xs text-muted-foreground">برای عضو جدید و بازیابی رمز عبور الزامی است.</p></div>
                <div><Label>ایمیل</Label><Input value={form.email} onChange={(event) => updateForm("email", event.target.value)} className="mt-1.5" placeholder="example@school.ir" dir="ltr" type="email" /></div>
                <div className="sm:col-span-2"><Label>آدرس عکس</Label><Input value={form.photo} onChange={(event) => updateForm("photo", event.target.value)} className="mt-1.5" placeholder="https://..." dir="ltr" /><p className="mt-1 text-xs text-muted-foreground">آدرس تصویر را وارد کنید.</p></div>
              </div>
            </section>


            {!editId && <section className="rounded-xl border border-border/60 p-4"><h3 className="text-sm font-semibold">رمز موقت ورود</h3><p className="mt-1 text-xs text-muted-foreground">رمز را از مسیر امن به عضو کادر تحویل دهید. در اولین ورود تغییر آن اجباری است.</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><Label>رمز موقت</Label><Input type="password" autoComplete="new-password" value={form.temporaryPassword} onChange={(event) => updateForm("temporaryPassword", event.target.value)} className="mt-1.5" dir="ltr" /></div><div><Label>تکرار رمز موقت</Label><Input type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => updateForm("confirmPassword", event.target.value)} className="mt-1.5" dir="ltr" /></div></div></section>}
            <section><div className="flex items-center justify-between rounded-xl border border-border/60 p-4"><div><p className="text-sm font-medium">وضعیت عضو کادر</p><p className="mt-1 text-xs text-muted-foreground">عضو غیرفعال در لیست‌های عمومی نمایش داده نمی‌شود.</p></div><button type="button" onClick={() => updateForm("isActive", !form.isActive)} className={`relative h-6 w-11 rounded-full transition ${form.isActive ? "bg-[#194342]" : "bg-muted"}`} aria-pressed={form.isActive}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${form.isActive ? "right-1" : "right-6"}`} /></button></div></section>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>انصراف</Button><Button onClick={handleSubmit} disabled={saving}>{saving ? "در حال ذخیره..." : editId ? "ذخیره تغییرات" : "افزودن عضو"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}><AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>حذف عضو کادر</AlertDialogTitle><AlertDialogDescription>با حذف این عضو، اطلاعات او از کادر مدرسه حذف می‌شود. این عملیات قابل بازگشت نیست.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={handleDelete} className="bg-destructive text-white">حذف</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </AdminLayout>
  );
}

function Detail({ label, value, className = "", multiline = false }: { label: string; value: string | null; className?: string; multiline?: boolean }) {
  return <div className={className}><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 ${multiline ? "whitespace-pre-wrap leading-7" : ""}`}>{value || "—"}</p></div>;
}
