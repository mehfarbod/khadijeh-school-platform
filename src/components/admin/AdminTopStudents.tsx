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
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GRADE_LABELS } from "@/lib/persian";
import { formatAcademicField, type AcademicFieldValue } from "@/lib/academic-fields";

interface TopStudent {
  id: string;
  firstName: string;
  lastName: string;
  grade: string;
  achievement: string;
  academicYear: string;
  category: string | null;
  className: string | null;
  rank: number | null;
  isActive: boolean;
}

interface Form {
  studentId: string;
  academicYearId: string;
  classId: string;
  firstName: string;
  lastName: string;
  grade: string;
  achievement: string;
  academicYear: string;
  category: string;
  className: string;
  rank: string;
  isActive: boolean;
}

interface TopStudentOptions {
  academicYears: { id: string; title: string; isCurrent: boolean }[];
  classes: { id: string; academicYearId: string; grade: string; academicField: AcademicFieldValue | null; name: string }[];
  students: {
    id: string;
    firstName: string;
    lastName: string;
    enrollments: { academicYearId: string; grade: string; classId: string | null }[];
  }[];
}

const gradeOptions = ["10", "11", "12"].map((value) => ({
  value,
  label: GRADE_LABELS[value].replace(/^پایه\s+/, ""),
}));

const emptyForm: Form = {
  studentId: "",
  academicYearId: "",
  classId: "",
  firstName: "",
  lastName: "",
  grade: "",
  achievement: "",
  academicYear: "",
  category: "",
  className: "",
  rank: "1",
  isActive: true,
};

