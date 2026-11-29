"""
Intelligent Schema Detection & Data Quality Profiler
Analyzes uploaded tabular datasets (CSV / Excel) without making assumptions.
Performs column aliasing, data type inference, quality auditing,
and analytical capability flagging.
"""
from typing import Any, Optional
import pandas as pd
# pyrefly: ignore[missing-import]
import numpy as np
# pyrefly: ignore[missing-import]
from pydantic import BaseModel

# Canonical concept definitions and their common variations
CANONICAL_SYNONYMS: dict[str, list[str]] = {
    "order_id": ["order_id", "order id", "orderid", "order-id", "id", "order_no", "invoice_no"],
    "order_date": ["order_date", "order date", "orderdate", "date", "invoice_date", "invoice date", "transaction_date"],
    "sales": ["sales", "revenue", "total_amount", "total amount", "turnover", "amount", "sale_amount"],
    "profit": ["profit", "net_profit", "net profit", "earnings", "margin_amount"],
    "profit_margin": ["profit_margin", "profit margin", "margin_%", "margin%", "margin_pct", "profit_%", "net_margin"],
    "category": ["category", "product_category", "product category", "item_category"],
    "product": ["product", "product_name", "product name", "item", "item_name", "sku", "product_title"],
    "customer_segment": ["customer_segment", "customer segment", "segment", "client_segment", "account_type"],
    "region": ["region", "sales_region", "zone", "territory", "area"],
    "city": ["city", "metro", "town", "location"],
    "discount": ["discount", "discount_%", "discount%", "discount_pct", "rebate", "markdown"],
    "quantity": ["quantity", "qty", "units", "volume", "count"],
    "payment_method": ["payment_method", "payment method", "payment_mode", "payment type", "payment"],
    "day_of_week": ["day_of_week", "day of week", "weekday"],
    # Optional / Conditional concepts (must NOT be assumed to exist)
    "customer_id": ["customer_id", "customer id", "client_id", "cust_id", "customer_code"],
    "state": ["state", "province", "state_province"],
    "sub_category": ["sub_category", "subcategory", "sub-category", "product_sub_category"],
    "shipping_days": ["shipping_days", "shipping days", "lead_time", "days_to_ship", "delivery_days"],
}

class ColumnProfile(BaseModel):
    name: str
    canonical_name: Optional[str] = None
    inferred_type: str                  # "date" | "numeric" | "categorical" | "text" | "identifier"
    total_count: int
    null_count: int
    null_percentage: float
    unique_count: int
    sample_values: list[Any]

class DataQualityAudit(BaseModel):
    total_rows: int
    total_columns: int
    duplicate_rows: int                      # Completely duplicate rows across all columns
    duplicate_order_ids: int = 0             # Number of rows sharing an already seen Order_ID
    unique_order_ids: int = 0                # Number of distinct Order_IDs
    order_id_column: Optional[str] = None    # Name of the column identified as Order_ID
    total_null_cells: int
    null_cell_percentage: float
    columns_with_nulls: list[str]
    has_negative_profit: bool
    negative_profit_rows: int
    loss_making_orders: int = 0
    has_zero_or_negative_sales: bool
    invalid_date_rows: int

class AnalyticalCapabilities(BaseModel):
    supports_executive_overview: bool
    supports_revenue_intelligence: bool
    supports_profitability_deep_dive: bool
    supports_customer_segment: bool
    supports_customer_rfm: bool
    supports_regional_performance: bool
    supports_city_ranking: bool
    supports_state_geo_map: bool
    supports_discount_elasticity: bool
    supports_payment_analysis: bool
    supports_product_drilldown: bool
    available_dimensions: list[str]
    unavailable_dimensions: list[str]
    capability_notes: list[str]

class DatasetProfile(BaseModel):
    filename: str
    file_size_bytes: int
    row_count: int
    column_count: int
    columns: list[ColumnProfile]
    canonical_mappings: dict[str, str]     # original_column -> canonical_name
    ambiguous_columns: list[str]
    date_range: Optional[dict[str, Optional[str]]] = None
    quality_audit: DataQualityAudit
    capabilities: AnalyticalCapabilities

