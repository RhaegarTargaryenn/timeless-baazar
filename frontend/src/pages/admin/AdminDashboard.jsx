import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

import { Package, Store, WifiOff } from '../../components/icons';
import ProductPhoto from '../../components/ProductPhoto';
import Rupees from '../../components/Rupees';
import Counter from '../../components/reactbits/Counter';
import { Skeleton, EmptyState, Button } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { api, formatRupees } from '../../lib/api';
import { fetchCatalogue, peekCatalogue } from '../../lib/catalogue';
import { MOODS } from '../../lib/moods';
import { EASE } from '../../lib/motion';
import { useThemeColor } from '../../lib/useThemeColor';
import { AdminActions } from './AdminLayout';
import { Body } from './kit';

/**
 * The shop's dashboard, at `/admin`.
 *
 * Built only from numbers this shop actually has. The reference dashboards that
 * prompted it carry sales-by-country, traffic sources, returning-visitor rates
 * and star ratings; none of that exists here -- the app collects no analytics,
 * takes no reviews, and delivers to one city -- and inventing panels that would
 * sit empty is worse than a shorter page that is true.
 *
 * Everything comes from one request, `GET /orders/admin/stats`, which
 * aggregates in MongoDB. The obvious alternative -- add the orders up in the
 * browser -- would have described only the most recent hundred, because
 * `/admin/all` caps `limit` at 100.
 */

/**
 * Chart colour, per mode, and every value here came out of the palette
 * validator rather than out of taste.
 *
 * `pending` / `done` / `void` are a **status** palette: reserved meanings, never
 * reused as "series 4", and always drawn beside their own word, so identity is
 * never carried by colour alone.
 *
 * Light passes every check outright. **Dark is a compromise and worth knowing
 * about:** on the dark surface a green and a red that both sit inside the
 * validator's L 0.48-0.67 band collapse to a deuteranopia separation of about
 * 2, and every step that fixes the separation leaves the band. The set below
 * keeps the separation (dE 9.2 deutan, 21.5 normal) and contrast, and sits the
 * green slightly above the band at L 0.718. Given both are labelled in text
 * wherever they appear, legibility was the right thing to spend the miss on.
 */
const PALETTE = {
  light: {
    revenue: '#0C783D', // brand-600
    pending: '#B45309',
    done: '#0C783D',
    void: '#B02532',
    grid: '#D8DED2',
    axis: '#5C6656',
    tooltipBg: '#FFFFFF',
  },
  dark: {
    revenue: '#5FBA83',
    pending: '#D97706',
    done: '#5FBA83',
    void: '#E5484D',
    grid: '#3A453A',
    axis: '#A5B0A2',
    tooltipBg: '#1B211B',
  },
};

const useChartColors = () => {
  const { isDark } = useTheme();
  return isDark ? PALETTE.dark : PALETTE.light;
};

/** "2026-09-03" -> "3 Sep", for an axis that has to fit thirty of them. */
const shortDay = (iso) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
};

/** A number that rolls into place, as prices do in the shop. */
const Rolling = ({ value }) => (
  <Counter value={value} fontSize="1em" duration={0.7} bounce={0.1} stagger={0.03} intro={false} />
);

/** A big coloured door to another screen, with the number that sends you there. */
const Door = ({ to, value, label, hint, mood, icon: Icon }) => (
  <Link
    to={to}
    style={{ backgroundColor: mood }}
    className="press relative h-[152px] p-4 rounded-tile overflow-hidden text-[#1d2419] flex flex-col"
  >
    <span className="text-[44px] leading-[44px] font-bold tabular">
      <Rolling value={value} />
    </span>
    <span className="mt-1.5 text-[18px] leading-[22px] font-bold">{label}</span>
    <span className="text-[14px]">{hint}</span>
    <Icon className="icon-big absolute right-3 bottom-3 w-[52px] h-[52px]" />
  </Link>
);

/** A quiet number: worth knowing, nothing to do about it. */
const Quiet = ({ label, paise, hint }) => (
  <div className="p-4 rounded-tile bg-surface-sunken lg:h-[152px] lg:flex lg:flex-col lg:justify-center">
    <p className="text-[14px] text-ink-muted">{label}</p>
    <p className="mt-1.5 text-[26px] leading-[28px] font-bold text-ink tabular">
      <Rupees paise={paise} />
    </p>
    <p className="mt-1 text-[14px] text-ink-muted">{hint}</p>
  </div>
);

