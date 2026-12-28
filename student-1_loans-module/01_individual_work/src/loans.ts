// სტუდენტი 1 — სესხებისა და იპოთეკის მოდული (Loans Module)
// ამ ფაილში მხოლოდ ბიზნეს-ლოგიკაა. ეკრანთან მუშაობა loans-ui.ts-შია.

// ---------- 1. ინტერფეისები ----------

interface ILoan {
  id: string;
  clientName: string;
  amount: number;
  months: number;
  creditRating: number; // საიდუმლო: საჯარო ამონაწერში არ უნდა მოხვდეს
}

// extends: იურიდიული პირის სესხს ემატება კომპანიის კოდი და გარანტია
interface ICommercialLoan extends ILoan {
  companyCode: string;
  guarantee: string;
}

// ---------- 2. მონაცემთა დაცვა: Omit ----------

type PublicLoan = Omit<ILoan, "creditRating">;

// საჯარო ამონაწერი (Public Statement)
interface LoanStatement extends PublicLoan {
  typeName: string;
  annualRate: number;
  monthlyPayment: number;
  monthsLeft: number;
  leftToPay: number;
  note: string;
}

// ---------- 3. აბსტრაქტული კლასი ----------

abstract class BaseLoan {
  public readonly id: string;
  protected clientName: string;
  protected amount: number;
  protected months: number;
  protected paidMonths = 0;
  private creditRating: number;

  constructor(data: ILoan, protected typeName: string, protected annualRate: number) {
    if (data.clientName.trim() === "") throw new Error("შეიყვანეთ კლიენტის სახელი და გვარი.");
    if (!(data.amount > 0)) throw new Error("სესხის თანხა 0-ზე მეტი უნდა იყოს.");
    if (!Number.isInteger(data.months) || data.months < 1) {
      throw new Error("ვადა მიუთითეთ თვეებით, მთელი რიცხვით (მინიმუმ 1).");
    }
    if (!(data.creditRating >= 0 && data.creditRating <= 1000)) {
      throw new Error("საკრედიტო რეიტინგი 0-დან 1000-მდე უნდა იყოს.");
    }
    this.id = data.id;
    this.clientName = data.clientName.trim();
    this.amount = data.amount;
    this.months = data.months;
    this.creditRating = data.creditRating;
  }

  // ყველა შვილობილი კლასი თავისებურად ითვლის
  abstract calculateMonthlyPayment(): number;

  // საერთო ფორმულა შვილობილი კლასებისთვის: თანაბარი თვიური გადასახადი (ანუიტეტი)
  protected calculateAnnuity(): number {
    const monthlyRate = this.annualRate / 100 / 12;
    const payment = (this.amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -this.months));
    return Math.round(payment * 100) / 100;
  }

  protected getNote(): string {
    return "";
  }

  // რეიტინგს კლასი შიგნით იყენებს, მაგრამ გარეთ არასდროს აბრუნებს
  isApproved(): boolean {
    return this.creditRating >= 500;
  }

  registerPayment(): void {
    if (this.paidMonths >= this.months) throw new Error("ეს სესხი უკვე სრულად არის დაფარული.");
    this.paidMonths++;
  }

  // creditRating აქ რეალურად არ შედის, ამიტომ ის არც ობიექტში ხვდება
  getStatement(): LoanStatement {
    const monthlyPayment = this.calculateMonthlyPayment();
    const monthsLeft = this.months - this.paidMonths;
    return {
      id: this.id,
      clientName: this.clientName,
      amount: this.amount,
      months: this.months,
      typeName: this.typeName,
      annualRate: this.annualRate,
      monthlyPayment: monthlyPayment,
      monthsLeft: monthsLeft,
      leftToPay: Math.round(monthlyPayment * monthsLeft * 100) / 100,
      note: this.getNote()
    };
  }
}