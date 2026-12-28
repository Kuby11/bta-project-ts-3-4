// სტუდენტი 2 — მიმდინარე ანგარიშებისა და ტრანზაქციების მოდული (Accounts Module)
// ამ ფაილში მხოლოდ ბიზნეს-ლოგიკაა. ეკრანთან მუშაობა accounts-ui.ts-შია.

// ---------- 1. ინტერფეისები ----------

interface IBankAccount {
  iban: string;
  ownerName: string;
  balance: number;
  personalId: string; // საიდუმლო: საჯარო ჩეკზე არ უნდა დაიბეჭდოს
}

// extends: კომპანიის ანგარიშს ემატება საგადასახადო ლიმიტი
interface ICorporateAccount extends IBankAccount {
  taxLimit: number;
}

// ---------- 2. მონაცემთა დაცვა: Omit ----------

type PublicAccount = Omit<IBankAccount, "personalId">;

interface AccountInfo extends PublicAccount {
  typeName: string;
  rule: string;
}

// საჯარო ჩეკი (Receipt)
interface AccountReceipt extends PublicAccount {
  number: number;
  date: string;
  operation: string;
  amount: number;
  fee: number;
}

// ---------- 3. აბსტრაქტული კლასი ----------

abstract class BaseAccount {
  public readonly iban: string;
  protected ownerName: string;
  protected balance: number;
  private personalId: string;

  constructor(data: IBankAccount, protected typeName: string) {
    if (data.ownerName.trim() === "") throw new Error("შეიყვანეთ მფლობელის სახელი და გვარი.");
    if (!/^\d{11}$/.test(data.personalId)) throw new Error("პირადი ნომერი 11 ციფრისგან უნდა შედგებოდეს.");
    if (!(data.balance >= 0)) throw new Error("საწყისი ბალანსი უარყოფითი ვერ იქნება.");
    this.iban = data.iban;
    this.ownerName = data.ownerName.trim();
    this.balance = data.balance;
    this.personalId = data.personalId;
  }

  // აბრუნებს საკომისიოს. ყველა ანგარიშს თანხის გატანის თავისი წესი აქვს
  abstract withdrawMoney(amount: number): number;
  abstract getRule(): string;

  deposit(amount: number): void {
    this.checkAmount(amount);
    this.balance = this.round(this.balance + amount);
  }

  // personalId აქ რეალურად არ შედის
  getInfo(): AccountInfo {
    return {
      iban: this.iban,
      ownerName: this.ownerName,
      balance: this.balance,
      typeName: this.typeName,
      rule: this.getRule()
    };
  }

  // საერთო დამხმარე მეთოდები შვილობილი კლასებისთვის
  protected takeFromBalance(amount: number, fee: number): void {
    const total = this.round(amount + fee);
    if (total > this.balance) {
      throw new Error(`ანგარიშზე საკმარისი თანხა არ არის. საჭიროა ${total} ₾ (საკომისიოს ჩათვლით).`);
    }
    this.balance = this.round(this.balance - total);
  }

  protected checkAmount(amount: number): void {
    if (!(amount > 0)) throw new Error("თანხა 0-ზე მეტი უნდა იყოს.");
  }

  protected round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}

// ---------- 4. მემკვიდრეობითობა და პოლიმორფიზმი ----------

// შემნახველი: საკომისიო არ აქვს, მაგრამ ერთ ჯერზე მოქმედებს ლიმიტი
class SavingsAccount extends BaseAccount {
  private readonly limit = 500;

  constructor(data: IBankAccount) {
    super(data, "შემნახველი");
  }

  override withdrawMoney(amount: number): number {
    this.checkAmount(amount);
    if (amount > this.limit) {
      throw new Error(`შემნახველი ანგარიშიდან ერთ ჯერზე მაქსიმუმ ${this.limit} ₾-ის გატანაა შესაძლებელი.`);
    }
    this.takeFromBalance(amount, 0);
    return 0;
  }

  override getRule(): string {
    return `ერთ ჯერზე მაქსიმუმ ${this.limit} ₾, საკომისიოს გარეშე`;
  }
}

// მიმდინარე: ლიმიტი არ აქვს, მაგრამ მოქმედებს 1% საკომისიო
class CheckingAccount extends BaseAccount {
  protected readonly feePercent = 1;

  constructor(data: IBankAccount, typeName = "მიმდინარე") {
    super(data, typeName);
  }

