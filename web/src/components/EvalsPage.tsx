import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, CheckCircle2, Clock, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';

interface EvalCaseRow {
  id: number;
  passed: boolean;
  constraintViolation: boolean;
  toolCallsCount: number;
  latencyMs: number;
  costUsd: number;
  text: string;
}

interface EvalSummaryData {
  run_at: string;
  total_intents: number;
  passed: number;
  task_success_rate_pct: number;
  constraint_violations: number;
  constraint_violation_rate_pct: number;
  avg_tool_calls: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  total_cost_usd: number;
  results: EvalCaseRow[];
}

export function EvalsPage() {
  const [data, setData] = useState<EvalSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'traps' | 'orders'>('all');

  useEffect(() => {
    fetch('/api/eval/summary')
      .then((r) => r.json())
      .then((d: EvalSummaryData) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-3xl bg-white border border-[var(--border-subtle)] animate-pulse" />
        <div className="h-72 rounded-3xl bg-white border border-[var(--border-subtle)] animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="editorial-card rounded-3xl p-8 text-center text-sm text-[var(--text-secondary)]">
        Evaluation report is currently unavailable.
      </div>
    );
  }

  const filteredResults = data.results.filter((row) => {
    if (filter === 'traps') {
      return /allergic|prawn|egg|spice house|10 paneer|something nice|make it two/i.test(row.text);
    }
    if (filter === 'orders') {
      return /order|lunch|dinner|biryani|dessert|jain/i.test(row.text);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="editorial-card rounded-3xl p-6 bg-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)] text-[11px] font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" /> End-to-End Quality &amp; Safety Benchmark
          </span>
          <h1 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
            Genie Evaluation Results ({data.total_intents} Scenarios)
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Verified across allergy traps, Jain/veg diet constraints, high-value orders, ambiguous prompts, and restaurant data safety checks.
          </p>
        </div>

        <div className="flex gap-1.5 bg-[var(--bg-subtle)] p-1 rounded-full border border-[var(--border-subtle)]">
          {[
            { id: 'all', label: `All (${data.results.length})` },
            { id: 'orders', label: 'Ordering Flows' },
            { id: 'traps', label: 'Safety & Trap Checks' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                filter === tab.id ? 'bg-[var(--brand-primary)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Metric Bento Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Task Success Rate',
            value: `${data.task_success_rate_pct}%`,
            sub: `${data.passed} / ${data.total_intents} passed`,
            icon: TrendingUp,
          },
          {
            label: 'Safety Violations',
            value: `${data.constraint_violation_rate_pct}%`,
            sub: `${data.constraint_violations} allergen/diet leaks`,
            icon: ShieldCheck,
          },
          {
            label: 'Avg Assistant Steps',
            value: `${data.avg_tool_calls}`,
            sub: 'actions per request',
            icon: Activity,
          },
          {
            label: 'Response Latency',
            value: `${data.avg_latency_ms} ms`,
            sub: `p95: ${data.p95_latency_ms} ms`,
            icon: Clock,
          },
          {
            label: 'Total Run Cost',
            value: `$${data.total_cost_usd.toFixed(2)}`,
            sub: 'full 40-task suite',
            icon: Sparkles,
          },
        ].map((kpi) => (
          <motion.div
            key={kpi.label}
            whileHover={{ y: -2 }}
            className="editorial-card rounded-2xl p-4 bg-white space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span>{kpi.label}</span>
              <kpi.icon className="w-4 h-4 text-[var(--brand-accent)]" />
            </div>
            <div className="font-display text-2xl font-extrabold text-[var(--text-primary)] tabular-nums">
              {kpi.value}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">{kpi.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Scenario Cards */}
      <div className="editorial-card rounded-3xl overflow-hidden bg-white">
        <div className="px-5 py-3.5 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] text-xs font-bold text-[var(--text-secondary)]">
          Scenario Breakdown
        </div>
        <div className="divide-y divide-[var(--border-subtle)] max-h-[460px] overflow-y-auto scrollbar-thin">
          {filteredResults.map((row) => (
            <div key={row.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg-canvas)]/70 transition">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    row.passed ? 'text-[var(--brand-accent)]' : 'text-[var(--status-danger)]'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                    “{row.text}”
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    Scenario #{row.id} • {row.toolCallsCount} assistant steps • {row.latencyMs} ms
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-[11px] font-bold">
                  {row.constraintViolation ? 'Violation' : '0 Violations'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    row.passed
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                  }`}
                >
                  {row.passed ? 'Passed' : 'Failed'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
