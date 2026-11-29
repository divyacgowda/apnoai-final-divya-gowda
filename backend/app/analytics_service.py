"""
Executive Analytics Service Layer
Performs high-performance Pandas calculations for the Executive Overview module.
Guarantees mathematical precision (weighted margin, distinct count, safe divisions)
and absolute session isolation.
"""
from datetime import date, timedelta
from typing import Literal, Optional
import numpy as np
import pandas as pd
from pydantic import BaseModel, Field

from app.schema_detector import CANONICAL_SYNONYMS, SchemaDetector

class ExecutiveFilterRequest(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    regions: Optional[list[str]] = None
    categories: Optional[list[str]] = None
    customer_segments: Optional[list[str]] = None
    payment_methods: Optional[list[str]] = None
    products: Optional[list[str]] = None

class KPISummary(BaseModel):
    total_sales: float
    total_profit: float
    total_orders: Optional[int]
    overall_profit_margin: float       # Percentage: (SUM(profit) / SUM(sales)) * 100
    average_order_value: Optional[float]         # SUM(sales) / DISTINCTCOUNT(order_id)
    loss_making_orders_count: Optional[int]
    profitable_orders_count: Optional[int]

class MonthlyTrendPoint(BaseModel):
    month_key: str                     # e.g. "2026-05"
    month_label: str                   # e.g. "May 2026"
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float

class CategoryPerformancePoint(BaseModel):
    category: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]

class RegionProfitPoint(BaseModel):
    region: str
    profit: float
    sales: float
    profit_margin: float
    orders: Optional[int]
    is_positive: bool

class SegmentPerformancePoint(BaseModel):
    segment: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]
    share_percentage: float

class FilterMetadata(BaseModel):
    available_regions: list[str]
    available_categories: list[str]
    available_segments: list[str]
    available_payment_methods: list[str]
    available_products: list[str]
    capability_messages: list[str] = Field(default_factory=list)
    min_date_available: Optional[str] = None
    max_date_available: Optional[str] = None
    min_date_active: Optional[str] = None
    max_date_active: Optional[str] = None
    total_dataset_rows: int
    filtered_rows: int
    currency_symbol: str = "₹"

class ExecutiveOverviewResponse(BaseModel):
    kpis: KPISummary
    monthly_trend: list[MonthlyTrendPoint]
    sales_by_category: list[CategoryPerformancePoint]
    profit_by_region: list[RegionProfitPoint]
    segment_performance: list[SegmentPerformancePoint]
    filter_metadata: FilterMetadata

class RevenueKPIs(BaseModel):
    total_sales: float
    total_profit: float
    total_orders: Optional[int]
    total_quantity: float
    average_order_value: Optional[float]
    overall_profit_margin: float

class RevenueTrendPoint(BaseModel):
    period_key: str
    period_label: str
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float

class TopProductPoint(BaseModel):
    product: str
    sales: float
    profit: float
    quantity: float
    orders: Optional[int]
    profit_margin: float

class CategoryRevenuePoint(BaseModel):
    category: str
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float
    sales_contribution_pct: float

class PaymentPerformancePoint(BaseModel):
    payment_method: str
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float
    sales_contribution_pct: float

class QuantityRevenuePoint(BaseModel):
    product: str
    quantity: float
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float

class RevenueResponse(BaseModel):
    kpis: RevenueKPIs
    monthly_trend: list[RevenueTrendPoint]
    weekly_trend: list[RevenueTrendPoint]
    top_products: list[TopProductPoint]
    category_contribution: list[CategoryRevenuePoint]
    payment_performance: list[PaymentPerformancePoint]
    quantity_revenue: list[QuantityRevenuePoint]
    filter_metadata: FilterMetadata

class ProfitabilityKPIs(BaseModel):
    total_sales: float
    total_profit: float
    overall_profit_margin: float
    loss_making_order_count: Optional[int]
    profitable_order_count: Optional[int]
    loss_making_row_count: int

class CategoryProfitabilityPoint(BaseModel):
    category: str
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float

class ProductProfitabilityPoint(BaseModel):
    product: str
    sales: float
    profit: float
    quantity: float
    orders: Optional[int]
    profit_margin: float
    negative_profit_transaction_rows: int

class LossMakingOrderPoint(BaseModel):
    order_id: str
    sales: float
    profit: float
    profit_margin: float

class DiscountProfitabilityPoint(BaseModel):
    discount_bucket: str
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float
    average_discount: float

class RegionalProfitabilityPoint(BaseModel):
    region: str
    sales: float
    profit: float
    orders: Optional[int]
    profit_margin: float

class ProfitabilityResponse(BaseModel):
    kpis: ProfitabilityKPIs
    profit_margin_by_category: list[CategoryProfitabilityPoint]
    profit_by_product: list[ProductProfitabilityPoint]
    most_profitable_products: list[ProductProfitabilityPoint]
    loss_making_products: list[ProductProfitabilityPoint]
    loss_making_orders: list[LossMakingOrderPoint]
    discount_profitability: list[DiscountProfitabilityPoint]
    regional_profitability: list[RegionalProfitabilityPoint]
    discount_association_note: str
    filter_metadata: FilterMetadata

class ProductDrilldownRequest(BaseModel):
    product: str
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    regions: Optional[list[str]] = None
    categories: Optional[list[str]] = None
    customer_segments: Optional[list[str]] = None
    payment_methods: Optional[list[str]] = None
    products: Optional[list[str]] = None

class ProductDrilldownResponse(BaseModel):
    product: str
    kpis: RevenueKPIs
    monthly_trend: list[RevenueTrendPoint]
    category_breakdown: list[CategoryRevenuePoint]
    regional_breakdown: list[RegionalProfitabilityPoint]
    loss_making_orders: list[LossMakingOrderPoint]
    filter_metadata: FilterMetadata

class CustomerSegmentPoint(BaseModel):
    segment: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]
    sales_contribution_pct: float

class SegmentCategoryPoint(BaseModel):
    segment: str
    category: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]

class SegmentPaymentPreferencePoint(BaseModel):
    segment: str
    payment_method: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]
    order_share_pct: Optional[float]

class SegmentWeekdayPoint(BaseModel):
    segment: str
    day_of_week: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]

class SegmentProductPoint(BaseModel):
    segment: str
    product: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]

class CustomerIntelligenceResponse(BaseModel):
    segment_performance: list[CustomerSegmentPoint]
    segment_category_performance: list[SegmentCategoryPoint]
    segment_payment_preferences: list[SegmentPaymentPreferencePoint]
    weekday_purchasing: list[SegmentWeekdayPoint]
    segment_product_performance: list[SegmentProductPoint]
    capability_messages: list[str]
    filter_metadata: FilterMetadata

class RegionalPerformancePoint(BaseModel):
    region: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]
    revenue_contribution_pct: float

class CityPerformancePoint(BaseModel):
    city: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]

class RegionCategoryPoint(BaseModel):
    region: str
    category: str
    sales: float
    profit: float
    profit_margin: float
    orders: Optional[int]

class RegionalPerformanceResponse(BaseModel):
    region_performance: list[RegionalPerformancePoint]
    city_sales_ranking: list[CityPerformancePoint]
    city_profitability_ranking: list[CityPerformancePoint]
    region_category_performance: list[RegionCategoryPoint]
    capability_messages: list[str]
    filter_metadata: FilterMetadata

class InsightDateScope(BaseModel):
    requested_start_date: Optional[str] = None
    requested_end_date: Optional[str] = None
    selected_start_date: Optional[str] = None
    selected_end_date: Optional[str] = None
    observed_start_date: Optional[str] = None
    observed_end_date: Optional[str] = None
    period_start_date: Optional[str] = None
    period_end_date: Optional[str] = None
    partial_months: list[str] = Field(default_factory=list)

class InsightMetric(BaseModel):
    name: str
    value: float | int | str | None
    unit: str
    denominator: float | int | None = None
    denominator_label: Optional[str] = None

class InsightEvidence(BaseModel):
    sample_size: int
    sample_unit: str
    metrics: list[InsightMetric]
    calculation_method: str
    formula: str
    supporting_dimensions: dict[str, str] = Field(default_factory=dict)
    date_scope: InsightDateScope
    limitations: list[str] = Field(default_factory=list)

class AnomalyCandidate(BaseModel):
    order_id: str
    metric: str
    value: float
    order_sales: float
    order_profit: float
    lower_fence: float
    upper_fence: float

class BusinessInsight(BaseModel):
    id: str
    title: str
    category: str
    explanation: str
    evidence: InsightEvidence
    anomaly_candidates: list[AnomalyCandidate] = Field(default_factory=list)

class BusinessRecommendation(BusinessInsight):
    priority: Literal["high", "medium", "low"]
    priority_rule: str
    supporting_insight_ids: list[str]

class AIInsightsResponse(BaseModel):
    executive_summary: BusinessInsight
    key_discoveries: list[BusinessInsight]
    revenue_profit_trends: list[BusinessInsight]
    opportunities_and_risks: list[BusinessInsight]
    anomaly_detection: list[BusinessInsight]
    discount_analysis: list[BusinessInsight]
    recommendations: list[BusinessRecommendation]
    capability_messages: list[str]
    filter_metadata: FilterMetadata

