"use client";

import { useCallback, useEffect, useState } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { toast } from "sonner";

import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";

type Year = { id: string; title: string; isCurrent: boolean };
type SchoolClass = { id: string; name: string; grade: string };
type ClassSubject = { id: string; subject: { id: string; name: string } };
type Student = { id: string; firstName: string; lastName: string };
type Subject = { id: string; name: string; isActive: boolean };
type Options = { years: Year[]; classes: SchoolClass[]; classSubjects: ClassSubject[]; students: Student[] };

const emptyOptions: Options = { years: [], classes: [], classSubjects: [], students: [] };
const terms = ["مستمر نوبت اول", "نوبت اول", "مستمر نوبت دوم", "نوبت دوم"];

export default function GradeEntryWorkspace() {
  const { user } = useAuth();
  const isTeacher = user?.role === "TEACHER";
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [classSubjectId, setClassSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [term, setTerm] = useState(terms[0]);
  const [score, setScore] = useState("");
  const [title, setTitle] = useState("");
  const [assessmentScore, setAssessmentScore] = useState("");
  const [assessmentDate, setAssessmentDate] = useState<DateObject | null>(null);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [catalogSubjectId, setCatalogSubjectId] = useState("");
  const [busy, setBusy] = useState(false);

  const loadOptions = useCallback(async (nextYear: string, nextClass: string) => {
    const params = new URLSearchParams();
    if (nextYear) params.set("academicYearId", nextYear);
    if (nextClass) params.set("classId", nextClass);
    const response = await fetch(`/api/admin/grade-entry/options?${params}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت اطلاعات ثبت نمره انجام نشد.");
    setOptions(data);
    if (!nextYear) {
      const current = data.years.find((item: Year) => item.isCurrent) ?? data.years[0];
      if (current) {
        setYearId(current.id);
        await loadOptions(current.id, "");
      }
    }
  }, []);

  useEffect(() => {
    void loadOptions("", "").catch((error) => toast.error(error instanceof Error ? error.message : "خطا در دریافت اطلاعات"));
    if (!isTeacher) {
      void fetch("/api/admin/subjects", { cache: "no-store" }).then(async (response) => {
        const data = await response.json();
        if (response.ok) setSubjects(data);
      });
    }
  }, [isTeacher, loadOptions]);

  const selectYear = async (value: string) => {
    setYearId(value); setClassId(""); setClassSubjectId(""); setStudentId("");
    await loadOptions(value, "");
  };

  const selectClass = async (value: string) => {
    setClassId(value); setClassSubjectId(""); setStudentId("");
    await loadOptions(yearId, value);
  };

  const createSubject = async () => {
    if (!newSubjectName.trim()) return;
    const response = await fetch("/api/admin/subjects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: newSubjectName.trim() }) });
    const data = await response.json();
    if (!response.ok) return toast.error(data.error || "ایجاد درس انجام نشد.");
    setSubjects((current) => [...current, data]); setNewSubjectName(""); toast.success("درس به کاتالوگ افزوده شد.");
  };

  const assignSubject = async () => {
    if (!classId || !catalogSubjectId) return toast.error("کلاس و درس را انتخاب کنید.");
    const response = await fetch("/api/admin/class-subjects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId, subjectId: catalogSubjectId }) });
    const data = await response.json();
    if (!response.ok) return toast.error(data.error || "تخصیص درس انجام نشد.");
    setCatalogSubjectId(""); await loadOptions(yearId, classId); toast.success("درس به کلاس اختصاص یافت.");
  };

  const toggleSubject = async (item: Subject) => {
    const response = await fetch(`/api/admin/subjects/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !item.isActive }) });
    const data = await response.json();
    if (!response.ok) return toast.error(data.error || "تغییر وضعیت درس انجام نشد.");
    setSubjects((current) => current.map((subject) => subject.id === item.id ? data : subject));
  };

  const saveGrade = async () => {
    const numericScore = Number(score);
    if (!yearId || !classSubjectId || !studentId || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 20) return toast.error("سال، کلاس، درس، دانش‌آموز و نمره معتبر الزامی است.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/grades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId, academicYearId: yearId, classSubjectId, term, score: numericScore, description: null }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "ثبت نمره انجام نشد.");
      setScore(""); toast.success("نمره ثبت شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ثبت نمره انجام نشد."); } finally { setBusy(false); }
  };

  const saveAssessment = async () => {
    const numericScore = Number(assessmentScore);
    if (!yearId || !classSubjectId || !studentId || !title.trim() || !assessmentDate || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 20) return toast.error("عنوان، تاریخ و نمره معتبر ارزیابی الزامی است.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/assessments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId, academicYearId: yearId, classSubjectId, type: "ماهانه", title: title.trim(), assessmentDate: assessmentDate.toDate().toISOString(), score: numericScore, description: null }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "ثبت ارزیابی انجام نشد.");
      setTitle(""); setAssessmentDate(null); setAssessmentScore(""); toast.success("ارزیابی ماهانه ثبت شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ثبت ارزیابی انجام نشد."); } finally { setBusy(false); }
  };

  const setupMessage = options.years.length === 0
    ? "ابتدا یک سال تحصیلی ایجاد کنید."
    : yearId && options.classes.length === 0
      ? "برای سال انتخاب‌شده ابتدا کلاس تعریف کنید."
      : classId && options.classSubjects.length === 0
        ? isTeacher ? "هنوز درس و معلمی برای این کلاس به شما تخصیص داده نشده است." : "ابتدا یک درس از کاتالوگ به کلاس اختصاص دهید."
        : classId && options.students.length === 0
          ? "هنوز دانش‌آموز فعالی در این کلاس ثبت‌نام نشده است."
          : null;

  return <AdminLayout><div dir="rtl" className="space-y-6">
    <div><h1 className="text-xl font-bold">ثبت نمره و ارزیابی</h1><p className="mt-1 text-sm text-muted-foreground">سال تحصیلی، کلاس و درس canonical را به‌ترتیب انتخاب کنید.</p></div>
    <section className="rounded-xl border bg-card p-5"><div className="grid gap-4 md:grid-cols-4">
      <label className="text-sm"><span>سال تحصیلی</span><select value={yearId} onChange={(event) => void selectYear(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب سال</option>{options.years.map((item) => <option key={item.id} value={item.id}>{item.title}{item.isCurrent ? " — جاری" : ""}</option>)}</select></label>
      <label className="text-sm"><span>کلاس</span><select value={classId} onChange={(event) => void selectClass(event.target.value)} disabled={!yearId} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب کلاس</option>{options.classes.map((item) => <option key={item.id} value={item.id}>{item.grade} — {item.name}</option>)}</select></label>
      <label className="text-sm"><span>درس کلاس</span><select value={classSubjectId} onChange={(event) => setClassSubjectId(event.target.value)} disabled={!classId} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب درس</option>{options.classSubjects.map((item) => <option key={item.id} value={item.id}>{item.subject.name}</option>)}</select></label>
      <label className="text-sm"><span>دانش‌آموز</span><select value={studentId} onChange={(event) => setStudentId(event.target.value)} disabled={!classSubjectId} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب دانش‌آموز</option>{options.students.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select></label>
    </div>{setupMessage && <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{setupMessage}</p>}</section>
    {!isTeacher && <section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">راه‌اندازی کاتالوگ و دروس کلاس</h2><div className="mt-4 grid gap-4 md:grid-cols-2"><div><Label>درس جدید</Label><div className="mt-1.5 flex gap-2"><Input value={newSubjectName} onChange={(event) => setNewSubjectName(event.target.value)} placeholder="نام دقیق درس"/><Button type="button" variant="outline" onClick={createSubject}>ایجاد</Button></div></div><div><Label>تخصیص درس موجود به کلاس انتخاب‌شده</Label><div className="mt-1.5 flex gap-2"><select value={catalogSubjectId} onChange={(event) => setCatalogSubjectId(event.target.value)} disabled={!classId} className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-3"><option value="">انتخاب درس</option>{subjects.filter((item) => item.isActive).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><Button type="button" variant="outline" onClick={assignSubject} disabled={!classId}>تخصیص</Button></div></div></div>{subjects.length === 0 ? <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">هنوز درسی در کاتالوگ تعریف نشده است.</p> : <div className="mt-4 flex flex-wrap gap-2">{subjects.map((item) => <button type="button" key={item.id} onClick={() => void toggleSubject(item)} className={`rounded-full border px-3 py-1.5 text-xs ${item.isActive ? "border-[#D5DECB] text-[#194342]" : "border-[#E7E2DA] text-muted-foreground line-through"}`}>{item.name} · {item.isActive ? "فعال" : "غیرفعال"}</button>)}</div>}</section>}
    {studentId && classSubjectId && <div className="grid gap-5 lg:grid-cols-2"><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">نمره کارنامه</h2><div className="mt-4 space-y-3"><select value={term} onChange={(event) => setTerm(event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3">{terms.map((item) => <option key={item}>{item}</option>)}</select><Input value={score} onChange={(event) => setScore(event.target.value)} type="number" min="0" max="20" step="0.25" placeholder="نمره ۰ تا ۲۰"/><Button onClick={saveGrade} disabled={busy}>ثبت نمره</Button></div></section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">ارزیابی ماهانه</h2><div className="mt-4 space-y-3"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عنوان آزمون یا ارزیابی"/><DatePicker value={assessmentDate} onChange={(value) => setAssessmentDate(value instanceof DateObject ? value : null)} calendar={persian} locale={persian_fa} inputClass="h-10 w-full rounded-lg border bg-background px-3" containerClassName="w-full"/><Input value={assessmentScore} onChange={(event) => setAssessmentScore(event.target.value)} type="number" min="0" max="20" step="0.25" placeholder="نمره ۰ تا ۲۰"/><Button onClick={saveAssessment} disabled={busy}>ثبت ارزیابی</Button></div></section></div>}
  </div></AdminLayout>;
}
