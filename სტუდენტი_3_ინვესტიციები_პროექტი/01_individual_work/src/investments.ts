// სტუდენტი 3 — საინვესტიციო პორტფელის მოდული (Investments Module)
// ამ ფაილში მხოლოდ ბიზნეს-ლოგიკაა. ეკრანთან მუშაობა investments-ui.ts-შია.

// ---------- 1. ინტერფეისები ----------

interface IAsset {
  id: string;
  name: string;
  initialPrice: number;
  currentPrice: number;
  quantity: number;
}

// extends: კრიპტოაქტივს ემატება ბლოკჩეინის ქსელი და საფულის გასაღები
interface ICryptoAsset extends IAsset {
  network: string;
  privateKey: string; // საიდუმლო: პორტფელში არ უნდა გამოჩნდეს
}

// ---------- 2. მონაცემთა დაცვა: Omit ----------

type PublicCryptoAsset = Omit<ICryptoAsset, "privateKey">;

// ის, რასაც კლიენტი პორტფელში ხედავს
interface AssetInfo extends IAsset {
  typeName: string;
  value: number;
  yieldPercent: number;
  profit: number;
  note: string;
}

// ---------- 3. აბსტრაქტული კლასი ----------

abstract class BaseAsset {
  public readonly id: string;
  protected name: string;
  protected initialPrice: number;
  protected currentPrice: number;
  protected quantity: number;

  constructor(data: IAsset, protected typeName: string) {
    if (data.name.trim() === "") throw new Error("შეიყვანეთ აქტივის დასახელება.");
    if (!(data.initialPrice > 0) || !(data.currentPrice > 0)) throw new Error("ფასი 0-ზე მეტი უნდა იყოს.");
    if (!(data.quantity > 0)) throw new Error("რაოდენობა 0-ზე მეტი უნდა იყოს.");
    this.id = data.id;
    this.name = data.name.trim();
    this.initialPrice = data.initialPrice;
    this.currentPrice = data.currentPrice;
    this.quantity = data.quantity;
  }

  // მოგების მარჟა პროცენტებში; ყველა აქტივი თავისებურად ითვლის
  abstract calculateYield(): number;
  protected abstract getNote(): string;

  // საერთო დათვლა შვილობილი კლასებისთვის: რამდენი პროცენტით შეიცვალა ფასი
  protected getPriceChange(): number {
    return ((this.currentPrice - this.initialPrice) / this.initialPrice) * 100;
  }

  updatePrice(price: number): void {
    if (!(price > 0)) throw new Error("ახალი ფასი 0-ზე მეტი უნდა იყოს.");
    this.currentPrice = price;
  }

  getInfo(): AssetInfo {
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

  protected round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}

// ---------- 4. მემკვიდრეობითობა და პოლიმორფიზმი ----------

// აქცია: ფასის ცვლილება + მიღებული დივიდენდი
class StockAsset extends BaseAsset {
  constructor(data: IAsset, private dividend: number) {
    super(data, "აქცია");
    if (!(dividend >= 0)) throw new Error("დივიდენდი უარყოფითი ვერ იქნება.");
  }

  override calculateYield(): number {
    return this.getPriceChange() + (this.dividend / this.initialPrice) * 100;
  }

  protected override getNote(): string {
    return `დივიდენდი ერთ აქციაზე: ${this.dividend} ₾`;
  }
}

// ობლიგაცია: ფასის ცვლილება + წლიური კუპონი გასული წლების მიხედვით
class BondAsset extends BaseAsset {
  constructor(data: IAsset, private couponPercent: number, private years: number) {
    super(data, "ობლიგაცია");
    if (!(couponPercent >= 0) || !(years >= 0)) throw new Error("კუპონი და წლები უარყოფითი ვერ იქნება.");
  }

  override calculateYield(): number {
    return this.getPriceChange() + this.couponPercent * this.years;
  }

  protected override getNote(): string {
    return `კუპონი: წლიური ${this.couponPercent}%, გასული წლები: ${this.years}`;
  }
}

// კრიპტოაქტივი: ფასის ცვლილებას აკლდება ქსელის საკომისიო
class CryptoAsset extends BaseAsset {
  private readonly networkFee = 1.5;
  private network: string;
  private privateKey: string;

  constructor(data: ICryptoAsset) {
    super(data, "კრიპტო");
    if (data.network.trim() === "") throw new Error("მიუთითეთ ბლოკჩეინის ქსელი.");
    if (data.privateKey.length < 8) throw new Error("საფულის გასაღები მინიმუმ 8 სიმბოლო უნდა იყოს.");
    this.network = data.network.trim();
    this.privateKey = data.privateKey;
  }

  override calculateYield(): number {
    return this.getPriceChange() - this.networkFee;
  }

  protected override getNote(): string {
    return `ქსელი: ${this.network}, საკომისიო: ${this.networkFee}%`;
  }

  // privateKey გარეთ არ გადის: Omit-ის გამო მისი დაბრუნება კომპილაციის შეცდომა იქნება
  override getInfo(): AssetInfo & PublicCryptoAsset {
    return { ...super.getInfo(), network: this.network };
  }
}

// ---------- 5. ინკაფსულაცია: Manager ----------

class PortfolioManager {
  private assets: BaseAsset[] = [];
  private lastNumber = 0;

  getNextId(): string {
    return `A-${this.lastNumber + 1}`;
  }

  add(asset: BaseAsset): void {
    this.assets.push(asset);
    this.lastNumber++;
  }

  getAll(): AssetInfo[] {
    return this.assets.map(asset => asset.getInfo());
  }

  getInfo(id: string): AssetInfo {
    return this.find(id).getInfo();
  }

  updatePrice(id: string, price: number): void {
    this.find(id).updatePrice(price);
  }

  // შლის აქტივს პორტფელიდან და აბრუნებს მიღებულ თანხას
  sell(id: string): number {
    const value = this.find(id).getInfo().value;
    this.assets = this.assets.filter(asset => asset.id !== id);
    return value;
  }

  getTotalValue(): number {
    return this.getAll().reduce((sum, asset) => sum + asset.value, 0);
  }

  getTotalProfit(): number {
    return this.getAll().reduce((sum, asset) => sum + asset.profit, 0);
  }

  private find(id: string): BaseAsset {
    const asset = this.assets.find(item => item.id === id);
    if (!asset) throw new Error("აქტივი ვერ მოიძებნა.");
    return asset;
  }
}
