export const ACADEMIC_FIELD_VALUES = [
  "MATHEMATICS",
  "EXPERIMENTAL_SCIENCES",
  "HUMANITIES",
] as const;

export type AcademicFieldValue = (typeof ACADEMIC_FIELD_VALUES)[number];

export const ACADEMIC_FIELD_OPTIONS: ReadonlyArray<{
  value: AcademicFieldValue;
  label: string;
}> = [
  { value: "MATHEMATICS", label: "ریاضی" },
  { value: "EXPERIMENTAL_SCIENCES", label: "تجربی" },
  { value: "HUMANITIES", label: "انسانی" },
];

export function isAcademicField(value: string): value is AcademicFieldValue {
  return ACADEMIC_FIELD_VALUES.includes(value as AcademicFieldValue);
}

export function formatAcademicField(value: AcademicFieldValue | null | undefined) {
  return ACADEMIC_FIELD_OPTIONS.find((item) => item.value === value)?.label ?? "رشته تعیین نشده";
}
