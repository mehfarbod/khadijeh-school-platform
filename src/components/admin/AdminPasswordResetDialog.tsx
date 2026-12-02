"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type AdminPasswordResetDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  endpoint: string | null;
  accountLabel: string;
};

export default function AdminPasswordResetDialog({
  open,
  onOpenChange,
  endpoint,
  accountLabel,
}: AdminPasswordResetDialogProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setPassword("");
      setConfirmPassword("");
    }
  }, [open]);

  const submit = async () => {
    if (!endpoint) return;
    if (password.length < 8 || password.replace(/\s/g, "").length < 8) {
      toast.error("رمز موقت باید حداقل ۸ نویسه غیرخالی داشته باشد.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("رمز موقت و تکرار آن یکسان نیستند.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(data?.error || "بازنشانی رمز عبور انجام نشد.");
      }
      toast.success("رمز موقت ثبت شد و نشست‌های قبلی کاربر باطل شدند.");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "بازنشانی رمز عبور انجام نشد.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent dir="rtl" className="max-w-md">
        <DialogHeader>
          <DialogTitle>تعیین رمز موقت</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <p className="text-sm leading-7 text-muted-foreground">
            برای {accountLabel} رمز موقت تعیین می‌شود. تمام نشست‌های قبلی باطل خواهند شد و کاربر پس از ورود باید رمز را تغییر دهد.
          </p>
          <div>
            <label className="text-sm font-medium">رمز موقت</label>
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5"
              dir="ltr"
              disabled={saving}
            />
          </div>
          <div>
            <label className="text-sm font-medium">تکرار رمز موقت</label>
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="mt-1.5"
              dir="ltr"
              disabled={saving}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>انصراف</Button>
          <Button onClick={() => void submit()} disabled={saving || !endpoint}>
            {saving ? "در حال ثبت..." : "ثبت رمز موقت"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
