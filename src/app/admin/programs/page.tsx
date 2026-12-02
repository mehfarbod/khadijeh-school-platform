"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import SchoolGroupPublicationsManager from "@/components/admin/SchoolGroupPublicationsManager";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { useSearchParams } from "next/navigation";
import { formatAcademicField, type AcademicFieldValue } from "@/lib/academic-fields";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";

type Tab = "weekly" | "exams" | "calendar" | "parents-meetings" | "family-counseling" | "student-council" | "islamic-association" | "student-basij";
const tabs: Array<[Tab, string]> = [
  ["weekly", "برنامه هفتگی"],
  ["exams", "برنامه امتحانات"],
  ["calendar", "تقویم اجرایی"],
  ["parents-meetings", "انجمن اولیا و مربیان"],
  ["family-counseling", "آموزش خانواده"],
  ["student-council", "شورای دانش‌آموزی"],
  ["islamic-association", "انجمن اسلامی"],
  ["student-basij", "بسیج دانش‌آموزی"],
];

type AcademicYearOption = { id: string; title: string; isCurrent: boolean };
type ClassOption = { id: string; name: string; grade: string; academicField: AcademicFieldValue | null; academicYearId: string; isActive: boolean };
type ScheduleClass = { id: string; name: string; grade: string; academicYearId: string };
type WeeklyEntry = { id?: string; academicYearId: string; classId: string; className: string; class?: ScheduleClass | null; day: string; startTime: string; endTime: string; subject: string; teacher: string };
type ExamEntry = { id?: string; academicYearId: string; classId: string; className: string; class?: ScheduleClass | null; subject: string; date: string; time: string; grade: string };
type EventItem = { id: string; title: string; date: string; eventType: string; description: string; isActive: boolean };

const emptyWeekly = (): WeeklyEntry => ({ academicYearId: "", classId: "", className: "", day: "شنبه", startTime: "", endTime: "", subject: "", teacher: "" });
const emptyExam = (): ExamEntry => ({ academicYearId: "", classId: "", className: "", subject: "", date: "", time: "", grade: "" });
const gradeLabel = (grade: string) => ({ "10": "دهم", "11": "یازدهم", "12": "دوازدهم" }[grade] ?? grade);

async function uploadImage(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch("/api/uploads", { method: "POST", body: fd });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "بارگذاری تصویر ناموفق بود.");
  return data.url as string;
}

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? "text-xs font-medium text-[#475467] md:col-span-2" : "text-xs font-medium text-[#475467]"}>{label}{children}</label>;
}
const input = "mt-1.5 w-full rounded-lg border border-[#E7E2DA] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#194342]";
const button = "rounded-lg bg-[#194342] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50";

function JalaliDateField({
  value,
  onChange,
  placeholder = "۱۴۰۵/۱۰/۰۵",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <DatePicker
      calendar={persian}
      locale={persian_fa}
      value={value || ""}
      onChange={(date) => onChange(date ? date.format("YYYY/MM/DD") : "")}
      format="YYYY/MM/DD"
      calendarPosition="bottom-right"
      inputClass={input}
      placeholder={placeholder}
    />
  );
}

