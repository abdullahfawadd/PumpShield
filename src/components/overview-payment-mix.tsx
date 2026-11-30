import { money } from "@/lib/utils";

export function OverviewPaymentMix({
  totals,
}: {
  totals: { cash: number; pos: number; credit: number };
}) {
  const mix = [
    { key: "cash", label: "Cash", value: totals.cash },
    { key: "pos", label: "POS", value: totals.pos },
    { key: "credit", label: "Credit", value: totals.credit },
  ];
  const canChart =
    mix.every((item) => item.value >= 0) && mix.some((item) => item.value > 0);
  return (
    <div className="station-payment-mix">
      {canChart && (
        <div className="station-payment-bar" aria-hidden="true">
          {mix
            .filter((item) => item.value > 0)
            .map((item) => (
              <span
                key={item.key}
                data-payment={item.key}
                style={{ flexGrow: item.value }}
              />
            ))}
        </div>
      )}
      <dl>
        {mix.map((item) => (
          <div key={item.key}>
            <dt data-payment={canChart ? item.key : undefined}>{item.label}</dt>
            <dd>{money(item.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
