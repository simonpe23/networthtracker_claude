import { useState } from 'react';
import { allocation, allocationBase, round2, share, sum, totals } from '../lib/calc';
import { adjustSnapshot, makeExclusion } from '../lib/exclude';
import { useHiddenCategories } from '../lib/hidden';
import { fmtDate, pct } from '../lib/format';
import { useStore } from '../state';
import { useViewStore } from '../view';
import { AllocationTable } from '../components/AllocationTable';
import { PortfolioChart, useRange } from '../components/charts';
import { HoldingsSection } from '../components/HoldingsSection';
import { Confirm } from '../components/ui';

export function ExampleNote() {
  const { data, dispatch, notify } = useStore();
  const [confirm, setConfirm] = useState(false);
  if (!data.isExample) return null;
  return (
    <div className="example-note">
      <span><strong>Example portfolio.</strong> These figures are sample data, not yours.</span>
      <button className="btn btn-secondary" type="button" onClick={() => setConfirm(true)}>Start my portfolio</button>
      {confirm && (
        <Confirm
          title="Start my portfolio?"
          body={
            <>
              <p>The example holdings, history and snapshots are removed and you begin with an empty portfolio.</p>
              <p>The category names stay. You can change them on the Allocation page.</p>
            </>
          }
          confirmLabel="Start my portfolio"
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            dispatch({ type: 'startFresh' });
            notify({ text: 'Example data removed. Add your first holding to begin.' });
            setConfirm(false);
          }}
        />
      )}
    </div>
  );
}

export function Dashboard({ onSnapshot }: { onSnapshot: () => void }) {
  const { data, all, fmt, isPortfolio } = useViewStore();
  const ofAssets = isPortfolio ? share(totals(data.holdings).totalAssets, totals(all.holdings).totalAssets) : null;
  const [range, setRange] = useRange();
  const full = totals(data.holdings);
  const { base, counts, anyExcluded } = allocationBase(data);
  // Each category outside the allocation can be left out of the net worth figure on its own.
  const [hidden, toggleHidden] = useHiddenCategories();
  const ex = makeExclusion(data, hidden);
  const hiddenIds = ex.ids;
  const leftOut = sum(data.holdings.filter((h) => h.kind === 'asset' && h.categoryId !== null && hiddenIds.has(h.categoryId)).map((h) => h.value));
  const excluding = ex.active;
  // Debts always count in full: they are not tied to any category.
  const t = excluding
    ? { totalAssets: round2(full.totalAssets - leftOut), totalDebts: full.totalDebts, netWorth: round2(full.netWorth - leftOut) }
    : full;

  // Compared like for like: the last snapshot leaves out the same categories.
  const last = data.snapshots[data.snapshots.length - 1];
  const lastAdj = last ? adjustSnapshot(last, ex) : null;
  const change = lastAdj ? t.netWorth - lastAdj.netWorth : 0;
  const changePct = lastAdj && lastAdj.netWorth !== 0 ? (change / Math.abs(lastAdj.netWorth)) * 100 : null;

  const assets = data.holdings.filter(counts).sort((a, b) => b.value - a.value);
  const topHolding = assets[0];
  const topCategory = allocation(data).sort((a, b) => b.value - a.value)[0];

  return (
    <>
      <section className="summary" aria-labelledby="nw-label">
        <h1 id="nw-label" className="eyebrow">{isPortfolio ? 'Portfolio' : 'Net worth'}</h1>
        <p className="net-worth">{fmt.money(t.netWorth)}</p>
        <dl className="totals">
          {isPortfolio ? (
            <>
              <div><dt>Share of total assets</dt><dd>{pct(ofAssets ?? 0)}</dd></div>
              <div><dt>Holdings</dt><dd>{data.holdings.length}</dd></div>
            </>
          ) : (
            <>
              <div><dt>Total assets</dt><dd>{fmt.money(t.totalAssets)}</dd></div>
              <div><dt>Total debts</dt><dd>{fmt.money(t.totalDebts)}</dd></div>
            </>
          )}
        </dl>
        {/* An older total-only snapshot cannot be split, so there is no fair comparison to show. */}
        {(!last || lastAdj) && (
          <p className="since">
            {last
              ? `${fmt.signedMoney(change)}${changePct === null ? '' : ` (${change < 0 ? '−' : '+'}${Math.abs(changePct).toFixed(1)}%)`} since the snapshot of ${fmtDate(last.takenAt)}`
              : `No ${isPortfolio ? 'portfolio ' : ''}snapshots saved yet. Take one to mark this moment.`}
          </p>
        )}
        <button className="btn btn-primary summary-snapshot" type="button" onClick={onSnapshot}>{isPortfolio ? 'Take portfolio snapshot' : 'Take snapshot'}</button>
      </section>

      <HoldingsSection hiddenCategoryIds={hiddenIds} onToggleCategory={toggleHidden} />

      <section className="section" aria-labelledby="growth-heading">
        <div className="section-head">
          <h2 id="growth-heading" className="page-heading">{isPortfolio ? 'Portfolio growth' : 'Net worth growth'}</h2>
          <a className="link" href="#/history">Open history</a>
        </div>
        {data.daily.length === 0 ? (
          <p className="empty">
            {isPortfolio ? 'Your portfolio over time appears here once a holding is in it.' : 'Your net worth over time appears here once you add a holding.'}
          </p>
        ) : (
          <PortfolioChart metric="netWorth" range={range} onRange={setRange} />
        )}
      </section>

      <section className="section" aria-labelledby="alloc-heading">
        <div className="section-head">
          <h2 id="alloc-heading" className="page-heading">Allocation</h2>
          <a className="link" href="#/allocation">{isPortfolio ? 'Manage portfolio targets' : 'Manage categories and targets'}</a>
        </div>
        {topHolding && topCategory && base > 0 && (
          <p className="lead">
            Largest holding: {topHolding.name}, {pct((topHolding.value / base) * 100)} of {isPortfolio ? 'the portfolio' : anyExcluded ? 'allocated assets' : 'total assets'}. Largest category:{' '}
            {topCategory.name}, {pct(topCategory.actual)}.
          </p>
        )}
        <AllocationTable />
      </section>
    </>
  );
}
