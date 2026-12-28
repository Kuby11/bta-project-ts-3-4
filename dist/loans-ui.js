"use strict";
// სტუდენტი 1 — სესხების მოდულის ეკრანი
class LoansView {
    constructor(manager) {
        this.manager = manager;
        this.selectedId = "";
        const type = this.element("loan-type");
        type.addEventListener("change", () => this.toggleCompanyFields());
        this.element("loan-form").addEventListener("submit", event => {
            event.preventDefault();
            this.run(() => this.addLoan());
        });
        this.element("loan-pay").addEventListener("click", () => {
            this.run(() => {
                this.manager.registerPayment(this.selectedId);
                return "თვიური გადახდა აღირიცხა.";
            });
        });
        this.element("loan-remove").addEventListener("click", () => {
            this.run(() => {
                this.manager.remove(this.selectedId);
                return "სესხი წაიშალა.";
            });
        });
        this.element("loan-print").addEventListener("click", () => window.print());
        this.render();
    }
    // საწყისი მონაცემები, რომ აპი ცარიელი არ გაიხსნას
    static fillDemo(manager) {
        manager.add(new HomeLoan({ id: manager.getNextId(), clientName: "ნინო ბერიძე", amount: 150000, months: 240, creditRating: 780 }));
        manager.add(new CarLoan({ id: manager.getNextId(), clientName: "ლუკა გელაშვილი", amount: 24000, months: 48, creditRating: 640 }));
        manager.add(new CommercialLoan({
            id: manager.getNextId(), clientName: "შპს ვაზი", amount: 80000, months: 36, creditRating: 710,
            companyCode: "000000001", guarantee: "საწყობის შენობა"
        }));
    }
    render() {
        const loans = this.manager.getAll();
        if (!loans.some(loan => loan.id === this.selectedId)) {
            this.selectedId = loans.length > 0 ? loans[0].id : "";
        }
        this.element("loan-count").textContent = String(loans.length);
        this.element("loan-total").textContent = this.money(this.manager.getTotalLeftToPay());
        this.renderTable(loans);
        this.renderStatement();
    }
    addLoan() {
        const form = new FormData(this.element("loan-form"));
        const data = {
            id: this.manager.getNextId(),
            clientName: String(form.get("clientName")),
            amount: Number(form.get("amount")),
            months: Number(form.get("months")),
            creditRating: Number(form.get("creditRating"))
        };
        // ცვლადის ტიპი მშობელია, ობიექტი კი — კონკრეტული შვილობილი კლასი
        let loan;
        const type = form.get("type");
        if (type === "home") {
            loan = new HomeLoan(data);
        }
        else if (type === "car") {
            loan = new CarLoan(data);
        }
        else {
            loan = new CommercialLoan({
                ...data,
                companyCode: String(form.get("companyCode")),
                guarantee: String(form.get("guarantee"))
            });
        }
        this.manager.add(loan);
        this.selectedId = loan.id;
        this.element("loan-form").reset();
        this.toggleCompanyFields();
        return "სესხი დაემატა.";
    }
    renderTable(loans) {
        const body = this.element("loan-rows");
        body.textContent = "";
        loans.forEach(loan => {
            const row = document.createElement("tr");
            row.classList.toggle("selected", loan.id === this.selectedId);
            [loan.id, loan.clientName, loan.typeName].forEach(text => this.addCell(row, text));
            this.addCell(row, this.money(loan.amount), "number");
            this.addCell(row, this.money(loan.monthlyPayment), "number");
            const button = document.createElement("button");
            button.type = "button";
            button.className = "link";
            button.textContent = "ამონაწერი";
            button.setAttribute("aria-label", `ამონაწერი ${loan.id}`);
            button.addEventListener("click", () => {
                this.selectedId = loan.id;
                this.showMessage("", false);
                this.render();
                this.element("loan-slip").scrollIntoView({ block: "nearest", behavior: "smooth" });
            });
            this.addCell(row, "").append(button);
            body.append(row);
        });
        this.element("loan-empty").hidden = loans.length > 0;
    }
    renderStatement() {
        const slip = this.element("loan-slip");
        slip.hidden = this.selectedId === "";
        if (slip.hidden)
            return;
        const loan = this.manager.getStatement(this.selectedId);
        const list = this.element("loan-statement");
        list.textContent = "";
        this.addLine(list, "ნომერი", loan.id);
        this.addLine(list, "კლიენტი", loan.clientName);
        this.addLine(list, "სესხის ტიპი", loan.typeName);
        this.addLine(list, "თანხა", this.money(loan.amount));
        this.addLine(list, "წლიური განაკვეთი", `${loan.annualRate}%`);
        this.addLine(list, "დარჩენილი ვადა", `${loan.monthsLeft} თვე ${loan.months}-დან`);
        this.addLine(list, "დარჩენილი გადასახდელი", this.money(loan.leftToPay));
        this.element("loan-monthly").textContent = this.money(loan.monthlyPayment);
        this.element("loan-note").textContent = loan.note;
    }
    toggleCompanyFields() {
        const fields = this.element("loan-company");
        const isCompany = this.element("loan-type").value === "commercial";
        fields.hidden = !isCompany;
        fields.disabled = !isCompany;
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
        const message = this.element("loan-message");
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
