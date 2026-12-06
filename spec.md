# Personal Budgeting App Specification

## 1. Main Buckets
- **Saving:** Accumulated savings of all time regardless of the month (real-time).
- **Income:** Income from the current month.
- **Credit:** Money left over from the previous month (if any).

## 2. Money to Assign
At the start of every month, the pool available for that month's spending is:

$$\text{Money to Assign} = \text{Current Month Income} + \text{Credit (from previous month)}$$

## 3. Categories & Envelopes
`Money to Assign` is assigned across three categories:

### Category 1: Bills (Unnegotiable spending — 5 envelopes)
- **Power:** Gas, electricity.
- **Medical:** Medical, dental, medicine, or health insurance.
- **Telecom:** Subscriptions, WiFi, phone bills.
- **Installment:** Any installment for car, home, or other items.
- **Water:** Drinking water.

### Category 2: Expense (Non-fixed spending — 8 envelopes)
- **Groceries:** Items for cooking at home.
- **Dining:** Eating out.
- **Transportation:** Transport, gasoline, and parking tickets.
- **Snacks:** Snacking outside of cooking necessities.
- **Household:** Furniture and home accessories for maintaining the house.
- **Grooming:** Personal care, skincare, and self-maintenance.
- **Pet:** Pet transactions.
- **Other:** E.g., transfers.

### Category 3: Saving (Automatically updates the `Saving` bucket)
- **General saving**

## 4. Envelope Updates
- Users can **create** or **delete** an envelope.
- Deleting an envelope **preserves** its previous transaction history.

## 5. Currency Format
- Currency is **Indonesian Rupiah (IDR)** formatted as `Rp 150.000`.

## 6. Budgeting Principles
- **Soft limits:** Each envelope has its own monthly budget, and exceeding the budget is allowed.
- **Spending reminders:** Alerts trigger when spent amounts reach **70%**, **80%**, and **90%** of an envelope's budget. Envelope budgets reset each month.
- **Overlimit budgeting alert:** Triggers if the sum of all envelope budgets exceeds `Money to Assign`.

## 7. Transactions
- **Post-paid envelope deduction:** Money is assigned/deducted in an envelope only when it is **already paid**.
- **Required inputs:** `date`, `amount`, `category`, `envelope`.

---