export default function AdminProgramsPage() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<Tab>("weekly");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [academicYears, setAcademicYears] = useState<AcademicYearOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [weeklyEntries, setWeeklyEntries] = useState<WeeklyEntry[]>([emptyWeekly()]);
  const [weeklyImage, setWeeklyImage] = useState("");
  const [weeklyActive, setWeeklyActive] = useState(true);
  const [examEntries, setExamEntries] = useState<ExamEntry[]>([emptyExam()]);
  const [examImage, setExamImage] = useState("");
  const [examActive, setExamActive] = useState(true);
  const [events, setEvents] = useState<EventItem[]>([]);

  const notify = (text: string) => { setMessage(text); window.setTimeout(() => setMessage(""), 3500); };

  async function loadList() {
    const c = await fetch("/api/programs/calendar?activeOnly=false", { cache: "no-store" });
    if (c.ok) setEvents((await c.json()).events ?? []);
  }

  async function loadOptions() {
    const response = await fetch("/api/programs/options", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت سال‌های تحصیلی و کلاس‌ها ناموفق بود.");
    setAcademicYears(data.academicYears ?? []);
    setClasses(data.classes ?? []);
  }

  async function loadSchedules() {
    const [w, e] = await Promise.all([
      fetch("/api/programs/weekly?activeOnly=false", { cache: "no-store" }),
      fetch("/api/programs/exams?activeOnly=false", { cache: "no-store" }),
    ]);
    if (w.ok) {
      const d = await w.json();
      setWeeklyImage(d.schedule?.imageUrl ?? "");
      setWeeklyActive(d.schedule?.isActive ?? true);
      if (d.schedule?.entries?.length) {
        setWeeklyEntries(d.schedule.entries.map((x: WeeklyEntry) => ({
          ...x,
          academicYearId: x.class?.academicYearId ?? "",
          classId: x.classId ?? "",
          endTime: x.endTime ?? "",
          teacher: x.teacher ?? "",
        })));
      }
    }
    if (e.ok) {
      const d = await e.json();
      setExamImage(d.schedule?.imageUrl ?? "");
      setExamActive(d.schedule?.isActive ?? true);
      if (d.schedule?.entries?.length) {
        setExamEntries(d.schedule.entries.map((x: ExamEntry) => ({
          ...x,
          academicYearId: x.class?.academicYearId ?? "",
          classId: x.classId ?? "",
          className: x.className ?? "",
          time: x.time ?? "",
        })));
      }
    }
  }

  useEffect(() => {
    loadOptions().catch((error) => notify(error instanceof Error ? error.message : "دریافت کلاس‌ها ناموفق بود."));
    loadSchedules().catch(() => notify("دریافت برنامه‌ها ناموفق بود."));
    loadList().catch(() => notify("دریافت اطلاعات ناموفق بود."));
  }, []);

  useEffect(() => {
    const requested = searchParams?.get("tab");
    if (requested && tabs.some(([value]) => value === requested)) setTab(requested as Tab);
  }, [searchParams]);

  async function saveJson(url: string, body: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "ذخیره اطلاعات ناموفق بود.");
    return data;
  }

  async function saveWeekly(e: FormEvent) {
    e.preventDefault();
    const entries = weeklyEntries.filter((row) => row.classId || row.startTime.trim() || row.endTime.trim() || row.subject.trim() || row.teacher.trim());
    if (entries.some((row) => !row.academicYearId || !row.classId || !row.startTime.trim() || !row.subject.trim())) {
      notify("برای هر ردیف برنامه، سال تحصیلی، کلاس، ساعت شروع و درس را وارد کنید.");
      return;
    }
    setBusy(true);
    try {
      await saveJson("/api/programs/weekly", {
        imageUrl: weeklyImage || undefined,
        isActive: weeklyActive,
        entries: entries.map(({ academicYearId, classId, day, startTime, endTime, subject, teacher }) => ({ academicYearId, classId, day, startTime, endTime: endTime || undefined, subject, teacher: teacher || undefined })),
      });
      notify("برنامه هفتگی ذخیره شد.");
      await loadSchedules();
    }
    catch (e) { notify(e instanceof Error ? e.message : "خطا"); } finally { setBusy(false); }
  }

  async function saveExams(e: FormEvent) {
    e.preventDefault();

    const entries = examEntries.filter((row) =>
      row.classId || row.subject.trim() || row.date.trim() || row.time.trim() || row.grade,
    );

    if (!entries.length) {
      notify("حداقل یک امتحان وارد کنید.");
      return;
    }

    const invalidIndex = entries.findIndex(
      (row) => !row.academicYearId || !row.grade || !row.classId || !row.subject.trim() || !row.date.trim(),
    );

    if (invalidIndex !== -1) {
      notify("برای هر امتحان، سال تحصیلی، پایه، کلاس، درس و تاریخ را وارد کنید.");
      return;
    }

    setBusy(true);
    try {
      await saveJson("/api/programs/exams", {
        imageUrl: examImage || undefined,
        isActive: examActive,
        entries: entries.map(({ academicYearId, classId, subject, date, time, grade }) => ({ academicYearId, classId, subject, date, time: time || undefined, grade })),
      });
      notify("برنامه امتحانات ذخیره شد.");
      await loadSchedules();
    } catch (e) {
      notify(e instanceof Error ? e.message : "خطا");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(e: ChangeEvent<HTMLInputElement>, setter: (v: string) => void) {
    const file = e.target.files?.[0]; if (!file) return;
    setBusy(true);
    try { setter(await uploadImage(file)); notify("تصویر با موفقیت بارگذاری شد."); }
    catch (err) { notify(err instanceof Error ? err.message : "بارگذاری ناموفق بود."); }
    finally { setBusy(false); e.target.value = ""; }
  }

  return (
    <AdminLayout>
      <div dir="rtl" className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#194342]">مدیریت برنامه‌های آموزشی</h1>
        <p className="mt-1 text-xs text-[#667085]">هر بخش ساختار مستقل خودش را دارد؛ اطلاعات ساختاریافته و تصویر رسمی می‌توانند جداگانه استفاده شوند.</p>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E7E2DA] bg-white p-2">
        {tabs.map(([value, label]) => <button key={value} type="button" onClick={() => { setTab(value); setMessage(""); }} className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${tab === value ? "bg-[#194342] text-white" : "text-[#475467] hover:bg-[#F7F5F1]"}`}>{label}</button>)}
      </div>

      {message && <div className="rounded-xl border border-[#D9E7E2] bg-[#F4FAF8] px-4 py-3 text-xs font-medium text-[#194342]">{message}</div>}

      {tab === "weekly" && <form onSubmit={saveWeekly} className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
        <h2 className="text-sm font-bold text-[#194342]">برنامه هفتگی</h2>
        <p className="mt-1 text-xs text-[#667085]">برای هر کلاس چند ردیف ثبت کنید. تصویر برنامه هم کاملاً اختیاری است.</p>
        <div className="mt-5 overflow-x-auto rounded-xl border border-[#EEEAE3]">
          <table className="min-w-[1120px] w-full text-xs">
            <thead><tr className="bg-[#F8F6F2] text-[#475467]"><th className="p-3">سال تحصیلی</th><th>کلاس</th><th>روز</th><th>شروع</th><th>پایان</th><th>درس</th><th>دبیر</th><th></th></tr></thead>
            <tbody>{weeklyEntries.map((row, i) => {
              const availableClasses = classes.filter((item) => item.academicYearId === row.academicYearId && (item.isActive || item.id === row.classId));
              return <tr key={row.id ?? i} className="border-t border-[#EEEAE3]">
                <td className="p-2"><select value={row.academicYearId} onChange={(event) => setWeeklyEntries((items) => items.map((item, index) => index === i ? { ...item, academicYearId: event.target.value, classId: "", className: "" } : item))} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2"><option value="">انتخاب سال</option>{academicYears.map((year) => <option key={year.id} value={year.id}>{year.title}{year.isCurrent ? " — جاری" : ""}</option>)}</select></td>
                <td className="p-2"><select value={row.classId} onChange={(event) => { const selected = classes.find((item) => item.id === event.target.value); setWeeklyEntries((items) => items.map((item, index) => index === i ? { ...item, classId: event.target.value, className: selected?.name ?? "" } : item)); }} disabled={!row.academicYearId} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2 disabled:bg-[#F8F6F2]"><option value="">{row.className && !row.classId ? `کلاس قدیمی: ${row.className}` : "انتخاب کلاس"}</option>{availableClasses.map((item) => <option key={item.id} value={item.id}>پایه {gradeLabel(item.grade)} — کلاس {item.name} — {formatAcademicField(item.academicField)}</option>)}</select></td>
                {(["day","startTime","endTime","subject","teacher"] as const).map((key) => <td key={key} className="p-2"><input value={row[key]} onChange={event => setWeeklyEntries(items => items.map((item,index) => index===i ? {...item,[key]:event.target.value}:item))} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2" placeholder={key === "subject" ? "ریاضی" : key === "teacher" ? "نام دبیر" : ""} /></td>)}
                <td className="p-2"><button type="button" onClick={() => setWeeklyEntries(items => items.filter((_,index)=>index!==i))} className="rounded-lg border px-2 py-2 text-[11px]">حذف</button></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {!academicYears.length && <p className="mt-3 text-xs text-[#B54708]">ابتدا سال تحصیلی را تعریف کنید.</p>}
        {!!academicYears.length && !classes.some((item) => item.isActive) && <p className="mt-3 text-xs text-[#B54708]">برای ثبت برنامه، ابتدا یک کلاس فعال تعریف کنید.</p>}
        <button type="button" onClick={() => setWeeklyEntries(a => [...a, emptyWeekly()])} className="mt-3 rounded-lg border border-[#E7E2DA] px-4 py-2.5 text-xs font-semibold">+ افزودن ردیف</button>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="تصویر برنامه (اختیاری)"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => handleUpload(e,setWeeklyImage)} className={input+" file:ml-3 file:rounded-md file:border-0 file:bg-[#F3F1EC] file:px-3 file:py-1.5"} />{weeklyImage && <p className="mt-2 text-[11px] text-[#667085]">تصویر انتخاب شده است.</p>}</Field>
        </div>
        <label className="mt-4 flex items-center gap-2 text-xs"><input type="checkbox" checked={weeklyActive} onChange={e=>setWeeklyActive(e.target.checked)} /> انتشار در سایت</label>
        <button disabled={busy} className={`mt-5 ${button}`}>{busy ? "در حال ذخیره..." : "ذخیره برنامه هفتگی"}</button>
      </form>}

      {tab === "exams" && <form noValidate onSubmit={saveExams} className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6">
        <h2 className="text-sm font-bold text-[#194342]">برنامه امتحانات</h2>
        <div className="mt-5 overflow-x-auto rounded-xl border border-[#EEEAE3]">
          <table className="min-w-[1120px] w-full text-xs"><thead><tr className="bg-[#F8F6F2]"><th className="p-3">سال تحصیلی</th><th>پایه</th><th>کلاس</th><th>درس</th><th>تاریخ</th><th>ساعت</th><th></th></tr></thead>
          <tbody>{examEntries.map((row,i) => {
            const availableClasses = classes.filter((item) => item.academicYearId === row.academicYearId && item.grade === row.grade && (item.isActive || item.id === row.classId));
            return <tr key={row.id ?? i} className="border-t border-[#EEEAE3]">
              <td className="p-2"><select value={row.academicYearId} onChange={(event) => setExamEntries((items) => items.map((item,index) => index===i ? {...item,academicYearId:event.target.value,classId:"",className:""}:item))} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2"><option value="">انتخاب سال</option>{academicYears.map((year) => <option key={year.id} value={year.id}>{year.title}{year.isCurrent ? " — جاری" : ""}</option>)}</select></td>
              <td className="p-2"><select value={row.grade} onChange={(event) => setExamEntries((items) => items.map((item,index) => index===i ? {...item,grade:event.target.value,classId:"",className:""}:item))} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2"><option value="">انتخاب پایه</option><option value="10">دهم</option><option value="11">یازدهم</option><option value="12">دوازدهم</option></select></td>
              <td className="p-2"><select value={row.classId} onChange={(event) => { const selected = classes.find((item) => item.id === event.target.value); setExamEntries((items) => items.map((item,index) => index===i ? {...item,classId:event.target.value,className:selected?.name ?? ""}:item)); }} disabled={!row.academicYearId || !row.grade} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2 disabled:bg-[#F8F6F2]"><option value="">{row.className && !row.classId ? `کلاس قدیمی: ${row.className}` : "انتخاب کلاس"}</option>{availableClasses.map((item) => <option key={item.id} value={item.id}>کلاس {item.name} — {formatAcademicField(item.academicField)}</option>)}</select></td>
              <td className="p-2"><input value={row.subject} onChange={(event) => setExamEntries((items) => items.map((item,index) => index===i ? {...item,subject:event.target.value}:item))} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2" /></td>
              <td className="p-2"><JalaliDateField value={row.date} onChange={(value) => setExamEntries((items) => items.map((item,index) => index===i ? {...item,date:value}:item))} /></td>
              <td className="p-2"><input value={row.time} onChange={(event) => setExamEntries((items) => items.map((item,index) => index===i ? {...item,time:event.target.value}:item))} className="w-full rounded-lg border border-[#E7E2DA] px-2.5 py-2" /></td>
              <td className="p-2"><button type="button" onClick={()=>setExamEntries(items=>items.filter((_,index)=>index!==i))} className="rounded-lg border px-2 py-2 text-[11px]">حذف</button></td>
            </tr>;
          })}</tbody></table>
        </div>
        <button type="button" onClick={()=>setExamEntries(a=>[...a,emptyExam()])} className="mt-3 rounded-lg border border-[#E7E2DA] px-4 py-2.5 text-xs font-semibold">+ افزودن امتحان</button>
        <div className="mt-5"><Field label="تصویر برنامه امتحانات (اختیاری)"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>handleUpload(e,setExamImage)} className={input+" file:ml-3 file:rounded-md file:border-0 file:bg-[#F3F1EC] file:px-3 file:py-1.5"}/></Field></div>
        <label className="mt-4 flex items-center gap-2 text-xs"><input type="checkbox" checked={examActive} onChange={e=>setExamActive(e.target.checked)}/> انتشار در سایت</label>
        <button disabled={busy} className={`mt-5 ${button}`}>{busy ? "در حال ذخیره..." : "ذخیره برنامه امتحانات"}</button>
      </form>}

      {tab === "calendar" && <SimpleManager title="تقویم اجرایی" items={events} fields={[["title","عنوان"],["date","تاریخ"],["eventType","نوع رویداد"],["description","توضیحات"]]} createUrl="/api/programs/calendar" onRefresh={loadList} dateField="date" />}
      {tab === "parents-meetings" && <SchoolGroupPublicationsManager groupType="parents-meetings" label="انجمن اولیا و مربیان" />}
      {tab === "family-counseling" && <SchoolGroupPublicationsManager groupType="family-counseling" label="آموزش خانواده" />}
      {tab === "student-council" && <SchoolGroupPublicationsManager groupType="student-council" label="شورای دانش‌آموزی" />}
      {tab === "islamic-association" && <SchoolGroupPublicationsManager groupType="islamic-association" label="انجمن اسلامی" />}
      {tab === "student-basij" && <SchoolGroupPublicationsManager groupType="student-basij" label="بسیج دانش‌آموزی" />}
      </div>
    </AdminLayout>
  );

  function SimpleManager({ title, items, fields, createUrl, onRefresh, dateField }: { title:string; items:Array<{id:string;title:string;isActive:boolean}>; fields:Array<[string,string]>; createUrl:string; onRefresh:()=>Promise<void>; dateField?: string }) {
    const [form,setForm]=useState<Record<string,string>>({});
    const [saving,setSaving]=useState(false);
    async function submit(e:FormEvent){
      e.preventDefault();

      const requiredFields = fields.filter(([key]) => !["time","audience","location"].includes(key));
      const missing = requiredFields.find(([key]) => !form[key]?.trim());

      if (missing) {
        notify(`وارد کردن «${missing[1]}» الزامی است.`);
        return;
      }

      setSaving(true);
      try {
        await saveJson(createUrl,{...form,isActive:true});
        setForm({});
        await onRefresh();
        notify("مورد جدید ذخیره شد.");
      } catch(e) {
        notify(e instanceof Error?e.message:"خطا");
      } finally {
        setSaving(false);
      }
    }
    async function remove(id:string){if(!confirm("این مورد حذف شود؟"))return;setBusy(true);try{const r=await fetch(createUrl+"?id="+id,{method:"DELETE"});if(!r.ok)throw new Error((await r.json()).error||"حذف ناموفق بود.");await onRefresh();notify("مورد حذف شد.");}catch(e){notify(e instanceof Error?e.message:"خطا");}finally{setBusy(false);}}
    return <section className="space-y-5">
      <form noValidate onSubmit={submit} className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-[#194342]">{title}</h2><div className="mt-5 grid gap-4 md:grid-cols-2">{fields.map(([key,label])=><Field key={key} label={label} wide={key==="description"}>
        {dateField === key ? (
          <JalaliDateField
            value={form[key] ?? ""}
            onChange={(value) => setForm({...form,[key]:value})}
          />
        ) : (
          <input
            value={form[key]??""}
            onChange={e=>setForm({...form,[key]:e.target.value})}
            className={input}
          />
        )}
      </Field>)}</div><button disabled={saving||busy} className={`mt-5 ${button}`}>{saving?"در حال ذخیره...":"افزودن مورد"}</button></form>
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-[#194342]">موارد ثبت‌شده</h2><div className="mt-4 space-y-2">{items.map(x=><div key={x.id} className="flex items-center gap-3 rounded-xl border border-[#EEEAE3] p-4"><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{x.title}</p><p className="mt-1 text-[11px] text-[#667085]">{x.isActive?"فعال":"غیرفعال"}</p></div><button type="button" onClick={()=>remove(x.id)} className="rounded-lg border border-[#E7E2DA] px-3 py-2 text-[11px]">حذف</button></div>)}</div></section>
    </section>;
  }
}