class ExecutiveAnalyticsService:
    """
    Computes real-time executive analytical aggregations from uploaded DataFrames.
    Zero fabricated numbers; division-by-zero safeguarded.
    """

    @staticmethod
    def _weighted_margin(profit: float, sales: float) -> float:
        return round((profit / sales) * 100, 2) if sales != 0 else 0.0

    @staticmethod
    def _as_numeric(series: pd.Series) -> pd.Series:
        return pd.to_numeric(series, errors="coerce").fillna(0.0)

    @classmethod
    def _apply_phase_filters(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None,
    ) -> tuple[pd.DataFrame, dict]:
        filters = filters or ExecutiveFilterRequest()
        df_work = df.copy()

        date_col = cls._resolve_column(df_work, "order_date")
        region_col = cls._resolve_column(df_work, "region")
        category_col = cls._resolve_column(df_work, "category")
        segment_col = cls._resolve_column(df_work, "customer_segment")
        payment_col = cls._resolve_column(df_work, "payment_method")
        product_col = cls._resolve_column(df_work, "product")

        if date_col:
            df_work["_parsed_date"] = pd.to_datetime(df_work[date_col], errors="coerce")
            valid_dates = df_work["_parsed_date"].dropna()
        else:
            df_work["_parsed_date"] = pd.NaT
            valid_dates = pd.Series(dtype="datetime64[ns]")

        min_date_available = valid_dates.min().strftime("%Y-%m-%d") if not valid_dates.empty else None
        max_date_available = valid_dates.max().strftime("%Y-%m-%d") if not valid_dates.empty else None

        filtered = df_work
        if date_col:
            if filters.start_date:
                try:
                    start_dt = pd.to_datetime(filters.start_date)
                    filtered = filtered[filtered["_parsed_date"] >= start_dt]
                except (TypeError, ValueError):
                    pass
            if filters.end_date:
                try:
                    end_dt = pd.to_datetime(filters.end_date)
                    filtered = filtered[filtered["_parsed_date"] <= end_dt]
                except (TypeError, ValueError):
                    pass

        if region_col and filters.regions:
            filtered = filtered[filtered[region_col].astype(str).isin(filters.regions)]
        if category_col and filters.categories:
            filtered = filtered[filtered[category_col].astype(str).isin(filters.categories)]
        if segment_col and filters.customer_segments:
            filtered = filtered[filtered[segment_col].astype(str).isin(filters.customer_segments)]
        if payment_col and filters.payment_methods:
            filtered = filtered[filtered[payment_col].astype(str).isin(filters.payment_methods)]
        if product_col and filters.products:
            filtered = filtered[filtered[product_col].astype(str).isin(filters.products)]

        active_dates = filtered["_parsed_date"].dropna()
        capability_messages = []
        if not cls._resolve_column(df_work, "order_id"):
            capability_messages.append(
                "Order counts and average order value are unavailable because Order_ID was not detected."
            )
        for filter_name, canonical_key, label in (
            ("start_date", "order_date", "Date"),
            ("end_date", "order_date", "Date"),
            ("regions", "region", "Region"),
            ("categories", "category", "Category"),
            ("customer_segments", "customer_segment", "Customer Segment"),
            ("payment_methods", "payment_method", "Payment Method"),
            ("products", "product", "Product"),
        ):
            if getattr(filters, filter_name) and not cls._resolve_column(df_work, canonical_key):
                message = f"{label} filter was not applied because that column was not detected."
                if message not in capability_messages:
                    capability_messages.append(message)
        metadata = {
            "available_regions": sorted([str(x) for x in df_work[region_col].dropna().unique()]) if region_col else [],
            "available_categories": sorted([str(x) for x in df_work[category_col].dropna().unique()]) if category_col else [],
            "available_segments": sorted([str(x) for x in df_work[segment_col].dropna().unique()]) if segment_col else [],
            "available_payment_methods": sorted([str(x) for x in df_work[payment_col].dropna().unique()]) if payment_col else [],
            "available_products": sorted([str(x) for x in df_work[product_col].dropna().unique()]) if product_col else [],
            "capability_messages": capability_messages,
            "min_date_available": min_date_available,
            "max_date_available": max_date_available,
            "min_date_active": active_dates.min().strftime("%Y-%m-%d") if not active_dates.empty else None,
            "max_date_active": active_dates.max().strftime("%Y-%m-%d") if not active_dates.empty else None,
            "total_dataset_rows": len(df),
            "filtered_rows": len(filtered),
            "currency_symbol": "₹",
        }
        return filtered, metadata

    @staticmethod
    def _filter_metadata(metadata: dict) -> FilterMetadata:
        return FilterMetadata(**metadata)

    @staticmethod
    def _distinct_orders(filtered: pd.DataFrame, order_id_col: Optional[str]) -> Optional[int]:
        if order_id_col:
            return int(filtered[order_id_col].nunique(dropna=True))
        return None

    @classmethod
    def _aggregate_financial_groups(
        cls,
        work: pd.DataFrame,
        dimensions: list[str],
        order_id_col: Optional[str],
    ) -> pd.DataFrame:
        grouped = work.groupby(dimensions, dropna=True)
        aggregated = grouped.agg(
            sales=("_sales", "sum"),
            profit=("_profit", "sum"),
        ).reset_index()
        if order_id_col:
            order_counts = grouped[order_id_col].nunique(dropna=True).rename("orders").reset_index()
            aggregated = aggregated.merge(order_counts, on=dimensions)
        else:
            aggregated["orders"] = None
        return aggregated

    @classmethod
    def _missing_dimension_messages(
        cls,
        df: pd.DataFrame,
        dimensions: list[tuple[str, str]],
    ) -> list[str]:
        return [
            f"{label} analytics are unavailable because that column was not detected."
            for canonical_key, label in dimensions
            if not cls._resolve_column(df, canonical_key)
        ]

    @staticmethod
    def _resolve_column(df: pd.DataFrame, canonical_key: str) -> Optional[str]:
        """Finds the actual DataFrame column matching a canonical concept."""
        # 1. Exact match with canonical_key
        if canonical_key in df.columns:
            return canonical_key

        # 2. Resolve known aliases before considering a substring fallback.
        for col in df.columns:
            matched_key, _ = SchemaDetector.match_canonical_column(str(col))
            if matched_key == canonical_key:
                return col

        # 3. Permit partial names only for columns not already mapped elsewhere.
        synonyms = CANONICAL_SYNONYMS.get(canonical_key, [])
        for col in df.columns:
            clean_col = SchemaDetector._clean_str(col)
            matched_key, _ = SchemaDetector.match_canonical_column(str(col))
            if matched_key and matched_key != canonical_key:
                continue
            for syn in synonyms:
                if SchemaDetector._clean_str(syn) in clean_col:
                    return col

        return None

    @classmethod
    def compute_executive_overview(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None
    ) -> ExecutiveOverviewResponse:
        """
        Executes multi-dimensional filtering and aggregates KPIs and chart data.
        """
        if filters is None:
            filters = ExecutiveFilterRequest()

        total_rows = len(df)
        
        # Resolve required columns
        sales_col = cls._resolve_column(df, "sales")
        profit_col = cls._resolve_column(df, "profit")
        order_id_col = cls._resolve_column(df, "order_id")
        date_col = cls._resolve_column(df, "order_date")
        category_col = cls._resolve_column(df, "category")
        region_col = cls._resolve_column(df, "region")
        segment_col = cls._resolve_column(df, "customer_segment")
        payment_col = cls._resolve_column(df, "payment_method")
        product_col = cls._resolve_column(df, "product")

        if not sales_col or not profit_col:
            raise ValueError("Dataset lacks essential 'Sales' or 'Profit' financial metrics required for Executive Analytics.")

        # Extract available filter options from the FULL dataset (before filtering)
        available_regions = sorted([str(x) for x in df[region_col].dropna().unique()]) if region_col else []
        available_categories = sorted([str(x) for x in df[category_col].dropna().unique()]) if category_col else []
        available_segments = sorted([str(x) for x in df[segment_col].dropna().unique()]) if segment_col else []
        available_payment_methods = sorted([str(x) for x in df[payment_col].dropna().unique()]) if payment_col else []
        available_products = sorted([str(x) for x in df[product_col].dropna().unique()]) if product_col else []

        # Available date bounds from FULL dataset
        min_date_avail = None
        max_date_avail = None
        df_work = df.copy()

        if date_col:
            # Parse dates cleanly
            df_work["_parsed_date"] = pd.to_datetime(df_work[date_col], errors='coerce')
            valid_dates = df_work["_parsed_date"].dropna()
            if not valid_dates.empty:
                min_date_avail = valid_dates.min().strftime('%Y-%m-%d')
                max_date_avail = valid_dates.max().strftime('%Y-%m-%d')
        else:
            df_work["_parsed_date"] = pd.NaT

        # --- APPLY FILTERS ---
        filtered = df_work

        # Date filter
        if date_col and "_parsed_date" in filtered.columns:
            if filters.start_date:
                try:
                    start_dt = pd.to_datetime(filters.start_date)
                    filtered = filtered[filtered["_parsed_date"] >= start_dt]
                except Exception:
                    pass
            if filters.end_date:
                try:
                    end_dt = pd.to_datetime(filters.end_date)
                    filtered = filtered[filtered["_parsed_date"] <= end_dt]
                except Exception:
                    pass

        # Region filter
        if region_col and filters.regions:
            filtered = filtered[filtered[region_col].astype(str).isin(filters.regions)]

        # Category filter
        if category_col and filters.categories:
            filtered = filtered[filtered[category_col].astype(str).isin(filters.categories)]

        # Customer Segment filter
        if segment_col and filters.customer_segments:
            filtered = filtered[filtered[segment_col].astype(str).isin(filters.customer_segments)]
        if payment_col and filters.payment_methods:
            filtered = filtered[filtered[payment_col].astype(str).isin(filters.payment_methods)]
        if product_col and filters.products:
            filtered = filtered[filtered[product_col].astype(str).isin(filters.products)]

        filtered_count = len(filtered)

        # Active observed date bounds after filtering
        min_date_act = None
        max_date_act = None
        if date_col and "_parsed_date" in filtered.columns:
            active_dates = filtered["_parsed_date"].dropna()
            if not active_dates.empty:
                min_date_act = active_dates.min().strftime('%Y-%m-%d')
                max_date_act = active_dates.max().strftime('%Y-%m-%d')

        filter_meta = FilterMetadata(
            available_regions=available_regions,
            available_categories=available_categories,
            available_segments=available_segments,
            available_payment_methods=available_payment_methods,
            available_products=available_products,
            capability_messages=(
                ["Order counts and average order value are unavailable because Order_ID was not detected."]
                if not order_id_col else []
            ),
            min_date_available=min_date_avail,
            max_date_available=max_date_avail,
            min_date_active=min_date_act,
            max_date_active=max_date_act,
            total_dataset_rows=total_rows,
            filtered_rows=filtered_count,
            currency_symbol="₹"
        )

        # Graceful empty results handling
        if filtered_count == 0:
            return ExecutiveOverviewResponse(
                kpis=KPISummary(
                    total_sales=0.0,
                    total_profit=0.0,
                    total_orders=0 if order_id_col else None,
                    overall_profit_margin=0.0,
                    average_order_value=0.0 if order_id_col else None,
                    loss_making_orders_count=0 if order_id_col else None,
                    profitable_orders_count=0 if order_id_col else None
                ),
                monthly_trend=[],
                sales_by_category=[],
                profit_by_region=[],
                segment_performance=[],
                filter_metadata=filter_meta
            )

        # --- CALCULATE KPIS ---
        tot_sales = float(filtered[sales_col].sum())
        tot_profit = float(filtered[profit_col].sum())
        
        tot_orders = cls._distinct_orders(filtered, order_id_col)

        # Overall profit margin: SUM(Profit) / SUM(Sales) * 100
        overall_margin = round((tot_profit / tot_sales) * 100, 2) if tot_sales != 0 else 0.0

        # Average Order Value: SUM(Sales) / DISTINCTCOUNT(Order_ID)
        aov = (
            round(tot_sales / tot_orders, 2) if tot_orders > 0 else 0.0
        ) if tot_orders is not None else None

        if order_id_col:
            order_profits = filtered[[order_id_col, profit_col]].copy()
            order_profits["_profit"] = cls._as_numeric(order_profits[profit_col])
            order_totals = order_profits.groupby(order_id_col, dropna=True)["_profit"].sum()
            loss_orders: Optional[int] = int((order_totals < 0).sum())
            profit_orders: Optional[int] = int((order_totals >= 0).sum())
        else:
            loss_orders = None
            profit_orders = None

        kpis = KPISummary(
            total_sales=round(tot_sales, 2),
            total_profit=round(tot_profit, 2),
            total_orders=tot_orders,
            overall_profit_margin=overall_margin,
            average_order_value=aov,
            loss_making_orders_count=loss_orders,
            profitable_orders_count=profit_orders
        )

        # --- CHART 1: MONTHLY SALES TREND ---
        monthly_trend: list[MonthlyTrendPoint] = []
        if date_col and "_parsed_date" in filtered.columns:
            valid_month_df = filtered.dropna(subset=["_parsed_date"]).copy()
            if not valid_month_df.empty:
                valid_month_df["month_period"] = valid_month_df["_parsed_date"].dt.to_period("M")
                
                agg_dict = {sales_col: "sum", profit_col: "sum"}
                if order_id_col:
                    agg_dict[order_id_col] = "nunique"

                monthly_grp = valid_month_df.groupby("month_period").agg(agg_dict).reset_index()
                monthly_grp = monthly_grp.sort_values("month_period")

                for _, row in monthly_grp.iterrows():
                    period = row["month_period"]
                    m_key = str(period)
                    # Label format e.g. "May 2026"
                    m_label = period.strftime("%b %Y")
                    m_sales = float(row[sales_col])
                    m_profit = float(row[profit_col])
                    m_orders = int(row[order_id_col]) if order_id_col else None
                    m_margin = round((m_profit / m_sales) * 100, 2) if m_sales != 0 else 0.0

                    monthly_trend.append(MonthlyTrendPoint(
                        month_key=m_key,
                        month_label=m_label,
                        sales=round(m_sales, 2),
                        profit=round(m_profit, 2),
                        orders=m_orders,
                        profit_margin=m_margin
                    ))

        # --- CHART 2: SALES BY CATEGORY ---
        sales_by_category: list[CategoryPerformancePoint] = []
        if category_col:
            cat_agg = {sales_col: "sum", profit_col: "sum"}
            if order_id_col:
                cat_agg[order_id_col] = "nunique"

            cat_df = filtered.groupby(category_col).agg(cat_agg).reset_index()
            cat_df = cat_df.sort_values(sales_col, ascending=False)

            for _, row in cat_df.iterrows():
                c_name = str(row[category_col])
                c_sales = float(row[sales_col])
                c_profit = float(row[profit_col])
                c_margin = round((c_profit / c_sales) * 100, 2) if c_sales != 0 else 0.0
                c_orders = int(row[order_id_col]) if order_id_col else None

                sales_by_category.append(CategoryPerformancePoint(
                    category=c_name,
                    sales=round(c_sales, 2),
                    profit=round(c_profit, 2),
                    profit_margin=c_margin,
                    orders=c_orders
                ))

        # --- CHART 3: PROFIT BY REGION ---
        profit_by_region: list[RegionProfitPoint] = []
        if region_col:
            reg_agg = {profit_col: "sum", sales_col: "sum"}
            if order_id_col:
                reg_agg[order_id_col] = "nunique"

            reg_df = filtered.groupby(region_col).agg(reg_agg).reset_index()
            reg_df = reg_df.sort_values(profit_col, ascending=False)

            for _, row in reg_df.iterrows():
                r_name = str(row[region_col])
                r_profit = float(row[profit_col])
                r_sales = float(row[sales_col])
                r_margin = round((r_profit / r_sales) * 100, 2) if r_sales != 0 else 0.0
                r_orders = int(row[order_id_col]) if order_id_col else None

                profit_by_region.append(RegionProfitPoint(
                    region=r_name,
                    profit=round(r_profit, 2),
                    sales=round(r_sales, 2),
                    profit_margin=r_margin,
                    orders=r_orders,
                    is_positive=(r_profit >= 0)
                ))

        # --- CHART 4: CUSTOMER SEGMENT PERFORMANCE ---
        segment_performance: list[SegmentPerformancePoint] = []
        if segment_col:
            seg_agg = {sales_col: "sum", profit_col: "sum"}
            if order_id_col:
                seg_agg[order_id_col] = "nunique"

            seg_df = filtered.groupby(segment_col).agg(seg_agg).reset_index()
            seg_df = seg_df.sort_values(sales_col, ascending=False)

            for _, row in seg_df.iterrows():
                s_name = str(row[segment_col])
                s_sales = float(row[sales_col])
                s_profit = float(row[profit_col])
                s_margin = round((s_profit / s_sales) * 100, 2) if s_sales != 0 else 0.0
                s_orders = int(row[order_id_col]) if order_id_col else None
                s_share = round((s_sales / tot_sales) * 100, 2) if tot_sales > 0 else 0.0

                segment_performance.append(SegmentPerformancePoint(
                    segment=s_name,
                    sales=round(s_sales, 2),
                    profit=round(s_profit, 2),
                    profit_margin=s_margin,
                    orders=s_orders,
                    share_percentage=s_share
                ))

        return ExecutiveOverviewResponse(
            kpis=kpis,
            monthly_trend=monthly_trend,
            sales_by_category=sales_by_category,
            profit_by_region=profit_by_region,
            segment_performance=segment_performance,
            filter_metadata=filter_meta
        )

    @classmethod
    def compute_revenue(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None,
    ) -> RevenueResponse:
        filtered, metadata = cls._apply_phase_filters(df, filters)
        sales_col = cls._resolve_column(filtered, "sales")
        profit_col = cls._resolve_column(filtered, "profit")
        order_id_col = cls._resolve_column(filtered, "order_id")
        category_col = cls._resolve_column(filtered, "category")
        product_col = cls._resolve_column(filtered, "product")
        payment_col = cls._resolve_column(filtered, "payment_method")
        quantity_col = cls._resolve_column(filtered, "quantity")

        if filtered.empty or not sales_col or not profit_col:
            sales = 0.0
            profit = 0.0
            quantity = 0.0
            total_orders = 0 if order_id_col else None
        else:
            sales_values = cls._as_numeric(filtered[sales_col])
            profit_values = cls._as_numeric(filtered[profit_col])
            sales = float(sales_values.sum())
            profit = float(profit_values.sum())
            quantity = float(cls._as_numeric(filtered[quantity_col]).sum()) if quantity_col else 0.0
            total_orders = cls._distinct_orders(filtered, order_id_col)

        kpis = RevenueKPIs(
            total_sales=round(sales, 2),
            total_profit=round(profit, 2),
            total_orders=total_orders,
            total_quantity=round(quantity, 2),
            average_order_value=(
                round(sales / total_orders, 2) if total_orders > 0 else 0.0
            ) if total_orders is not None else None,
            overall_profit_margin=cls._weighted_margin(profit, sales),
        )

        monthly_trend: list[RevenueTrendPoint] = []
        weekly_trend: list[RevenueTrendPoint] = []
        if not filtered.empty and sales_col and profit_col and "_parsed_date" in filtered.columns:
            trend_df = filtered.dropna(subset=["_parsed_date"]).copy()
            if not trend_df.empty:
                trend_df["_sales"] = cls._as_numeric(trend_df[sales_col])
                trend_df["_profit"] = cls._as_numeric(trend_df[profit_col])

                trend_df["_month"] = trend_df["_parsed_date"].dt.to_period("M")
                monthly = trend_df.groupby("_month").agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    monthly_orders = trend_df.groupby("_month")[order_id_col].nunique()
                    monthly = monthly.merge(
                        monthly_orders.rename("orders"),
                        left_on="_month",
                        right_index=True,
                    )
                else:
                    monthly["orders"] = None

                for row in monthly.sort_values("_month").itertuples(index=False):
                    monthly_trend.append(RevenueTrendPoint(
                        period_key=str(row._0),
                        period_label=row._0.strftime("%b %Y"),
                        sales=round(float(row.sales), 2),
                        profit=round(float(row.profit), 2),
                        orders=int(row.orders) if order_id_col else None,
                        profit_margin=cls._weighted_margin(float(row.profit), float(row.sales)),
                    ))

                trend_df["_week"] = trend_df["_parsed_date"].dt.to_period("W-SUN")
                weekly = trend_df.groupby("_week").agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    weekly_orders = trend_df.groupby("_week")[order_id_col].nunique()
                    weekly = weekly.merge(
                        weekly_orders.rename("orders"),
                        left_on="_week",
                        right_index=True,
                    )
                else:
                    weekly["orders"] = None

                for row in weekly.sort_values("_week").itertuples(index=False):
                    period = row._0
                    week_start = period.start_time
                    week_end = week_start + timedelta(days=6)
                    weekly_trend.append(RevenueTrendPoint(
                        period_key=week_start.strftime("%G-W%V"),
                        period_label=f"{week_start.strftime('%d %b %Y')} - {week_end.strftime('%d %b %Y')}",
                        sales=round(float(row.sales), 2),
                        profit=round(float(row.profit), 2),
                        orders=int(row.orders) if order_id_col else None,
                        profit_margin=cls._weighted_margin(float(row.profit), float(row.sales)),
                    ))

        top_products: list[TopProductPoint] = []
        category_contribution: list[CategoryRevenuePoint] = []
        payment_performance: list[PaymentPerformancePoint] = []
        quantity_revenue: list[QuantityRevenuePoint] = []

        if not filtered.empty and sales_col and profit_col:
            work = filtered.copy()
            work["_sales"] = cls._as_numeric(work[sales_col])
            work["_profit"] = cls._as_numeric(work[profit_col])

            if product_col:
                product_agg = work.groupby(product_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if quantity_col:
                    quantity_agg = work.groupby(product_col, dropna=False)[quantity_col].apply(
                        lambda s: float(cls._as_numeric(s).sum())
                    ).reset_index(name="quantity")
                    product_agg = product_agg.merge(quantity_agg, on=product_col)
                else:
                    product_agg["quantity"] = 0.0
                if order_id_col:
                    order_agg = work.groupby(product_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    product_agg = product_agg.merge(order_agg, on=product_col)
                else:
                    product_agg["orders"] = None

                product_agg = product_agg.sort_values("sales", ascending=False)
                for row in product_agg.itertuples(index=False):
                    name = str(getattr(row, product_col))
                    point = TopProductPoint(
                        product=name,
                        sales=round(float(row.sales), 2),
                        profit=round(float(row.profit), 2),
                        quantity=round(float(row.quantity), 2),
                        orders=int(row.orders) if order_id_col else None,
                        profit_margin=cls._weighted_margin(float(row.profit), float(row.sales)),
                    )
                    top_products.append(point)
                    quantity_revenue.append(QuantityRevenuePoint(
                        product=name,
                        quantity=round(float(row.quantity), 2),
                        sales=round(float(row.sales), 2),
                        profit=round(float(row.profit), 2),
                        orders=int(row.orders) if order_id_col else None,
                        profit_margin=point.profit_margin,
                    ))
                top_products = top_products[:10]

            if category_col:
                category_agg = work.groupby(category_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    order_agg = work.groupby(category_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    category_agg = category_agg.merge(order_agg, on=category_col)
                else:
                    category_agg["orders"] = None
                for row in category_agg.sort_values("sales", ascending=False).itertuples(index=False):
                    row_sales = float(row.sales)
                    row_profit = float(row.profit)
                    category_contribution.append(CategoryRevenuePoint(
                        category=str(getattr(row, category_col)),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        orders=int(row.orders) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                        sales_contribution_pct=round((row_sales / sales) * 100, 2) if sales != 0 else 0.0,
                    ))

            if payment_col:
                payment_agg = work.groupby(payment_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    order_agg = work.groupby(payment_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    payment_agg = payment_agg.merge(order_agg, on=payment_col)
                else:
                    payment_agg["orders"] = None
                for row in payment_agg.sort_values("sales", ascending=False).itertuples(index=False):
                    row_sales = float(row.sales)
                    row_profit = float(row.profit)
                    payment_performance.append(PaymentPerformancePoint(
                        payment_method=str(getattr(row, payment_col)),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        orders=int(row.orders) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                        sales_contribution_pct=round((row_sales / sales) * 100, 2) if sales != 0 else 0.0,
                    ))

        return RevenueResponse(
            kpis=kpis,
            monthly_trend=monthly_trend,
            weekly_trend=weekly_trend,
            top_products=top_products,
            category_contribution=category_contribution,
            payment_performance=payment_performance,
            quantity_revenue=quantity_revenue,
            filter_metadata=cls._filter_metadata(metadata),
        )

    @classmethod
    def compute_profitability(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None,
    ) -> ProfitabilityResponse:
        filtered, metadata = cls._apply_phase_filters(df, filters)
        sales_col = cls._resolve_column(filtered, "sales")
        profit_col = cls._resolve_column(filtered, "profit")
        order_id_col = cls._resolve_column(filtered, "order_id")
        category_col = cls._resolve_column(filtered, "category")
        product_col = cls._resolve_column(filtered, "product")
        region_col = cls._resolve_column(filtered, "region")
        discount_col = cls._resolve_column(filtered, "discount")

        if filtered.empty or not sales_col or not profit_col:
            sales = 0.0
            profit = 0.0
            loss_order_count = 0 if order_id_col else None
            profitable_order_count = 0 if order_id_col else None
            loss_row_count = 0
        else:
            sales_values = cls._as_numeric(filtered[sales_col])
            profit_values = cls._as_numeric(filtered[profit_col])
            sales = float(sales_values.sum())
            profit = float(profit_values.sum())
            loss_row_count = int((profit_values < 0).sum())

            if order_id_col:
                order_frame = pd.DataFrame({
                    "_order_id": filtered[order_id_col],
                    "_profit": profit_values,
                }).dropna(subset=["_order_id"])
                order_totals = order_frame.groupby("_order_id", dropna=True)["_profit"].sum()
                loss_order_count = int((order_totals < 0).sum())
                profitable_order_count = int((order_totals >= 0).sum())
            else:
                loss_order_count = None
                profitable_order_count = None

        kpis = ProfitabilityKPIs(
            total_sales=round(sales, 2),
            total_profit=round(profit, 2),
            overall_profit_margin=cls._weighted_margin(profit, sales),
            loss_making_order_count=loss_order_count,
            profitable_order_count=profitable_order_count,
            loss_making_row_count=loss_row_count,
        )

        profit_margin_by_category: list[CategoryProfitabilityPoint] = []
        profit_by_product: list[ProductProfitabilityPoint] = []
        loss_making_orders: list[LossMakingOrderPoint] = []
        discount_profitability: list[DiscountProfitabilityPoint] = []
        regional_profitability: list[RegionalProfitabilityPoint] = []

        if not filtered.empty and sales_col and profit_col:
            work = filtered.copy()
            work["_sales"] = cls._as_numeric(work[sales_col])
            work["_profit"] = cls._as_numeric(work[profit_col])
            work["_is_negative_profit_transaction"] = work["_profit"] < 0

            if category_col:
                category_agg = work.groupby(category_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    order_agg = work.groupby(category_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    category_agg = category_agg.merge(order_agg, on=category_col)
                else:
                    category_agg["orders"] = None
                for _, row in category_agg.sort_values("profit", ascending=False).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    profit_margin_by_category.append(CategoryProfitabilityPoint(
                        category=str(row[category_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        orders=int(row["orders"]) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                    ))

            if product_col:
                product_agg = work.groupby(product_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                    negative_profit_transaction_rows=("_is_negative_profit_transaction", "sum"),
                ).reset_index()
                if quantity_col := cls._resolve_column(work, "quantity"):
                    quantity_agg = work.groupby(product_col, dropna=False)[quantity_col].apply(
                        lambda s: float(cls._as_numeric(s).sum())
                    ).reset_index(name="quantity")
                    product_agg = product_agg.merge(quantity_agg, on=product_col)
                else:
                    product_agg["quantity"] = 0.0
                if order_id_col:
                    order_agg = work.groupby(product_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    product_agg = product_agg.merge(order_agg, on=product_col)
                else:
                    product_agg["orders"] = None

                for _, row in product_agg.sort_values("profit", ascending=False).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    profit_by_product.append(ProductProfitabilityPoint(
                        product=str(row[product_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        quantity=round(float(row["quantity"]), 2),
                        orders=int(row["orders"]) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                        negative_profit_transaction_rows=int(row["negative_profit_transaction_rows"]),
                    ))

            if order_id_col:
                order_frame = work[[order_id_col, "_sales", "_profit"]].copy()
                order_frame["_order_id"] = order_frame[order_id_col].fillna("").astype(str)
                order_totals = order_frame.groupby("_order_id", dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                for _, row in order_totals[order_totals["profit"] < 0].sort_values("profit").head(100).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    loss_making_orders.append(LossMakingOrderPoint(
                        order_id=str(row["_order_id"]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                    ))

            if discount_col:
                discount_values = cls._as_numeric(work[discount_col])
                work["_discount"] = discount_values
                buckets = [
                    ("0%", discount_values <= 0),
                    (">0%-10%", (discount_values > 0) & (discount_values <= 10)),
                    (">10%-20%", (discount_values > 10) & (discount_values <= 20)),
                    (">20%-30%", (discount_values > 20) & (discount_values <= 30)),
                    (">30%", discount_values > 30),
                ]
                for bucket_name, mask in buckets:
                    bucket = work.loc[mask]
                    if bucket.empty:
                        continue
                    bucket_sales = float(bucket["_sales"].sum())
                    bucket_profit = float(bucket["_profit"].sum())
                    bucket_discount = float(bucket["_discount"].mean())
                    bucket_orders = cls._distinct_orders(bucket, order_id_col)
                    discount_profitability.append(DiscountProfitabilityPoint(
                        discount_bucket=bucket_name,
                        sales=round(bucket_sales, 2),
                        profit=round(bucket_profit, 2),
                        orders=bucket_orders,
                        profit_margin=cls._weighted_margin(bucket_profit, bucket_sales),
                        average_discount=round(bucket_discount, 2),
                    ))

            if region_col:
                region_agg = work.groupby(region_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    order_agg = work.groupby(region_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    region_agg = region_agg.merge(order_agg, on=region_col)
                else:
                    region_agg["orders"] = None
                for _, row in region_agg.sort_values("profit", ascending=False).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    regional_profitability.append(RegionalProfitabilityPoint(
                        region=str(row[region_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        orders=int(row["orders"]) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                    ))

        loss_making_products = [
            point for point in profit_by_product if point.profit < 0
        ]
        most_profitable_products = sorted(
            profit_by_product,
            key=lambda point: point.profit,
            reverse=True,
        )[:10]

        return ProfitabilityResponse(
            kpis=kpis,
            profit_margin_by_category=profit_margin_by_category,
            profit_by_product=profit_by_product,
            most_profitable_products=most_profitable_products,
            loss_making_products=sorted(loss_making_products, key=lambda point: point.profit),
            loss_making_orders=loss_making_orders,
            discount_profitability=discount_profitability,
            regional_profitability=regional_profitability,
            discount_association_note=(
                "Discount values are compared using observed aggregates. "
                "These associations do not establish that discounts cause profitability changes."
            ),
            filter_metadata=cls._filter_metadata(metadata),
        )

    @classmethod
    def compute_customer_intelligence(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None,
    ) -> CustomerIntelligenceResponse:
        filtered, metadata = cls._apply_phase_filters(df, filters)
        sales_col = cls._resolve_column(filtered, "sales")
        profit_col = cls._resolve_column(filtered, "profit")
        order_id_col = cls._resolve_column(filtered, "order_id")
        segment_col = cls._resolve_column(filtered, "customer_segment")
        category_col = cls._resolve_column(filtered, "category")
        payment_col = cls._resolve_column(filtered, "payment_method")
        product_col = cls._resolve_column(filtered, "product")
        weekday_col = cls._resolve_column(filtered, "day_of_week")
        capability_messages = list(metadata["capability_messages"])
        capability_messages.extend(cls._missing_dimension_messages(
            filtered,
            [
                ("customer_segment", "Customer Segment"),
                ("category", "Segment × Category"),
                ("payment_method", "Segment × Payment Method"),
                ("day_of_week", "Day-of-week purchasing pattern"),
                ("product", "Segment-level product"),
            ],
        ))

        customer_id_col = cls._resolve_column(filtered, "customer_id")
        if not customer_id_col:
            capability_messages.append(
                "Individual-customer RFM, CLV, retention and repeat-customer metrics are unavailable because Customer_ID was not detected."
            )
        else:
            capability_messages.append(
                "This endpoint reports customer-segment aggregates only; it does not calculate individual-customer metrics."
            )

        segment_performance: list[CustomerSegmentPoint] = []
        segment_category_performance: list[SegmentCategoryPoint] = []
        segment_payment_preferences: list[SegmentPaymentPreferencePoint] = []
        weekday_purchasing: list[SegmentWeekdayPoint] = []
        segment_product_performance: list[SegmentProductPoint] = []

        if not sales_col or not profit_col:
            capability_messages.append(
                "Customer profitability analytics are unavailable because Sales or Profit was not detected."
            )
        elif not filtered.empty:
            work = filtered.copy()
            work["_sales"] = cls._as_numeric(work[sales_col])
            work["_profit"] = cls._as_numeric(work[profit_col])
            total_sales = float(work["_sales"].sum())

            if segment_col:
                segment_agg = cls._aggregate_financial_groups(work, [segment_col], order_id_col)
                segment_order_totals = {}
                for _, row in segment_agg.sort_values("sales", ascending=False).iterrows():
                    segment = str(row[segment_col])
                    segment_sales = float(row["sales"])
                    segment_profit = float(row["profit"])
                    segment_orders = int(row["orders"]) if order_id_col else None
                    if segment_orders is not None:
                        segment_order_totals[segment] = segment_orders
                    segment_performance.append(CustomerSegmentPoint(
                        segment=segment,
                        sales=round(segment_sales, 2),
                        profit=round(segment_profit, 2),
                        profit_margin=cls._weighted_margin(segment_profit, segment_sales),
                        orders=segment_orders,
                        sales_contribution_pct=round((segment_sales / total_sales) * 100, 2) if total_sales else 0.0,
                    ))

                if category_col:
                    category_agg = cls._aggregate_financial_groups(
                        work, [segment_col, category_col], order_id_col
                    )
                    for _, row in category_agg.sort_values(
                        [segment_col, "sales"], ascending=[True, False]
                    ).iterrows():
                        row_sales = float(row["sales"])
                        row_profit = float(row["profit"])
                        segment_category_performance.append(SegmentCategoryPoint(
                            segment=str(row[segment_col]),
                            category=str(row[category_col]),
                            sales=round(row_sales, 2),
                            profit=round(row_profit, 2),
                            profit_margin=cls._weighted_margin(row_profit, row_sales),
                            orders=int(row["orders"]) if order_id_col else None,
                        ))

                if payment_col:
                    payment_agg = cls._aggregate_financial_groups(
                        work, [segment_col, payment_col], order_id_col
                    )
                    for _, row in payment_agg.sort_values(
                        [segment_col, "sales"], ascending=[True, False]
                    ).iterrows():
                        row_sales = float(row["sales"])
                        row_profit = float(row["profit"])
                        segment = str(row[segment_col])
                        orders = int(row["orders"]) if order_id_col else None
                        segment_orders = segment_order_totals.get(segment)
                        segment_payment_preferences.append(SegmentPaymentPreferencePoint(
                            segment=segment,
                            payment_method=str(row[payment_col]),
                            sales=round(row_sales, 2),
                            profit=round(row_profit, 2),
                            profit_margin=cls._weighted_margin(row_profit, row_sales),
                            orders=orders,
                            order_share_pct=(
                                round((orders / segment_orders) * 100, 2)
                                if orders is not None and segment_orders
                                else None
                            ),
                        ))

                if weekday_col:
                    weekday_agg = cls._aggregate_financial_groups(
                        work, [segment_col, weekday_col], order_id_col
                    )
                    weekday_order = {
                        day: index for index, day in enumerate(
                            ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
                        )
                    }
                    weekday_rows = sorted(
                        weekday_agg.to_dict("records"),
                        key=lambda row: (
                            weekday_order.get(str(row[weekday_col]), len(weekday_order)),
                            str(row[weekday_col]),
                            str(row[segment_col]),
                        ),
                    )
                    for row in weekday_rows:
                        row_sales = float(row["sales"])
                        row_profit = float(row["profit"])
                        weekday_purchasing.append(SegmentWeekdayPoint(
                            segment=str(row[segment_col]),
                            day_of_week=str(row[weekday_col]),
                            sales=round(row_sales, 2),
                            profit=round(row_profit, 2),
                            profit_margin=cls._weighted_margin(row_profit, row_sales),
                            orders=int(row["orders"]) if order_id_col else None,
                        ))

                if product_col:
                    product_agg = cls._aggregate_financial_groups(
                        work, [segment_col, product_col], order_id_col
                    )
                    for _, row in product_agg.sort_values(
                        [segment_col, "sales"], ascending=[True, False]
                    ).iterrows():
                        row_sales = float(row["sales"])
                        row_profit = float(row["profit"])
                        segment_product_performance.append(SegmentProductPoint(
                            segment=str(row[segment_col]),
                            product=str(row[product_col]),
                            sales=round(row_sales, 2),
                            profit=round(row_profit, 2),
                            profit_margin=cls._weighted_margin(row_profit, row_sales),
                            orders=int(row["orders"]) if order_id_col else None,
                        ))

        return CustomerIntelligenceResponse(
            segment_performance=segment_performance,
            segment_category_performance=segment_category_performance,
            segment_payment_preferences=segment_payment_preferences,
            weekday_purchasing=weekday_purchasing,
            segment_product_performance=segment_product_performance,
            capability_messages=list(dict.fromkeys(capability_messages)),
            filter_metadata=cls._filter_metadata(metadata),
        )

    @classmethod
    def compute_regional_performance(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None,
    ) -> RegionalPerformanceResponse:
        filtered, metadata = cls._apply_phase_filters(df, filters)
        sales_col = cls._resolve_column(filtered, "sales")
        profit_col = cls._resolve_column(filtered, "profit")
        order_id_col = cls._resolve_column(filtered, "order_id")
        region_col = cls._resolve_column(filtered, "region")
        city_col = cls._resolve_column(filtered, "city")
        category_col = cls._resolve_column(filtered, "category")
        capability_messages = list(metadata["capability_messages"])
        capability_messages.extend(cls._missing_dimension_messages(
            filtered,
            [
                ("region", "Region"),
                ("city", "City"),
                ("category", "Region × Category"),
            ],
        ))
        if not cls._resolve_column(filtered, "state"):
            capability_messages.append(
                "State and boundary data are unavailable; regional results use Region and City without a map."
            )
        if not sales_col or not profit_col:
            capability_messages.append(
                "Regional profitability analytics are unavailable because Sales or Profit was not detected."
            )

        region_performance: list[RegionalPerformancePoint] = []
        city_sales_ranking: list[CityPerformancePoint] = []
        city_profitability_ranking: list[CityPerformancePoint] = []
        region_category_performance: list[RegionCategoryPoint] = []

        if sales_col and profit_col and not filtered.empty:
            work = filtered.copy()
            work["_sales"] = cls._as_numeric(work[sales_col])
            work["_profit"] = cls._as_numeric(work[profit_col])
            total_sales = float(work["_sales"].sum())

            if region_col:
                region_agg = cls._aggregate_financial_groups(work, [region_col], order_id_col)
                for _, row in region_agg.sort_values("sales", ascending=False).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    region_performance.append(RegionalPerformancePoint(
                        region=str(row[region_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                        orders=int(row["orders"]) if order_id_col else None,
                        revenue_contribution_pct=round((row_sales / total_sales) * 100, 2) if total_sales else 0.0,
                    ))

            if city_col:
                city_agg = cls._aggregate_financial_groups(work, [city_col], order_id_col)
                city_points = [
                    CityPerformancePoint(
                        city=str(row[city_col]),
                        sales=round(float(row["sales"]), 2),
                        profit=round(float(row["profit"]), 2),
                        profit_margin=cls._weighted_margin(float(row["profit"]), float(row["sales"])),
                        orders=int(row["orders"]) if order_id_col else None,
                    )
                    for _, row in city_agg.iterrows()
                ]
                city_sales_ranking = sorted(
                    city_points, key=lambda point: (-point.sales, point.city.casefold())
                )
                city_profitability_ranking = sorted(
                    city_points, key=lambda point: (-point.profit, point.city.casefold())
                )

            if region_col and category_col:
                region_category_agg = cls._aggregate_financial_groups(
                    work, [region_col, category_col], order_id_col
                )
                for _, row in region_category_agg.sort_values(
                    [region_col, category_col]
                ).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    region_category_performance.append(RegionCategoryPoint(
                        region=str(row[region_col]),
                        category=str(row[category_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                        orders=int(row["orders"]) if order_id_col else None,
                    ))

        return RegionalPerformanceResponse(
            region_performance=region_performance,
            city_sales_ranking=city_sales_ranking,
            city_profitability_ranking=city_profitability_ranking,
            region_category_performance=region_category_performance,
            capability_messages=list(dict.fromkeys(capability_messages)),
            filter_metadata=cls._filter_metadata(metadata),
        )

    @staticmethod
    def validate_insights_date_filters(
        filters: Optional[ExecutiveFilterRequest],
    ) -> None:
        if filters is None:
            return

        parsed_dates: dict[str, date] = {}
        for field_name in ("start_date", "end_date"):
            value = getattr(filters, field_name)
            if value is None:
                continue
            try:
                parsed = date.fromisoformat(value)
            except ValueError as exc:
                raise ValueError(
                    f"{field_name} must be a valid ISO date in YYYY-MM-DD format."
                ) from exc
            if parsed.isoformat() != value:
                raise ValueError(
                    f"{field_name} must be a valid ISO date in YYYY-MM-DD format."
                )
            parsed_dates[field_name] = parsed

        if (
            "start_date" in parsed_dates
            and "end_date" in parsed_dates
            and parsed_dates["start_date"] > parsed_dates["end_date"]
        ):
            raise ValueError("start_date must be on or before end_date.")

    @staticmethod
    def _insight_date_scope(
        filters: Optional[ExecutiveFilterRequest],
        metadata: dict,
    ) -> InsightDateScope:
        dataset_start = metadata.get("min_date_available")
        dataset_end = metadata.get("max_date_available")
        selected_start = filters.start_date if filters and filters.start_date else dataset_start
        selected_end = filters.end_date if filters and filters.end_date else dataset_end

        partial_months: list[str] = []
        if selected_start and selected_end and dataset_start and dataset_end:
            effective_start = max(date.fromisoformat(selected_start), date.fromisoformat(dataset_start))
            effective_end = min(date.fromisoformat(selected_end), date.fromisoformat(dataset_end))
            if effective_start <= effective_end:
                for period in pd.period_range(effective_start, effective_end, freq="M"):
                    if (
                        effective_start > period.start_time.date()
                        or effective_end < period.end_time.date()
                    ):
                        partial_months.append(str(period))

        return InsightDateScope(
            requested_start_date=filters.start_date if filters else None,
            requested_end_date=filters.end_date if filters else None,
            selected_start_date=selected_start,
            selected_end_date=selected_end,
            observed_start_date=metadata.get("min_date_active"),
            observed_end_date=metadata.get("max_date_active"),
            partial_months=partial_months,
        )

    @staticmethod
    def _period_date_scope(
        scope: InsightDateScope,
        period: pd.Period,
    ) -> InsightDateScope:
        values = scope.model_dump()
        values["period_start_date"] = period.start_time.strftime("%Y-%m-%d")
        values["period_end_date"] = period.end_time.strftime("%Y-%m-%d")
        return InsightDateScope(**values)

    @staticmethod
    def _insight_metric(
        name: str,
        value: float | int | str | None,
        unit: str,
        denominator: float | int | None = None,
        denominator_label: Optional[str] = None,
    ) -> InsightMetric:
        if isinstance(value, float) and np.isfinite(value):
            value = round(value, 4 if unit == "correlation" else 2)
        return InsightMetric(
            name=name,
            value=value,
            unit=unit,
            denominator=round(denominator, 2) if isinstance(denominator, float) else denominator,
            denominator_label=denominator_label,
        )

    @staticmethod
    def _insight_evidence(
        sample_size: int,
        sample_unit: str,
        metrics: list[InsightMetric],
        method: str,
        formula: str,
        date_scope: InsightDateScope,
        dimensions: Optional[dict[str, str]] = None,
        limitations: Optional[list[str]] = None,
    ) -> InsightEvidence:
        return InsightEvidence(
            sample_size=max(0, int(sample_size)),
            sample_unit=sample_unit,
            metrics=metrics,
            calculation_method=method,
            formula=formula,
            supporting_dimensions=dimensions or {},
            date_scope=date_scope,
            limitations=limitations or [],
        )

    @staticmethod
    def _format_currency(value: float) -> str:
        return f"₹{value:,.2f}"

    @classmethod
    def _insight_group_aggregates(
        cls,
        work: pd.DataFrame,
        dimension_col: str,
        order_id_col: Optional[str],
    ) -> pd.DataFrame:
        grouped = work.groupby(dimension_col, dropna=True)
        aggregated = grouped.agg(
            sales=("_sales", "sum"),
            profit=("_profit", "sum"),
            transaction_rows=("_sales", "size"),
            negative_profit_rows=("_negative_profit", "sum"),
        ).reset_index()
        if order_id_col:
            order_counts = (
                grouped[order_id_col]
                .nunique(dropna=True)
                .rename("orders")
                .reset_index()
            )
            aggregated = aggregated.merge(order_counts, on=dimension_col)
            aggregated["_sample_size"] = aggregated["orders"].astype(int)
            aggregated["_sample_unit"] = "distinct orders"
        else:
            aggregated["orders"] = np.nan
            aggregated["_sample_size"] = aggregated["transaction_rows"].astype(int)
            aggregated["_sample_unit"] = "transaction rows"
        aggregated["_name"] = aggregated[dimension_col].astype(str)
        aggregated["_margin"] = [
            cls._weighted_margin(float(profit), float(sales))
            for profit, sales in zip(aggregated["profit"], aggregated["sales"])
        ]
        return aggregated

    @classmethod
    def _leader_insights(
        cls,
        groups: pd.DataFrame,
        dimension_key: str,
        dimension_label: str,
        order_id_col: Optional[str],
        total_sales: float,
        total_orders: Optional[int],
        date_scope: InsightDateScope,
    ) -> list[BusinessInsight]:
        if len(groups) < 2:
            return []

        insights: list[BusinessInsight] = []
        order_caveat = (
            []
            if order_id_col
            else ["Order_ID was not detected; group sample sizes use transaction rows."]
        )
        for metric_key, metric_label, metric_column in (
            ("sales", "Sales", "sales"),
            ("profit", "Profit", "profit"),
            ("margin", "weighted profit margin", "_margin"),
        ):
            candidates = groups
            if metric_key == "margin":
                candidates = groups[groups["sales"] != 0]
            if candidates.empty:
                continue
            ranked = candidates.sort_values(
                [metric_column, "_name"],
                ascending=[False, True],
                kind="mergesort",
            )
            leader = ranked.iloc[0]
            runner_up = ranked.iloc[1] if len(ranked) > 1 else None
            leader_value = float(leader[metric_column])
            leader_sales = float(leader["sales"])
            group_orders = int(leader["orders"]) if order_id_col else None
            group_rows = int(leader["transaction_rows"])
            sample_size = int(leader["_sample_size"])
            group_name = str(leader["_name"])
            metrics = [
                cls._insight_metric(
                    "sales", leader_sales, "currency",
                    denominator=total_sales,
                    denominator_label="filtered total sales",
                ),
                cls._insight_metric(
                    "sales_contribution_pct",
                    leader_sales / total_sales * 100 if total_sales else 0.0,
                    "percent",
                    denominator=total_sales,
                    denominator_label="filtered total sales",
                ),
                cls._insight_metric("profit", float(leader["profit"]), "currency"),
                cls._insight_metric(
                    "weighted_profit_margin", float(leader["_margin"]), "percent",
                    denominator=leader_sales,
                    denominator_label="group Sales",
                ),
                cls._insight_metric(
                    "distinct_orders", group_orders, "orders",
                    denominator=total_orders,
                    denominator_label="filtered distinct orders",
                ),
                cls._insight_metric("transaction_rows", group_rows, "rows"),
            ]
            if runner_up is not None:
                runner_value = float(runner_up[metric_column])
                metrics.extend([
                    cls._insight_metric("runner_up", str(runner_up["_name"]), "dimension"),
                    cls._insight_metric("runner_up_value", runner_value, metric_key),
                    cls._insight_metric(
                        "difference_from_runner_up",
                        leader_value - runner_value,
                        "percent_points" if metric_key == "margin" else "currency",
                    ),
                ])
            explanation = (
                f"{group_name} has the highest {metric_label} among "
                f"{len(groups)} {dimension_label.lower()} groups at "
            )
            if metric_key == "margin":
                explanation += f"{leader_value:.2f}% weighted margin."
            else:
                explanation += f"{cls._format_currency(leader_value)}."
            if runner_up is not None:
                runner_value = float(runner_up[metric_column])
                explanation += (
                    f" The next group is {str(runner_up['_name'])} at "
                    f"{runner_value:.2f}%."
                    if metric_key == "margin"
                    else (
                        f" The next group is {str(runner_up['_name'])} at "
                        f"{cls._format_currency(runner_value)}."
                    )
                )
            insights.append(BusinessInsight(
                id=f"discovery.{dimension_key}.{metric_key}.leader",
                title=f"{dimension_label} leader by {metric_label}: {group_name}",
                category="discovery",
                explanation=explanation,
                evidence=cls._insight_evidence(
                    sample_size,
                    str(leader["_sample_unit"]),
                    metrics,
                    "Grouped financial aggregation",
                    (
                        "Sales=SUM(Sales); Profit=SUM(Profit); "
                        "weighted margin=SUM(Profit)/SUM(Sales)*100; "
                        "orders=DISTINCTCOUNT(Order_ID)"
                    ),
                    date_scope,
                    {dimension_label: group_name},
                    order_caveat,
                ),
            ))
        return insights

    @classmethod
    def _aggregate_loss_insights(
        cls,
        groups: pd.DataFrame,
        dimension_key: str,
        dimension_label: str,
        order_id_col: Optional[str],
        total_sales: float,
        date_scope: InsightDateScope,
    ) -> tuple[list[BusinessInsight], list[BusinessRecommendation]]:
        risks: list[BusinessInsight] = []
        recommendations: list[BusinessRecommendation] = []
        negative_groups = groups[groups["profit"] < 0].sort_values(
            ["profit", "_name"], ascending=[True, True], kind="mergesort"
        )
        order_caveat = (
            []
            if order_id_col
            else ["Order_ID was not detected; group sample sizes use transaction rows."]
        )
        for rank, (_, row) in enumerate(negative_groups.iterrows(), start=1):
            group_name = str(row["_name"])
            group_orders = int(row["orders"]) if order_id_col else None
            group_rows = int(row["transaction_rows"])
            insight_id = f"risk.{dimension_key}.aggregate_loss.{rank:03d}"
            risk = BusinessInsight(
                id=insight_id,
                title=f"Negative aggregate profit: {dimension_label} {group_name}",
                category="risk",
                explanation=(
                    f"{group_name} has aggregate Profit of "
                    f"{cls._format_currency(float(row['profit']))} across "
                    f"{group_orders if group_orders is not None else group_rows} "
                    f"{'distinct orders' if order_id_col else 'transaction rows'}."
                ),
                evidence=cls._insight_evidence(
                    int(row["_sample_size"]),
                    str(row["_sample_unit"]),
                    [
                        cls._insight_metric("sales", float(row["sales"]), "currency"),
                        cls._insight_metric(
                            "sales_contribution_pct",
                            float(row["sales"]) / total_sales * 100 if total_sales else 0.0,
                            "percent",
                            denominator=total_sales,
                            denominator_label="filtered total sales",
                        ),
                        cls._insight_metric("aggregate_profit", float(row["profit"]), "currency"),
                        cls._insight_metric(
                            "weighted_profit_margin", float(row["_margin"]), "percent",
                            denominator=float(row["sales"]),
                            denominator_label="group Sales",
                        ),
                        cls._insight_metric("distinct_orders", group_orders, "orders"),
                        cls._insight_metric("transaction_rows", group_rows, "rows"),
                    ],
                    "Group-level aggregation by " + dimension_label,
                    (
                        "aggregate Profit=SUM(Profit); weighted margin="
                        "SUM(Profit)/SUM(Sales)*100"
                    ),
                    date_scope,
                    {dimension_label: group_name},
                    order_caveat,
                ),
            )
            risks.append(risk)
            if order_id_col and group_orders is not None and group_orders >= 20:
                recommendations.append(BusinessRecommendation(
                    id=f"recommendation.aggregate_loss.{dimension_key}.{rank:03d}",
                    title=f"Review negative-profit {dimension_label.lower()} {group_name}",
                    category="recommendation",
                    explanation=(
                        f"Review the underlying profitability drivers for {group_name}; "
                        "the selected data shows negative aggregate Profit. This is an "
                        "investigation recommendation, not a projected recovery."
                    ),
                    evidence=risk.evidence,
                    priority="high",
                    priority_rule="Aggregate Profit < 0 and at least 20 distinct orders.",
                    supporting_insight_ids=[insight_id],
                ))
        return risks, recommendations

    @classmethod
    def _negative_row_insights(
        cls,
        groups: pd.DataFrame,
        dimension_key: str,
        dimension_label: str,
        order_id_col: Optional[str],
        date_scope: InsightDateScope,
    ) -> tuple[list[BusinessInsight], dict[str, str]]:
        negative_groups = groups[groups["negative_profit_rows"] > 0].sort_values(
            ["negative_profit_rows", "_name"],
            ascending=[False, True],
            kind="mergesort",
        )
        risks: list[BusinessInsight] = []
        risk_ids: dict[str, str] = {}
        for rank, (_, row) in enumerate(negative_groups.iterrows(), start=1):
            group_name = str(row["_name"])
            group_rows = int(row["transaction_rows"])
            negative_rows = int(row["negative_profit_rows"])
            group_orders = int(row["orders"]) if order_id_col else None
            insight_id = f"risk.{dimension_key}.negative_rows.{rank:03d}"
            risk_ids[group_name] = insight_id
            risks.append(BusinessInsight(
                id=insight_id,
                title=f"Negative-profit transaction rows: {dimension_label} {group_name}",
                category="risk",
                explanation=(
                    f"{group_name} has {negative_rows} negative-profit transaction rows "
                    f"out of {group_rows} rows ({negative_rows / group_rows * 100:.2f}%). "
                    f"Its aggregate Profit is {cls._format_currency(float(row['profit']))}; "
                    "transaction-row losses are not the same as aggregate losses."
                ),
                evidence=cls._insight_evidence(
                    int(row["_sample_size"]),
                    str(row["_sample_unit"]),
                    [
                        cls._insight_metric(
                            "negative_profit_transaction_rows", negative_rows, "rows",
                            denominator=group_rows,
                            denominator_label="group transaction rows",
                        ),
                        cls._insight_metric(
                            "rank_by_negative_profit_rows", rank, "rank",
                            denominator=len(negative_groups),
                            denominator_label=f"{dimension_label} groups with negative rows",
                        ),
                        cls._insight_metric("transaction_rows", group_rows, "rows"),
                        cls._insight_metric(
                            "negative_row_rate",
                            negative_rows / group_rows * 100,
                            "percent",
                            denominator=group_rows,
                            denominator_label="group transaction rows",
                        ),
                        cls._insight_metric(
                            "aggregate_profit", float(row["profit"]), "currency"
                        ),
                        cls._insight_metric("distinct_orders", group_orders, "orders"),
                    ],
                    "Transaction-level count grouped by " + dimension_label,
                    "negative rows=COUNT(Profit<0); rate=negative rows/transaction rows*100",
                    date_scope,
                    {dimension_label: group_name},
                    [
                        "A negative-profit transaction row does not imply negative aggregate group Profit."
                    ],
                ),
            ))
        return risks, risk_ids

    @classmethod
    def _relative_margin_insights(
        cls,
        groups: pd.DataFrame,
        dimension_key: str,
        dimension_label: str,
        order_id_col: Optional[str],
        total_sales: float,
        date_scope: InsightDateScope,
    ) -> tuple[list[BusinessInsight], list[BusinessRecommendation]]:
        eligible = groups[groups["sales"] > 0].copy()
        if order_id_col:
            eligible = eligible[eligible["orders"] >= 20]
        else:
            eligible = eligible[eligible["transaction_rows"] >= 20]
        if len(eligible) < 2:
            return [], []

        median_sales = float(eligible["sales"].median())
        median_margin = float(eligible["_margin"].median())
        low_margin_groups = eligible[
            (eligible["sales"] >= median_sales)
            & (eligible["_margin"] <= median_margin)
        ].sort_values(["_margin", "sales", "_name"], ascending=[True, False, True])
        risks: list[BusinessInsight] = []
        recommendations: list[BusinessRecommendation] = []
        for rank, (_, row) in enumerate(low_margin_groups.iterrows(), start=1):
            group_name = str(row["_name"])
            sample_size = int(row["_sample_size"])
            group_orders = int(row["orders"]) if order_id_col else None
            group_rows = int(row["transaction_rows"])
            insight_id = f"risk.{dimension_key}.high_sales_low_margin.{rank:03d}"
            risk = BusinessInsight(
                id=insight_id,
                title=f"High-sales, below-median-margin {dimension_label.lower()}: {group_name}",
                category="risk",
                explanation=(
                    f"{group_name} has sales at or above the peer median "
                    f"({cls._format_currency(median_sales)}) and weighted margin "
                    f"{float(row['_margin']):.2f}% at or below the peer median "
                    f"({median_margin:.2f}%). This is a relative comparison, not a "
                    "causal explanation."
                ),
                evidence=cls._insight_evidence(
                    sample_size,
                    str(row["_sample_unit"]),
                    [
                        cls._insight_metric("sales", float(row["sales"]), "currency"),
                        cls._insight_metric(
                            "sales_contribution_pct",
                            float(row["sales"]) / total_sales * 100 if total_sales else 0.0,
                            "percent",
                            denominator=total_sales,
                            denominator_label="filtered total sales",
                        ),
                        cls._insight_metric(
                            "weighted_profit_margin", float(row["_margin"]), "percent",
                            denominator=float(row["sales"]),
                            denominator_label="group Sales",
                        ),
                        cls._insight_metric("peer_median_sales", median_sales, "currency"),
                        cls._insight_metric(
                            "peer_median_weighted_margin", median_margin, "percent"
                        ),
                        cls._insight_metric("distinct_orders", group_orders, "orders"),
                        cls._insight_metric("transaction_rows", group_rows, "rows"),
                    ],
                    "Median comparison across groups with at least 20 orders "
                    if order_id_col
                    else "Median comparison across groups with at least 20 rows",
                    (
                        "high sales: group Sales >= peer median; low margin: "
                        "weighted margin <= peer median"
                    ),
                    date_scope,
                    {dimension_label: group_name},
                    [
                        "Relative medians are descriptive and do not establish cause or forecast improvement."
                    ],
                ),
            )
            risks.append(risk)
            if order_id_col and group_orders is not None and group_orders >= 20:
                recommendations.append(BusinessRecommendation(
                    id=f"recommendation.relative_margin.{dimension_key}.{rank:03d}",
                    title=f"Review margin drivers for {group_name}",
                    category="recommendation",
                    explanation=(
                        f"Review the observed margin drivers for {group_name} before "
                        "changing pricing, discounts, or assortment."
                    ),
                    evidence=risk.evidence,
                    priority="medium",
                    priority_rule=(
                        "Group Sales >= peer median, weighted margin <= peer median, "
                        "and at least 20 distinct orders."
                    ),
                    supporting_insight_ids=[insight_id],
                ))
        return risks, recommendations

    @classmethod
    def _negative_row_rate_recommendations(
        cls,
        groups: pd.DataFrame,
        row_risk_ids: dict[str, str],
        dimension_key: str,
        dimension_label: str,
        order_id_col: Optional[str],
        date_scope: InsightDateScope,
    ) -> list[BusinessRecommendation]:
        if not order_id_col:
            return []
        candidates = groups[groups["transaction_rows"] > 0].copy()
        candidates = candidates[candidates["orders"] >= 20]
        if len(candidates) < 4:
            return []

        rates = candidates["negative_profit_rows"] / candidates["transaction_rows"]
        q1 = float(rates.quantile(0.25))
        q3 = float(rates.quantile(0.75))
        iqr = q3 - q1
        if iqr == 0:
            return []
        upper_fence = q3 + 1.5 * iqr
        candidates = candidates[
            (candidates["negative_profit_rows"] > 0)
            & (
                candidates["negative_profit_rows"] / candidates["transaction_rows"]
                > upper_fence
            )
        ]

        recommendations: list[BusinessRecommendation] = []
        for rank, (_, row) in enumerate(candidates.iterrows(), start=1):
            group_name = str(row["_name"])
            source_id = row_risk_ids.get(group_name)
            if source_id is None:
                continue
            group_rows = int(row["transaction_rows"])
            negative_rows = int(row["negative_profit_rows"])
            recommendations.append(BusinessRecommendation(
                id=f"recommendation.negative_row_rate.{dimension_key}.{rank:03d}",
                title=f"Investigate elevated negative-row rate for {group_name}",
                category="recommendation",
                explanation=(
                    f"The negative-profit transaction-row rate for {group_name} "
                    f"exceeds the peer-group IQR upper fence ({upper_fence * 100:.2f}%). "
                    "Review the transactions; this does not establish an error or cause."
                ),
                evidence=cls._insight_evidence(
                    int(row["orders"]),
                    "distinct orders",
                    [
                        cls._insight_metric(
                            "negative_profit_transaction_rows",
                            negative_rows,
                            "rows",
                            denominator=group_rows,
                            denominator_label="group transaction rows",
                        ),
                        cls._insight_metric(
                            "negative_row_rate",
                            negative_rows / group_rows * 100,
                            "percent",
                            denominator=group_rows,
                            denominator_label="group transaction rows",
                        ),
                        cls._insight_metric("peer_q1_rate", q1 * 100, "percent"),
                        cls._insight_metric("peer_q3_rate", q3 * 100, "percent"),
                        cls._insight_metric(
                            "peer_iqr_upper_fence", upper_fence * 100, "percent"
                        ),
                    ],
                    "Tukey 1.5×IQR on group negative-profit transaction-row rates",
                    "upper fence=Q3+1.5*(Q3-Q1)",
                    date_scope,
                    {dimension_label: group_name},
                    [
                        "Peer-group IQR flags are review candidates, not confirmed errors or fraud."
                    ],
                ),
                priority="low",
                priority_rule=(
                    "At least 20 distinct orders and group negative-row rate exceeds "
                    "the peer-group Tukey 1.5×IQR upper fence."
                ),
                supporting_insight_ids=[source_id],
            ))
        return recommendations

    @classmethod
    def _performance_and_risk_insights(
        cls,
        work: pd.DataFrame,
        dimension_col: Optional[str],
        dimension_key: str,
        dimension_label: str,
        order_id_col: Optional[str],
        total_sales: float,
        total_orders: Optional[int],
        date_scope: InsightDateScope,
    ) -> tuple[list[BusinessInsight], list[BusinessInsight], list[BusinessRecommendation]]:
        if not dimension_col or work.empty:
            return [], [], []

        groups = cls._insight_group_aggregates(work, dimension_col, order_id_col)
        if groups.empty:
            return [], [], []

        discoveries = cls._leader_insights(
            groups,
            dimension_key,
            dimension_label,
            order_id_col,
            total_sales,
            total_orders,
            date_scope,
        )
        aggregate_loss_risks, aggregate_loss_recommendations = (
            cls._aggregate_loss_insights(
                groups,
                dimension_key,
                dimension_label,
                order_id_col,
                total_sales,
                date_scope,
            )
        )
        row_risks, row_risk_ids = cls._negative_row_insights(
            groups,
            dimension_key,
            dimension_label,
            order_id_col,
            date_scope,
        )
        relative_risks, relative_recommendations = cls._relative_margin_insights(
            groups,
            dimension_key,
            dimension_label,
            order_id_col,
            total_sales,
            date_scope,
        )
        rate_recommendations = cls._negative_row_rate_recommendations(
            groups,
            row_risk_ids,
            dimension_key,
            dimension_label,
            order_id_col,
            date_scope,
        )
        risks = aggregate_loss_risks + row_risks + relative_risks
        recommendations = (
            aggregate_loss_recommendations
            + relative_recommendations
            + rate_recommendations
        )
        return discoveries, risks, recommendations

    @classmethod
    def _monthly_insights(
        cls,
        work: pd.DataFrame,
        order_id_col: Optional[str],
        date_scope: InsightDateScope,
    ) -> list[BusinessInsight]:
        dated = work.dropna(subset=["_parsed_date"]).copy()
        if dated.empty:
            return []
        dated["_month"] = dated["_parsed_date"].dt.to_period("M")
        grouped = dated.groupby("_month")
        monthly = grouped.agg(
            sales=("_sales", "sum"),
            profit=("_profit", "sum"),
            transaction_rows=("_sales", "size"),
        )
        if order_id_col:
            monthly = monthly.join(grouped[order_id_col].nunique().rename("orders"))
        else:
            monthly["orders"] = np.nan

        full_months = set(pd.period_range(
            date_scope.selected_start_date,
            date_scope.selected_end_date,
            freq="M",
        ).astype(str)) - set(date_scope.partial_months) if (
            date_scope.selected_start_date and date_scope.selected_end_date
        ) else set()

        insights: list[BusinessInsight] = []
        for period, row in monthly.sort_index().iterrows():
            period_key = str(period)
            sales = float(row["sales"])
            profit = float(row["profit"])
            margin = cls._weighted_margin(profit, sales)
            orders = int(row["orders"]) if order_id_col else None
            sample_size = orders if orders is not None else int(row["transaction_rows"])
            prior_period = period - 1
            prior_row = monthly.loc[prior_period] if prior_period in monthly.index else None
            is_full_month = period_key in full_months
            prior_is_full = str(prior_period) in full_months
            metrics = [
                cls._insight_metric("sales", sales, "currency"),
                cls._insight_metric("profit", profit, "currency"),
                cls._insight_metric(
                    "weighted_profit_margin", margin, "percent",
                    denominator=sales,
                    denominator_label="month Sales",
                ),
                cls._insight_metric("distinct_orders", orders, "orders"),
                cls._insight_metric("transaction_rows", int(row["transaction_rows"]), "rows"),
            ]
            limitations: list[str] = []
            if not is_full_month:
                limitations.append(
                    "Partial boundary month; no full-month period-over-period growth is reported."
                )
            elif prior_row is None or not prior_is_full:
                limitations.append(
                    "No immediately preceding complete month is available for a comparable change."
                )
            else:
                prior_sales = float(prior_row["sales"])
                prior_profit = float(prior_row["profit"])
                if prior_sales > 0:
                    metrics.append(cls._insight_metric(
                        "sales_change_pct",
                        (sales - prior_sales) / prior_sales * 100,
                        "percent",
                        denominator=prior_sales,
                        denominator_label="previous complete month Sales",
                    ))
                if prior_profit > 0:
                    metrics.append(cls._insight_metric(
                        "profit_change_pct",
                        (profit - prior_profit) / prior_profit * 100,
                        "percent",
                        denominator=prior_profit,
                        denominator_label="previous complete month Profit",
                    ))
                metrics.extend([
                    cls._insight_metric("previous_month_sales", prior_sales, "currency"),
                    cls._insight_metric("previous_month_profit", prior_profit, "currency"),
                ])
            period_scope = cls._period_date_scope(date_scope, period)
            label = period.strftime("%B %Y")
            explanation = (
                f"{label} recorded {cls._format_currency(sales)} in Sales and "
                f"{cls._format_currency(profit)} in Profit, with a {margin:.2f}% "
                "weighted profit margin."
            )
            if not is_full_month:
                explanation += " The month is a partial boundary period."
            elif prior_row is not None and prior_is_full:
                explanation += " Comparisons are against the immediately preceding complete month."
            insights.append(BusinessInsight(
                id=f"trend.month.{period_key}",
                title=f"Revenue and profit: {label}",
                category="trend",
                explanation=explanation,
                evidence=cls._insight_evidence(
                    sample_size,
                    "distinct orders" if order_id_col else "transaction rows",
                    metrics,
                    "Calendar-month aggregation",
                    (
                        "Sales=SUM(Sales); Profit=SUM(Profit); "
                        "weighted margin=SUM(Profit)/SUM(Sales)*100; "
                        "orders=DISTINCTCOUNT(Order_ID)"
                    ),
                    period_scope,
                    {"Month": period_key},
                    limitations,
                ),
            ))
        return insights

    @classmethod
    def _order_anomaly_insights(
        cls,
        work: pd.DataFrame,
        order_id_col: Optional[str],
        date_scope: InsightDateScope,
        capability_messages: list[str],
    ) -> list[BusinessInsight]:
        if not order_id_col:
            capability_messages.append(
                "Order-level anomaly detection is unavailable because Order_ID was not detected."
            )
            return []
        orders = (
            work.dropna(subset=[order_id_col])
            .groupby(order_id_col, dropna=True)
            .agg(sales=("_sales", "sum"), profit=("_profit", "sum"))
            .reset_index()
        )
        sample_size = len(orders)
        if sample_size < 20:
            capability_messages.append(
                "Order-level IQR anomaly detection requires at least 20 distinct orders; "
                f"{sample_size} are available after filtering."
            )
            return []

        insights: list[BusinessInsight] = []
        for column, metric_label in (("sales", "Sales"), ("profit", "Profit")):
            values = pd.to_numeric(orders[column], errors="coerce").dropna()
            if len(values) < 20:
                capability_messages.append(
                    f"Order-level {metric_label} anomaly detection requires at least "
                    f"20 valid distinct orders; {len(values)} are available."
                )
                continue
            q1 = float(values.quantile(0.25))
            q3 = float(values.quantile(0.75))
            iqr = q3 - q1
            lower_fence = q1 - 1.5 * iqr
            upper_fence = q3 + 1.5 * iqr
            if iqr == 0:
                candidates = orders.iloc[0:0]
                limitations = [
                    "IQR is zero; the standard fence has no spread, so no values are flagged."
                ]
                explanation = (
                    f"No {metric_label} anomaly candidates were flagged because the "
                    "interquartile range is zero."
                )
            else:
                candidates = orders[
                    (orders[column] < lower_fence) | (orders[column] > upper_fence)
                ].sort_values(column, ascending=True, kind="mergesort")
                limitations = [
                    "IQR flags are statistical review candidates, not confirmed errors or fraud."
                ]
                explanation = (
                    f"{len(candidates)} of {sample_size} distinct orders fall outside the "
                    f"Tukey 1.5×IQR fences for order-level {metric_label}. These are "
                    "anomaly candidates only."
                )
            anomaly_candidates = [
                AnomalyCandidate(
                    order_id=str(row[order_id_col]),
                    metric=metric_label,
                    value=round(float(row[column]), 2),
                    order_sales=round(float(row["sales"]), 2),
                    order_profit=round(float(row["profit"]), 2),
                    lower_fence=round(lower_fence, 2),
                    upper_fence=round(upper_fence, 2),
                )
                for _, row in candidates.iterrows()
            ]
            insights.append(BusinessInsight(
                id=f"anomaly.order_{column}",
                title=f"Order-level {metric_label} anomaly candidates",
                category="anomaly",
                explanation=explanation,
                evidence=cls._insight_evidence(
                    sample_size,
                    "distinct orders",
                    [
                        cls._insight_metric("q1", q1, "currency"),
                        cls._insight_metric("q3", q3, "currency"),
                        cls._insight_metric("iqr", iqr, "currency"),
                        cls._insight_metric("lower_fence", lower_fence, "currency"),
                        cls._insight_metric("upper_fence", upper_fence, "currency"),
                        cls._insight_metric(
                            "candidate_count", len(candidates), "orders",
                            denominator=sample_size,
                            denominator_label="distinct orders screened",
                        ),
                    ],
                    "Tukey IQR, computed after aggregating transaction rows by Order_ID",
                    "Q1=25th percentile; Q3=75th percentile; IQR=Q3-Q1; "
                    "candidate if value<Q1-1.5*IQR or value>Q3+1.5*IQR",
                    date_scope,
                    limitations=limitations,
                ),
                anomaly_candidates=anomaly_candidates,
            ))
        return insights

    @classmethod
    def _discount_insights(
        cls,
        work: pd.DataFrame,
        discount_col: Optional[str],
        sales_col: Optional[str],
        profit_col: Optional[str],
        order_id_col: Optional[str],
        date_scope: InsightDateScope,
        capability_messages: list[str],
    ) -> list[BusinessInsight]:
        if not discount_col:
            capability_messages.append(
                "Discount analysis is unavailable because the Discount column was not detected."
            )
            return []
        if not sales_col or not profit_col:
            capability_messages.append(
                "Discount sales and weighted-margin analysis requires Sales and Profit columns."
            )
            return []

        discounts = pd.to_numeric(work[discount_col], errors="coerce")
        valid_discount_work = work.loc[discounts.notna()].copy()
        valid_discount_work["_discount_value"] = discounts.loc[discounts.notna()]
        buckets = (
            ("0%", valid_discount_work["_discount_value"] == 0),
            (">0%-10%", (valid_discount_work["_discount_value"] > 0)
             & (valid_discount_work["_discount_value"] <= 10)),
            (">10%-20%", (valid_discount_work["_discount_value"] > 10)
             & (valid_discount_work["_discount_value"] <= 20)),
            (">20%-30%", (valid_discount_work["_discount_value"] > 20)
             & (valid_discount_work["_discount_value"] <= 30)),
            (">30%", valid_discount_work["_discount_value"] > 30),
        )
        insights: list[BusinessInsight] = []
        for bucket_name, mask in buckets:
            bucket = valid_discount_work.loc[mask]
            if bucket.empty:
                continue
            sales = float(bucket["_sales"].sum())
            profit = float(bucket["_profit"].sum())
            rows = len(bucket)
            orders = cls._distinct_orders(bucket, order_id_col)
            sample_size = orders if orders is not None else rows
            weighted_margin = cls._weighted_margin(profit, sales)
            insights.append(BusinessInsight(
                id=f"discount.bucket.{bucket_name}",
                title=f"Discount bucket: {bucket_name}",
                category="discount",
                explanation=(
                    f"The {bucket_name} bucket contains {rows} transaction rows "
                    f"with {cls._format_currency(sales)} Sales and a "
                    f"{weighted_margin:.2f}% weighted profit margin."
                ),
                evidence=cls._insight_evidence(
                    sample_size,
                    "distinct orders" if orders is not None else "transaction rows",
                    [
                        cls._insight_metric("sales", sales, "currency"),
                        cls._insight_metric("profit", profit, "currency"),
                        cls._insight_metric(
                            "weighted_profit_margin", weighted_margin, "percent",
                            denominator=sales,
                            denominator_label="bucket Sales",
                        ),
                        cls._insight_metric(
                            "average_discount", float(bucket["_discount_value"].mean()), "percent"
                        ),
                        cls._insight_metric("transaction_rows", rows, "rows"),
                        cls._insight_metric("distinct_orders", orders, "orders"),
                    ],
                    "Discount bucket aggregation",
                    "weighted margin=SUM(Profit)/SUM(Sales)*100; "
                    "orders=DISTINCTCOUNT(Order_ID)",
                    date_scope,
                    {"Discount bucket": bucket_name},
                    ["Bucket associations do not establish that discounts caused profit changes."],
                ),
            ))

        discount_values = pd.to_numeric(work[discount_col], errors="coerce")
        profit_values = pd.to_numeric(work[profit_col], errors="coerce")
        sales_values = pd.to_numeric(work[sales_col], errors="coerce")
        associations = [
            ("profit", profit_values, "Profit"),
            (
                "transaction_margin",
                (profit_values / sales_values.replace(0, np.nan)) * 100,
                "transaction Profit/Sales margin",
            ),
        ]
        for association_key, outcome, outcome_label in associations:
            valid = pd.DataFrame({
                "discount": discount_values,
                "outcome": outcome,
            }).dropna()
            sample_size = len(valid)
            if sample_size < 20:
                capability_messages.append(
                    f"Spearman association for Discount and {outcome_label} requires at least "
                    f"20 valid transaction rows; {sample_size} are available."
                )
                continue
            if valid["discount"].nunique() < 2 or valid["outcome"].nunique() < 2:
                capability_messages.append(
                    f"Spearman association for Discount and {outcome_label} is unavailable "
                    "because one variable has insufficient variation."
                )
                continue
            correlation = float(valid["discount"].rank(method="average").corr(
                valid["outcome"].rank(method="average")
            ))
            if not np.isfinite(correlation):
                capability_messages.append(
                    f"Spearman association for Discount and {outcome_label} could not be calculated."
                )
                continue
            insights.append(BusinessInsight(
                id=f"discount.spearman.{association_key}",
                title=f"Discount association with {outcome_label}",
                category="discount",
                explanation=(
                    f"The row-level Spearman association between Discount and {outcome_label} "
                    f"is {correlation:.4f} across {sample_size} valid observations. "
                    "Correlation does not establish causation."
                ),
                evidence=cls._insight_evidence(
                    sample_size,
                    "valid transaction rows",
                    [
                        cls._insight_metric("spearman_rho", correlation, "correlation"),
                        cls._insight_metric("valid_observations", sample_size, "rows"),
                        cls._insight_metric(
                            "distinct_discount_values",
                            int(valid["discount"].nunique()),
                            "values",
                        ),
                        cls._insight_metric(
                            f"distinct_{association_key}_values",
                            int(valid["outcome"].nunique()),
                            "values",
                        ),
                    ],
                    "Spearman rank correlation calculated as Pearson correlation of average ranks",
                    "rho=CORR(RANK(Discount),RANK(outcome))",
                    date_scope,
                    {"variables": f"Discount and {outcome_label}"},
                    [
                        "This is a row-level observational association; it does not establish causation.",
                        "Transactions are not weighted by distinct order when an order has multiple rows.",
                    ],
                ),
            ))
        return insights

    @classmethod
    def compute_ai_insights(
        cls,
        df: pd.DataFrame,
        filters: Optional[ExecutiveFilterRequest] = None,
    ) -> AIInsightsResponse:
        cls.validate_insights_date_filters(filters)
        filtered, metadata = cls._apply_phase_filters(df, filters)
        date_scope = cls._insight_date_scope(filters, metadata)
        capability_messages = list(metadata["capability_messages"])
        sales_col = cls._resolve_column(df, "sales")
        profit_col = cls._resolve_column(df, "profit")
        order_id_col = cls._resolve_column(df, "order_id")
        date_col = cls._resolve_column(df, "order_date")
        discount_col = cls._resolve_column(df, "discount")
        dimensions = [
            ("product", "product", "Product"),
            ("category", "category", "Category"),
            ("region", "region", "Region"),
            ("customer_segment", "segment", "Customer Segment"),
        ]
        capability_messages.extend(cls._missing_dimension_messages(
            filtered,
            [(key, label) for key, _, label in dimensions],
        ))
        if not date_col:
            capability_messages.append(
                "Revenue and profit trends are unavailable because Order_Date was not detected."
            )
        elif "_parsed_date" in filtered and not filtered["_parsed_date"].notna().any():
            if len(filtered):
                capability_messages.append(
                    "Revenue and profit trends are unavailable because no valid Order_Date "
                    "values were found in the filtered data."
                )
        elif "_parsed_date" in filtered:
            invalid_date_rows = int(filtered["_parsed_date"].isna().sum())
            if invalid_date_rows:
                capability_messages.append(
                    f"{invalid_date_rows} filtered rows with invalid Order_Date values "
                    "were excluded from monthly trends."
                )
        if not order_id_col:
            capability_messages.append(
                "Distinct order counts, average order value, and order-level loss/anomaly "
                "metrics are unavailable because Order_ID was not detected."
            )
        if not sales_col or not profit_col:
            capability_messages.append(
                "Financial insights are unavailable because Sales or Profit was not detected."
            )

        total_rows = len(filtered)
        if total_rows:
            for canonical_key, _, label in dimensions:
                dimension_col = cls._resolve_column(df, canonical_key)
                if dimension_col and filtered[dimension_col].nunique(dropna=True) < 2:
                    capability_messages.append(
                        f"{label} comparisons require at least two distinct values in the "
                        "filtered data."
                    )
        total_sales: Optional[float] = None
        total_profit: Optional[float] = None
        total_orders: Optional[int] = None
        overall_margin: Optional[float] = None
        average_order_value: Optional[float] = None
        loss_making_orders: Optional[int] = None
        negative_profit_rows: Optional[int] = None
        work = filtered.copy()
        if sales_col and profit_col:
            work["_sales"] = cls._as_numeric(filtered[sales_col])
            work["_profit"] = cls._as_numeric(filtered[profit_col])
            work["_negative_profit"] = work["_profit"] < 0
            total_sales = float(work["_sales"].sum())
            total_profit = float(work["_profit"].sum())
            overall_margin = cls._weighted_margin(total_profit, total_sales)
            negative_profit_rows = int(work["_negative_profit"].sum())
            if order_id_col:
                total_orders = cls._distinct_orders(filtered, order_id_col)
                average_order_value = (
                    round(total_sales / total_orders, 2) if total_orders else 0.0
                )
                order_totals = (
                    work.dropna(subset=[order_id_col])
                    .groupby(order_id_col, dropna=True)["_profit"]
                    .sum()
                )
                loss_making_orders = int((order_totals < 0).sum())
        else:
            work["_sales"] = pd.Series(0.0, index=work.index)
            work["_profit"] = pd.Series(0.0, index=work.index)
            work["_negative_profit"] = False

        summary_metrics = [
            cls._insight_metric("total_sales", total_sales, "currency"),
            cls._insight_metric("total_profit", total_profit, "currency"),
            cls._insight_metric("distinct_orders", total_orders, "orders"),
            cls._insight_metric(
                "weighted_profit_margin", overall_margin, "percent",
                denominator=total_sales,
                denominator_label="total Sales",
            ),
            cls._insight_metric(
                "average_order_value", average_order_value, "currency",
                denominator=total_orders,
                denominator_label="distinct orders",
            ),
            cls._insight_metric(
                "negative_profit_transaction_rows", negative_profit_rows, "rows",
                denominator=total_rows,
                denominator_label="filtered transaction rows",
            ),
            cls._insight_metric(
                "loss_making_orders", loss_making_orders, "orders",
                denominator=total_orders,
                denominator_label="filtered distinct orders",
            ),
            cls._insight_metric("filtered_transaction_rows", total_rows, "rows"),
            cls._insight_metric("dataset_transaction_rows", len(df), "rows"),
        ]
        summary_limitations: list[str] = []
        if not order_id_col:
            summary_limitations.append(
                "Order counts and average order value are unavailable without Order_ID."
            )
        if not sales_col or not profit_col:
            summary_limitations.append(
                "Sales/profit summary metrics are unavailable without both Sales and Profit."
            )
        if total_rows == 0:
            summary_limitations.append("No rows matched the selected filters.")
            capability_messages.append("No records matched the selected filters.")
        if date_scope.partial_months:
            summary_limitations.append(
                "Partial calendar months in the selected data scope: "
                + ", ".join(date_scope.partial_months)
                + "."
            )
        summary = BusinessInsight(
            id="summary.executive",
            title="Executive Business Summary",
            category="executive_summary",
            explanation=(
                "Summary metrics are calculated from the authenticated session dataset "
                "after applying the requested shared filters."
                if total_rows
                else "No records matched the selected filters; numeric aggregates are zero "
                "where their source columns are available."
            ),
            evidence=cls._insight_evidence(
                total_rows,
                "transaction rows",
                summary_metrics,
                "Filtered dataset aggregation",
                (
                    "Sales=SUM(Sales); Profit=SUM(Profit); "
                    "orders=DISTINCTCOUNT(Order_ID); weighted margin="
                    "SUM(Profit)/SUM(Sales)*100; AOV=SUM(Sales)/distinct orders"
                ),
                date_scope,
                limitations=summary_limitations,
            ),
        )

        key_discoveries: list[BusinessInsight] = []
        opportunities_and_risks: list[BusinessInsight] = []
        recommendations: list[BusinessRecommendation] = []
        if sales_col and profit_col and total_rows:
            total_sales_value = float(total_sales or 0.0)
            for canonical_key, dimension_key, label in dimensions:
                dimension_col = cls._resolve_column(df, canonical_key)
                discoveries, risks, dimension_recommendations = (
                    cls._performance_and_risk_insights(
                        work,
                        dimension_col,
                        dimension_key,
                        label,
                        order_id_col,
                        total_sales_value,
                        total_orders,
                        date_scope,
                    )
                )
                key_discoveries.extend(discoveries)
                opportunities_and_risks.extend(risks)
                recommendations.extend(dimension_recommendations)
        revenue_profit_trends: list[BusinessInsight] = []
        if sales_col and profit_col and date_col and total_rows:
            if "_parsed_date" in filtered.columns:
                work["_parsed_date"] = filtered["_parsed_date"]
            revenue_profit_trends = cls._monthly_insights(
                work, order_id_col, date_scope
            )
        anomaly_detection: list[BusinessInsight] = []
        if sales_col and profit_col and total_rows:
            anomaly_detection = cls._order_anomaly_insights(
                work,
                order_id_col,
                date_scope,
                capability_messages,
            )
        discount_analysis: list[BusinessInsight] = []
        if sales_col and profit_col and total_rows:
            discount_analysis = cls._discount_insights(
                work,
                discount_col,
                sales_col,
                profit_col,
                order_id_col,
                date_scope,
                capability_messages,
            )
        elif not discount_col:
            capability_messages.append(
                "Discount analysis is unavailable because the Discount column was not detected."
            )

        return AIInsightsResponse(
            executive_summary=summary,
            key_discoveries=key_discoveries,
            revenue_profit_trends=revenue_profit_trends,
            opportunities_and_risks=opportunities_and_risks,
            anomaly_detection=anomaly_detection,
            discount_analysis=discount_analysis,
            recommendations=recommendations,
            capability_messages=list(dict.fromkeys(capability_messages)),
            filter_metadata=cls._filter_metadata(metadata),
        )

    @classmethod
    def compute_product_drilldown(
        cls,
        df: pd.DataFrame,
        request: ProductDrilldownRequest,
    ) -> ProductDrilldownResponse:
        filters = ExecutiveFilterRequest(
            start_date=request.start_date,
            end_date=request.end_date,
            regions=request.regions,
            categories=request.categories,
            customer_segments=request.customer_segments,
            payment_methods=request.payment_methods,
            products=request.products,
        )
        filtered, metadata = cls._apply_phase_filters(df, filters)
        product_col = cls._resolve_column(filtered, "product")
        if product_col:
            filtered = filtered[filtered[product_col].astype(str) == str(request.product)]
        metadata["filtered_rows"] = len(filtered)

        sales_col = cls._resolve_column(filtered, "sales")
        profit_col = cls._resolve_column(filtered, "profit")
        order_id_col = cls._resolve_column(filtered, "order_id")
        quantity_col = cls._resolve_column(filtered, "quantity")
        category_col = cls._resolve_column(filtered, "category")
        region_col = cls._resolve_column(filtered, "region")

        if filtered.empty or not sales_col or not profit_col:
            sales = 0.0
            profit = 0.0
            quantity = 0.0
            total_orders = 0 if order_id_col else None
        else:
            sales_values = cls._as_numeric(filtered[sales_col])
            profit_values = cls._as_numeric(filtered[profit_col])
            sales = float(sales_values.sum())
            profit = float(profit_values.sum())
            quantity = float(cls._as_numeric(filtered[quantity_col]).sum()) if quantity_col else 0.0
            total_orders = cls._distinct_orders(filtered, order_id_col)

        kpis = RevenueKPIs(
            total_sales=round(sales, 2),
            total_profit=round(profit, 2),
            total_orders=total_orders,
            total_quantity=round(quantity, 2),
            average_order_value=(
                round(sales / total_orders, 2) if total_orders > 0 else 0.0
            ) if total_orders is not None else None,
            overall_profit_margin=cls._weighted_margin(profit, sales),
        )

        monthly_trend: list[RevenueTrendPoint] = []
        category_breakdown: list[CategoryRevenuePoint] = []
        regional_breakdown: list[RegionalProfitabilityPoint] = []
        loss_making_orders: list[LossMakingOrderPoint] = []

        if not filtered.empty and sales_col and profit_col:
            work = filtered.copy()
            work["_sales"] = cls._as_numeric(work[sales_col])
            work["_profit"] = cls._as_numeric(work[profit_col])

            if "_parsed_date" in work.columns:
                trend_df = work.dropna(subset=["_parsed_date"]).copy()
                if not trend_df.empty:
                    trend_df["_month"] = trend_df["_parsed_date"].dt.to_period("M")
                    monthly = trend_df.groupby("_month").agg(
                        sales=("_sales", "sum"),
                        profit=("_profit", "sum"),
                    ).reset_index()
                    if order_id_col:
                        monthly_orders = trend_df.groupby("_month")[order_id_col].nunique().reset_index(name="orders")
                        monthly = monthly.merge(monthly_orders, on="_month")
                    else:
                        monthly["orders"] = None

                    for _, row in monthly.sort_values("_month").iterrows():
                        period = row["_month"]
                        row_sales = float(row["sales"])
                        row_profit = float(row["profit"])
                        monthly_trend.append(RevenueTrendPoint(
                            period_key=str(period),
                            period_label=period.strftime("%b %Y"),
                            sales=round(row_sales, 2),
                            profit=round(row_profit, 2),
                            orders=int(row["orders"]) if order_id_col else None,
                            profit_margin=cls._weighted_margin(row_profit, row_sales),
                        ))

            if category_col:
                category_agg = work.groupby(category_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    order_agg = work.groupby(category_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    category_agg = category_agg.merge(order_agg, on=category_col)
                else:
                    category_agg["orders"] = None
                for _, row in category_agg.sort_values("sales", ascending=False).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    category_breakdown.append(CategoryRevenuePoint(
                        category=str(row[category_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        orders=int(row["orders"]) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                        sales_contribution_pct=round((row_sales / sales) * 100, 2) if sales != 0 else 0.0,
                    ))

            if region_col:
                region_agg = work.groupby(region_col, dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                if order_id_col:
                    order_agg = work.groupby(region_col, dropna=False)[order_id_col].nunique().reset_index(name="orders")
                    region_agg = region_agg.merge(order_agg, on=region_col)
                else:
                    region_agg["orders"] = None
                for _, row in region_agg.sort_values("profit", ascending=False).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    regional_breakdown.append(RegionalProfitabilityPoint(
                        region=str(row[region_col]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        orders=int(row["orders"]) if order_id_col else None,
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                    ))

            if order_id_col:
                order_frame = work[[order_id_col, "_sales", "_profit"]].copy()
                order_frame["_order_id"] = order_frame[order_id_col].fillna("").astype(str)
                order_totals = order_frame.groupby("_order_id", dropna=False).agg(
                    sales=("_sales", "sum"),
                    profit=("_profit", "sum"),
                ).reset_index()
                for _, row in order_totals[order_totals["profit"] < 0].sort_values("profit").head(100).iterrows():
                    row_sales = float(row["sales"])
                    row_profit = float(row["profit"])
                    loss_making_orders.append(LossMakingOrderPoint(
                        order_id=str(row["_order_id"]),
                        sales=round(row_sales, 2),
                        profit=round(row_profit, 2),
                        profit_margin=cls._weighted_margin(row_profit, row_sales),
                    ))

        return ProductDrilldownResponse(
            product=str(request.product),
            kpis=kpis,
            monthly_trend=monthly_trend,
            category_breakdown=category_breakdown,
            regional_breakdown=regional_breakdown,
            loss_making_orders=loss_making_orders,
            filter_metadata=cls._filter_metadata(metadata),
        )

# Global singleton
executive_analytics_service = ExecutiveAnalyticsService()
