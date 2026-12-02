"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Repeat, Trash2 } from "lucide-react";
import { useId, useMemo, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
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
  addExpense,
  editExpense,
  removeExpense,
  undoRemoveExpense,
  type ExpenseActionResult,
} from "../application/expense-actions";
import type { Expense } from "../domain/expense";
import type { ExpenseSuggestion } from "../domain/expense-suggestions";
import {
  createExpenseInputSchema,
  EXPENSE_NAME_MAX_LENGTH,
  EXPENSE_NOTE_MAX_LENGTH,
  type ExpenseFormField,
  type ExpenseFormValues,
  type ExpenseInput,
} from "../domain/expense-form";
import {
  describeMonthlySchedule,
  RECURRING_SCOPES,
  type RecurringScope,
} from "../domain/recurring-expense";
import { CategoryField } from "./category-field";
import { DeleteBillMonths } from "./delete-bill-months";
import { ExpenseNameField } from "./expense-name-field";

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

const EDIT_SCOPE_LABELS: Readonly<Record<RecurringScope, string>> = {
  thisMonth: "This month only",
  futureMonths: "This and future months",
};

interface ExpenseFormProps {
  /** The expense being edited, or null to record a new one. */
  expense: Expense | null;
  currency: string;
  locale: string;
  /** Date a new expense starts with. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  /** Names used before; offered while naming a new expense. */
  suggestions: readonly ExpenseSuggestion[];
  onDone: () => void;
}

function initialValues(
  expense: Expense | null,
  context: { currency: string; locale: string },
  defaultDate: CalendarDate,
): Partial<ExpenseFormValues> {
  if (!expense) {
    // No category yet: picking one is required, and the schema says so if it's skipped.
    return {
      name: "",
      amount: "",
      date: defaultDate,
      isPaid: true,
      note: "",
      repeatMonthly: false,
    };
  }

  return {
    name: expense.name,
    amount: formatAmountForInput(expense.amountMinor, context),
    category: expense.category,
    date: expense.date,
    isPaid: expense.paidOn !== null,
    note: expense.note ?? "",
    applyTo: "thisMonth",
  };
}

export function ExpenseForm({
  expense,
  currency,
  locale,
  defaultDate,
  today,
  suggestions,
  onDone,
}: ExpenseFormProps) {
  const context = useMemo(() => ({ currency, locale }), [currency, locale]);
  const schema = useMemo(() => createExpenseInputSchema(context), [context]);
  const form = useForm<ExpenseFormValues, unknown, ExpenseInput>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(expense, context, defaultDate),
    reValidateMode: "onChange",
  });
  const { errors } = form.formState;
  // Watched on their own so only the hints that depend on them re-render.
  const [date, applyTo] = useWatch({
    control: form.control,
    name: ["date", "applyTo"],
  });

  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const showToast = useToast();

  const formId = useId();
  const fieldId = (field: ExpenseFormField) => `${formId}-${field}`;
  const errorId = (field: ExpenseFormField) => `${formId}-${field}-error`;

  function applyResult(result: ExpenseActionResult) {
    if (result.ok) {
      onDone();
      return;
    }
    setFormError(result.formError ?? null);
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      form.setError(field as ExpenseFormField, { message });
    }
  }

  // The browser validates with the same schema first; the server re-validates the raw values.
  const handleSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    setFormError(null);
    startTransition(async () => {
      applyResult(
        expense
          ? await editExpense(expense.id, values)
          : await addExpense(values),
      );
    });
  });

  /** Fills in what a name was last filed under and cost; everything stays editable. */
  function applySuggestion(suggestion: ExpenseSuggestion) {
    const options = {
      shouldDirty: true,
      // Clear errors right away once the form has been submitted before.
      shouldValidate: form.formState.isSubmitted,
    };
    form.setValue("name", suggestion.name, options);
    form.setValue("category", suggestion.category, options);
    form.setValue(
      "amount",
      formatAmountForInput(suggestion.amountMinor, context),
      options,
    );
  }

  const isRecurringInstance = expense?.recurringExpenseId != null;
  const expenseMonthLabel = expense
    ? formatMonthLabel(monthKeyOf(expense.date), locale)
    : "";

  /**
   * Deletes straight away (no "are you sure?"): it goes to Recently deleted, and the
   * toast offers Undo. A bill's month first asks which months, in a floating panel.
   */
  function handleDelete(scope: RecurringScope) {
    if (!expense) {
      return;
    }
    setFormError(null);
    startTransition(async () => {
      const result = await removeExpense(expense.id, scope);
      if (!result.ok) {
        setFormError(result.formError);
        return;
      }
      onDone();
      showToast({
        message: deletedMessage(
          expense.name,
          scope,
          isRecurringInstance,
          expenseMonthLabel,
        ),
        action: {
          label: "Undo",
          onAction: async () => {
            const undone = await undoRemoveExpense(result.deletionId);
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
      {isRecurringInstance ? (
        <p className="bg-surface-muted text-ink-soft flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px]">
          <Repeat className="size-4 shrink-0" aria-hidden="true" />
          Part of a monthly bill.
        </p>
      ) : null}

      <FormField
        label="Name"
        htmlFor={fieldId("name")}
        errorId={errorId("name")}
        error={errors.name?.message}
      >
        {expense ? (
          <input
            id={fieldId("name")}
            type="text"
            autoComplete="off"
            maxLength={EXPENSE_NAME_MAX_LENGTH}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy(errors.name && errorId("name"))}
            className={INPUT_CLASS_NAME}
            {...form.register("name")}
          />
        ) : (
          <ExpenseNameField
            id={fieldId("name")}
            autoComplete="off"
            placeholder="e.g. Groceries"
            maxLength={EXPENSE_NAME_MAX_LENGTH}
            data-autofocus
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy(errors.name && errorId("name"))}
            suggestions={suggestions}
            onPick={applySuggestion}
            currency={currency}
            locale={locale}
            {...form.register("name")}
          />
        )}
      </FormField>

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
          label="Due date"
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

      <Controller
        control={form.control}
        name="category"
        render={({ field }) => (
          <CategoryField
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            ref={field.ref}
            error={errors.category?.message}
            errorId={errorId("category")}
          />
        )}
      />

      <Switch
        id={fieldId("isPaid")}
        label="Paid"
        hint="Turn off for a bill you still have to pay."
        {...form.register("isPaid")}
      />

      {expense ? null : (
        <Switch
          id={fieldId("repeatMonthly")}
          label="Repeat monthly"
          hint={
            date
              ? describeMonthlySchedule(date, locale)
              : "Comes back every month."
          }
          {...form.register("repeatMonthly")}
        />
      )}

      {isRecurringInstance ? (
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
              ? `Also updates the bill and its unpaid months after ${expenseMonthLabel}. Paid months stay as they are.`
              : "Only this month changes; the bill stays as it is."}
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
          maxLength={EXPENSE_NOTE_MAX_LENGTH}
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
        {expense && isRecurringInstance ? (
          <DeleteBillMonths
            monthLabel={expenseMonthLabel}
            onDelete={handleDelete}
            disabled={isPending}
          />
        ) : expense ? (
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
            {isPending ? "Saving…" : expense ? "Save changes" : "Add expense"}
          </Button>
        </div>
      </div>
    </form>
  );
}
