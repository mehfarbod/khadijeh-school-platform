"use client";

import { useCallback, useEffect, useState } from "react";
import { FilePlus2, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import JalaliDatePicker from "@/components/ui/JalaliDatePicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SchoolEntityAvatar, { type SchoolEntityAvatarVariant } from "@/components/ui/SchoolEntityAvatar";
import { gregorianToJalali, jalaliToGregorian } from "@/lib/date/jalali";
import { useAuth } from "@/hooks/use-auth";

type Person = { id: string; firstName: string; lastName: string; subject?: string | null };
type Minute = { id: string; title: string; heldOn: string | null; topics: string | null; decisions: string | null; followUpActions: string | null; responsiblePerson: string | null; content: string | null; imageUrls: string[]; isPublished: boolean };
type Group = { id: string; name: string; description: string | null; leaderStaffId: string | null; leader: Person | null; isPublished: boolean; members: { studentId: string | null; staffId: string | null; staff: Person | null }[]; minutes: Minute[]; _count: { members: number } };
type Options = { staff: Person[]; students: Person[] };

const groupEmpty = { name: "", description: "", leaderStaffId: "", studentIds: [] as string[], staffIds: [] as string[], isPublished: false };
const minuteEmpty = { title: "", heldOn: "", topics: "", decisions: "", followUpActions: "", responsiblePerson: "", content: "", imageUrls: [] as string[], isPublished: false };
const areaClass = "mt-1 min-h-24 w-full rounded-md border border-input bg-background p-3 text-sm leading-7";

export default function AdminScientificGroups() {
  const { user } = useAuth();
  const canManage = Boolean(user?.permissions.includes("programs.manage"));
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [options, setOptions] = useState<Options>({ staff: [], students: [] });
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState(groupEmpty);
  const [minuteOpen, setMinuteOpen] = useState(false);
  const [minuteId, setMinuteId] = useState<string | null>(null);
  const [minuteGroup, setMinuteGroup] = useState<string | null>(null);
  const [minuteForm, setMinuteForm] = useState(minuteEmpty);
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  const load = useCallback(async () => {
    const groupsResponse = await fetch("/api/scientific-groups?publishedOnly=false", { cache: "no-store" });
    if (!groupsResponse.ok) { toast.error("خطا در دریافت اطلاعات گروه‌ها"); setGroups([]); return; }
    setGroups(await groupsResponse.json());
    if (canManage) {
      const optionsResponse = await fetch("/api/scientific-groups/options", { cache: "no-store" });
      if (optionsResponse.ok) setOptions(await optionsResponse.json());
    }
  }, [canManage]);
  useEffect(() => { void load(); }, [load]);

  const toggleMember = (field: "studentIds" | "staffIds", id: string) => setGroupForm((current) => ({ ...current, [field]: current[field].includes(id) ? current[field].filter((item) => item !== id) : [...current[field], id] }));
  const saveGroup = async () => {
    if (!groupForm.name.trim()) return toast.error("نام گروه الزامی است.");
    const response = await fetch(groupId ? `/api/scientific-groups/${groupId}` : "/api/scientific-groups", { method: groupId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...groupForm, leaderStaffId: groupForm.leaderStaffId || null, description: groupForm.description || null }) });
    const data = await response.json();
    if (!response.ok) return toast.error(data.error || "ذخیره انجام نشد");
    setGroupOpen(false); toast.success("گروه ذخیره شد"); await load();
  };
  const uploadMinuteImages = async () => {
    if (!minuteGroup || !imageFiles.length) return [];
    return Promise.all(imageFiles.map(async (file) => {
      const formData = new FormData(); formData.set("file", file);
      const response = await fetch(`/api/scientific-groups/${minuteGroup}/minute-images`, { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "بارگذاری تصویر انجام نشد");
      return data.url as string;
    }));
  };
  const saveMinute = async () => {
    if (!minuteGroup || !minuteForm.title.trim() || (!minuteForm.content.trim() && minuteForm.imageUrls.length === 0 && imageFiles.length === 0)) return toast.error("عنوان و دست‌کم متن یا تصویر صورت‌جلسه الزامی است.");
    let heldOn: string | null = null;
    try { heldOn = minuteForm.heldOn ? jalaliToGregorian(minuteForm.heldOn) : null; } catch { return toast.error("تاریخ جلسه معتبر نیست."); }
    try {
      const uploaded = await uploadMinuteImages();
      const payload = { ...minuteForm, content: minuteForm.content || null, heldOn, imageUrls: [...minuteForm.imageUrls, ...uploaded], topics: minuteForm.topics || null, decisions: minuteForm.decisions || null, followUpActions: minuteForm.followUpActions || null, responsiblePerson: minuteForm.responsiblePerson || null, ...(canManage ? {} : { isPublished: false }) };
      const response = await fetch(minuteId ? `/api/scientific-group-minutes/${minuteId}` : `/api/scientific-groups/${minuteGroup}/minutes`, { method: minuteId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) return toast.error(data.error || "ذخیره انجام نشد");
      setMinuteOpen(false); setImageFiles([]); toast.success("صورت‌جلسه ذخیره شد"); await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "بارگذاری تصویر انجام نشد"); }
  };
  const remove = async (url: string) => { if (!confirm("این مورد حذف شود؟")) return; const response = await fetch(url, { method: "DELETE" }); if (response.ok) { toast.success("حذف شد"); await load(); } else toast.error("حذف انجام نشد"); };
  const openGroupEdit = (group: Group) => { setGroupId(group.id); setGroupForm({ name: group.name, description: group.description || "", leaderStaffId: group.leaderStaffId || "", studentIds: group.members.flatMap((item) => item.studentId ? [item.studentId] : []), staffIds: group.members.flatMap((item) => item.staffId ? [item.staffId] : []), isPublished: group.isPublished }); setGroupOpen(true); };
  const openMinute = (groupId: string, minute?: Minute) => { setMinuteGroup(groupId); setMinuteId(minute?.id || null); setImageFiles([]); setMinuteForm(minute ? { title: minute.title, heldOn: minute.heldOn ? gregorianToJalali(minute.heldOn) : "", topics: minute.topics || "", decisions: minute.decisions || "", followUpActions: minute.followUpActions || "", responsiblePerson: minute.responsiblePerson || "", content: minute.content || "", imageUrls: minute.imageUrls, isPublished: minute.isPublished } : minuteEmpty); setMinuteOpen(true); };

  return <AdminLayout><div className="mb-6 flex items-center justify-between"><div><h1 className="text-xl font-bold">گروه‌های علمی</h1><p className="mt-1 text-sm text-muted-foreground">{canManage ? "مدیریت گروه‌ها، اعضا و صورت‌جلسات" : "گروه‌های علمی مرتبط با شما و ثبت صورت‌جلسه"}</p></div>{canManage && <Button onClick={() => { setGroupId(null); setGroupForm(groupEmpty); setGroupOpen(true); }} className="gap-2"><Plus className="h-4 w-4" />گروه جدید</Button>}</div>
    {groups === null ? <div className="p-10 text-center">در حال دریافت...</div> : groups.length === 0 ? <div className="rounded-xl border border-dashed bg-white p-12 text-center text-muted-foreground">{canManage ? "گروهی ثبت نشده است." : "گروه علمی مرتبطی به شما تخصیص داده نشده است."}</div> : <div className="space-y-5">{groups.map((group) => <section key={group.id} className="rounded-xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="font-bold">{group.name}</h2><span className="rounded-full bg-muted px-2 py-1 text-[10px]">{group.isPublished ? "منتشرشده" : "پیش‌نویس"}</span></div><p className="mt-2 text-xs text-muted-foreground">مسئول: {group.leader ? `${group.leader.firstName} ${group.leader.lastName}` : "تعیین نشده (اختیاری)"} · {group._count.members} عضو</p>{group.members.some((member) => member.staff) && <p className="mt-1 text-xs text-muted-foreground">دبیران گروه: {group.members.flatMap((member) => member.staff ? [`${member.staff.firstName} ${member.staff.lastName}`] : []).join("، ")}</p>}{group.description && <p className="mt-2 text-xs leading-6 text-muted-foreground">{group.description}</p>}</div><div className="flex gap-1"><Button variant="outline" size="sm" onClick={() => openMinute(group.id)} className="gap-1"><FilePlus2 className="h-4 w-4" />صورت‌جلسه</Button>{canManage && <><Button variant="ghost" size="icon" onClick={() => openGroupEdit(group)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => void remove(`/api/scientific-groups/${group.id}`)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></>}</div></div><div className="mt-4 space-y-2">{group.minutes.length ? group.minutes.map((minute) => <div key={minute.id} className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><p className="text-sm font-medium">{minute.title}</p><p className="mt-1 text-xs text-muted-foreground">{minute.isPublished ? "منتشرشده" : "پیش‌نویس"}{minute.imageUrls.length ? ` · ${minute.imageUrls.length} تصویر` : ""}</p></div>{canManage && <div><Button variant="ghost" size="icon" onClick={() => openMinute(group.id, minute)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => void remove(`/api/scientific-group-minutes/${minute.id}`)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button></div>}</div>) : <p className="rounded-lg bg-muted/30 p-4 text-center text-xs text-muted-foreground">صورت‌جلسه‌ای ثبت نشده است.</p>}</div></section>)}</div>}
    {canManage && <Dialog open={groupOpen} onOpenChange={setGroupOpen}><DialogContent dir="rtl" className="max-w-2xl"><DialogHeader><DialogTitle>{groupId ? "ویرایش گروه" : "گروه علمی جدید"}</DialogTitle></DialogHeader><div className="grid gap-4 sm:grid-cols-2"><div><Label>نام/موضوع گروه</Label><Input value={groupForm.name} onChange={(event) => setGroupForm({ ...groupForm, name: event.target.value })} className="mt-1" /></div><div><Label>مسئول گروه (اختیاری)</Label><select value={groupForm.leaderStaffId} onChange={(event) => setGroupForm({ ...groupForm, leaderStaffId: event.target.value })} className="mt-1 h-10 w-full rounded-md border px-3 text-sm"><option value="">بدون مسئول مشخص</option>{options.staff.map((person) => <option key={person.id} value={person.id}>{person.firstName} {person.lastName}{person.subject ? ` — ${person.subject}` : ""}</option>)}</select></div><div className="sm:col-span-2"><Label>توضیح</Label><textarea value={groupForm.description} onChange={(event) => setGroupForm({ ...groupForm, description: event.target.value })} className={areaClass} /></div><MemberPicker label="اعضای دانش‌آموز" people={options.students} selected={groupForm.studentIds} onToggle={(id) => toggleMember("studentIds", id)} variant="student" /><MemberPicker label="اعضای کادر آموزشی" people={options.staff} selected={groupForm.staffIds} onToggle={(id) => toggleMember("staffIds", id)} variant="staff" /><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={groupForm.isPublished} onChange={(event) => setGroupForm({ ...groupForm, isPublished: event.target.checked })} />انتشار گروه</label></div><DialogFooter><Button variant="outline" onClick={() => setGroupOpen(false)}>انصراف</Button><Button onClick={() => void saveGroup()}>ذخیره</Button></DialogFooter></DialogContent></Dialog>}
    <Dialog open={minuteOpen} onOpenChange={setMinuteOpen}><DialogContent dir="rtl" className="max-h-[90vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>{minuteId ? "ویرایش صورت‌جلسه" : "صورت‌جلسه جدید"}</DialogTitle></DialogHeader><div className="grid gap-4 sm:grid-cols-2"><div><Label>عنوان</Label><Input value={minuteForm.title} onChange={(event) => setMinuteForm({ ...minuteForm, title: event.target.value })} className="mt-1" /></div><div><Label>تاریخ جلسه</Label><JalaliDatePicker value={minuteForm.heldOn} onChange={(value) => setMinuteForm({ ...minuteForm, heldOn: value })} placeholder="تاریخ جلسه" className="mt-1 h-10 w-full rounded-md border px-3 text-sm" /></div><MinuteArea label="موضوعات جلسه" value={minuteForm.topics} onChange={(topics) => setMinuteForm({ ...minuteForm, topics })} /><MinuteArea label="تصمیمات" value={minuteForm.decisions} onChange={(decisions) => setMinuteForm({ ...minuteForm, decisions })} /><MinuteArea label="اقدامات پیگیری" value={minuteForm.followUpActions} onChange={(followUpActions) => setMinuteForm({ ...minuteForm, followUpActions })} /><div><Label>مسئول پیگیری</Label><Input value={minuteForm.responsiblePerson} onChange={(event) => setMinuteForm({ ...minuteForm, responsiblePerson: event.target.value })} className="mt-1" /></div><div className="sm:col-span-2"><MinuteArea label="متن کامل صورت‌جلسه" value={minuteForm.content} onChange={(content) => setMinuteForm({ ...minuteForm, content })} large /><p className="mt-1 text-xs text-muted-foreground">متن یا دست‌کم یک تصویر لازم است.</p></div><div className="sm:col-span-2"><Label>تصاویر صورت‌جلسه</Label><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setImageFiles(Array.from(event.target.files || []).slice(0, 8))} className="mt-1 block w-full text-xs" /><div className="mt-3 flex flex-wrap gap-2">{minuteForm.imageUrls.map((url) => <div key={url} className="relative"><img src={url} alt="تصویر صورت‌جلسه" className="h-20 w-20 rounded-md border object-cover" />{canManage && <button type="button" onClick={() => setMinuteForm((current) => ({ ...current, imageUrls: current.imageUrls.filter((item) => item !== url) }))} className="absolute -left-2 -top-2 rounded-full bg-white p-1 shadow" aria-label="حذف تصویر"><X className="h-3 w-3" /></button>}</div>)}{imageFiles.map((file) => <span key={`${file.name}-${file.lastModified}`} className="inline-flex h-20 max-w-32 items-center rounded-md border px-2 text-xs"><ImagePlus className="ml-1 h-4 w-4" />{file.name}</span>)}</div></div>{canManage && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={minuteForm.isPublished} onChange={(event) => setMinuteForm({ ...minuteForm, isPublished: event.target.checked })} />انتشار صورت‌جلسه</label>}</div><DialogFooter><Button variant="outline" onClick={() => setMinuteOpen(false)}>انصراف</Button><Button onClick={() => void saveMinute()}>ذخیره</Button></DialogFooter></DialogContent></Dialog>
  </AdminLayout>;
}

function MemberPicker({ label, people, selected, onToggle, variant }: { label: string; people: Person[]; selected: string[]; onToggle: (id: string) => void; variant: Extract<SchoolEntityAvatarVariant, "student" | "staff"> }) { return <div><Label>{label}</Label><div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-md border p-2">{people.length ? people.map((person) => <label key={person.id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"><input type="checkbox" checked={selected.includes(person.id)} onChange={() => onToggle(person.id)} /><SchoolEntityAvatar variant={variant} entityId={person.id} alt={`تصویر ${person.firstName} ${person.lastName}`} className="h-8 w-8" />{person.firstName} {person.lastName}</label>) : <p className="p-3 text-center text-xs text-muted-foreground">موردی یافت نشد.</p>}</div></div>; }
function MinuteArea({ label, value, onChange, large = false }: { label: string; value: string; onChange: (value: string) => void; large?: boolean }) { return <div><Label>{label}</Label><textarea value={value} onChange={(event) => onChange(event.target.value)} className={`${areaClass} ${large ? "min-h-44" : ""}`} /></div>; }
