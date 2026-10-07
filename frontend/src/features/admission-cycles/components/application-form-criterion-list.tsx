import type { CriterionPreviewItem } from '@/features/admission-cycles/lib/application-form-criterion-preview';

interface ApplicationFormCriterionListProps {
  sectionLabel: string;
  items: CriterionPreviewItem[];
  showItemTitles: boolean;
  hiddenFieldLabels?: Record<string, string[]>;
}

export function ApplicationFormCriterionList({
  sectionLabel,
  items,
  showItemTitles,
  hiddenFieldLabels,
}: ApplicationFormCriterionListProps) {
  const compact = !showItemTitles && items.length === 1 && items[0].fields.length > 0;

  // Gạch chấm cuối dòng cho giống tổng thể lá đơn.
  const dots = (
    <span
      aria-hidden="true"
      className="min-w-[24px] flex-1 border-b border-dotted border-slate-500"
    />
  );

  if (compact) {
    const item = items[0];
    return (
      <section className="min-w-0 leading-relaxed">
        <div className="flex items-baseline gap-1">
          <h3
            className="shrink-0 font-semibold text-slate-900"
            style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
          >
            {sectionLabel}
            {!sectionLabel.trimEnd().endsWith(':') ? ':' : ''}
          </h3>
          <div className="min-w-0">
            <dl className="inline min-w-0">
              {item.fields.map((field, index) => (
                <div key={field.key} className="inline min-w-0 break-words">
                  {index > 0 && ', '}
                  {!hiddenFieldLabels?.[item.code.toUpperCase()]?.includes(field.key) && (
                    <dt className="inline text-slate-600">{field.label}: </dt>
                  )}
                  <dd className="inline font-bold wrap-break-word text-slate-950">
                    {field.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          {dots}
        </div>
      </section>
    );
  }

  return (
    <section className="min-w-0 leading-relaxed">
      <h3
        className="block font-semibold text-slate-900"
        style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
      >
        {sectionLabel}
      </h3>
      <div className="space-y-1">
        {items.map((item) => (
          <article
            key={item.code}
            className="flex items-baseline gap-1 break-inside-avoid print:[page-break-inside:avoid]"
          >
            <div className="min-w-0">
              {(showItemTitles || item.fields.length === 0) && (
                <h4
                  className="inline font-bold text-slate-900"
                  style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
                >
                  {item.name}
                  {item.fields.length > 0 ? ':' : ''}
                </h4>
              )}
              {(showItemTitles || item.fields.length === 0) && item.fields.length > 0 && ' '}
              {item.fields.length > 0 && (
                <dl className="inline min-w-0">
                  {item.fields.map((field, index) => (
                    <div key={field.key} className="inline min-w-0 break-words">
                      {index > 0 && ', '}
                      {!hiddenFieldLabels?.[item.code.toUpperCase()]?.includes(field.key) && (
                        <dt className="inline text-slate-600">{field.label}: </dt>
                      )}
                      <dd className="inline font-bold wrap-break-word text-slate-950">
                        {field.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
            {dots}
          </article>
        ))}
      </div>
    </section>
  );
}