  override withdrawMoney(amount: number): number {
    this.checkAmount(amount);
    const fee = this.round((amount * this.feePercent) / 100);
    this.takeFromBalance(amount, fee);
    return fee;
  }

  override getRule(): string {
    return `საკომისიო ${this.feePercent}%`;
  }
}

// კორპორატიული: მიმდინარის საკომისიოს ემატება 2% ლიმიტს ზემოთ თანხაზე
class CorporateAccount extends CheckingAccount {
  private taxLimit: number;
  private readonly taxPercent = 2;

  constructor(data: ICorporateAccount) {
    super(data, "კორპორატიული");
    if (!(data.taxLimit > 0)) throw new Error("საგადასახადო ლიმიტი 0-ზე მეტი უნდა იყოს.");
    this.taxLimit = data.taxLimit;
  }

  override withdrawMoney(amount: number): number {
    this.checkAmount(amount);
    const overLimit = Math.max(0, amount - this.taxLimit);
    const fee = this.round((amount * this.feePercent + overLimit * this.taxPercent) / 100);
    this.takeFromBalance(amount, fee);
    return fee;
  }

  override getRule(): string {
    return `საკომისიო ${this.feePercent}%, ${this.taxLimit} ₾-ს ზემოთ დამატებით ${this.taxPercent}%`;
  }
}

// ---------- 5. ინკაფსულაცია: Manager ----------

class AccountManager {
  private accounts: BaseAccount[] = [];
  private receipts: AccountReceipt[] = [];
  private lastNumber = 0;

  // სასწავლო IBAN (GE + 20 სიმბოლო), რეალურ ბანკს არ ეკუთვნის
  getNextIban(): string {
    return "GE00SB" + String(this.lastNumber + 1).padStart(16, "0");
  }

  add(account: BaseAccount): void {
    this.accounts.push(account);
    this.lastNumber++;
  }

  getAll(): AccountInfo[] {
    return this.accounts.map(account => account.getInfo());
  }

  getInfo(iban: string): AccountInfo {
    return this.find(iban).getInfo();
  }

  // ბოლო ოპერაცია პირველია; ვაბრუნებთ ასლებს და არა შიდა მასივს
  getReceipts(): AccountReceipt[] {
    return this.receipts.map(receipt => ({ ...receipt })).reverse();
  }

  deposit(iban: string, amount: number, operation = "თანხის შეტანა"): AccountReceipt {
    const account = this.find(iban);
    account.deposit(amount);
    return this.saveReceipt(account, operation, amount, 0);
  }

  withdraw(iban: string, amount: number, operation = "თანხის გატანა"): AccountReceipt {
    const account = this.find(iban);
    const fee = account.withdrawMoney(amount); // პოლიმორფიზმი: წესს თავად ობიექტი ირჩევს
    return this.saveReceipt(account, operation, amount, fee);
  }

  transfer(fromIban: string, toIban: string, amount: number): AccountReceipt {
    if (fromIban === toIban) throw new Error("აირჩიეთ განსხვავებული მიმღები ანგარიში.");
    const receiver = this.find(toIban);
    const receipt = this.withdraw(fromIban, amount, `გადარიცხვა: ${toIban}`);
    receiver.deposit(amount);
    return receipt;
  }

  remove(iban: string): void {
    if (this.find(iban).getInfo().balance > 0) {
      throw new Error("ანგარიშის დახურვამდე ბალანსი 0 უნდა იყოს.");
    }
    this.accounts = this.accounts.filter(account => account.iban !== iban);
  }

  getTotalBalance(): number {
    return this.getAll().reduce((sum, account) => sum + account.balance, 0);
  }

  private saveReceipt(account: BaseAccount, operation: string, amount: number, fee: number): AccountReceipt {
    const info = account.getInfo();
    const receipt: AccountReceipt = {
      number: this.receipts.length + 1,
      date: new Date().toLocaleString("de-DE"), // ფორმატი: 28.12.2026, 16:20:00
      iban: info.iban,
      ownerName: info.ownerName,
      balance: info.balance,
      operation: operation,
      amount: amount,
      fee: fee
    };
    this.receipts.push(receipt);
    return { ...receipt };
  }

  private find(iban: string): BaseAccount {
    const account = this.accounts.find(item => item.iban === iban);
    if (!account) throw new Error("ანგარიში ვერ მოიძებნა.");
    return account;
  }
}
