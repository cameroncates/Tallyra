import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter } from "@/shared/lib/money";
import { ToastProvider } from "@/shared/ui/toast";
import { lendingMonth } from "../domain/lending-month";
import { CompactLentList, type CompactLentPart } from "../ui/compact-lent-list";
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
const LOANS = [
  buildLoan({
    person: "Mother",
    amountMinor: 13000,
    lentOn: "2026-12-03",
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

function renderList(part: CompactLentPart = "all") {
  return render(
    <ToastProvider>
      <LoanEditorProvider
        currency="PKR"
        locale="en-US"
        defaultDate={TODAY}
        today={TODAY}
        people={[]}
      >
        <CompactLentList
          lending={lendingMonth(LOANS, "2026-12", TODAY)}
          money={createMoneyFormatter("PKR", "en-US")}
          dates={createDateFormatter("en-US")}
          locale="en-US"
          part={part}
        />
      </LoanEditorProvider>
    </ToastProvider>,
  );
}

const rowOf = (person: string) =>
  screen.getByText(person, { selector: "span" }).closest("li");

describe("CompactLentList", () => {
  it("lists each loan on one line with what's still owed", () => {
    renderList();

    expect(screen.getByText(/Lent/, { selector: "h3 span" })).toHaveTextContent(
      "Lent · 2",
    );
    expect(rowOf("Mother")).toHaveTextContent(/5,000 of PKR\s?13,000 back/);
    expect(rowOf("Mother")).toHaveTextContent(/PKR\s?8,000/);
  });

  it("marks earlier loans and flags one past its date", () => {
    renderList();

    expect(rowOf("Bilal")).toHaveTextContent("From Nov");
    expect(rowOf("Bilal")).toHaveTextContent("Past Dec 15");
  });

  it("ends with loans settled this month, without a repayment button", () => {
    renderList();

    const names = screen
      .getAllByRole("listitem")
      .map((item) => item.querySelector("span.truncate")?.textContent);
    expect(names).toEqual(["Mother", "Bilal", "Ali"]);
    expect(rowOf("Ali")).toHaveTextContent("Repaid · Dec 10");
    expect(
      screen.queryByRole("button", { name: "Log a repayment from Ali" }),
    ).not.toBeInTheDocument();
  });

  it("splits into loans still owed and loans settled, for the board's two columns", () => {
    const { unmount } = renderList("owed");
    expect(screen.getByRole("list", { name: "Lent" })).toBeInTheDocument();
    expect(rowOf("Mother")).toBeInTheDocument();
    expect(rowOf("Bilal")).toBeInTheDocument();
    expect(screen.queryByText("Ali")).not.toBeInTheDocument();
    unmount();

    renderList("settled");
    expect(
      screen.getByRole("list", { name: "Lent, settled" }),
    ).toHaveTextContent("Ali");
    expect(screen.queryByText("Mother")).not.toBeInTheDocument();
    expect(screen.queryByText(/owed to you/)).not.toBeInTheDocument();
  });
});
