"use strict";
// სტუდენტი 3 — საინვესტიციო მოდულის ეკრანი
class InvestmentsView {
    constructor(manager) {
        this.manager = manager;
        this.selectedId = "";
        this.element("asset-type").addEventListener("change", () => this.toggleFields());
        this.element("asset-form").addEventListener("submit", event => {
            event.preventDefault();
            this.run(() => this.addAsset());
        });
        this.element("price-form").addEventListener("submit", event => {
            event.preventDefault();
            this.run(() => {
                this.manager.updatePrice(this.selectedId, Number(this.element("price-new").value));
                return "ფასი განახლდა.";
            });
        });
        this.element("asset-sell").addEventListener("click", () => {
            this.run(() => `აქტივი გაიყიდა: ${this.money(this.manager.sell(this.selectedId))}`);
        });
        this.element("asset-print").addEventListener("click", () => window.print());
        this.render();
    }
    // საწყისი მონაცემები, რომ აპი ცარიელი არ გაიხსნას
    static fillDemo(manager) {
        manager.add(new StockAsset({ id: manager.getNextId(), name: "მთის ენერგია", initialPrice: 40, currentPrice: 52, quantity: 100 }, 2));
        manager.add(new BondAsset({ id: manager.getNextId(), name: "სახელმწიფო ობლიგაცია", initialPrice: 1000, currentPrice: 1010, quantity: 8 }, 8, 2));
        manager.add(new CryptoAsset({
            id: manager.getNextId(), name: "სასწავლო ტოკენი", initialPrice: 300, currentPrice: 270, quantity: 12,
            network: "Ethereum", privateKey: "demo-key-0001"
        }));
    }
    render() {
        const assets = this.manager.getAll();
        if (!assets.some(asset => asset.id === this.selectedId)) {
            this.selectedId = assets.length > 0 ? assets[0].id : "";
        }
        this.element("asset-total").textContent = this.money(this.manager.getTotalValue());
        this.element("asset-profit").textContent = this.money(this.manager.getTotalProfit());
        this.renderTable(assets);
        this.renderCard();
    }
    addAsset() {
        const form = new FormData(this.element("asset-form"));
        const initialPrice = Number(form.get("initialPrice"));
        const data = {
            id: this.manager.getNextId(),
            name: String(form.get("name")),
            initialPrice: initialPrice,
            currentPrice: initialPrice, // ყიდვის მომენტში ორივე ფასი ერთნაირია
            quantity: Number(form.get("quantity"))
        };
        // ცვლადის ტიპი მშობელია, ობიექტი კი — კონკრეტული შვილობილი კლასი
        let asset;
        const type = form.get("type");
        if (type === "stock") {
            asset = new StockAsset(data, Number(form.get("dividend")));
        }
        else if (type === "bond") {
            asset = new BondAsset(data, Number(form.get("coupon")), Number(form.get("years")));
        }
        else {
            asset = new CryptoAsset({
                ...data,
                network: String(form.get("network")),
                privateKey: String(form.get("privateKey"))
            });
        }
        this.manager.add(asset);
        this.selectedId = asset.id;
        this.element("asset-form").reset();
        this.toggleFields();
        return "აქტივი დაემატა.";
    }
    renderTable(assets) {
        const total = this.manager.getTotalValue();
        const body = this.element("asset-rows");
        body.textContent = "";
        assets.forEach(asset => {
            const row = document.createElement("tr");
            row.classList.toggle("selected", asset.id === this.selectedId);
            [asset.id, asset.name, asset.typeName].forEach(text => this.addCell(row, text));
            this.addCell(row, this.money(asset.value), "number");
            // წილი პორტფელში: ზოლის სიგანე პროცენტის ტოლია
            const share = (asset.value / total) * 100;
            const shareCell = this.addCell(row, "", "share");
            const bar = document.createElement("span");
            bar.className = "bar";
            bar.style.setProperty("--share", `${share}%`);
            const label = document.createElement("span");
            label.textContent = this.percent(share);
            shareCell.append(bar, label);
            this.addCell(row, this.signedPercent(asset.yieldPercent), asset.yieldPercent < 0 ? "number loss" : "number gain");
            const button = document.createElement("button");
            button.type = "button";
            button.className = "link";
            button.textContent = "დეტალები";
            button.setAttribute("aria-label", `დეტალები ${asset.id}`);
            button.addEventListener("click", () => {
                this.selectedId = asset.id;
                this.showMessage("", false);
                this.render();
                this.element("asset-slip").scrollIntoView({ block: "nearest", behavior: "smooth" });
            });
            this.addCell(row, "").append(button);
            body.append(row);
        });
        this.element("asset-empty").hidden = assets.length > 0;
    }
    renderCard() {
        const slip = this.element("asset-slip");
        slip.hidden = this.selectedId === "";
        if (slip.hidden)
            return;
        const asset = this.manager.getInfo(this.selectedId);
        const list = this.element("asset-lines");
        list.textContent = "";
        this.addLine(list, "აქტივი", asset.name);
        this.addLine(list, "ტიპი", asset.typeName);
        this.addLine(list, "რაოდენობა", String(asset.quantity));
        this.addLine(list, "საწყისი ფასი", this.money(asset.initialPrice));
        this.addLine(list, "მიმდინარე ფასი", this.money(asset.currentPrice));
        this.addLine(list, "ღირებულება", this.money(asset.value));
        this.addLine(list, "მოგება", this.money(asset.profit));
        this.element("asset-yield").textContent = this.signedPercent(asset.yieldPercent);
        this.element("asset-note").textContent = asset.note;
        this.element("price-new").value = String(asset.currentPrice);
    }
    // ტიპის მიხედვით ვაჩვენებთ მხოლოდ საჭირო ველებს
    toggleFields() {
        const selected = this.element("asset-type").value;
        ["stock", "bond", "crypto"].forEach(type => {
            const fields = this.element(`asset-${type}`);
            fields.hidden = type !== selected;
            fields.disabled = type !== selected;
        });
    }
    // ასრულებს მოქმედებას და აჩვენებს შედეგს ან შეცდომას
    run(action) {
        try {
            this.showMessage(action(), false);
        }
        catch (error) {
            this.showMessage(error instanceof Error ? error.message : String(error), true);
        }
        this.render();
    }
    showMessage(text, isError) {
        const message = this.element("asset-message");
        message.textContent = text;
        message.classList.toggle("error", isError);
    }
    addCell(row, text, className = "") {
        const cell = row.insertCell();
        cell.textContent = text;
        cell.className = className;
        return cell;
    }
    addLine(list, name, value) {
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = name;
        description.textContent = value;
        list.append(term, description);
    }
    percent(value) {
        return value.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "%";
    }
    signedPercent(value) {
        return (value > 0 ? "+" : "") + this.percent(value);
    }
    // "fr-FR" იძლევა ჩვენთან მიღებულ ჩანაწერს: 1 548,28 ("ka-GE" ყველა ბრაუზერში არ მუშაობს)
    money(value) {
        return value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "\u00a0₾";
    }
    element(id) {
        const found = document.getElementById(id);
        if (!found)
            throw new Error(`HTML-ში ვერ მოიძებნა ელემენტი: ${id}`);
        return found;
    }
}
