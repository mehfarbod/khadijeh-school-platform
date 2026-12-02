"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { toast } from "sonner";

import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { formatAcademicField, type AcademicFieldValue } from "@/lib/academic-fields";

type Year = { id: string; title: string; isCurrent: boolean };
type SchoolClass = { id: string; name: string; grade: string; academicField: AcademicFieldValue };
type ClassSubject = { id: string; subject: { id: string; name: string } };
type Student = { id: string; firstName: string; lastName: string };
type Options = { years: Year[]; classes: SchoolClass[]; classSubjects: ClassSubject[]; students: Student[] };

const emptyOptions: Options = { years: [], classes: [], classSubjects: [], students: [] };
const terms = ["مستمر نوبت اول", "نوبت اول", "مستمر نوبت دوم", "نوبت دوم"];

export default function GradeEntryWorkspace() {
  const { user } = useAuth();
  const isTeacher = user?.role === "TEACHER";
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [classSubjectId, setClassSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [term, setTerm] = useState(terms[0]);
  const [score, setScore] = useState("");
  const [title, setTitle] = useState("");
  const [assessmentScore, setAssessmentScore] = useState("");
  const [assessmentDate, setAssessmentDate] = useState<DateObject | null>(null);
  const [busy, setBusy] = useState(false);
  const optionsRequestId = useRef(0);

  const loadOptions = useCallback(async (nextYear: string, nextClass: string) => {
    const requestId = ++optionsRequestId.current;
    const params = new URLSearchParams();
    if (nextYear) params.set("academicYearId", nextYear);
    if (nextClass) params.set("classId", nextClass);
    const response = await fetch(`/api/admin/grade-entry/options?${params}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت اطلاعات ثبت نمره انجام نشد.");
    if (requestId !== optionsRequestId.current) return;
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
  }, [isTeacher, loadOptions]);

  const selectYear = async (value: string) => {
    setYearId(value); setClassId(""); setClassSubjectId(""); setStudentId("");
    setOptions((current) => ({ ...current, classes: [], classSubjects: [], students: [] }));
    await loadOptions(value, "");
  };

  const selectClass = async (value: string) => {
    setClassId(value); setClassSubjectId(""); setStudentId("");
    setOptions((current) => ({ ...current, classSubjects: [], students: [] }));
    await loadOptions(yearId, value);
  };

  const saveGrade = async () => {
    const numericScore = Number(score);
    if (!yearId || !classId || !classSubjectId || !studentId || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 20) return toast.error("سال، کلاس، درس، دانش‌آموز و نمره معتبر الزامی است.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/grades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId, academicYearId: yearId, classId, classSubjectId, term, score: numericScore, description: null }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "ثبت نمره انجام نشد.");
      setScore(""); toast.success("نمره ثبت شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ثبت نمره انجام نشد."); } finally { setBusy(false); }
  };

  const saveAssessment = async () => {
    const numericScore = Number(assessmentScore);
    if (!yearId || !classId || !classSubjectId || !studentId || !title.trim() || !assessmentDate || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 20) return toast.error("عنوان، تاریخ و نمره معتبر ارزیابی الزامی است.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/assessments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId, academicYearId: yearId, classId, classSubjectId, type: "ماهانه", title: title.trim(), assessmentDate: assessmentDate.toDate().toISOString(), score: numericScore, description: null }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "ثبت ارزیابی انجام نشد.");
      setTitle(""); setAssessmentDate(null); setAssessmentScore(""); toast.success("ارزیابی ماهانه ثبت شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ثبت ارزیابی انجام نشد."); } finally { setBusy(false); }
  };

  const setupMessage = options.years.length === 0
    ? "ابتدا یک سال تحصیلی ایجاد کنید."
    : yearId && options.classes.length === 0
      ? "برای سال انتخاب‌شده ابتدا کلاس تعریف کنید."
      : classId && options.classSubjects.length === 0
        ? isTeacher ? "هنوز درس و معلمی برای این کلاس به شما تخصیص داده نشده است." : "برای این کلاس هنوز درسی تخصیص داده نشده است."
        : classId && options.students.length === 0
          ? "هنوز دانش‌آموز فعالی در این کلاس ثبت‌نام نشده است."
          : null;

  return <AdminLayout><div dir="rtl" className="space-y-6">
    <div><h1 className="text-xl font-bold">ثبت نمره و ارزیابی</h1><p className="mt-1 text-sm text-muted-foreground">ابتدا سال تحصیلی، سپس کلاس و درس را انتخاب کنید.</p></div>
    <section className="rounded-xl border bg-card p-5"><div className="grid gap-4 md:grid-cols-4">
      <label className="text-sm"><span>سال تحصیلی</span><select value={yearId} onChange={(event) => void selectYear(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب سال</option>{options.years.map((item) => <option key={item.id} value={item.id}>{item.title}{item.isCurrent ? " — جاری" : ""}</option>)}</select></label>
      <label className="text-sm"><span>کلاس</span><select value={classId} onChange={(event) => void selectClass(event.target.value)} disabled={!yearId} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب کلاس</option>{options.classes.map((item) => <option key={item.id} value={item.id}>{item.grade} — {formatAcademicField(item.academicField)} — {item.name}</option>)}</select></label>
      <label className="text-sm"><span>درس کلاس</span><select value={classSubjectId} onChange={(event) => setClassSubjectId(event.target.value)} disabled={!classId || options.classSubjects.length === 0} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">{classId && options.classSubjects.length === 0 ? "درسی تخصیص داده نشده است" : "انتخاب درس"}</option>{options.classSubjects.map((item) => <option key={item.id} value={item.id}>{item.subject.name}</option>)}</select></label>
      <label className="text-sm"><span>دانش‌آموز</span><select value={studentId} onChange={(event) => setStudentId(event.target.value)} disabled={!classSubjectId} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب دانش‌آموز</option>{options.students.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select></label>
    </div>{setupMessage && <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{setupMessage}</p>}</section>
    {studentId && classSubjectId && <div className="grid gap-5 lg:grid-cols-2"><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">نمره کارنامه</h2><div className="mt-4 space-y-3"><select value={term} onChange={(event) => setTerm(event.target.value)} className="h-10 w-full rounded-lg border bg-background px-3">{terms.map((item) => <option key={item}>{item}</option>)}</select><Input value={score} onChange={(event) => setScore(event.target.value)} type="number" min="0" max="20" step="0.25" placeholder="نمره ۰ تا ۲۰"/><Button onClick={saveGrade} disabled={busy}>ثبت نمره</Button></div></section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">ارزیابی ماهانه</h2><div className="mt-4 space-y-3"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عنوان آزمون یا ارزیابی"/><DatePicker value={assessmentDate} onChange={(value) => setAssessmentDate(value instanceof DateObject ? value : null)} calendar={persian} locale={persian_fa} inputClass="h-10 w-full rounded-lg border bg-background px-3" containerClassName="w-full"/><Input value={assessmentScore} onChange={(event) => setAssessmentScore(event.target.value)} type="number" min="0" max="20" step="0.25" placeholder="نمره ۰ تا ۲۰"/><Button onClick={saveAssessment} disabled={busy}>ثبت ارزیابی</Button></div></section></div>}
  </div></AdminLayout>;
}
