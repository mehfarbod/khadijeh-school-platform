import AdminLayout from "@/components/admin/AdminLayout";
import SubjectCatalogManager from "@/components/admin/SubjectCatalogManager";

export const metadata = { title: "دروس | پنل مدیریت" };

export default function AdminSubjectsPage() {
  return (
    <AdminLayout>
      <div dir="rtl" className="space-y-6">
        <div>
          <h1 className="text-xl font-bold">دروس</h1>
          <p className="mt-1 text-sm text-muted-foreground">مدیریت منبع واحد نام درس‌های مدرسه</p>
        </div>
        <SubjectCatalogManager />
      </div>
    </AdminLayout>
  );
}
