import { apiRequest } from "@/lib/queryClient";

export interface EngagementMetrics {
  platform: string;
  engagement: number;
  posts: number;
  conversions: number;
  revenue: number;
  growth: number;
}

export interface RevenueData {
  month: string;
  revenue: number;
  growth: number;
}

export interface AnalyticsService {
  getTotalRevenue(): Promise<number>;
  getEngagementByPlatform(): Promise<EngagementMetrics[]>;
  getRevenueGrowth(): Promise<RevenueData[]>;
  getROI(): Promise<number>;
  getTotalPosts(): Promise<number>;
  getConversionRate(): Promise<number>;
}

export class EcommerceAnalyticsService implements AnalyticsService {
  async getTotalRevenue(): Promise<number> {
    try {
      const response = await apiRequest("GET", "/api/analytics/metrics");
      const data = await response.json();
      return data.totalRevenue || 0;
    } catch (error) {
      console.warn("No data for total revenue:", error);
      return 0;
    }
  }

  async getEngagementByPlatform(): Promise<EngagementMetrics[]> {
    try {
      const response = await apiRequest("GET", "/api/analytics/metrics");
      const data = await response.json();

      // Only platforms the endpoint actually reports are returned. This
      // used to fabricate a full TikTok/Instagram/Facebook/Twitter table
      // (engagement, posts, conversions, revenue, growth) whether or not
      // the server sent anything. Per-platform posts/conversions/revenue
      // are not recorded anywhere yet, so they stay 0 until a real source
      // exists; with no platform data at all this returns an empty list.
      const labels: string[] = data.chartData?.engagement?.labels || [];
      const values: number[] = data.chartData?.engagement?.data || [];
      return labels.map((platform: string, index: number) => ({
        platform,
        engagement: values[index] || 0,
        posts: 0,
        conversions: 0,
        revenue: 0,
        growth: 0
      }));
    } catch (error) {
      console.warn("No data for engagement metrics:", error);
      return [];
    }
  }

  async getRevenueGrowth(): Promise<RevenueData[]> {
    try {
      const response = await apiRequest("GET", "/api/analytics/metrics");
      const data = await response.json();
      
      // No invented fallback series: when the endpoint has no monthly
      // revenue data, this returns an empty list.
      const labels = data.chartData?.revenue?.labels || [];
      const revenues = data.chartData?.revenue?.data || [];
      
      return labels.map((month: string, index: number) => ({
        month,
        revenue: revenues[index],
        growth: index > 0 ? ((revenues[index] - revenues[index - 1]) / revenues[index - 1]) * 100 : 0
      }));
    } catch (error) {
      console.warn("No data for revenue growth:", error);
      return [];
    }
  }

  async getROI(): Promise<number> {
    try {
      const response = await apiRequest("GET", "/api/analytics/metrics");
      const data = await response.json();
      // The endpoint reports roi as null when it has no real source;
      // surface that as 0 ("none recorded"), never an invented constant.
      return typeof data.roi === "number" ? data.roi : 0;
    } catch (error) {
      console.warn("No data for ROI:", error);
      return 0;
    }
  }

  async getTotalPosts(): Promise<number> {
    try {
      const response = await apiRequest("GET", "/api/analytics/metrics");
      const data = await response.json();
      return data.totalPosts || 0;
    } catch (error) {
      console.warn("No data for total posts:", error);
      return 0;
    }
  }

  async getConversionRate(): Promise<number> {
    try {
      const response = await apiRequest("GET", "/api/analytics/metrics");
      const data = await response.json();
      return typeof data.engagementRate === "number" ? data.engagementRate : 0;
    } catch (error) {
      console.warn("No data for conversion rate:", error);
      return 0;
    }
  }
}

export const analyticsService = new EcommerceAnalyticsService();

// Utility functions for analytics
export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatPercentage = (value: number): string => {
  return `${value.toFixed(1)}%`;
};

export const calculateGrowthRate = (current: number, previous: number): number => {
  if (previous === 0) return 0;
  return ((current - previous) / previous) * 100;
};