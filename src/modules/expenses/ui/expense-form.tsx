"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Repeat, Trash2 } from "lucide-react";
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
  LABEL_CLASS_NAME,
} from "@/shared/ui/form-field";
import { MoneyInput } from "@/shared/ui/money-input";
import {
  addExpense,
  editExpense,
  removeExpense,
  type ExpenseActionResult,
} from "../application/expense-actions";
import {
  EXPENSE_CATEGORY_IDS,
  expenseCategoryLabel,
} from "../domain/categories";
import type { Expense } from "../domain/expense";
import {
  createExpenseInputSchema,
  expenseDateLabel,
  EXPENSE_NAME_MAX_LENGTH,
  EXPENSE_NOTE_MAX_LENGTH,
  type ExpenseFormField,
  type ExpenseFormValues,
  type ExpenseInput,
} from "../domain/expense-form";
import { CategoryIcon } from "./category-icon";

interface ExpenseFormProps {
  /** The expense being edited, or null to record a new one. */
  expense: Expense | null;
  currency: string;
  locale: string;
  /** Date a new expense starts with. */
  defaultDate: CalendarDate;
  today: CalendarDate;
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
    };
  }

  return {
    name: expense.name,
    amount: formatAmountForInput(expense.amountMinor, context),
    category: expense.category,
    date: expense.date,
    isPaid: expense.paidOn !== null,
    note: expense.note ?? "",
  };
}

export function ExpenseForm({
  expense,
  currency,
  locale,
  defaultDate,
  today,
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
  // Watched on its own so toggling "Paid" only re-renders what depends on it.
  const isPaid = useWatch({ control: form.control, name: "isPaid" });

  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const formId = useId();
  const fieldId = (field: ExpenseFormField) => `${formId}-${field}`;
  const errorId = (field: ExpenseFormField) => `${formId}-${field}-error`;
  const paidHintId = `${formId}-isPaid-hint`;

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

  function handleDelete() {
    if (!expense) {
      return;
    }
    setFormError(null);
    startTransition(async () => {
      applyResult(await removeExpense(expense.id));
    });
  }

  const isRecurringInstance = expense?.recurringExpenseId != null;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {isRecurringInstance ? (
        <p className="bg-surface-muted text-ink-soft flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px]">
          <Repeat className="size-4 shrink-0" aria-hidden="true" />
          Part of a recurring bill. Changes here apply to this month only.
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
          placeholder="e.g. Groceries"
          maxLength={EXPENSE_NAME_MAX_LENGTH}
          data-autofocus={expense ? undefined : true}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy(errors.name && errorId("name"))}
          className={INPUT_CLASS_NAME}
          {...form.register("name")}
        />
      </FormField>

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

      <fieldset
        aria-invalid={errors.category ? true : undefined}
        aria-describedby={describedBy(errors.category && errorId("category"))}
        className="flex flex-col gap-2"
      >
        <legend className={`${LABEL_CLASS_NAME} mb-2`}>Category</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {EXPENSE_CATEGORY_IDS.map((category) => (
            <label
              key={category}
              className="border-border text-ink-soft hover:bg-surface-muted has-checked:border-accent has-checked:bg-accent-soft has-checked:text-ink has-focus-visible:outline-accent flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-center text-xs leading-tight font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <input
                type="radio"
                value={category}
                className="sr-only"
                {...form.register("category")}
              />
              <CategoryIcon category={category} size="small" />
              {expenseCategoryLabel(category)}
            </label>
          ))}
        </div>
        {errors.category ? (
          <p
            id={errorId("category")}
            role="alert"
            className="text-attention text-sm"
          >
            {errors.category.message}
          </p>
        ) : null}
      </fieldset>

      <label
        htmlFor={fieldId("isPaid")}
        className="border-border flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3"
      >
        <span className="flex flex-col">
          <span className={LABEL_CLASS_NAME}>Paid</span>
          <span id={paidHintId} className="text-muted text-[13px]">
            Turn off for a bill you still have to pay.
          </span>
        </span>
        <input
          id={fieldId("isPaid")}
          type="checkbox"
          role="switch"
          aria-describedby={paidHintId}
          className="peer sr-only"
          {...form.register("isPaid")}
        />
        <span
          aria-hidden="true"
          className="bg-surface-muted peer-checked:bg-accent peer-focus-visible:outline-accent after:bg-surface relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:shadow after:transition-transform peer-checked:after:translate-x-5 motion-reduce:after:transition-none"
        />
      </label>

      <FormField
        label={expenseDateLabel({ isPaid, isRecurring: isRecurringInstance })}
        htmlFor={fieldId("date")}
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
        {expense && !isRecurringInstance ? (
          isConfirmingDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-ink text-sm font-medium">Delete it?</span>
              <Button
                variant="ghost"
                onClick={() => setIsConfirmingDelete(false)}
                disabled={isPending}
              >
                Keep
              </Button>
              <Button
                variant="secondary"
                onClick={handleDelete}
                disabled={isPending}
                className="text-attention"
              >
                Delete
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              onClick={() => setIsConfirmingDelete(true)}
              disabled={isPending}
              className="text-attention hover:text-attention -ml-2 px-3"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </Button>
          )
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
