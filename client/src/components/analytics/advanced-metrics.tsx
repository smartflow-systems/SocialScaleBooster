import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, DollarSign, Target, Zap, Users } from "lucide-react";
import { Line, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

interface AdvancedMetricsProps {
  metrics: any;
}

// This component renders only what the metrics payload actually carries.
// It used to ship hardcoded chart series, invented KPI fallbacks, fixed
// "Goal Progress" percentages and written "Quick Insights" claims —
// none of it from real data. Anything without a real value now shows an
// honest empty state instead.
export default function AdvancedMetrics({ metrics }: AdvancedMetricsProps) {
  const revenueLabels: string[] = metrics?.chartData?.revenue?.labels || [];
  const revenueValues: number[] = metrics?.chartData?.revenue?.data || [];
  const engagementLabels: string[] = metrics?.chartData?.engagement?.labels || [];
  const engagementValues: number[] = metrics?.chartData?.engagement?.data || [];
  const hasRevenueData = revenueValues.length > 0;
  const hasEngagementData = engagementValues.length > 0;
  const monthlyGrowth: number | null =
    typeof metrics?.monthlyGrowth === 'number' ? metrics.monthlyGrowth : null;
  const roi: number | null = typeof metrics?.roi === 'number' ? metrics.roi : null;

  const revenueData = {
    labels: revenueLabels,
    datasets: [
      {
        label: 'Revenue (£)',
        data: revenueValues,
        borderColor: '#f4c20d',
        backgroundColor: 'rgba(212, 175, 55, 0.1)',
        borderWidth: 3,
        tension: 0.4,
      }
    ]
  };

  const engagementData = {
    labels: engagementLabels,
    datasets: [
      {
        data: engagementValues,
        backgroundColor: [
          '#f4c20d',
          '#8B6914',
          '#A0522D',
          '#CD853F',
          '#B8860B'
        ],
        borderWidth: 0,
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#f3eee6',
          font: { family: 'Inter', weight: 'bold' as const }
        }
      }
    },
    scales: {
      x: {
        ticks: { color: '#a89e8d', font: { family: 'Inter' } },
        grid: { color: '#3E2723' }
      },
      y: {
        ticks: { color: '#a89e8d', font: { family: 'Inter' } },
        grid: { color: '#3E2723' }
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: '#f3eee6',
          font: { family: 'Inter', weight: 'bold' as const },
          padding: 20
        }
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-card-bg border-secondary-brown">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-neutral-gray">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-accent-gold" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent-gold">£{metrics?.totalRevenue || 0}</div>
            {monthlyGrowth !== null ? (
              <div className={`flex items-center text-xs ${monthlyGrowth >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {monthlyGrowth >= 0
                  ? <TrendingUp className="h-3 w-3 mr-1" />
                  : <TrendingDown className="h-3 w-3 mr-1" />}
                {monthlyGrowth.toFixed(1)}% vs last month
              </div>
            ) : (
              <div className="text-xs text-neutral-gray">No data yet</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card-bg border-secondary-brown">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-neutral-gray">ROI</CardTitle>
            <Target className="h-4 w-4 text-accent-gold" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent-gold">{roi !== null ? `${roi}%` : '—'}</div>
            <div className="text-xs text-neutral-gray">
              {roi !== null ? 'Return on investment' : 'Not available yet'}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card-bg border-secondary-brown">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-neutral-gray">Engagement Rate</CardTitle>
            <Zap className="h-4 w-4 text-accent-gold" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent-gold">{metrics?.engagementRate || 0}%</div>
            <div className="text-xs text-neutral-gray">Average recorded engagement</div>
          </CardContent>
        </Card>

        <Card className="bg-card-bg border-secondary-brown">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-neutral-gray">Total Posts</CardTitle>
            <Users className="h-4 w-4 text-accent-gold" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-accent-gold">{metrics?.totalPosts || 0}</div>
            <div className="text-xs text-neutral-gray">Posts generated</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trend */}
        <Card className="bg-card-bg border-secondary-brown">
          <CardHeader>
            <CardTitle className="text-accent-gold">Revenue Growth</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {hasRevenueData ? (
                <Line data={revenueData} options={chartOptions} />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-neutral-gray">
                  No revenue data yet
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Platform Distribution */}
        <Card className="bg-card-bg border-secondary-brown">
          <CardHeader>
            <CardTitle className="text-accent-gold">Platform Engagement</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {hasEngagementData ? (
                <Doughnut data={engagementData} options={doughnutOptions} />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-neutral-gray">
                  No engagement data yet
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
