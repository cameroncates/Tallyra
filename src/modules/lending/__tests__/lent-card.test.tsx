import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter } from "@/shared/lib/money";
import { ToastProvider } from "@/shared/ui/toast";
import { lendingMonth } from "../domain/lending-month";
import { LentCard } from "../ui/lent-card";
import { LoanEditorProvider } from "../ui/loan-editor";
import { buildLoan, buildRepayment } from "./factories";

vi.mock("../application/loan-actions", () => ({
  addLoan: vi.fn(),
  editLoan: vi.fn(),
  removeLoan: vi.fn(),
  undoRemoveLoan: vi.fn(),
  logRepayment: vi.fn(),
  undoRepayment: vi.fn(),
  writeOff: vi.fn(),
  undoWriteOffLoan: vi.fn(),
}));

const TODAY = "2026-12-22";
// Pakistani rupees have no minor units, so amounts are whole rupees.
const LOANS = [
  buildLoan({
    person: "Mother",
    amountMinor: 13000,
    lentOn: "2026-12-03",
    backBy: "2027-02-28",
    repayments: [buildRepayment({ amountMinor: 5000, paidOn: "2026-12-15" })],
  }),
  buildLoan({
    person: "Bilal",
    amountMinor: 6000,
    lentOn: "2026-11-12",
    backBy: "2026-12-15",
  }),
  buildLoan({
    person: "Ali",
    amountMinor: 2000,
    lentOn: "2026-10-05",
    repayments: [buildRepayment({ amountMinor: 2000, paidOn: "2026-12-10" })],
  }),
];

function renderCard(month = "2026-12") {
  return render(
    <ToastProvider>
      <LoanEditorProvider
        currency="PKR"
        locale="en-US"
        defaultDate={TODAY}
        today={TODAY}
        people={[]}
      >
        <LentCard
          lending={lendingMonth(LOANS, month, TODAY)}
          money={createMoneyFormatter("PKR", "en-US")}
          dates={createDateFormatter("en-US")}
          locale="en-US"
        />
      </LoanEditorProvider>
    </ToastProvider>,
  );
}

function row(person: string) {
  const item = screen.getByText(person, { selector: "span" }).closest("li");
  if (!item) {
    throw new Error(`No row for ${person}`);
  }
  return item;
}

describe("LentCard", () => {
  it("totals what's owed and says it isn't spending", () => {
    renderCard();

    const card = screen.getByRole("region", { name: "Lent" });
    expect(card).toHaveTextContent(
      "Money you'll get back · not counted as spent",
    );
    expect(card).toHaveTextContent(/PKR\s?14,000 owed to you/);
  });

  it("groups this month's loans apart from those still owed from before", () => {
    renderCard();

    expect(screen.getByText("Lent this month")).toBeInTheDocument();
    expect(
      screen.getByText("Still owed from earlier months"),
    ).toBeInTheDocument();
    expect(row("Mother")).toHaveTextContent(/5,000 of PKR\s?13,000 · Dec 15/);
    // One copy for phones and one for wider screens; CSS shows only one.
    for (const bar of within(row("Mother")).getAllByRole("progressbar", {
      name: "Paid back by Mother",
    })) {
      expect(bar).toHaveAttribute("aria-valuenow", "38");
    }
    expect(row("Bilal")).toHaveTextContent("Nothing yet of");
  });

  it("flags a loan still owed past the date they gave", () => {
    renderCard();

    expect(row("Bilal")).toHaveTextContent("Past Dec 15, the date they gave");
    expect(row("Mother")).not.toHaveTextContent("Past");
  });

  it("lists earlier loans settled this month", () => {
    renderCard();

    expect(screen.getByText("Settled this month")).toBeInTheDocument();
    expect(row("Ali")).toHaveTextContent(
      /paid back PKR\s?2,000 on Dec 10 · lent in October/,
    );
    expect(within(row("Ali")).getByText("Repaid")).toBeInTheDocument();
  });

  it("offers a repayment only on loans still owed", () => {
    renderCard();

    expect(
      screen.getByRole("button", { name: "Log a repayment from Mother" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Log a repayment from Bilal" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Log a repayment from Ali" }),
    ).not.toBeInTheDocument();
  });

  it("keeps showing a loan in later months until it's settled", () => {
    renderCard("2027-01");

    expect(screen.queryByText("Lent this month")).not.toBeInTheDocument();
    expect(row("Mother")).toBeInTheDocument();
    expect(row("Bilal")).toBeInTheDocument();
  });
});
