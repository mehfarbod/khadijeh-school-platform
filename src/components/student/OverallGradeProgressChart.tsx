"use client";

import { useMemo, useState } from "react";

type Point = { id: string; subject: string; title: string; date: string; score: number };

const colors = ["#194342", "#B86F5B", "#335F85", "#8A6D1D", "#6B5B95", "#27745A"];

export default function OverallGradeProgressChart({ points }: { points: Point[] }) {
  const subjects = useMemo(() => Array.from(new Set(points.map((point) => point.subject))).sort(), [points]);
  const [subject, setSubject] = useState("ALL");
  const visible = subject === "ALL" ? points : points.filter((point) => point.subject === subject);
  const grouped = subjects
    .filter((item) => subject === "ALL" || item === subject)
    .map((item, index) => ({ subject: item, color: colors[index % colors.length], points: visible.filter((point) => point.subject === item).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) }));

  const width = 760; const height = 280; const left = 35; const right = 45; const top = 20; const bottom = 55;
  const dated = [...visible].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const minTime = dated[0] ? new Date(dated[0].date).getTime() : 0;
  const maxTime = dated.at(-1) ? new Date(dated.at(-1)!.date).getTime() : minTime;
  const x = (date: string) => maxTime === minTime ? (left + width - right) / 2 : left + ((new Date(date).getTime() - minTime) / (maxTime - minTime)) * (width - left - right);
  const y = (score: number) => top + ((20 - Math.min(20, Math.max(0, score))) / 20) * (height - top - bottom);
  const formatDate = (date: string) => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "numeric", day: "numeric" }).format(new Date(date));

  return <section className="rounded-2xl border bg-background p-5 shadow-sm">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-semibold">نمودار کلی پیشرفت تحصیلی</h2><p className="mt-1 text-xs text-muted-foreground">هر رنگ یک درس مستقل است؛ بین درس‌های متفاوت خط مشترک رسم نمی‌شود.</p></div><label className="text-xs">فیلتر درس<select value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 block h-9 rounded-lg border bg-background px-3"><option value="ALL">همه درس‌ها</option>{subjects.map((item) => <option key={item} value={item}>{item}</option>)}</select></label></div>
    {visible.length === 0 ? <p className="mt-5 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">ارزیابی تاریخ‌داری برای نمایش نمودار وجود ندارد.</p> : <><div className="mt-4 flex flex-wrap gap-3">{grouped.map((group) => <span key={group.subject} className="inline-flex items-center gap-1.5 text-xs"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: group.color }}/>{group.subject}</span>)}</div><div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="نمودار کلی نمرات"><svg viewBox={`0 0 ${width} ${height}`} className="min-w-[700px]" role="img" aria-label="نمرات واقعی ارزیابی‌ها به تفکیک درس و تاریخ">{[0,5,10,15,20].map((score) => <g key={score}><line x1={left} x2={width-right} y1={y(score)} y2={y(score)} stroke="#E7E2DA"/><text x={width-8} y={y(score)+4} textAnchor="end" fontSize="10" fill="#667085">{score}</text></g>)}{grouped.map((group) => <g key={group.subject}>{group.points.length > 1 && <polyline fill="none" stroke={group.color} strokeWidth="2.5" points={group.points.map((point) => `${x(point.date)},${y(point.score)}`).join(" ")}/>} {group.points.map((point) => <g key={point.id}><circle cx={x(point.date)} cy={y(point.score)} r="5" fill={group.color} stroke="white" strokeWidth="2"><title>{`${group.subject} — ${point.title} — ${formatDate(point.date)} — نمره ${point.score}`}</title></circle><text x={x(point.date)} y={height-18} textAnchor="middle" fontSize="9" fill="#667085">{formatDate(point.date)}</text></g>)}</g>)}</svg></div>{grouped.some((group) => group.points.length < 2) && <p className="mt-2 text-xs text-muted-foreground">برای درس‌هایی که کمتر از دو ارزیابی تاریخ‌دار دارند فقط نقطه واقعی نمایش داده می‌شود و روندی رسم نمی‌شود.</p>}</>}
  </section>;
}
