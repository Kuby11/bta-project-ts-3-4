"use strict";
// სტუდენტი 2 — ანგარიშების მოდულის ეკრანი
class AccountsView {
    constructor(manager) {
        this.manager = manager;
        this.element("account-type").addEventListener("change", () => this.toggleFields());
        this.element("operation-type").addEventListener("change", () => this.toggleFields());
        this.element("account-form").addEventListener("submit", event => {
            event.preventDefault();
            this.run(() => this.addAccount());
        });
        this.element("operation-form").addEventListener("submit", event => {
            event.preventDefault();
            this.run(() => this.makeOperation());
        });
        this.element("receipt-print").addEventListener("click", () => window.print());
        this.render();
    }
    // საწყისი მონაცემები, რომ აპი ცარიელი არ გაიხსნას
    static fillDemo(manager) {
        const checking = new CheckingAccount({ iban: manager.getNextIban(), ownerName: "ნინო ბერიძე", balance: 12000, personalId: "00000000001" });
        manager.add(checking);
        manager.add(new SavingsAccount({ iban: manager.getNextIban(), ownerName: "ლუკა გელაშვილი", balance: 5000, personalId: "00000000002" }));
        manager.add(new CorporateAccount({ iban: manager.getNextIban(), ownerName: "შპს ვაზი", balance: 60000, personalId: "00000000003", taxLimit: 10000 }));
        manager.withdraw(checking.iban, 200);
    }
    render() {
        const accounts = this.manager.getAll();
        this.element("account-count").textContent = String(accounts.length);
        this.element("account-total").textContent = this.money(this.manager.getTotalBalance());
        this.renderTable(accounts);
        this.fillSelect("operation-from", accounts);
        this.fillSelect("operation-to", accounts);
        this.renderReceipts();
    }
    addAccount() {
        const form = new FormData(this.element("account-form"));
        const data = {
            iban: this.manager.getNextIban(),
            ownerName: String(form.get("ownerName")),
            balance: Number(form.get("balance")),
            personalId: String(form.get("personalId"))
        };
        // ცვლადის ტიპი მშობელია, ობიექტი კი — კონკრეტული შვილობილი კლასი
        let account;
        const type = form.get("type");
        if (type === "checking") {
            account = new CheckingAccount(data);
        }
        else if (type === "savings") {
            account = new SavingsAccount(data);
        }
        else {
            account = new CorporateAccount({ ...data, taxLimit: Number(form.get("taxLimit")) });
        }
        this.manager.add(account);
        this.element("account-form").reset();
        this.toggleFields();
        return "ანგარიში გაიხსნა.";
    }
    makeOperation() {
        const form = new FormData(this.element("operation-form"));
        const iban = String(form.get("from"));
        const amount = Number(form.get("amount"));
        if (form.get("type") === "deposit") {
            this.manager.deposit(iban, amount);
        }
        else if (form.get("type") === "withdraw") {
            this.manager.withdraw(iban, amount);
        }
        else {
            this.manager.transfer(iban, String(form.get("to")), amount);
        }
        this.element("operation-amount").value = "";
        return "ოპერაცია შესრულდა.";
    }
    renderTable(accounts) {
        const body = this.element("account-rows");
        body.textContent = "";
        accounts.forEach(account => {
            const row = document.createElement("tr");
            [account.iban, account.ownerName, account.typeName, account.rule].forEach(text => this.addCell(row, text));
            this.addCell(row, this.money(account.balance), "number");
            const button = document.createElement("button");
            button.type = "button";
            button.className = "link";
            button.textContent = "დახურვა";
            button.setAttribute("aria-label", `დახურვა ${account.iban}`);
            button.addEventListener("click", () => {
                this.run(() => {
                    this.manager.remove(account.iban);
                    return "ანგარიში დაიხურა.";
                });
            });
            this.addCell(row, "").append(button);
            body.append(row);
        });
        this.element("account-empty").hidden = accounts.length > 0;
    }
    renderReceipts() {
        const receipts = this.manager.getReceipts();
        this.element("receipt-slip").hidden = receipts.length === 0;
        if (receipts.length === 0)
            return;
        const last = receipts[0];
        const list = this.element("receipt-lines");
        list.textContent = "";
        this.addLine(list, "ჩეკის ნომერი", String(last.number));
        this.addLine(list, "თარიღი", last.date);
        this.addLine(list, "ოპერაცია", last.operation);
        this.addLine(list, "მფლობელი", last.ownerName);
        this.addLine(list, "ანგარიში", last.iban);
        this.addLine(list, "საკომისიო", this.money(last.fee));
        this.addLine(list, "ბალანსი ოპერაციის შემდეგ", this.money(last.balance));
        this.element("receipt-amount").textContent = this.money(last.amount);
        const body = this.element("history-rows");
        body.textContent = "";
        receipts.forEach(receipt => {
            const row = document.createElement("tr");
            [String(receipt.number), receipt.date, receipt.ownerName, receipt.operation].forEach(text => this.addCell(row, text));
            this.addCell(row, this.money(receipt.amount), "number");
            this.addCell(row, this.money(receipt.fee), "number");
            body.append(row);
        });
    }
    fillSelect(id, accounts) {
        const select = this.element(id);
        const oldValue = select.value;
        select.textContent = "";
        accounts.forEach(account => {
            select.add(new Option(`${account.ownerName}, ${account.typeName} (${account.iban.slice(-4)})`, account.iban));
        });
        if (accounts.some(account => account.iban === oldValue))
            select.value = oldValue;
    }
    toggleFields() {
        const tax = this.element("account-company");
        tax.hidden = this.element("account-type").value !== "corporate";
        tax.disabled = tax.hidden;
        const receiver = this.element("operation-receiver");
        receiver.hidden = this.element("operation-type").value !== "transfer";
        receiver.disabled = receiver.hidden;
    }
    // ასრულებს მოქმედებას და აჩვენებს შედეგს ან შეცდომას
    run(action) {
        const message = this.element("account-message");
        try {
            message.textContent = action();
            message.classList.remove("error");
        }
        catch (error) {
            message.textContent = error instanceof Error ? error.message : String(error);
            message.classList.add("error");
        }
        this.render();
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
