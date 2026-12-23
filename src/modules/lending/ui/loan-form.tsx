"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { useId, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { CalendarDate } from "@/shared/lib/date";
import { formatAmountForInput } from "@/shared/lib/money";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/date-field";
import {
  describedBy,
  FormField,
  INPUT_CLASS_NAME,
} from "@/shared/ui/form-field";
import { MoneyInput } from "@/shared/ui/money-input";
import { useToast } from "@/shared/ui/toast";
import {
  addLoan,
  editLoan,
  removeLoan,
  undoRemoveLoan,
  type LoanActionResult,
} from "../application/loan-actions";
import type { Loan, NewLoan } from "../domain/loan";
import {
  createLoanInputSchema,
  LOAN_NOTE_MAX_LENGTH,
  LOAN_PERSON_MAX_LENGTH,
  type LoanFormField,
  type LoanFormValues,
} from "../domain/loan-form";

interface LoanFormProps {
  /** The loan being edited, or null to record a new one. */
  loan: Loan | null;
  currency: string;
  locale: string;
  /** The day a new loan starts on. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  /** People lent to before, offered as one-tap names on a new loan. */
  people: readonly string[];
  onDone: () => void;
}

function initialValues(
  loan: Loan | null,
  context: { currency: string; locale: string },
  defaultDate: CalendarDate,
): LoanFormValues {
  return loan
    ? {
        person: loan.person,
        amount: formatAmountForInput(loan.amountMinor, context),
        lentOn: loan.lentOn,
        backBy: loan.backBy ?? "",
        note: loan.note ?? "",
      }
    : { person: "", amount: "", lentOn: defaultDate, backBy: "", note: "" };
}

