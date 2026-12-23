"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { expenseCategoryLabel } from "@/modules/expenses/domain/categories";
import { createDateFormatter, type CalendarDate } from "@/shared/lib/date";
import {
  createMoneyFormatter,
  formatAmountForInput,
  parseMoneyInput,
} from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/date-field";
import {
  describedBy,
  FormField,
  LABEL_CLASS_NAME,
} from "@/shared/ui/form-field";
import { MoneyInput } from "@/shared/ui/money-input";
import { useToast } from "@/shared/ui/toast";
import {
  logRepayment,
  undoRepayment,
  undoWriteOffLoan,
  writeOff,
} from "../application/loan-actions";
import { owedMinor, type Loan } from "../domain/loan";
import {
  createRepaymentInputSchema,
  WRITE_OFF_CATEGORIES,
  type NewRepayment,
  type RepaymentFormField,
  type RepaymentFormValues,
  type WriteOffCategory,
} from "../domain/loan-form";

interface RepaymentFormProps {
  loan: Loan;
  currency: string;
  locale: string;
  today: CalendarDate;
  onDone: () => void;
}

/**
 * Logs money paid back towards a loan, in full or in part, and shows what will be left.
 * When it won't come back, "Write off what's left" records the rest as an expense.
 */
export function RepaymentForm(props: RepaymentFormProps) {
  const [step, setStep] = useState<"repay" | "writeOff">("repay");
  return step === "repay" ? (
    <RepayStep {...props} onWriteOff={() => setStep("writeOff")} />
  ) : (
    <WriteOffStep {...props} onBack={() => setStep("repay")} />
  );
}

