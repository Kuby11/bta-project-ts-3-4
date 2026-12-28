"use strict";
// სტუდენტი 2 — მიმდინარე ანგარიშებისა და ტრანზაქციების მოდული (Accounts Module)
// ამ ფაილში მხოლოდ ბიზნეს-ლოგიკაა. ეკრანთან მუშაობა accounts-ui.ts-შია.
// ---------- 3. აბსტრაქტული კლასი ----------
class BaseAccount {
    constructor(data, typeName) {
        this.typeName = typeName;
        if (data.ownerName.trim() === "")
            throw new Error("შეიყვანეთ მფლობელის სახელი და გვარი.");
        if (!/^\d{11}$/.test(data.personalId))
            throw new Error("პირადი ნომერი 11 ციფრისგან უნდა შედგებოდეს.");
        if (!(data.balance >= 0))
            throw new Error("საწყისი ბალანსი უარყოფითი ვერ იქნება.");
        this.iban = data.iban;
        this.ownerName = data.ownerName.trim();
        this.balance = data.balance;
        this.personalId = data.personalId;
    }
    deposit(amount) {
        this.checkAmount(amount);
        this.balance = this.round(this.balance + amount);
    }
    // personalId აქ რეალურად არ შედის
    getInfo() {
        return {
            iban: this.iban,
            ownerName: this.ownerName,
            balance: this.balance,
            typeName: this.typeName,
            rule: this.getRule()
        };
    }
    // საერთო დამხმარე მეთოდები შვილობილი კლასებისთვის
    takeFromBalance(amount, fee) {
        const total = this.round(amount + fee);
        if (total > this.balance) {
            throw new Error(`ანგარიშზე საკმარისი თანხა არ არის. საჭიროა ${total} ₾ (საკომისიოს ჩათვლით).`);
        }
        this.balance = this.round(this.balance - total);
    }
    checkAmount(amount) {
        if (!(amount > 0))
            throw new Error("თანხა 0-ზე მეტი უნდა იყოს.");
    }
    round(value) {
        return Math.round(value * 100) / 100;
    }
}
// ---------- 4. მემკვიდრეობითობა და პოლიმორფიზმი ----------
// შემნახველი: საკომისიო არ აქვს, მაგრამ ერთ ჯერზე მოქმედებს ლიმიტი
class SavingsAccount extends BaseAccount {
    constructor(data) {
        super(data, "შემნახველი");
        this.limit = 500;
    }
    withdrawMoney(amount) {
        this.checkAmount(amount);
        if (amount > this.limit) {
            throw new Error(`შემნახველი ანგარიშიდან ერთ ჯერზე მაქსიმუმ ${this.limit} ₾-ის გატანაა შესაძლებელი.`);
        }
        this.takeFromBalance(amount, 0);
        return 0;
    }
    getRule() {
        return `ერთ ჯერზე მაქსიმუმ ${this.limit} ₾, საკომისიოს გარეშე`;
    }
}
// მიმდინარე: ლიმიტი არ აქვს, მაგრამ მოქმედებს 1% საკომისიო
class CheckingAccount extends BaseAccount {
    constructor(data, typeName = "მიმდინარე") {
        super(data, typeName);
        this.feePercent = 1;
    }
    withdrawMoney(amount) {
        this.checkAmount(amount);
        const fee = this.round((amount * this.feePercent) / 100);
        this.takeFromBalance(amount, fee);
        return fee;
    }
    getRule() {
        return `საკომისიო ${this.feePercent}%`;
    }
}
// კორპორატიული: მიმდინარის საკომისიოს ემატება 2% ლიმიტს ზემოთ თანხაზე
class CorporateAccount extends CheckingAccount {
    constructor(data) {
        super(data, "კორპორატიული");
        this.taxPercent = 2;
        if (!(data.taxLimit > 0))
            throw new Error("საგადასახადო ლიმიტი 0-ზე მეტი უნდა იყოს.");
        this.taxLimit = data.taxLimit;
    }
    withdrawMoney(amount) {
        this.checkAmount(amount);
        const overLimit = Math.max(0, amount - this.taxLimit);
        const fee = this.round((amount * this.feePercent + overLimit * this.taxPercent) / 100);
        this.takeFromBalance(amount, fee);
        return fee;
    }
    getRule() {
        return `საკომისიო ${this.feePercent}%, ${this.taxLimit} ₾-ს ზემოთ დამატებით ${this.taxPercent}%`;
    }
}
// ---------- 5. ინკაფსულაცია: Manager ----------
class AccountManager {
    constructor() {
        this.accounts = [];
        this.receipts = [];
        this.lastNumber = 0;
    }
    // სასწავლო IBAN (GE + 20 სიმბოლო), რეალურ ბანკს არ ეკუთვნის
    getNextIban() {
        return "GE00SB" + String(this.lastNumber + 1).padStart(16, "0");
    }
    add(account) {
        this.accounts.push(account);
        this.lastNumber++;
    }
    getAll() {
        return this.accounts.map(account => account.getInfo());
    }
    getInfo(iban) {
        return this.find(iban).getInfo();
    }
    // ბოლო ოპერაცია პირველია; ვაბრუნებთ ასლებს და არა შიდა მასივს
    getReceipts() {
        return this.receipts.map(receipt => ({ ...receipt })).reverse();
    }
    deposit(iban, amount, operation = "თანხის შეტანა") {
        const account = this.find(iban);
        account.deposit(amount);
        return this.saveReceipt(account, operation, amount, 0);
    }
    withdraw(iban, amount, operation = "თანხის გატანა") {
        const account = this.find(iban);
        const fee = account.withdrawMoney(amount); // პოლიმორფიზმი: წესს თავად ობიექტი ირჩევს
        return this.saveReceipt(account, operation, amount, fee);
    }
    transfer(fromIban, toIban, amount) {
        if (fromIban === toIban)
            throw new Error("აირჩიეთ განსხვავებული მიმღები ანგარიში.");
        const receiver = this.find(toIban);
        const receipt = this.withdraw(fromIban, amount, `გადარიცხვა: ${toIban}`);
        receiver.deposit(amount);
        return receipt;
    }
    remove(iban) {
        if (this.find(iban).getInfo().balance > 0) {
            throw new Error("ანგარიშის დახურვამდე ბალანსი 0 უნდა იყოს.");
        }
        this.accounts = this.accounts.filter(account => account.iban !== iban);
    }
    getTotalBalance() {
        return this.getAll().reduce((sum, account) => sum + account.balance, 0);
    }
    saveReceipt(account, operation, amount, fee) {
        const info = account.getInfo();
        const receipt = {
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
    find(iban) {
        const account = this.accounts.find(item => item.iban === iban);
        if (!account)
            throw new Error("ანგარიში ვერ მოიძებნა.");
        return account;
    }
}
