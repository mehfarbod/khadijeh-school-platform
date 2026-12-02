"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Power } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAcademicField, type AcademicFieldValue } from "@/lib/academic-fields";

type Subject = { id: string; name: string; isActive: boolean };
type AcademicYear = { id: string; title: string; isCurrent: boolean };
type SchoolClass = { id: string; name: string; grade: string; academicField: AcademicFieldValue | null };
type ClassSubject = { id: string; isActive: boolean; subject: Subject };

export default function SubjectCatalogManager() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [assignments, setAssignments] = useState<ClassSubject[]>([]);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingSubjectName, setEditingSubjectName] = useState("");
  const [selectedYearId, setSelectedYearId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [catalogSubjectId, setCatalogSubjectId] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSubjects = useCallback(async () => {
    const response = await fetch("/api/admin/subjects", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت فهرست دروس انجام نشد.");
    setSubjects(data);
  }, []);

  const loadClasses = useCallback(async (academicYearId: string) => {
    if (!academicYearId) return setClasses([]);
    const response = await fetch(`/api/admin/classes?academicYearId=${encodeURIComponent(academicYearId)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت کلاس‌ها انجام نشد.");
    setClasses(data);
  }, []);

  const loadAssignments = useCallback(async (classId: string) => {
    if (!classId) return setAssignments([]);
    const response = await fetch(`/api/admin/class-subjects?classId=${encodeURIComponent(classId)}&activeOnly=false`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "دریافت دروس کلاس انجام نشد.");
    setAssignments(data);
  }, []);

  useEffect(() => {
    void Promise.all([
      loadSubjects(),
      fetch("/api/academic-years", { cache: "no-store" }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "دریافت سال‌های تحصیلی انجام نشد.");
        setYears(data);
        const initialYear = data.find((item: AcademicYear) => item.isCurrent) ?? data[0];
        if (initialYear) {
          setSelectedYearId(initialYear.id);
          await loadClasses(initialYear.id);
        }
      }),
    ]).catch((error) => toast.error(error instanceof Error ? error.message : "دریافت اطلاعات دروس انجام نشد."));
  }, [loadClasses, loadSubjects]);

  const assignedSubjectIds = useMemo(
    () => new Set(assignments.filter((item) => item.isActive).map((item) => item.subject.id)),
    [assignments],
  );

  const createSubject = async () => {
    if (!newSubjectName.trim()) return toast.error("نام درس را وارد کنید.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/subjects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: newSubjectName.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ایجاد درس انجام نشد.");
      setNewSubjectName("");
      await loadSubjects();
      toast.success("درس به فهرست دروس افزوده شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ایجاد درس انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const updateSubject = async (subjectId: string, payload: { name?: string; isActive?: boolean }) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/subjects/${subjectId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ویرایش درس انجام نشد.");
      setEditingSubjectId(null);
      await loadSubjects();
      toast.success("اطلاعات درس به‌روزرسانی شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ویرایش درس انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const assignSubject = async () => {
    if (!selectedClassId || !catalogSubjectId) return toast.error("کلاس و درس را انتخاب کنید.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/class-subjects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId: selectedClassId, subjectId: catalogSubjectId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تخصیص درس انجام نشد.");
      setCatalogSubjectId("");
      await loadAssignments(selectedClassId);
      toast.success("درس به کلاس اختصاص یافت.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تخصیص درس انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const setAssignmentStatus = async (assignment: ClassSubject, isActive: boolean) => {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/class-subjects", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: assignment.id, isActive }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تغییر وضعیت تخصیص انجام نشد.");
      await loadAssignments(selectedClassId);
      toast.success(isActive ? "درس دوباره به کلاس اختصاص یافت." : "تخصیص درس از کلاس غیرفعال شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تغییر وضعیت تخصیص انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">فهرست دروس مدرسه</h2>
        <p className="mt-1 text-xs text-muted-foreground">نام هر درس فقط در این بخش تعریف و ویرایش می‌شود و همان مرجع در کلاس‌ها و نمرات است.</p>
        <div className="mt-4 flex max-w-xl gap-2"><Input value={newSubjectName} onChange={(event) => setNewSubjectName(event.target.value)} placeholder="نام دقیق درس" /><Button type="button" variant="outline" onClick={() => void createSubject()} disabled={busy}>ایجاد درس</Button></div>
        {subjects.length === 0 ? <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">هنوز درسی تعریف نشده است.</p> : <div className="mt-4 grid gap-2 md:grid-cols-2">{subjects.map((item) => <div key={item.id} className="flex items-center gap-2 rounded-lg border p-3">{editingSubjectId === item.id ? <Input value={editingSubjectName} onChange={(event) => setEditingSubjectName(event.target.value)} className="h-9 flex-1" /> : <span className={`min-w-0 flex-1 text-sm ${item.isActive ? "" : "text-muted-foreground line-through"}`}>{item.name}</span>}{editingSubjectId === item.id ? <Button type="button" size="sm" onClick={() => void updateSubject(item.id, { name: editingSubjectName.trim() })} disabled={busy || !editingSubjectName.trim()}>ذخیره</Button> : <Button type="button" size="icon" variant="ghost" title="ویرایش نام درس" onClick={() => { setEditingSubjectId(item.id); setEditingSubjectName(item.name); }}><Pencil className="h-4 w-4" /></Button>}<Button type="button" size="icon" variant="ghost" title={item.isActive ? "غیرفعال کردن درس" : "فعال کردن درس"} onClick={() => void updateSubject(item.id, { isActive: !item.isActive })} disabled={busy}><Power className="h-4 w-4" /></Button></div>)}</div>}
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">تخصیص درس به کلاس</h2>
        <p className="mt-1 text-xs text-muted-foreground">سال تحصیلی و کلاس را انتخاب کنید؛ مدیریت این رابطه فقط از همین صفحه انجام می‌شود.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="text-sm"><Label>سال تحصیلی</Label><select value={selectedYearId} onChange={(event) => { const value = event.target.value; setSelectedYearId(value); setSelectedClassId(""); setAssignments([]); void loadClasses(value).catch((error) => toast.error(error instanceof Error ? error.message : "دریافت کلاس‌ها انجام نشد.")); }} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب سال تحصیلی</option>{years.map((item) => <option key={item.id} value={item.id}>{item.title}{item.isCurrent ? " — جاری" : ""}</option>)}</select></label>
          <label className="text-sm"><Label>کلاس</Label><select value={selectedClassId} onChange={(event) => { const value = event.target.value; setSelectedClassId(value); setCatalogSubjectId(""); void loadAssignments(value).catch((error) => toast.error(error instanceof Error ? error.message : "دریافت دروس کلاس انجام نشد.")); }} disabled={!selectedYearId} className="mt-1.5 h-10 w-full rounded-lg border bg-background px-3"><option value="">انتخاب کلاس</option>{classes.map((item) => <option key={item.id} value={item.id} disabled={!item.academicField}>{item.grade} — {formatAcademicField(item.academicField)} — {item.name}</option>)}</select></label>
          <div><Label>درس</Label><div className="mt-1.5 flex gap-2"><select value={catalogSubjectId} onChange={(event) => setCatalogSubjectId(event.target.value)} disabled={!selectedClassId} className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-3"><option value="">انتخاب درس</option>{subjects.filter((item) => item.isActive && !assignedSubjectIds.has(item.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><Button type="button" variant="outline" onClick={() => void assignSubject()} disabled={busy || !selectedClassId || !catalogSubjectId}>تخصیص</Button></div></div>
        </div>
        {!selectedYearId ? <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">ابتدا سال تحصیلی را ایجاد و انتخاب کنید.</p> : classes.length === 0 ? <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">برای این سال تحصیلی هنوز کلاسی تعریف نشده است.</p> : selectedClassId && assignments.length === 0 ? <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">هنوز درسی به این کلاس اختصاص نیافته است.</p> : null}
        {selectedClassId && assignments.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{assignments.map((item) => <button type="button" key={item.id} disabled={busy} onClick={() => void setAssignmentStatus(item, !item.isActive)} className={`rounded-full border px-3 py-1.5 text-xs ${item.isActive ? "border-[#D5DECB] text-[#194342]" : "border-[#E7E2DA] text-muted-foreground line-through"}`} title={item.isActive ? "غیرفعال کردن تخصیص" : "فعال کردن تخصیص"}>{item.subject.name} · {item.isActive ? "فعال" : "غیرفعال"}</button>)}</div>}
      </section>
    </div>
  );
}