const Panel = ({ title, hint, children }) => (
  <section className="p-4 sm:p-5 rounded-tile bg-surface-sunken">
    <h2 className="text-[21px] font-bold text-ink">{title}</h2>
    {hint && <p className="text-[14px] text-ink-muted">{hint}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

/**
 * Tooltips are the default, not an extra.
 *
 * A 30-day line cannot label every point without becoming unreadable, so the
 * per-day figures live on hover -- which is also the only way to read a quiet
 * day that draws as a flat segment.
 */
const ChartTooltip = ({ active, payload, label, colors, format }) => {
  if (!active || !payload?.length) return null;

  return (
    <div
      className="rounded-2xl px-3.5 py-2.5 shadow-lift"
      style={{ background: colors.tooltipBg }}
    >
      <p className="text-[14px] font-semibold text-ink">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="text-[14px] text-ink-muted tabular">
          {format(entry)}
        </p>
      ))}
    </div>
  );
};

const RevenueChart = ({ series, colors }) => (
  <div className="h-[240px] -ml-2">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={series} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
        <defs>
          {/*
            A fade under the line, not a solid fill: the area is there to give
            the line weight, and a flat block of green at full strength reads as
            the subject rather than as the line's shadow.
          */}
          <linearGradient id="revenueFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.revenue} stopOpacity={0.22} />
            <stop offset="100%" stopColor={colors.revenue} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Recessive: horizontal only, so the grid measures without drawing a cage. */}
        <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />

        <XAxis
          dataKey="date"
          tickFormatter={shortDay}
          tick={{ fontSize: 13, fill: colors.axis }}
          axisLine={false}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          tick={{ fontSize: 13, fill: colors.axis }}
          axisLine={false}
          tickLine={false}
          width={52}
          tickFormatter={(paise) => `₹${Math.round(paise / 100)}`}
        />

        <Tooltip
          cursor={{ stroke: colors.axis, strokeDasharray: '3 3' }}
          content={(props) => (
            <ChartTooltip
              {...props}
              label={props.label ? shortDay(props.label) : ''}
              colors={colors}
              format={(entry) =>
                `${formatRupees(entry.value)}, ${orders(entry.payload.orders)}`
              }
            />
          )}
        />

        <Area
          type="monotone"
          dataKey="revenue"
          name="Revenue"
          stroke={colors.revenue}
          strokeWidth={2.5}
          fill="url(#revenueFade)"
          /* >= 8px only where the pointer is; a dot on all thirty points would
             be noise on a chart whose job is the shape. */
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: colors.tooltipBg }}
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

/**
 * Best sellers, as the food itself with a bar for how much of it went.
 *
 * Orders keep a product's name but not its photo, so the photo is looked up in
 * the catalogue. One renamed or removed since then simply has none.
 */