/** Records or edits money lent to someone; it's never counted as spending. */
export function LoanForm({
  loan,
  currency,
  locale,
  defaultDate,
  today,
  people,
  onDone,
}: LoanFormProps) {
  const context = useMemo(() => ({ currency, locale }), [currency, locale]);
  const schema = useMemo(() => createLoanInputSchema(context), [context]);
  const form = useForm<LoanFormValues, unknown, NewLoan>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(loan, context, defaultDate),
    reValidateMode: "onChange",
  });
  const { errors } = form.formState;
  const backBy = useWatch({ control: form.control, name: "backBy" });

  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const showToast = useToast();

  const formId = useId();
  const fieldId = (field: LoanFormField) => `${formId}-${field}`;
  const errorId = (field: LoanFormField) => `${formId}-${field}-error`;

  function applyResult(result: LoanActionResult) {
    if (result.ok) {
      onDone();
      return;
    }
    setFormError(result.formError ?? null);
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      form.setError(field as LoanFormField, { message });
    }
  }

  // The browser validates with the same schema first; the server checks the raw values again.
  const handleSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    setFormError(null);
    startTransition(async () => {
      applyResult(
        loan ? await editLoan(loan.id, values) : await addLoan(values),
      );
    });
  });

  /** Deletes straight away (no "are you sure?"); the toast offers Undo. */
  function handleDelete() {
    if (!loan) {
      return;
    }
    setFormError(null);
    startTransition(async () => {
      const result = await removeLoan(loan.id);
      if (!result.ok) {
        setFormError(result.formError);
        return;
      }
      onDone();
      showToast({
        message: `Loan to ${loan.person} deleted`,
        action: {
          label: "Undo",
          onAction: async () => {
            const undone = await undoRemoveLoan(loan.id);
            if (!undone.ok) {
              showToast({ message: undone.formError });
            }
          },
        },
      });
    });
  }

  function pickPerson(person: string) {
    form.setValue("person", person, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <FormField
        label="Lent to"
        htmlFor={fieldId("person")}
        errorId={errorId("person")}
        error={errors.person?.message}
      >
        <input
          id={fieldId("person")}
          type="text"
          autoComplete="off"
          placeholder="A friend, relative, colleague…"
          maxLength={LOAN_PERSON_MAX_LENGTH}
          data-autofocus={loan ? undefined : true}
          aria-invalid={errors.person ? true : undefined}
          aria-describedby={describedBy(errors.person && errorId("person"))}
          className={INPUT_CLASS_NAME}
          {...form.register("person")}
        />
      </FormField>
      {!loan && people.length > 0 ? (
        <div className="-mt-3 flex flex-wrap items-center gap-2">
          <span className="text-muted text-[13px]">Lent before:</span>
          {people.map((person) => (
            <button
              key={person}
              type="button"
              onClick={() => pickPerson(person)}
              className="border-border bg-surface text-ink-soft hover:bg-surface-muted relative min-h-8 rounded-full border px-3 text-[13px] font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-1.5"
            >
              {person}
            </button>
          ))}
        </div>
      ) : null}

      <FormField
        label="Amount"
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
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={describedBy(errors.amount && errorId("amount"))}
              {...field}
            />
          )}
        />
      </FormField>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          label="Lent on"
          labelId={`${fieldId("lentOn")}-label`}
          errorId={errorId("lentOn")}
          error={errors.lentOn?.message}
        >
          <Controller
            control={form.control}
            name="lentOn"
            render={({ field }) => (
              <DateField
                id={fieldId("lentOn")}
                labelId={`${fieldId("lentOn")}-label`}
                value={field.value}
                onChange={field.onChange}
                ref={field.ref}
                today={today}
                locale={locale}
                invalid={Boolean(errors.lentOn)}
                describedBy={describedBy(errors.lentOn && errorId("lentOn"))}
              />
            )}
          />
        </FormField>

        <FormField
          label="Back by (optional)"
          labelId={`${fieldId("backBy")}-label`}
          errorId={errorId("backBy")}
          error={errors.backBy?.message}
          hint={
            backBy ? (
              <button
                type="button"
                onClick={() =>
                  form.setValue("backBy", "", {
                    shouldDirty: true,
                    shouldValidate: form.formState.isSubmitted,
                  })
                }
                className="text-accent relative font-semibold before:absolute before:-inset-3"
              >
                Clear date
              </button>
            ) : (
              "When they said they'd pay it back."
            )
          }
          hintId={`${fieldId("backBy")}-hint`}
        >
          <Controller
            control={form.control}
            name="backBy"
            render={({ field }) => (
              <DateField
                id={fieldId("backBy")}
                labelId={`${fieldId("backBy")}-label`}
                value={field.value === "" ? undefined : field.value}
                onChange={field.onChange}
                ref={field.ref}
                today={today}
                locale={locale}
                invalid={Boolean(errors.backBy)}
                describedBy={describedBy(errors.backBy && errorId("backBy"))}
              />
            )}
          />
        </FormField>
      </div>

      <FormField
        label="Note"
        htmlFor={fieldId("note")}
        errorId={errorId("note")}
        error={errors.note?.message}
      >
        <textarea
          id={fieldId("note")}
          rows={2}
          placeholder="Optional"
          maxLength={LOAN_NOTE_MAX_LENGTH}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={describedBy(errors.note && errorId("note"))}
          className={`${INPUT_CLASS_NAME} resize-none py-2.5`}
          {...form.register("note")}
        />
      </FormField>

      {formError ? (
        <p
          role="alert"
          className="bg-attention-soft text-attention rounded-xl px-4 py-3 text-sm font-medium"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {loan ? (
          <Button
            variant="ghost"
            onClick={handleDelete}
            disabled={isPending}
            className="text-attention hover:text-attention -ml-2 px-3"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-1 justify-end gap-2">
          <Button variant="ghost" onClick={onDone} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending} aria-busy={isPending}>
            {isPending ? "Saving…" : loan ? "Save changes" : "Add loan"}
          </Button>
        </div>
      </div>
    </form>
  );
}
