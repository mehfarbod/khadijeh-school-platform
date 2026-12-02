"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import StudentIllustrationPlaceholder from "@/components/ui/StudentIllustrationPlaceholder";
import { toPersianNumber } from "@/lib/persian";

type PublicClassStudent = {
  firstName: string;
  lastName: string;
};

type PublicClassCardProps = {
  name: string;
  gradeLabel: string;
  academicFieldLabel: string;
  students: PublicClassStudent[];
};

export default function PublicClassCard({
  name,
  gradeLabel,
  academicFieldLabel,
  students,
}: PublicClassCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const studentListId = useId();

  return (
    <article className="rounded-2xl border border-[#DBE7C1] bg-white p-5">
      <h2 className="text-base font-bold text-[#194342]">کلاس {name}</h2>
      <div className="mt-2 space-y-1 text-xs font-semibold text-[#667085]">
        <p>{gradeLabel}</p>
        <p>{academicFieldLabel}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEEAE3] pt-4">
        <span className="rounded-full border border-[#DBE7C1] bg-[#F7FAF0] px-3 py-1.5 text-xs font-semibold text-[#194342]">
          {toPersianNumber(students.length)} دانش‌آموز
        </span>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={studentListId}
          onClick={() => setIsOpen((current) => !current)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#194342] transition-colors hover:bg-[#F7FAF0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#194342] focus-visible:ring-offset-2"
        >
          <span>{isOpen ? "بستن فهرست" : "مشاهده دانش‌آموزان"}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 transition-transform duration-300 motion-reduce:transition-none ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      <div
        id={studentListId}
        aria-hidden={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          {students.length ? (
            <ul className="mt-4 max-h-[26rem] divide-y divide-[#EEEAE3] overflow-y-auto overscroll-contain border-t border-[#EEEAE3]">
              {students.map((student, index) => (
                <li
                  key={`${student.firstName}-${student.lastName}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <span className="flex items-center gap-3 font-semibold text-[#1F2933]">
                    <StudentIllustrationPlaceholder variant="class-list" className="w-10" />
                    <span>
                      {student.firstName} {student.lastName}
                    </span>
                  </span>
                  <span className="rounded-full border border-[#CFE4C4] bg-[#F1F8ED] px-2.5 py-1 text-[11px] font-semibold text-[#27745A]">
                    ثبت‌نام تأیید شده
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 border-t border-[#EEEAE3] pt-4 text-xs text-[#98A2B3]">
              دانش‌آموز تأییدشده‌ای در این کلاس ثبت نشده است.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