export default function AdminTopStudents() {
  const [students, setStudents] = useState<TopStudent[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>({ ...emptyForm });
  const [options, setOptions] = useState<TopStudentOptions>({ academicYears: [], classes: [], students: [] });

  const availableClasses = useMemo(
    () => options.classes.filter((schoolClass) => schoolClass.academicYearId === form.academicYearId && schoolClass.grade === form.grade),
    [form.academicYearId, form.grade, options.classes]
  );

  const availableStudents = useMemo(
    () => options.students.filter((student) => student.enrollments.some((enrollment) =>
      enrollment.academicYearId === form.academicYearId &&
      enrollment.grade === form.grade &&
      enrollment.classId === form.classId
    )),
    [form.academicYearId, form.classId, form.grade, options.students]
  );

  const loadStudents = async () => {
    try {
      const [response, optionsResponse] = await Promise.all([
        fetch("/api/top-students?activeOnly=false"),
        fetch("/api/top-students/options"),
      ]);

      if (!response.ok || !optionsResponse.ok) {
        throw new Error("Failed to fetch top students");
      }

      const data: TopStudent[] = await response.json();
      const nextOptions: TopStudentOptions = await optionsResponse.json();
      setStudents(data);
      setOptions(nextOptions);
    } catch (error) {
      console.error("Failed to load top students:", error);
      setStudents([]);
      toast.error("خطا در دریافت دانش‌آموزان برتر");
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const handleSubmit = async () => {
    if (!form.achievement.trim()) { toast.error("عنوان افتخار الزامی است."); return; }
    const editingRecord = students?.find((student) => student.id === editId);
    const legacyIncomplete = Boolean(editId && (!editingRecord?.className || !editingRecord?.rank));
    if (!legacyIncomplete && (!form.academicYearId || !form.grade || !form.classId || !form.studentId)) {
      toast.error("سال تحصیلی، پایه، کلاس و دانش‌آموز را کامل انتخاب کنید."); return;
    }
    try {
      const payload = {
        achievement: form.achievement,
        category: form.category || null,
        isActive: form.isActive,
        ...(!legacyIncomplete || form.studentId ? {
          studentId: form.studentId,
          academicYearId: form.academicYearId,
          classId: form.classId,
          grade: form.grade,
          rank: Number(form.rank),
        } : {}),
      };

      const response = await fetch(
        editId ? `/api/top-students/${editId}` : "/api/top-students",
        {
          method: editId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            payload
          ),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "خطا در ذخیره‌سازی");
      }

      toast.success(editId ? "ویرایش شد" : "افزوده شد");

      setDialogOpen(false);
      await loadStudents();
    } catch (error) {
      console.error("Failed to save top student:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "خطا در ذخیره‌سازی"
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;

    try {
      const response = await fetch(`/api/top-students/${deleteId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "خطا در حذف");
      }

      setDeleteId(null);
      toast.success("حذف شد");

      await loadStudents();
    } catch (error) {
      console.error("Failed to delete top student:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "خطا در حذف"
      );
    }
  };

  const openCreate = () => {
    setEditId(null);
    const currentYear = options.academicYears.find((year) => year.isCurrent) ?? options.academicYears[0];
    setForm({ ...emptyForm, academicYearId: currentYear?.id ?? "", academicYear: currentYear?.title ?? "" });
    setDialogOpen(true);
  };

  const openEdit = (student: TopStudent) => {
    setEditId(student.id);

    const academicYear = options.academicYears.find((year) => year.title === student.academicYear);
    const schoolClass = options.classes.find((item) =>
      item.academicYearId === academicYear?.id && item.grade === student.grade && item.name === student.className
    );
    const selectedStudent = options.students.find((item) =>
      item.firstName === student.firstName &&
      item.lastName === student.lastName &&
      item.enrollments.some((enrollment) =>
        enrollment.academicYearId === academicYear?.id &&
        enrollment.grade === student.grade &&
        enrollment.classId === schoolClass?.id
      )
    );

    setForm({
      studentId: selectedStudent?.id ?? "",
      academicYearId: academicYear?.id ?? "",
      classId: schoolClass?.id ?? "",
      firstName: student.firstName,
      lastName: student.lastName,
      grade: student.grade,
      achievement: student.achievement,
      academicYear: student.academicYear,
      category: student.category ?? "",
      className: student.className ?? "",
      rank: String(student.rank ?? 1),
      isActive: student.isActive,
    });

    setDialogOpen(true);
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">
            دانش‌آموزان برتر
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            مدیریت افتخارات دانش‌آموزان
          </p>
        </div>

        <Button
          onClick={openCreate}
          size="sm"
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          افزودن
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border/60">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/30">
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                  نام
                </th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                  پایه
                </th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                  کلاس / رتبه
                </th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                  عملیات
                </th>
              </tr>
            </thead>

            <tbody>
              {!students ? (
                Array.from({ length: 3 }).map((_, index) => (
                  <tr
                    key={index}
                    className="border-b border-border/30"
                  >
                    {[1, 2, 3, 4].map((column) => (
                      <td
                        key={column}
                        className="px-4 py-3"
                      >
                        <div className="h-4 animate-pulse rounded bg-muted" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : students.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-12 text-center text-sm text-muted-foreground"
                  >
                    موردی ثبت نشده.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr
                    key={student.id}
                    className="border-b border-border/30"
                  >
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-3">
                        <SchoolEntityAvatar variant="student" alt={`تصویر دانش‌آموز برتر ${student.firstName} ${student.lastName}`} className="h-9 w-9" />
                        <span>{student.firstName} {student.lastName}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {student.grade}
                    </td>

                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {student.className ? `${student.className} · رتبه ${student.rank}` : "نیازمند تکمیل"}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEdit(student)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() =>
                            setDeleteId(student.id)
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      >
        <DialogContent
          className="max-w-lg"
          dir="rtl"
        >
          <DialogHeader>
            <DialogTitle>
              {editId ? "ویرایش" : "افزودن"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2">
              <Label className="text-xs">سال تحصیلی</Label>
              <select
                value={form.academicYearId}
                onChange={(event) => {
                  const year = options.academicYears.find((item) => item.id === event.target.value);
                  setForm({ ...form, academicYearId: event.target.value, academicYear: year?.title ?? "", grade: "", classId: "", className: "", studentId: "", firstName: "", lastName: "" });
                }}
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">{form.academicYear ? `${form.academicYear} (ثبت قبلی)` : "انتخاب سال تحصیلی"}</option>
                {options.academicYears.map((year) => <option key={year.id} value={year.id}>{year.title}{year.isCurrent ? " — جاری" : ""}</option>)}
              </select>
            </div>

            <div>
              <Label className="text-xs">پایه</Label>
              <select value={form.grade} disabled={!form.academicYearId} onChange={(event) => setForm({ ...form, grade: event.target.value, classId: "", className: "", studentId: "", firstName: "", lastName: "" })} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60">
                <option value="">انتخاب پایه</option>
                {gradeOptions.map((grade) => <option key={grade.value} value={grade.value}>{grade.label}</option>)}
                {form.grade && !gradeOptions.some((grade) => grade.value === form.grade) && <option value={form.grade}>{form.grade}</option>}
              </select>
            </div>

            <div>
              <Label className="text-xs">کلاس</Label>
              <select value={form.classId} disabled={!form.grade} onChange={(event) => { const schoolClass = availableClasses.find((item) => item.id === event.target.value); setForm({ ...form, classId: event.target.value, className: schoolClass?.name ?? "", studentId: "", firstName: "", lastName: "" }); }} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60">
                <option value="">{form.className ? `${form.className} (ثبت قبلی)` : form.grade ? "انتخاب کلاس" : "ابتدا پایه را انتخاب کنید"}</option>
                {availableClasses.map((schoolClass) => <option key={schoolClass.id} value={schoolClass.id} disabled={!schoolClass.academicField}>{formatAcademicField(schoolClass.academicField)} — {schoolClass.name}</option>)}
              </select>
            </div>

            <div className="col-span-2">
              <Label className="text-xs">دانش‌آموز</Label>
              <select
                value={form.studentId}
                disabled={!form.classId}
                onChange={(event) => {
                  const student = availableStudents.find((item) => item.id === event.target.value);
                  setForm({ ...form, studentId: event.target.value, firstName: student?.firstName ?? "", lastName: student?.lastName ?? "" });
                }}
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">{form.firstName || form.lastName ? `${form.firstName} ${form.lastName} (ثبت قبلی)` : form.classId ? "انتخاب دانش‌آموز" : "ابتدا کلاس را انتخاب کنید"}</option>
                {availableStudents.map((student) => <option key={student.id} value={student.id}>{student.firstName} {student.lastName}</option>)}
              </select>
            </div>

            <div>
              <Label className="text-xs">نام</Label>
              <Input value={form.firstName} readOnly className="mt-1 bg-muted/30" />
            </div>

            <div>
              <Label className="text-xs">نام خانوادگی</Label>
              <Input value={form.lastName} readOnly className="mt-1 bg-muted/30" />
            </div>

            <div>
              <Label className="text-xs">رتبه</Label>
              <select value={form.rank} onChange={(event) => setForm({ ...form, rank: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="1">اول</option><option value="2">دوم</option><option value="3">سوم</option>
              </select>
            </div>

            <div>
              <Label className="text-xs">
                دسته‌بندی
              </Label>
              <Input
                value={form.category}
                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value,
                  })
                }
                className="mt-1"
              />
            </div>

            <div className="col-span-2">
              <Label className="text-xs">
                افتخارات
              </Label>
              <Input
                value={form.achievement}
                onChange={(event) =>
                  setForm({
                    ...form,
                    achievement: event.target.value,
                  })
                }
                className="mt-1"
              />
            </div>

            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(event)=>setForm({...form,isActive:event.target.checked})} />انتشار در سایت</label>

          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              انصراف
            </Button>

            <Button
              onClick={handleSubmit}
              disabled={!editId && !form.studentId}
            >
              {editId ? "ذخیره" : "افزودن"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              حذف
            </AlertDialogTitle>

            <AlertDialogDescription>
              آیا از حذف اطمینان دارید؟
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>
              انصراف
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-white"
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
