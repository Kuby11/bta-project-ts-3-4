"use strict";
// სტუდენტი 1 — სესხებისა და იპოთეკის მოდული (Loans Module)
// ამ ფაილში მხოლოდ ბიზნეს-ლოგიკაა. ეკრანთან მუშაობა loans-ui.ts-შია.
// ---------- 3. აბსტრაქტული კლასი ----------
class BaseLoan {
    constructor(data, typeName, annualRate) {
        this.typeName = typeName;
        this.annualRate = annualRate;
        this.paidMonths = 0;
        if (data.clientName.trim() === "")
            throw new Error("შეიყვანეთ კლიენტის სახელი და გვარი.");
        if (!(data.amount > 0))
            throw new Error("სესხის თანხა 0-ზე მეტი უნდა იყოს.");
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
    // საერთო ფორმულა შვილობილი კლასებისთვის: თანაბარი თვიური გადასახადი (ანუიტეტი)
    calculateAnnuity() {
        const monthlyRate = this.annualRate / 100 / 12;
        const payment = (this.amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -this.months));
        return Math.round(payment * 100) / 100;
    }
    getNote() {
        return "";
    }
    // რეიტინგს კლასი შიგნით იყენებს, მაგრამ გარეთ არასდროს აბრუნებს
    isApproved() {
        return this.creditRating >= 500;
    }
    registerPayment() {
        if (this.paidMonths >= this.months)
            throw new Error("ეს სესხი უკვე სრულად არის დაფარული.");
        this.paidMonths++;
    }
    // creditRating აქ რეალურად არ შედის, ამიტომ ის არც ობიექტში ხვდება
    getStatement() {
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
// ---------- 4. მემკვიდრეობითობა და პოლიმორფიზმი ----------
// იპოთეკა: წლიური 11%
class HomeLoan extends BaseLoan {
    constructor(data) {
        super(data, "იპოთეკა", 11);
    }
    calculateMonthlyPayment() {
        return this.calculateAnnuity();
    }
}
// ავტოსესხი: წლიური 15% + მანქანის დაზღვევა ყოველთვიურად
class CarLoan extends BaseLoan {
    constructor(data) {
        super(data, "ავტოსესხი", 15);
        this.insurance = 30;
    }
    calculateMonthlyPayment() {
        return Math.round((this.calculateAnnuity() + this.insurance) * 100) / 100;
    }
    getNote() {
        return `თვიურ გადასახადში შედის დაზღვევა: ${this.insurance} ₾`;
    }
}
// ბიზნეს-სესხი: წლიური 13%, მონაცემები ICommercialLoan-იდან
class CommercialLoan extends BaseLoan {
    constructor(data) {
        super(data, "ბიზნეს-სესხი", 13);
        if (!/^\d{9}$/.test(data.companyCode))
            throw new Error("კომპანიის კოდი 9 ციფრისგან უნდა შედგებოდეს.");
        if (data.guarantee.trim() === "")
            throw new Error("მიუთითეთ სესხის გარანტია.");
        this.companyCode = data.companyCode;
        this.guarantee = data.guarantee.trim();
    }
    calculateMonthlyPayment() {
        return this.calculateAnnuity();
    }
    getNote() {
        return `კომპანიის კოდი: ${this.companyCode}. გარანტია: ${this.guarantee}`;
    }
}
// ---------- 5. ინკაფსულაცია: Manager ----------
class LoanManager {
    constructor() {
        this.loans = [];
        this.lastNumber = 0;
    }
    getNextId() {
        return `L-${this.lastNumber + 1}`;
    }
    add(loan) {
        if (!loan.isApproved())
            throw new Error("სესხი არ დამტკიცდა: საკრედიტო რეიტინგი 500-ზე დაბალია.");
        this.loans.push(loan);
        this.lastNumber++;
    }
    getAll() {
        return this.loans.map(loan => loan.getStatement());
    }
    getStatement(id) {
        return this.find(id).getStatement();
    }
    registerPayment(id) {
        this.find(id).registerPayment();
    }
    remove(id) {
        this.loans = this.loans.filter(loan => loan.id !== id);
    }
    getTotalLeftToPay() {
        return this.getAll().reduce((sum, loan) => sum + loan.leftToPay, 0);
    }
    find(id) {
        const loan = this.loans.find(item => item.id === id);
        if (!loan)
            throw new Error("სესხი ვერ მოიძებნა.");
        return loan;
    }
}
