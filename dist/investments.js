"use strict";
// სტუდენტი 3 — საინვესტიციო პორტფელის მოდული (Investments Module)
// ამ ფაილში მხოლოდ ბიზნეს-ლოგიკაა. ეკრანთან მუშაობა investments-ui.ts-შია.
// ---------- 3. აბსტრაქტული კლასი ----------
class BaseAsset {
    constructor(data, typeName) {
        this.typeName = typeName;
        if (data.name.trim() === "")
            throw new Error("შეიყვანეთ აქტივის დასახელება.");
        if (!(data.initialPrice > 0) || !(data.currentPrice > 0))
            throw new Error("ფასი 0-ზე მეტი უნდა იყოს.");
        if (!(data.quantity > 0))
            throw new Error("რაოდენობა 0-ზე მეტი უნდა იყოს.");
        this.id = data.id;
        this.name = data.name.trim();
        this.initialPrice = data.initialPrice;
        this.currentPrice = data.currentPrice;
        this.quantity = data.quantity;
    }
    // საერთო დათვლა შვილობილი კლასებისთვის: რამდენი პროცენტით შეიცვალა ფასი
    getPriceChange() {
        return ((this.currentPrice - this.initialPrice) / this.initialPrice) * 100;
    }
    updatePrice(price) {
        if (!(price > 0))
            throw new Error("ახალი ფასი 0-ზე მეტი უნდა იყოს.");
        this.currentPrice = price;
    }
    getInfo() {
        const yieldPercent = this.calculateYield();
        return {
            id: this.id,
            name: this.name,
            initialPrice: this.initialPrice,
            currentPrice: this.currentPrice,
            quantity: this.quantity,
            typeName: this.typeName,
            value: this.round(this.currentPrice * this.quantity),
            yieldPercent: this.round(yieldPercent),
            profit: this.round((this.initialPrice * this.quantity * yieldPercent) / 100),
            note: this.getNote()
        };
    }
    round(value) {
        return Math.round(value * 100) / 100;
    }
}
// ---------- 4. მემკვიდრეობითობა და პოლიმორფიზმი ----------
// აქცია: ფასის ცვლილება + მიღებული დივიდენდი
class StockAsset extends BaseAsset {
    constructor(data, dividend) {
        super(data, "აქცია");
        this.dividend = dividend;
        if (!(dividend >= 0))
            throw new Error("დივიდენდი უარყოფითი ვერ იქნება.");
    }
    calculateYield() {
        return this.getPriceChange() + (this.dividend / this.initialPrice) * 100;
    }
    getNote() {
        return `დივიდენდი ერთ აქციაზე: ${this.dividend} ₾`;
    }
}
// ობლიგაცია: ფასის ცვლილება + წლიური კუპონი გასული წლების მიხედვით
class BondAsset extends BaseAsset {
    constructor(data, couponPercent, years) {
        super(data, "ობლიგაცია");
        this.couponPercent = couponPercent;
        this.years = years;
        if (!(couponPercent >= 0) || !(years >= 0))
            throw new Error("კუპონი და წლები უარყოფითი ვერ იქნება.");
    }
    calculateYield() {
        return this.getPriceChange() + this.couponPercent * this.years;
    }
    getNote() {
        return `კუპონი: წლიური ${this.couponPercent}%, გასული წლები: ${this.years}`;
    }
}
// კრიპტოაქტივი: ფასის ცვლილებას აკლდება ქსელის საკომისიო
class CryptoAsset extends BaseAsset {
    constructor(data) {
        super(data, "კრიპტო");
        this.networkFee = 1.5;
        if (data.network.trim() === "")
            throw new Error("მიუთითეთ ბლოკჩეინის ქსელი.");
        if (data.privateKey.length < 8)
            throw new Error("საფულის გასაღები მინიმუმ 8 სიმბოლო უნდა იყოს.");
        this.network = data.network.trim();
        this.privateKey = data.privateKey;
    }
    calculateYield() {
        return this.getPriceChange() - this.networkFee;
    }
    getNote() {
        return `ქსელი: ${this.network}, საკომისიო: ${this.networkFee}%`;
    }
    // privateKey გარეთ არ გადის: Omit-ის გამო მისი დაბრუნება კომპილაციის შეცდომა იქნება
    getInfo() {
        return { ...super.getInfo(), network: this.network };
    }
}
// ---------- 5. ინკაფსულაცია: Manager ----------
class PortfolioManager {
    constructor() {
        this.assets = [];
        this.lastNumber = 0;
    }
    getNextId() {
        return `A-${this.lastNumber + 1}`;
    }
    add(asset) {
        this.assets.push(asset);
        this.lastNumber++;
    }
    getAll() {
        return this.assets.map(asset => asset.getInfo());
    }
    getInfo(id) {
        return this.find(id).getInfo();
    }
    updatePrice(id, price) {
        this.find(id).updatePrice(price);
    }
    // შლის აქტივს პორტფელიდან და აბრუნებს მიღებულ თანხას
    sell(id) {
        const value = this.find(id).getInfo().value;
        this.assets = this.assets.filter(asset => asset.id !== id);
        return value;
    }
    getTotalValue() {
        return this.getAll().reduce((sum, asset) => sum + asset.value, 0);
    }
    getTotalProfit() {
        return this.getAll().reduce((sum, asset) => sum + asset.profit, 0);
    }
    find(id) {
        const asset = this.assets.find(item => item.id === id);
        if (!asset)
            throw new Error("აქტივი ვერ მოიძებნა.");
        return asset;
    }
}
