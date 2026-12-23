"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Repeat, Trash2 } from "lucide-react";
import { useId, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  describeMonthlySchedule,
  RECURRING_SCOPES,
  type RecurringScope,
} from "@/modules/expenses/domain/recurring-expense";
import {
  DeleteBillMonths,
  type DeleteMonthsDetails,
} from "@/modules/expenses/ui/delete-bill-months";
import type { CalendarDate } from "@/shared/lib/date";
import { formatAmountForInput } from "@/shared/lib/money";
import { formatMonthLabel, monthKeyOf } from "@/shared/lib/month";
import { Button } from "@/shared/ui/button";
import { DateField } from "@/shared/ui/date-field";
import {
  describedBy,
  FormField,
  INPUT_CLASS_NAME,
  LABEL_CLASS_NAME,
} from "@/shared/ui/form-field";
import { MoneyInput } from "@/shared/ui/money-input";
import { Switch } from "@/shared/ui/switch";
import { useToast } from "@/shared/ui/toast";
import {
  addIncome,
  editIncome,
  removeIncome,
  undoRemoveIncome,
  type IncomeActionResult,
} from "../application/income-actions";
import type { Income } from "../domain/income";
import {
  createIncomeInputSchema,
  INCOME_NAME_MAX_LENGTH,
  INCOME_NOTE_MAX_LENGTH,
  type IncomeFormField,
  type IncomeFormValues,
  type IncomeInput,
} from "../domain/income-form";
import type { IncomeSuggestion } from "../domain/income-suggestions";

const EDIT_SCOPE_LABELS: Readonly<Record<RecurringScope, string>> = {
  thisMonth: "This month only",
  futureMonths: "This and future months",
};

const DELETE_DETAILS: DeleteMonthsDetails = {
  thisMonth: (month) => `Just ${month}. It keeps coming in after that.`,
  futureMonths: (month) =>
    `${month} and later months not received yet. Received months stay.`,
};

function deletedMessage(
  name: string,
  scope: RecurringScope,
  isRecurring: boolean,
  month: string,
): string {
  if (!isRecurring) {
    return `“${name}” deleted`;
  }
  return scope === "futureMonths"
    ? `“${name}” deleted from ${month} on`
    : `“${name}” deleted for ${month}`;
}

interface IncomeFormProps {
  /** The entry being edited, or null to record a new one. */
  income: Income | null;
  currency: string;
  locale: string;
  /** The date a new entry starts with. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  /** Sources used before, offered as one-tap names on a new entry. */
  suggestions: readonly IncomeSuggestion[];
  onDone: () => void;
}

function initialValues(
  income: Income | null,
  context: { currency: string; locale: string },
  defaultDate: CalendarDate,
): IncomeFormValues {
  return income
    ? {
        name: income.name,
        amount: formatAmountForInput(income.amountMinor, context),
        date: income.date,
        isReceived: income.receivedOn !== null,
        note: income.note ?? "",
        applyTo: "thisMonth",
      }
    : {
        name: "",
        amount: "",
        date: defaultDate,
        isReceived: true,
        note: "",
        repeatMonthly: false,
      };
}

