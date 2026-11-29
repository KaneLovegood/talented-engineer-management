import type { CriterionPreviewItem } from '@/features/admission-cycles/lib/application-form-criterion-preview';
import type { CriterionFieldSeparator } from '@/features/admission-cycles/types/application-form-template.types';

export function resolveCriterionFieldSeparator(separator?: CriterionFieldSeparator): string {
  switch (separator) {
    case 'space':
      return ' ';
    case 'dash':
      return ' - ';
    case 'slash':
      return ' / ';
    case 'comma':
    default:
      return ', ';
  }
}

interface ApplicationFormCriterionListProps {
  sectionLabel: string;
  items: CriterionPreviewItem[];
  showItemTitles: boolean;
  hiddenFieldLabels?: Record<string, string[]>;
  fieldSeparators?: Record<string, CriterionFieldSeparator>;
  inline?: boolean;
}

export function ApplicationFormCriterionList({
  sectionLabel,
  items,
  showItemTitles,
  hiddenFieldLabels,
  fieldSeparators,
  inline = false,
}: ApplicationFormCriterionListProps) {
  const compact = !showItemTitles && items.length === 1 && items[0].fields.length > 0;
  const getSeparator = (code: string) =>
    resolveCriterionFieldSeparator(fieldSeparators?.[code.toUpperCase()]);

  // Gạch chấm cuối dòng cho giống tổng thể lá đơn.
  const dots = (
    <span
      aria-hidden="true"
      className="min-w-[24px] flex-1 border-b border-dotted border-slate-500"
    />
  );

  if (inline) {
    return (
      <section className="min-w-0 leading-relaxed">
        <h3
          className="inline font-normal text-slate-900"
          style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
        >
          {sectionLabel}
          {!sectionLabel.trimEnd().endsWith(':') ? ':' : ''}
        </h3>{' '}
        <div className="inline min-w-0">
          {items.map((item, itemIndex) => {
            const separator = getSeparator(item.code);
            return (
              <span key={item.code} className="inline min-w-0">
                {itemIndex > 0 && ', '}
                {(showItemTitles || item.fields.length === 0) && (
                  <span className="font-normal text-slate-900">
                    {item.name}
                    {item.fields.length > 0 ? ': ' : ''}
                  </span>
                )}
                {item.fields.length > 0 && (
                  <dl className="inline min-w-0">
                    {item.fields.map((field, index) => (
                      <span key={field.key} className="inline min-w-0 break-words">
                        {index > 0 && separator}
                        {!hiddenFieldLabels?.[item.code.toUpperCase()]?.includes(field.key) && (
                          <dt className="inline text-slate-600">{field.label}: </dt>
                        )}
                        <dd className="inline font-bold wrap-break-word text-slate-950">
                          {field.value}
                        </dd>
                      </span>
                    ))}
                  </dl>
                )}
              </span>
            );
          })}
        </div>
      </section>
    );
  }

  if (compact) {
    const item = items[0];
    const separator = getSeparator(item.code);
    return (
      <section className="min-w-0 leading-relaxed">
        <div className="flex items-baseline gap-1">
          <h3
            className="shrink-0 font-normal text-slate-900"
            style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
          >
            {sectionLabel}
            {!sectionLabel.trimEnd().endsWith(':') ? ':' : ''}
          </h3>
          <div className="min-w-0">
            <dl className="inline min-w-0">
              {item.fields.map((field, index) => (
                <div key={field.key} className="inline min-w-0 break-words">
                  {index > 0 && separator}
                  {!hiddenFieldLabels?.[item.code.toUpperCase()]?.includes(field.key) && (
                    <dt className="inline text-slate-600">{field.label}: </dt>
                  )}
                  <dd className="inline font-bold wrap-break-word text-slate-950">{field.value}</dd>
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
        className="block font-normal text-slate-900"
        style={{ fontFamily: 'inherit', fontSize: 'inherit' }}
      >
        {sectionLabel}
      </h3>
      <div className="space-y-1">
        {items.map((item) => {
          const separator = getSeparator(item.code);
          return (
            <article
              key={item.code}
              className="flex break-inside-avoid items-baseline gap-1 print:[page-break-inside:avoid]"
            >
              <div className="min-w-0">
                {(showItemTitles || item.fields.length === 0) && (
                  <h4
                    className="inline font-normal text-slate-900"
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
                        {index > 0 && separator}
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
          );
        })}
      </div>
    </section>
  );
}
