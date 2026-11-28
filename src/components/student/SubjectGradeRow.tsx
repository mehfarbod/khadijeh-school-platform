"use client";

import { Fragment, useId, useState } from "react";
import { BarChart3, ChevronUp } from "lucide-react";

type ProgressPoint = {
  id: string;
  title: string;
  date: string;
  score: number;
};

type SubjectGradeRowProps = {
  subject: string;
  grades: string[];
  subjectAverage: string;
  progressPoints: ProgressPoint[];
};

const chartWidth = 640;
const chartHeight = 240;
const padding = { top: 20, right: 38, bottom: 48, left: 28 };

function formatDate(date: string, compact = false) {
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", compact
    ? { month: "numeric", day: "numeric" }
    : { year: "numeric", month: "long", day: "numeric" }).format(new Date(date));
}

function SubjectProgressChart({ subject, points }: { subject: string; points: ProgressPoint[] }) {
  if (points.length < 2) {
    return (
      <p className="rounded-xl border border-dashed border-[#D8D2C8] bg-[#FAF8F5] p-5 text-center text-xs leading-6 text-[#667085]">
        برای رسم نمودار پیشرفت درس {subject} حداقل دو ارزیابی تاریخ‌دار لازم است.
      </p>
    );
  }

  const sortedPoints = [...points].sort(
    (first, second) => new Date(first.date).getTime() - new Date(second.date).getTime(),
  );
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = chartHeight - padding.top - padding.bottom;
  const xAt = (index: number) => padding.left + (index * plotWidth) / (sortedPoints.length - 1);
  const yAt = (score: number) => padding.top + ((20 - Math.min(20, Math.max(0, score))) / 20) * plotHeight;
  const polyline = sortedPoints.map((point, index) => `${xAt(index)},${yAt(point.score)}`).join(" ");
  const labelStep = Math.max(1, Math.ceil(sortedPoints.length / 6));

  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`نمودار پیشرفت درس ${subject}`}>
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="min-w-[620px]"
        role="img"
        aria-label={`روند نمرات ثبت‌شده درس ${subject} از صفر تا بیست`}
      >
        {[0, 5, 10, 15, 20].map((score) => {
          const y = yAt(score);
          return (
            <g key={score}>
              <line x1={padding.left} x2={chartWidth - padding.right} y1={y} y2={y} stroke="#E7E2DA" strokeWidth="1" />
              <text x={chartWidth - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#667085">{score}</text>
            </g>
          );
        })}
        <polyline points={polyline} fill="none" stroke="#194342" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {sortedPoints.map((point, index) => {
          const showLabel = index % labelStep === 0 || index === sortedPoints.length - 1;
          return (
            <g key={point.id}>
              <circle cx={xAt(index)} cy={yAt(point.score)} r="5" fill="#B86F5B" stroke="white" strokeWidth="2">
                <title>{`${point.title} — ${formatDate(point.date)} — نمره ${point.score}`}</title>
              </circle>
              {showLabel ? (
                <text x={xAt(index)} y={chartHeight - 15} textAnchor="middle" fontSize="10" fill="#667085">
                  {formatDate(point.date, true)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-[11px] leading-5 text-[#98A2B3]">
        برای مشاهده عنوان، تاریخ و نمره هر ارزیابی، نشانگر را روی نقطه مربوط قرار دهید.
      </p>
    </div>
  );
}

export default function SubjectGradeRow({
  subject,
  grades,
  subjectAverage,
  progressPoints,
}: SubjectGradeRowProps) {
  const [open, setOpen] = useState(false);
  const chartId = useId();

  return (
    <Fragment>
      <tr className="border-b last:border-0">
        <th scope="row" className="py-3 text-right font-medium">
          <div className="flex items-center justify-between gap-3">
            <span>{subject}</span>
            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              aria-expanded={open}
              aria-controls={chartId}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D5DECB] px-2.5 py-1.5 text-[11px] font-semibold text-[#194342] transition-colors hover:bg-[#F1F5E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#194342] focus-visible:ring-offset-2"
            >
              {open ? <ChevronUp className="h-3.5 w-3.5" /> : <BarChart3 className="h-3.5 w-3.5" />}
              نمودار پیشرفت
            </button>
          </div>
        </th>
        {grades.map((score, index) => (
          <td key={index} className="py-3 text-center">{score}</td>
        ))}
        <td className="py-3 text-center">{subjectAverage}</td>
      </tr>
      {open ? (
        <tr className="border-b last:border-0">
          <td id={chartId} colSpan={6} className="bg-[#FCFDF9] px-4 py-5">
            <div className="mb-3">
              <h3 className="text-sm font-semibold text-[#1A2332]">نمودار پیشرفت درس {subject}</h3>
              <p className="mt-1 text-xs text-[#667085]">بر اساس ارزیابی‌های تاریخ‌دار ثبت‌شده توسط مدرسه</p>
            </div>
            <SubjectProgressChart subject={subject} points={progressPoints} />
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}