function RepayStep({
  loan,
  currency,
  locale,
  today,
  onDone,
  onWriteOff,
}: RepaymentFormProps & { onWriteOff: () => void }) {
  const context = useMemo(() => ({ currency, locale }), [currency, locale]);
  const money = useMemo(
    () => createMoneyFormatter(currency, locale),
    [currency, locale],
  );
  const dates = useMemo(() => createDateFormatter(locale), [locale]);
  const owed = owedMinor(loan, today);
  // Half rounds down, so it never asks for more than is owed.
  const half = Math.floor(owed / 2);

  const schema = useMemo(() => createRepaymentInputSchema(context), [context]);
  const form = useForm<RepaymentFormValues, unknown, NewRepayment>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "", paidOn: today },
    reValidateMode: "onChange",
  });
  const { errors } = form.formState;
  const amount = useWatch({ control: form.control, name: "amount" });
  const typed = parseMoneyInput(amount, context);
  const leftAfter = typed.ok ? owed - typed.amountMinor : owed;

  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const showToast = useToast();

  const formId = useId();
  const fieldId = (field: RepaymentFormField) => `${formId}-${field}`;
  const errorId = (field: RepaymentFormField) => `${formId}-${field}-error`;

  function fill(amountMinor: number) {
    form.setValue("amount", formatAmountForInput(amountMinor, context), {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
  }

  const handleSubmit = form.handleSubmit((repayment) => {
    const values = form.getValues();
    setFormError(null);
    startTransition(async () => {
      const result = await logRepayment(loan.id, values);
      if (!result.ok) {
        setFormError(result.formError ?? null);
        for (const [field, message] of Object.entries(
          result.fieldErrors ?? {},
        )) {
          form.setError(field as RepaymentFormField, { message });
        }
        return;
      }
      onDone();
      showToast({
        message: `${money.format(repayment.amountMinor)} from ${loan.person} logged`,
        action: {
          label: "Undo",
          onAction: async () => {
            const undone = await undoRepayment(result.repaymentId);
            if (!undone.ok) {
              showToast({ message: undone.formError });
            }
          },
        },
      });
    });
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <p className="text-muted -mt-2 text-sm">
        {money.format(owed)} of {money.format(loan.amountMinor)} still owed
      </p>

      <FormField
        label="Amount paid back"
        htmlFor={fieldId("amount")}
        errorId={errorId("amount")}
        error={errors.amount?.message}
      >
        <Controller
          control={form.control}
          name="amount"
          render={({ field }) => (
            <MoneyInput
              id={fieldId("amount")}
              currency={currency}
              locale={locale}
              placeholder={formatAmountForInput(0, context)}
              data-autofocus
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={describedBy(errors.amount && errorId("amount"))}
              {...field}
            />
          )}
        />
      </FormField>
      <div className="-mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => fill(owed)}
          className="border-border bg-surface text-ink-soft hover:bg-surface-muted relative min-h-9 rounded-full border px-3 text-[13px] font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-1"
        >
          All of it · {money.format(owed)}
        </button>
        {half > 0 && half < owed ? (
          <button
            type="button"
            onClick={() => fill(half)}
            className="border-border bg-surface text-ink-soft hover:bg-surface-muted relative min-h-9 rounded-full border px-3 text-[13px] font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-1"
          >
            Half · {money.format(half)}
          </button>
        ) : null}
      </div>

      <FormField
        label="Paid back on"
        labelId={`${fieldId("paidOn")}-label`}
        errorId={errorId("paidOn")}
        error={errors.paidOn?.message}
      >
        <Controller
          control={form.control}
          name="paidOn"
          render={({ field }) => (
            <DateField
              id={fieldId("paidOn")}
              labelId={`${fieldId("paidOn")}-label`}
              value={field.value}
              onChange={field.onChange}
              ref={field.ref}
              today={today}
              locale={locale}
              invalid={Boolean(errors.paidOn)}
              describedBy={describedBy(errors.paidOn && errorId("paidOn"))}
            />
          )}
        />
      </FormField>

      <section
        aria-label="So far"
        className="bg-canvas flex flex-col gap-2 rounded-xl px-4 py-3 text-sm"
      >
        <h3 className="text-muted text-xs font-semibold">So far</h3>
        <p className="flex justify-between gap-3">
          <span className="text-ink-soft">
            Lent · {dates.formatShort(loan.lentOn)}
          </span>
          <span className="tabular-nums">{money.format(loan.amountMinor)}</span>
        </p>
        {loan.repayments.map((repayment) => (
          <p key={repayment.id} className="flex justify-between gap-3">
            <span className="text-ink-soft">
              Paid back · {dates.formatShort(repayment.paidOn)}
            </span>
            <span className="text-accent tabular-nums">
              − {money.format(repayment.amountMinor)}
            </span>
          </p>
        ))}
        <p className="border-border flex justify-between gap-3 border-t pt-2 font-semibold">
          <span>{typed.ok ? "After this" : "Still owed"}</span>
          <span
            className={`tabular-nums ${leftAfter < 0 ? "text-attention" : "text-tone-sky"}`}
          >
            {leftAfter <= 0
              ? leftAfter === 0
                ? "Repaid in full"
                : "More than is owed"
              : `${money.format(leftAfter)} still owed`}
          </span>
        </p>
      </section>

      {formError ? (
        <p
          role="alert"
          className="bg-attention-soft text-attention rounded-xl px-4 py-3 text-sm font-medium"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending
            ? "Saving…"
            : typed.ok
              ? `Log ${money.format(typed.amountMinor)}`
              : "Log repayment"}
        </Button>
        <Button variant="ghost" onClick={onWriteOff} disabled={isPending}>
          Write off what&apos;s left…
        </Button>
      </div>
    </form>
  );
}

function WriteOffStep({
  loan,
  currency,
  locale,
  today,
  onDone,
  onBack,
}: RepaymentFormProps & { onBack: () => void }) {
  const money = useMemo(
    () => createMoneyFormatter(currency, locale),
    [currency, locale],
  );
  const owed = owedMinor(loan, today);
  const [category, setCategory] = useState<WriteOffCategory>("family");
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const showToast = useToast();
  const legendId = useId();

  function confirm() {
    setFormError(null);
    startTransition(async () => {
      const result = await writeOff(loan.id, { category });
      if (!result.ok) {
        setFormError(result.formError);
        return;
      }
      onDone();
      showToast({
        message: `${money.format(result.amountMinor)} lent to ${loan.person} written off`,
        action: {
          label: "Undo",
          onAction: async () => {
            const undone = await undoWriteOffLoan(loan.id);
            if (!undone.ok) {
              showToast({ message: undone.formError });
            }
          },
        },
      });
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-ink-soft text-[15px]">
        Count the {money.format(owed)} that {loan.person} still owes as spent.
        It&apos;s added to today&apos;s expenses, and the loan is settled.
      </p>

      <fieldset aria-labelledby={legendId} className="flex flex-col gap-2">
        <legend id={legendId} className={`${LABEL_CLASS_NAME} mb-2`}>
          Record it as
        </legend>
        <div className="bg-surface-muted grid grid-cols-2 gap-1 rounded-xl p-1">
          {WRITE_OFF_CATEGORIES.map((option) => (
            <label
              key={option}
              className="text-ink-soft has-checked:bg-surface has-checked:text-ink has-focus-visible:outline-accent flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-medium transition-colors has-checked:shadow-sm has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="write-off-category"
                value={option}
                checked={category === option}
                onChange={() => setCategory(option)}
                className="sr-only"
              />
              {expenseCategoryLabel(option)}
            </label>
          ))}
        </div>
      </fieldset>

      {formError ? (
        <p
          role="alert"
          className="bg-attention-soft text-attention rounded-xl px-4 py-3 text-sm font-medium"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onBack} disabled={isPending}>
          Back
        </Button>
        <Button onClick={confirm} disabled={isPending} aria-busy={isPending}>
          {isPending ? "Saving…" : `Write off ${money.format(owed)}`}
        </Button>
      </div>
    </div>
  );
}