/** Records or edits money coming in: a one-off, or a month of a recurring income. */
export function IncomeForm({
  income,
  currency,
  locale,
  defaultDate,
  today,
  suggestions,
  onDone,
}: IncomeFormProps) {
  const context = useMemo(() => ({ currency, locale }), [currency, locale]);
  const schema = useMemo(() => createIncomeInputSchema(context), [context]);
  const form = useForm<IncomeFormValues, unknown, IncomeInput>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(income, context, defaultDate),
    reValidateMode: "onChange",
  });
  const { errors } = form.formState;
  // Watched on their own so only the hints that depend on them re-render.
  const [date, isReceived, applyTo] = useWatch({
    control: form.control,
    name: ["date", "isReceived", "applyTo"],
  });

  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const showToast = useToast();

  const formId = useId();
  const fieldId = (field: IncomeFormField) => `${formId}-${field}`;
  const errorId = (field: IncomeFormField) => `${formId}-${field}-error`;

  const isRecurringMonth = income?.recurringIncomeId != null;
  const monthLabel = income
    ? formatMonthLabel(monthKeyOf(income.date), locale)
    : "";

  function applyResult(result: IncomeActionResult) {
    if (result.ok) {
      onDone();
      return;
    }
    setFormError(result.formError ?? null);
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      form.setError(field as IncomeFormField, { message });
    }
  }

  // The browser validates with the same schema first; the server checks the raw values again.
  const handleSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    setFormError(null);
    startTransition(async () => {
      applyResult(
        income ? await editIncome(income.id, values) : await addIncome(values),
      );
    });
  });

  /** Fills in a source used before, with its last amount; both stay editable. */
  function pickSuggestion(suggestion: IncomeSuggestion) {
    const options = {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    };
    form.setValue("name", suggestion.name, options);
    form.setValue(
      "amount",
      formatAmountForInput(suggestion.amountMinor, context),
      options,
    );
  }

  /** Deletes straight away (no "are you sure?"); the toast offers Undo. */
  function handleDelete(scope: RecurringScope) {
    if (!income) {
      return;
    }
    setFormError(null);
    startTransition(async () => {
      const result = await removeIncome(income.id, scope);
      if (!result.ok) {
        setFormError(result.formError);
        return;
      }
      onDone();
      showToast({
        message: deletedMessage(
          income.name,
          scope,
          isRecurringMonth,
          monthLabel,
        ),
        action: {
          label: "Undo",
          onAction: async () => {
            const undone = await undoRemoveIncome(result.deletionId);
            if (!undone.ok) {
              showToast({ message: undone.formError ?? "Couldn't undo that." });
            }
          },
        },
      });
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {isRecurringMonth ? (
        <p className="bg-surface-muted text-ink-soft flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px]">
          <Repeat className="size-4 shrink-0" aria-hidden="true" />
          Comes in every month.
        </p>
      ) : null}

      <FormField
        label="Name"
        htmlFor={fieldId("name")}
        errorId={errorId("name")}
        error={errors.name?.message}
      >
        <input
          id={fieldId("name")}
          type="text"
          autoComplete="off"
          placeholder="e.g. Salary"
          maxLength={INCOME_NAME_MAX_LENGTH}
          data-autofocus={income ? undefined : true}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy(errors.name && errorId("name"))}
          className={INPUT_CLASS_NAME}
          {...form.register("name")}
        />
      </FormField>
      {suggestions.length > 0 ? (
        <div className="-mt-3 flex flex-wrap items-center gap-2">
          <span className="text-muted text-[13px]">Used before:</span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.name}
              type="button"
              onClick={() => pickSuggestion(suggestion)}
              className="border-border bg-surface text-ink-soft hover:bg-surface-muted relative min-h-8 rounded-full border px-3 text-[13px] font-medium transition-colors before:absolute before:inset-x-0 before:-inset-y-1.5"
            >
              {suggestion.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
                aria-describedby={describedBy(
                  errors.amount && errorId("amount"),
                )}
                {...field}
              />
            )}
          />
        </FormField>

        <FormField
          label="Expected on"
          labelId={`${fieldId("date")}-label`}
          errorId={errorId("date")}
          error={errors.date?.message}
        >
          <Controller
            control={form.control}
            name="date"
            render={({ field }) => (
              <DateField
                id={fieldId("date")}
                labelId={`${fieldId("date")}-label`}
                value={field.value}
                onChange={field.onChange}
                ref={field.ref}
                today={today}
                locale={locale}
                invalid={Boolean(errors.date)}
                describedBy={describedBy(errors.date && errorId("date"))}
              />
            )}
          />
        </FormField>
      </div>

      <Switch
        id={fieldId("isReceived")}
        label="Received"
        hint={
          isReceived
            ? "Counted in this month's income."
            : "Shows as expected until you mark it received."
        }
        {...form.register("isReceived")}
      />

      {income ? null : (
        <Switch
          id={fieldId("repeatMonthly")}
          label="Repeat monthly"
          hint={
            date
              ? describeMonthlySchedule(date, locale)
              : "Comes in every month."
          }
          {...form.register("repeatMonthly")}
        />
      )}

      {isRecurringMonth ? (
        <fieldset className="flex flex-col gap-2">
          <legend className={`${LABEL_CLASS_NAME} mb-2`}>
            Apply changes to
          </legend>
          <div className="bg-surface-muted grid grid-cols-2 gap-1 rounded-xl p-1">
            {RECURRING_SCOPES.map((scope) => (
              <label
                key={scope}
                className="text-ink-soft has-checked:bg-surface has-checked:text-ink has-focus-visible:outline-accent flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-medium transition-colors has-checked:shadow-sm has-focus-visible:outline-2"
              >
                <input
                  type="radio"
                  value={scope}
                  className="sr-only"
                  {...form.register("applyTo")}
                />
                {EDIT_SCOPE_LABELS[scope]}
              </label>
            ))}
          </div>
          <p className="text-muted text-[13px]">
            {applyTo === "futureMonths"
              ? `Also updates the months after ${monthLabel} that haven't come in yet. Received months stay as they are.`
              : "Only this month changes."}
          </p>
        </fieldset>
      ) : null}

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
          maxLength={INCOME_NOTE_MAX_LENGTH}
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
        {income && isRecurringMonth ? (
          <DeleteBillMonths
            monthLabel={monthLabel}
            onDelete={handleDelete}
            disabled={isPending}
            details={DELETE_DETAILS}
          />
        ) : income ? (
          <Button
            variant="ghost"
            onClick={() => handleDelete("thisMonth")}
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
            {isPending ? "Saving…" : income ? "Save changes" : "Add income"}
          </Button>
        </div>
      </div>
    </form>
  );
}
