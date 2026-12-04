# ADIS Formula Library

All formulas require explicit definitions, period, grain, currency/unit, filters, and rounding policy.

## General mathematics
- Sum: `SUM(x_i)`
- Mean: `sum(x_i) / n`
- Percentage: `part / whole * 100`
- Percent change: `(current - previous) / abs(previous) * 100`, undefined when previous is zero.
- Ratio: `numerator / denominator`, undefined when denominator is zero.
- Weighted mean: `sum(weight_i * value_i) / sum(weight_i)`.
- Variance (population): `sum((x_i - mean)^2) / n`.
- Standard deviation (population): `sqrt(population variance)`.

## Business
- Revenue: sum of recognized sales amounts under the defined policy.
- Gross profit: `revenue - cost_of_goods_sold`.
- Gross margin: `gross_profit / revenue * 100`.
- Operating profit: `gross_profit - operating_expenses`.
- Net profit: `total_income - total_expenses`, only when definitions and accounting basis align.
- Average order value: `net_sales / number_of_valid_orders`.
- Conversion rate: `conversions / eligible_visitors * 100`.
- Inventory turnover: `cost_of_goods_sold / average_inventory_cost`.

## Finance
- Net cash flow: `cash_inflows - cash_outflows`.
- Closing cash: `opening_cash + cash_inflows - cash_outflows`.
- Budget variance: `actual - budget`.
- Budget utilization: `actual_spend / budget * 100`.
- Current ratio: `current_assets / current_liabilities`.
- Debt-to-equity: `total_debt / total_equity`.
- Simple interest: `principal * annual_rate * time_years`.
- Compound value: `principal * (1 + rate_per_period) ** number_of_periods`.

## Statistics
- Z-score: `(value - mean) / standard_deviation`.
- Coefficient of variation: `standard_deviation / mean * 100`, if mean is nonzero.
- MAE: `mean(abs(actual - predicted))`.
- RMSE: `sqrt(mean((actual - predicted)^2))`.
- MAPE: `mean(abs((actual - predicted) / actual)) * 100`; exclude or separately handle actual zero.
- Correlation: Pearson correlation only when assumptions and data type are appropriate.

## Data quality
- Completeness: `non_null_count / total_count * 100`.
- Duplicate rate: `duplicate_rows / total_rows * 100`.
- Validity rate: `valid_records / evaluated_records * 100`.
- Reconciliation difference: `source_total - target_total`.

## Spreadsheet examples
- Sum: `=SUM(Table1[Amount])`
- Conditional sum: `=SUMIFS(Table1[Amount],Table1[Type],"Income")`
- Count by condition: `=COUNTIFS(Table1[Type],"Expense")`
- Lookup: `=XLOOKUP(A2,Lookup[Key],Lookup[Value],"Not found")`
- Error handling: `=IFERROR(A2/B2,0)` (use only if zero is the correct business treatment; otherwise show NA/error).

## Critical caveats
- Percent change is not percentage-point change.
- Gross margin is not markup.
- Revenue is not necessarily cash received.
- Cash flow is not profit.
- Averages can hide skew and outliers.
- Forecasts are estimates, not facts.
