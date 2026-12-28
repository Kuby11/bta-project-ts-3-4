// გუნდური ინტეგრაცია: სამივე სტუდენტის მოდული ერთ სისტემაში

class BankingSystem {
  constructor(
    private loans: LoanManager,
    private accounts: AccountManager,
    private portfolio: PortfolioManager
  ) {}

  // სტუდენტი 2-ის ანგარიშიდან იჭრება სტუდენტი 1-ის სესხის თვიური გადასახადი
  payLoan(loanId: string, iban: string): AccountReceipt {
    const loan = this.loans.getStatement(loanId);
    if (loan.monthsLeft === 0) throw new Error("ეს სესხი უკვე სრულად არის დაფარული.");

    // თუ თანხა არ არის ან ლიმიტი გადაცილებულია, withdraw შეცდომას ისვრის და სესხი არ იცვლება
    const receipt = this.accounts.withdraw(iban, loan.monthlyPayment, `სესხის გადახდა: ${loan.id}`);
    this.loans.registerPayment(loanId);
    return receipt;
  }

  // სტუდენტი 3-ის აქტივი იყიდება და თანხა სტუდენტი 2-ის ანგარიშზე ირიცხება
  sellAsset(assetId: string, iban: string): AccountReceipt {
    this.accounts.getInfo(iban); // ჯერ ვამოწმებთ, რომ ანგარიში არსებობს
    const asset = this.portfolio.getInfo(assetId);
    const money = this.portfolio.sell(assetId);
    return this.accounts.deposit(iban, money, `აქტივის გაყიდვა: ${asset.name}`);
  }
}

class SystemView {
  private readonly tabs = ["operations", "loans", "accounts", "investments"];

  constructor(
    private system: BankingSystem,
    private loans: LoanManager,
    private accounts: AccountManager,
    private portfolio: PortfolioManager,
    private moduleViews: { render(): void }[]
  ) {
    this.tabs.forEach(tab => {
      this.element(`tab-${tab}`).addEventListener("click", () => this.openTab(tab));
    });
    this.element<HTMLFormElement>("pay-form").addEventListener("submit", event => {
      event.preventDefault();
      this.run(() => this.system.payLoan(this.value("pay-loan"), this.value("pay-account")));
    });
    this.element<HTMLFormElement>("sell-form").addEventListener("submit", event => {
      event.preventDefault();
      this.run(() => this.system.sellAsset(this.value("sell-asset"), this.value("sell-account")));
    });
    this.element("system-print").addEventListener("click", () => window.print());
    this.openTab("operations");
  }

  private openTab(selected: string): void {
    this.tabs.forEach(tab => {
      this.element(tab).hidden = tab !== selected;
      this.element(`tab-${tab}`).setAttribute("aria-pressed", String(tab === selected));
    });
    this.render();
  }

  private render(): void {
    this.moduleViews.forEach(view => view.render());

    this.element("system-balance").textContent = this.money(this.accounts.getTotalBalance());
    this.element("system-debt").textContent = this.money(this.loans.getTotalLeftToPay());
    this.element("system-assets").textContent = this.money(this.portfolio.getTotalValue());

    const accounts = this.accounts.getAll().map(account => ({
      text: `${account.ownerName}, ${account.typeName}: ${this.money(account.balance)}`,
      value: account.iban
    }));
    this.fillSelect("pay-account", accounts);
    this.fillSelect("sell-account", accounts);
    this.fillSelect("pay-loan", this.loans.getAll()
      .filter(loan => loan.monthsLeft > 0)
      .map(loan => ({ text: `${loan.id}, ${loan.clientName}, ${loan.typeName}: ${this.money(loan.monthlyPayment)}`, value: loan.id })));
    this.fillSelect("sell-asset", this.portfolio.getAll()
      .map(asset => ({ text: `${asset.name}, ${asset.typeName}: ${this.money(asset.value)}`, value: asset.id })));
  }

  private run(action: () => AccountReceipt): void {
    const message = this.element("system-message");
    try {
      this.renderReceipt(action());
      message.textContent = "ოპერაცია შესრულდა.";
      message.classList.remove("error");
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : String(error);
      message.classList.add("error");
    }
    this.render();
  }

  private renderReceipt(receipt: AccountReceipt): void {
    this.element("system-slip").hidden = false;
    this.element("system-hint").hidden = true;
    this.element("system-amount").textContent = this.money(receipt.amount);
    const list = this.element("system-lines");
    list.textContent = "";
    [
      ["ჩეკის ნომერი", String(receipt.number)],
      ["თარიღი", receipt.date],
      ["ოპერაცია", receipt.operation],
      ["მფლობელი", receipt.ownerName],
      ["ანგარიში", receipt.iban],
      ["საკომისიო", this.money(receipt.fee)],
      ["ბალანსი ოპერაციის შემდეგ", this.money(receipt.balance)]
    ].forEach(([name, value]) => {
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = name;
      description.textContent = value;
      list.append(term, description);
    });
  }

  private fillSelect(id: string, options: { text: string; value: string }[]): void {
    const select = this.element<HTMLSelectElement>(id);
    const oldValue = select.value;
    select.textContent = "";
    options.forEach(option => select.add(new Option(option.text, option.value)));
    if (options.some(option => option.value === oldValue)) select.value = oldValue;
  }

  private value(id: string): string {
    return this.element<HTMLSelectElement>(id).value;
  }

  // "fr-FR" იძლევა ჩვენთან მიღებულ ჩანაწერს: 1 548,28 ("ka-GE" ყველა ბრაუზერში არ მუშაობს)
  private money(value: number): string {
    return value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\u00a0₾";
  }

  private element<T extends HTMLElement = HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) throw new Error(`HTML-ში ვერ მოიძებნა ელემენტი: ${id}`);
    return found as T;
  }
}

// ---------- პროგრამის გაშვება ----------

const loanManager = new LoanManager();
const accountManager = new AccountManager();
const portfolioManager = new PortfolioManager();

LoansView.fillDemo(loanManager);
AccountsView.fillDemo(accountManager);
InvestmentsView.fillDemo(portfolioManager);

new SystemView(
  new BankingSystem(loanManager, accountManager, portfolioManager),
  loanManager,
  accountManager,
  portfolioManager,
  [new LoansView(loanManager), new AccountsView(accountManager), new InvestmentsView(portfolioManager)]
);