const TopProducts = ({ products }) => {
  const [photos, setPhotos] = useState(() => photosByName(peekCatalogue()));
  useEffect(() => {
    let here = true;
    fetchCatalogue()
      .then((catalogue) => here && setPhotos(photosByName(catalogue)))
      .catch(() => {});
    return () => {
      here = false;
    };
  }, []);

  const most = Math.max(...products.map((product) => product.quantity));
  return (
    <ol className="space-y-3">
      {products.map((product, index) => (
        <li key={product.name} className="flex items-center gap-3">
          <ProductPhoto src={photos[product.name]} className="w-14 shrink-0 rounded-2xl" />
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[16px] font-semibold text-ink truncate">{product.name}</p>
              <p className="shrink-0 text-[14px] text-ink-muted tabular">
                {product.quantity} sold, {formatRupees(product.revenue)}
              </p>
            </div>
            <div className="mt-2 h-2.5 rounded-full bg-ink/[0.07] overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6, delay: index * 0.05, ease: EASE }}
                style={{ width: `${(product.quantity / most) * 100}%`, originX: 0 }}
                className="h-full rounded-full bg-brand-600"
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
};

const photosByName = (catalogue) =>
  Object.fromEntries((catalogue?.products ?? []).map((product) => [product.name, product.images?.[0]]));

/**
 * Where the orders stand.
 *
 * A row of labelled counts rather than a pie: three numbers the client compares
 * against each other and against zero, which a pie makes harder, not easier.
 * The colour repeats what the word already says -- it never carries it alone.
 */
const StatusBreakdown = ({ statuses, colors }) => {
  const rows = [
    { key: 'placed', label: 'To do', color: colors.pending },
    { key: 'completed', label: 'Done', color: colors.done },
    { key: 'cancelled', label: 'Cancelled', color: colors.void },
  ];

  const total = rows.reduce((sum, row) => sum + (statuses[row.key] ?? 0), 0);

  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const count = statuses[row.key] ?? 0;
        const share = total ? (count / total) * 100 : 0;

        return (
          <div key={row.key}>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-2 text-[16px] text-ink">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ background: row.color }}
                />
                {row.label}
              </span>
              <span className="text-[17px] font-bold text-ink tabular">{count}</span>
            </div>
            <div className="h-2.5 rounded-full bg-ink/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: `${share}%`, background: row.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const DashboardSkeleton = () => (
  <div className="space-y-3" role="status" aria-label="Loading">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Skeleton className="h-[152px] rounded-tile" />
      <Skeleton className="h-[152px] rounded-tile" />
      <Skeleton className="h-[108px] lg:h-[152px] rounded-tile" />
      <Skeleton className="h-[108px] lg:h-[152px] rounded-tile" />
    </div>
    <Skeleton className="h-[320px] rounded-tile" />
  </div>
);

const orders = (count) => `${count === 0 ? 'No' : count} order${count === 1 ? '' : 's'}`;

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const colors = useChartColors();
  useThemeColor(MOODS.sun);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get('/orders/admin/stats?days=30');
      setStats(data.stats);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const waiting = stats?.statuses.placed ?? 0;

  return (
    <>
      {/* The day's takings, as big as the shop's own Hindi words. */}
      <section
        style={{ backgroundColor: MOODS.sun }}
        className="pt-[calc(env(safe-area-inset-top)+0.75rem)] text-[#1d2419]"
      >
        <Body>
          <div className="h-12 flex items-center gap-2">
            <h1 className="flex-1 text-[25px] font-bold !text-[#1d2419] sm:hidden">Shop admin</h1>
            <span className="contents sm:hidden">
              <AdminActions band />
            </span>
          </div>
          <div className="pt-5 pb-9 sm:pt-0 sm:pb-12 text-center">
            <p className="text-[18px] font-semibold">Today</p>
            <p className="mt-2 text-[clamp(64px,19vw,112px)] leading-none font-bold tabular">
              <Rupees paise={stats?.today.revenue ?? 0} />
            </p>
            <p className="mt-3 text-[17px]">{stats ? orders(stats.today.orders) : '\u00a0'}</p>
          </div>
        </Body>
        <div className="h-7 rounded-t-[28px] bg-surface" />
      </section>

      <Body>
        {error ? (
          <EmptyState
            icon={<WifiOff className="w-9 h-9 icon-big" />}
            title="Could not load the numbers"
            message={error}
            action={<Button onClick={load}>Try again</Button>}
          />
        ) : !stats ? (
          <DashboardSkeleton />
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Door
                to="/admin/orders"
                value={waiting}
                label="To pack"
                hint={waiting ? 'Open orders' : 'All caught up'}
                mood={MOODS.sky}
                icon={Package}
              />
              <Door
                to="/admin/products"
                value={stats.catalogue.live}
                label="On the shop"
                hint={stats.catalogue.hidden ? `${stats.catalogue.hidden} hidden` : 'None hidden'}
                mood={MOODS.mint}
                icon={Store}
              />
              <Quiet
                label="Last 7 days"
                paise={stats.week.revenue}
                hint={orders(stats.week.orders)}
              />
              <Quiet
                label="Average order"
                paise={stats.averageOrderValue}
                hint={`Over ${orders(stats.allTime.orders).toLowerCase()}`}
              />
            </div>

            <Panel title="Sales" hint={`Last ${stats.days} days, without cancelled orders`}>
              {stats.series.some((point) => point.revenue > 0) ? (
                <RevenueChart series={stats.series} colors={colors} />
              ) : (
                <p className="py-12 text-center text-[15px] text-ink-muted">
                  No sales in these {stats.days} days yet.
                </p>
              )}
            </Panel>

            <div className="grid lg:grid-cols-[3fr_2fr] gap-3 items-start">
              <Panel title="Best sellers" hint={`Last ${stats.days} days`}>
                {stats.topProducts.length > 0 ? (
                  <TopProducts products={stats.topProducts} />
                ) : (
                  <p className="py-12 text-center text-[15px] text-ink-muted">
                    Nothing sold in these {stats.days} days yet.
                  </p>
                )}
              </Panel>
              <Panel title="All orders" hint="Since the shop opened">
                <StatusBreakdown statuses={stats.statuses} colors={colors} />
              </Panel>
            </div>
          </div>
        )}
      </Body>
    </>
  );
};

export default AdminDashboard;
