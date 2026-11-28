import type { Prisma } from "@/generated/prisma/client";

import { iranianMobileSchema } from "@/lib/validation/student";

type StudentRecoveryContact = {
  mobile: string | null;
  fatherMobile: string | null;
};

export function getStudentRecoveryPhone(contact: StudentRecoveryContact) {
  for (const candidate of [contact.mobile, contact.fatherMobile]) {
    const parsed = iranianMobileSchema.safeParse(candidate ?? "");
    if (parsed.success) return parsed.data;
  }
  return null;
}

export function isCurrentStudentRecoveryPhone(
  otpPhone: string,
  contact: StudentRecoveryContact,
) {
  const parsedOtpPhone = iranianMobileSchema.safeParse(otpPhone);
  return (
    parsedOtpPhone.success
    && getStudentRecoveryPhone(contact) === parsedOtpPhone.data
  );
}

export async function invalidateOutstandingStudentRecoveryOtps(
  tx: Prisma.TransactionClient,
  studentId: string,
  now = new Date(),
) {
  return tx.studentOtp.updateMany({
    where: { studentId, consumedAt: null },
    data: { consumedAt: now },
  });
}
