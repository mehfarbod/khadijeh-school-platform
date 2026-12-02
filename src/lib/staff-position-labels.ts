const STAFF_POSITION_LABELS: Readonly<Record<string, string>> = {
  "معاون": "معاونت آموزشی",
  "مسئول آموزش": "معاونت آموزشی",
  "مسئول اجرایی": "معاونت اجرایی",
  "معاون پرورشی": "معاونت پرورشی",
};

export function formatStaffPosition(position: string) {
  return STAFF_POSITION_LABELS[position] ?? position;
}
