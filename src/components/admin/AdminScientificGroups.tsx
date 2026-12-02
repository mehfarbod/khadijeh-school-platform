"use client";

import { useEffect, useState } from "react";
import { FilePlus2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import JalaliDatePicker from "@/components/ui/JalaliDatePicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SchoolEntityAvatar, { type SchoolEntityAvatarVariant } from "@/components/ui/SchoolEntityAvatar";
import { gregorianToJalali, jalaliToGregorian } from "@/lib/date/jalali";

type Person = { id: string; firstName: string; lastName: string; subject?: string | null };
type Minute = { id: string; title: string; heldOn: string | null; topics: string | null; decisions: string | null; followUpActions: string | null; responsiblePerson: string | null; content: string; isPublished: boolean };
type Group = { id: string; name: string; description: string | null; leaderStaffId: string | null; leader: Person | null; isPublished: boolean; members: { studentId: string | null; staffId: string | null }[]; minutes: Minute[]; _count: { members: number } };
type Options = { staff: Person[]; students: Person[] };

const groupEmpty = { name: "", description: "", leaderStaffId: "", studentIds: [] as string[], staffIds: [] as string[], isPublished: false };
const minuteEmpty = { title: "", heldOn: "", topics: "", decisions: "", followUpActions: "", responsiblePerson: "", content: "", isPublished: false };
const areaClass = "mt-1 min-h-24 w-full rounded-md border border-input bg-background p-3 text-sm leading-7";

export default function AdminScientificGroups() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [options, setOptions] = useState<Options>({ staff: [], students: [] });
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState(groupEmpty);
  const [minuteOpen, setMinuteOpen] = useState(false);
  const [minuteId, setMinuteId] = useState<string | null>(null);
  const [minuteGroup, setMinuteGroup] = useState<string | null>(null);
  const [minuteForm, setMinuteForm] = useState(minuteEmpty);

  const load = async () => {
    const [groupsResponse, optionsResponse] = await Promise.all([
      fetch("/api/scientific-groups?publishedOnly=false", { cache: "no-store" }),
      fetch("/api/scientific-groups/options", { cache: "no-store" }),
    ]);
    if (!groupsResponse.ok || !optionsResponse.ok) { toast.error("خطا در دریافت اطلاعات گروه‌ها"); setGroups([]); return; }
    setGroups(await groupsResponse.json());
    setOptions(await optionsResponse.json());
  };
  useEffect(() => { void load(); }, []);

  const toggleMember = (field: "studentIds" | "staffIds", id: string) => setGroupForm((current) => ({ ...current, [field]: current[field].includes(id) ? current[field].filter((item) => item !== id) : [...current[field], id] }));
  const saveGroup = async () => {
    if (!groupForm.name.trim()) { toast.error("نام گروه الزامی است."); return; }
    const response = await fetch(groupId ? `/api/scientific-groups/${groupId}` : "/api/scientific-groups", { method: groupId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...groupForm, leaderStaffId: groupForm.leaderStaffId || null, description: groupForm.description || null }) });
    const data = await response.json();
    if (!response.ok) { toast.error(data.error || "ذخیره انجام نشد"); return; }
    setGroupOpen(false); toast.success("گروه ذخیره شد"); await load();
  };
  const saveMinute = async () => {
    if (!minuteGroup || !minuteForm.title.trim() || !minuteForm.content.trim()) { toast.error("عنوان و متن کامل صورت‌جلسه الزامی است."); return; }
    let heldOn: string | null = null;
    try { heldOn = minuteForm.heldOn ? jalaliToGregorian(minuteForm.heldOn) : null; } catch { toast.error("تاریخ جلسه معتبر نیست."); return; }
    const payload = { ...minuteForm, heldOn, topics: minuteForm.topics || null, decisions: minuteForm.decisions || null, followUpActions: minuteForm.followUpActions || null, responsiblePerson: minuteForm.responsiblePerson || null };
    const response = await fetch(minuteId ? `/api/scientific-group-minutes/${minuteId}` : `/api/scientific-groups/${minuteGroup}/minutes`, { method: minuteId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok) { toast.error(data.error || "ذخیره انجام نشد"); return; }
    setMinuteOpen(false); toast.success("صورت‌جلسه ذخیره شد"); await load();
  };
  const remove = async (url: string) => { if (!confirm("این مورد حذف شود؟")) return; const response = await fetch(url, { method: "DELETE" }); if (response.ok) { toast.success("حذف شد"); await load(); } else toast.error("حذف انجام نشد"); };

  const openGroupEdit = (group: Group) => { setGroupId(group.id); setGroupForm({ name: group.name, description: group.description || "", leaderStaffId: group.leaderStaffId || "", studentIds: group.members.flatMap((item) => item.studentId ? [item.studentId] : []), staffIds: group.members.flatMap((item) => item.staffId ? [item.staffId] : []), isPublished: group.isPublished }); setGroupOpen(true); };
  const openMinuteEdit = (groupId: string, minute: Minute) => { setMinuteGroup(groupId); setMinuteId(minute.id); setMinuteForm({ title: minute.title, heldOn: minute.heldOn ? gregorianToJalali(minute.heldOn) : "", topics: minute.topics || "", decisions: minute.decisions || "", followUpActions: minute.followUpActions || "", responsiblePerson: minute.responsiblePerson || "", content: minute.content, isPublished: minute.isPublished }); setMinuteOpen(true); };

  return <AdminLayout>
    <div className="mb-6 flex items-center justify-between"><div><h1 className="text-xl font-bold">گروه‌های علمی</h1><p className="mt-1 text-sm text-muted-foreground">مدیریت گروه‌ها، اعضا و صورت‌جلسات</p></div><Button onClick={() => { setGroupId(null); setGroupForm(groupEmpty); setGroupOpen(true); }} className="gap-2"><Plus className="h-4 w-4" />گروه جدید</Button></div>
    {groups === null ? <div className="p-10 text-center">در حال دریافت...</div> : groups.length === 0 ? <div className="rounded-xl border border-dashed bg-white p-12 text-center text-muted-foreground">گروهی ثبت نشده است.</div> : <div className="space-y-5">{groups.map((group) => <section key={group.id} className="rounded-xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="font-bold">{group.name}</h2><span className="rounded-full bg-muted px-2 py-1 text-[10px]">{group.isPublished ? "منتشرشده" : "پیش‌نویس"}</span></div><p className="mt-2 text-xs text-muted-foreground">مسئول: {group.leader ? `${group.leader.firstName} ${group.leader.lastName}` : "تعیین نشده"} · {group._count.members} عضو</p>{group.description && <p className="mt-2 text-xs leading-6 text-muted-foreground">{group.description}</p>}</div><div className="flex gap-1"><Button variant="outline" size="sm" onClick={() => { setMinuteGroup(group.id); setMinuteId(null); setMinuteForm(minuteEmpty); setMinuteOpen(true); }} className="gap-1"><FilePlus2 className="h-4 w-4" />صورت‌جلسه</Button><Button variant="ghost" size="icon" onClick={() => openGroupEdit(group)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => void remove(`/api/scientific-groups/${group.id}`)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></div></div><div className="mt-4 space-y-2">{group.minutes.length ? group.minutes.map((minute) => <div key={minute.id} className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><p className="text-sm font-medium">{minute.title}</p><p className="mt-1 text-xs text-muted-foreground">{minute.isPublished ? "منتشرشده" : "پیش‌نویس"}</p></div><div><Button variant="ghost" size="icon" onClick={() => openMinuteEdit(group.id, minute)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => void remove(`/api/scientific-group-minutes/${minute.id}`)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></div></div>) : <p className="rounded-lg bg-muted/30 p-4 text-center text-xs text-muted-foreground">صورت‌جلسه‌ای ثبت نشده است.</p>}</div></section>)}</div>}
    <Dialog open={groupOpen} onOpenChange={setGroupOpen}><DialogContent dir="rtl" className="max-w-2xl"><DialogHeader><DialogTitle>{groupId ? "ویرایش گروه" : "گروه علمی جدید"}</DialogTitle></DialogHeader><div className="grid gap-4 sm:grid-cols-2"><div><Label>نام/موضوع گروه</Label><Input value={groupForm.name} onChange={(event) => setGroupForm({ ...groupForm, name: event.target.value })} className="mt-1" /></div><div><Label>مسئول گروه</Label><select value={groupForm.leaderStaffId} onChange={(event) => setGroupForm({ ...groupForm, leaderStaffId: event.target.value })} className="mt-1 h-10 w-full rounded-md border px-3 text-sm"><option value="">انتخاب مسئول</option>{options.staff.map((person) => <option key={person.id} value={person.id}>{person.firstName} {person.lastName}{person.subject ? ` — ${person.subject}` : ""}</option>)}</select></div><div className="sm:col-span-2"><Label>توضیح</Label><textarea value={groupForm.description} onChange={(event) => setGroupForm({ ...groupForm, description: event.target.value })} className={areaClass} /></div><MemberPicker label="اعضای دانش‌آموز" people={options.students} selected={groupForm.studentIds} onToggle={(id) => toggleMember("studentIds", id)} variant="student" /><MemberPicker label="اعضای کادر آموزشی" people={options.staff} selected={groupForm.staffIds} onToggle={(id) => toggleMember("staffIds", id)} variant="staff" /><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={groupForm.isPublished} onChange={(event) => setGroupForm({ ...groupForm, isPublished: event.target.checked })} />انتشار گروه</label></div><DialogFooter><Button variant="outline" onClick={() => setGroupOpen(false)}>انصراف</Button><Button onClick={() => void saveGroup()}>ذخیره</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={minuteOpen} onOpenChange={setMinuteOpen}><DialogContent dir="rtl" className="max-h-[90vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>{minuteId ? "ویرایش صورت‌جلسه" : "صورت‌جلسه جدید"}</DialogTitle></DialogHeader><div className="grid gap-4 sm:grid-cols-2"><div><Label>عنوان</Label><Input value={minuteForm.title} onChange={(event) => setMinuteForm({ ...minuteForm, title: event.target.value })} className="mt-1" /></div><div><Label>تاریخ جلسه</Label><JalaliDatePicker value={minuteForm.heldOn} onChange={(value) => setMinuteForm({ ...minuteForm, heldOn: value })} placeholder="تاریخ جلسه" className="mt-1 h-10 w-full rounded-md border px-3 text-sm" /></div><MinuteArea label="موضوعات جلسه" value={minuteForm.topics} onChange={(topics) => setMinuteForm({ ...minuteForm, topics })} /><MinuteArea label="تصمیمات" value={minuteForm.decisions} onChange={(decisions) => setMinuteForm({ ...minuteForm, decisions })} /><MinuteArea label="اقدامات پیگیری" value={minuteForm.followUpActions} onChange={(followUpActions) => setMinuteForm({ ...minuteForm, followUpActions })} /><div><Label>مسئول پیگیری</Label><Input value={minuteForm.responsiblePerson} onChange={(event) => setMinuteForm({ ...minuteForm, responsiblePerson: event.target.value })} className="mt-1" /></div><div className="sm:col-span-2"><MinuteArea label="متن کامل صورت‌جلسه" value={minuteForm.content} onChange={(content) => setMinuteForm({ ...minuteForm, content })} large /></div><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={minuteForm.isPublished} onChange={(event) => setMinuteForm({ ...minuteForm, isPublished: event.target.checked })} />انتشار صورت‌جلسه</label></div><DialogFooter><Button variant="outline" onClick={() => setMinuteOpen(false)}>انصراف</Button><Button onClick={() => void saveMinute()}>ذخیره</Button></DialogFooter></DialogContent></Dialog>
  </AdminLayout>;
}

function MemberPicker({ label, people, selected, onToggle, variant }: { label: string; people: Person[]; selected: string[]; onToggle: (id: string) => void; variant: Extract<SchoolEntityAvatarVariant, "student" | "staff"> }) { return <div><Label>{label}</Label><div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-md border p-2">{people.length ? people.map((person) => <label key={person.id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"><input type="checkbox" checked={selected.includes(person.id)} onChange={() => onToggle(person.id)} /><SchoolEntityAvatar variant={variant} entityId={person.id} alt={`تصویر ${person.firstName} ${person.lastName}`} className="h-8 w-8" />{person.firstName} {person.lastName}</label>) : <p className="p-3 text-center text-xs text-muted-foreground">موردی یافت نشد.</p>}</div></div>; }
function MinuteArea({ label, value, onChange, large = false }: { label: string; value: string; onChange: (value: string) => void; large?: boolean }) { return <div><Label>{label}</Label><textarea value={value} onChange={(event) => onChange(event.target.value)} className={`${areaClass} ${large ? "min-h-44" : ""}`} /></div>; }