class SchemaDetector:
    """
    Intelligent schema detector that inspects an uploaded DataFrame,
    normalizes column names, detects types, and evaluates capability flags.
    """

    @staticmethod
    def _clean_str(s: str) -> str:
        return str(s).strip().lower().replace(" ", "_").replace("-", "_")

    @classmethod
    def match_canonical_column(cls, col_name: str) -> tuple[Optional[str], bool]:
        """
        Attempts to map an uploaded column name to a known canonical concept.
        Returns: (canonical_name, is_ambiguous)
        """
        clean = cls._clean_str(col_name)
        matches = []
        for canonical, synonyms in CANONICAL_SYNONYMS.items():
            for syn in synonyms:
                clean_syn = cls._clean_str(syn)
                if clean == clean_syn:
                    matches.append((canonical, 100))
                    break
                elif clean in clean_syn or clean_syn in clean:
                    matches.append((canonical, 75))
                    break
        
        if not matches:
            return None, False
        
        # Sort by match confidence
        matches.sort(key=lambda x: x[1], reverse=True)
        top_score = matches[0][1]
        top_matches = [m[0] for m in matches if m[1] == top_score]
        
        if len(top_matches) == 1:
            return top_matches[0], False
        elif len(set(top_matches)) > 1:
            return top_matches[0], True  # Ambiguous
        return top_matches[0], False

    @classmethod
    def infer_column_type(cls, series: pd.Series, canonical_name: Optional[str]) -> str:
        """Infers the data type of a column using content heuristics."""
        non_null = series.dropna()
        if len(non_null) == 0:
            return "text"

        # Explicit canonical hints
        if canonical_name in ["order_date", "ship_date"]:
            return "date"
        if canonical_name in ["sales", "profit", "profit_margin", "discount", "quantity", "shipping_days"]:
            return "numeric"
        if canonical_name == "order_id" or canonical_name == "customer_id":
            return "identifier"

        # Content heuristics
        # 1. Date inspection
        if pd.api.types.is_datetime64_any_dtype(series):
            return "date"
        if pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series):
            sample = non_null.head(50).astype(str)
            # Try date parsing on sample
            try:
                converted = pd.to_datetime(sample, errors='coerce', format='mixed')
                if converted.notnull().mean() > 0.8:
                    return "date"
            except Exception:
                pass

        # 2. Numeric inspection
        if pd.api.types.is_numeric_dtype(series):
            return "numeric"
            
        # Try numeric coercion for string/object
        try:
            cleaned = non_null.astype(str).str.replace(r'[\$,₹,%]', '', regex=True).str.strip()
            num_converted = pd.to_numeric(cleaned, errors='coerce')
            if num_converted.notnull().mean() > 0.9:
                return "numeric"
        except Exception:
            pass

        # 3. Categorical inspection
        unique_ratio = series.nunique() / max(len(series), 1)
        if unique_ratio < 0.15 or series.nunique() <= 30:
            return "categorical"

        return "text"

    @classmethod
    def profile_dataset(cls, df: pd.DataFrame, filename: str, file_size_bytes: int) -> DatasetProfile:
        """
        Runs comprehensive schema detection and data quality auditing.
        Never fabricates values or mutates original data.
        """
        total_rows = len(df)
        total_cols = len(df.columns)
        
        column_profiles: list[ColumnProfile] = []
        canonical_mappings: dict[str, str] = {}
        ambiguous_cols: list[str] = []
        mapped_canonicals: set[str] = set()

        # Step 1: Analyze each column
        for col in df.columns:
            canonical, is_ambiguous = cls.match_canonical_column(str(col))
            if is_ambiguous:
                ambiguous_cols.append(str(col))
            
            # Prevent multiple columns mapping to the exact same canonical target silently
            if canonical:
                if canonical in mapped_canonicals:
                    ambiguous_cols.append(f"{col} (conflicts with existing {canonical})")
                else:
                    canonical_mappings[str(col)] = canonical
                    mapped_canonicals.add(canonical)

            inferred_type = cls.infer_column_type(df[col], canonical)
            
            null_count = int(df[col].isnull().sum())
            null_pct = round((null_count / max(total_rows, 1)) * 100, 2)
            unique_count = int(df[col].nunique())
            
            # Safe JSON-serializable sample values
            sample_vals = []
            for val in df[col].dropna().head(4):
                if pd.api.types.is_number(val):
                    sample_vals.append(round(float(val), 2) if isinstance(val, float) else int(val))
                else:
                    sample_vals.append(str(val))

            column_profiles.append(ColumnProfile(
                name=str(col),
                canonical_name=canonical,
                inferred_type=inferred_type,
                total_count=total_rows,
                null_count=null_count,
                null_percentage=null_pct,
                unique_count=unique_count,
                sample_values=sample_vals
            ))

        # Step 2: Date range calculation
        date_range = None
        date_col = next((c for c, can in canonical_mappings.items() if can == "order_date"), None)
        if not date_col:
            # Fallback to any inferred date column
            date_col = next((p.name for p in column_profiles if p.inferred_type == "date"), None)

        invalid_date_count = 0
        if date_col:
            try:
                date_series = pd.to_datetime(df[date_col], errors='coerce')
                invalid_date_count = int(date_series.isnull().sum() - df[date_col].isnull().sum())
                valid_dates = date_series.dropna()
                if not valid_dates.empty:
                    date_range = {
                        "min_date": valid_dates.min().strftime('%Y-%m-%d'),
                        "max_date": valid_dates.max().strftime('%Y-%m-%d'),
                        "column_used": date_col
                    }
            except Exception:
                pass

        # Step 3: Data Quality Audit
        dup_count = int(df.duplicated().sum())
        total_null_cells = int(df.isnull().sum().sum())
        null_cell_pct = round((total_null_cells / max(total_rows * total_cols, 1)) * 100, 2)
        cols_with_nulls = [p.name for p in column_profiles if p.null_count > 0]

        # Explicitly distinguish duplicate entire rows from duplicate Order_IDs
        order_id_col = next((c for c, can in canonical_mappings.items() if can == "order_id"), None)
        dup_order_ids_count = 0
        unique_order_ids_count = 0
        if order_id_col and order_id_col in df.columns:
            unique_order_ids_count = int(df[order_id_col].nunique())
            dup_order_ids_count = int(df[order_id_col].duplicated().sum())

        has_neg_profit = False
        neg_profit_rows = 0
        loss_making_orders = 0
        profit_col = next((c for c, can in canonical_mappings.items() if can == "profit"), None)
        if profit_col:
            numeric_profit = pd.to_numeric(df[profit_col], errors="coerce").fillna(0.0)
            neg_profit_mask = numeric_profit < 0
            neg_profit_rows = int(neg_profit_mask.sum())
            has_neg_profit = neg_profit_rows > 0

            if order_id_col and order_id_col in df.columns:
                order_profit = pd.DataFrame({
                    "_order_id": df[order_id_col],
                    "_profit": numeric_profit,
                })
                order_profit = order_profit[
                    order_profit["_order_id"].notna()
                    & order_profit["_order_id"].astype(str).str.strip().ne("")
                ]
                aggregated_profit = order_profit.groupby("_order_id", dropna=False)["_profit"].sum()
                loss_making_orders = int((aggregated_profit < 0).sum())

        has_zero_or_neg_sales = False
        sales_col = next((c for c, can in canonical_mappings.items() if can == "sales"), None)
        if sales_col and pd.api.types.is_numeric_dtype(df[sales_col]):
            has_zero_or_neg_sales = bool((df[sales_col] <= 0).any())

        quality_audit = DataQualityAudit(
            total_rows=total_rows,
            total_columns=total_cols,
            duplicate_rows=dup_count,
            duplicate_order_ids=dup_order_ids_count,
            unique_order_ids=unique_order_ids_count,
            order_id_column=order_id_col,
            total_null_cells=total_null_cells,
            null_cell_percentage=null_cell_pct,
            columns_with_nulls=cols_with_nulls,
            has_negative_profit=has_neg_profit,
            negative_profit_rows=neg_profit_rows,
            loss_making_orders=loss_making_orders,
            has_zero_or_negative_sales=has_zero_or_neg_sales,
            invalid_date_rows=invalid_date_count
        )

        # Step 4: Analytical Capability Evaluation
        has_sales = "sales" in mapped_canonicals
        has_profit = "profit" in mapped_canonicals
        has_date = date_range is not None
        has_category = "category" in mapped_canonicals
        has_product = "product" in mapped_canonicals
        has_segment = "customer_segment" in mapped_canonicals
        has_cust_id = "customer_id" in mapped_canonicals
        has_region = "region" in mapped_canonicals
        has_city = "city" in mapped_canonicals
        has_state = "state" in mapped_canonicals
        has_discount = "discount" in mapped_canonicals
        has_payment = "payment_method" in mapped_canonicals

        avail_dims = []
        unavail_dims = []
        capability_notes = []

        if has_sales: avail_dims.append("Sales / Revenue")
        else: unavail_dims.append("Sales / Revenue")

        if has_profit: avail_dims.append("Profit")
        else: unavail_dims.append("Profit")

        if has_date: avail_dims.append("Transaction Dates")
        else: unavail_dims.append("Transaction Dates")

        if has_category: avail_dims.append("Product Category")
        else: unavail_dims.append("Product Category")

        if has_product: avail_dims.append("Product Name")
        else: unavail_dims.append("Product Name")

        if has_segment: avail_dims.append("Customer Segment")
        else: unavail_dims.append("Customer Segment")

        if has_region: avail_dims.append("Sales Region")
        else: unavail_dims.append("Sales Region")

        if has_city: avail_dims.append("City")
        else: unavail_dims.append("City")

        # Check explicitly missing dimensions that were NOT assumed
        if not has_cust_id:
            unavail_dims.append("Customer ID (Individual Customer Tracking)")
            capability_notes.append("Individual RFM & Customer Lifetime Value disabled: individual Customer ID is absent. Customer Segment analytics enabled.")

        if not has_state:
            unavail_dims.append("State / Province Boundaries")
            capability_notes.append("State-level choropleth disabled: State field absent. Macro-regional & city performance enabled.")

        if "shipping_days" not in mapped_canonicals:
            unavail_dims.append("Shipping Days / Fulfillment Time")
            capability_notes.append("Fulfillment cycle time analysis disabled: Shipping attributes absent.")

        capabilities = AnalyticalCapabilities(
            supports_executive_overview=(has_sales and has_profit and has_date),
            supports_revenue_intelligence=(has_sales and has_date and has_category),
            supports_profitability_deep_dive=(has_sales and has_profit and has_category),
            supports_customer_segment=has_segment,
            supports_customer_rfm=(has_cust_id and has_date and has_sales),
            supports_regional_performance=(has_region or has_city),
            supports_city_ranking=has_city,
            supports_state_geo_map=has_state,
            supports_discount_elasticity=has_discount,
            supports_payment_analysis=has_payment,
            supports_product_drilldown=(has_category and has_product),
            available_dimensions=avail_dims,
            unavailable_dimensions=unavail_dims,
            capability_notes=capability_notes
        )

        return DatasetProfile(
            filename=filename,
            file_size_bytes=file_size_bytes,
            row_count=total_rows,
            column_count=total_cols,
            columns=column_profiles,
            canonical_mappings=canonical_mappings,
            ambiguous_columns=ambiguous_cols,
            date_range=date_range,
            quality_audit=quality_audit,
            capabilities=capabilities
        )
