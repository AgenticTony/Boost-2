import { type LucideIcon } from "lucide-react";

interface FutureFeature {
  icon: LucideIcon;
  title: string;
  description: string;
  status: string;
}

export const FutureFeatures = ({
  title,
  subtitle,
  features,
}: {
  title: string;
  subtitle: string;
  features: FutureFeature[];
}) => (
  <section className="container-page py-16">
    <div className="text-center mb-10">
      <span className="text-brand-navy text-sm font-medium uppercase tracking-wider">
        Vägvisare
      </span>
      <h2 className="text-text text-3xl font-bold mt-2 mb-4">{title}</h2>
      <p className="text-text-muted max-w-2xl mx-auto">{subtitle}</p>
    </div>
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
      {features.map((feature, index) => (
        <div
          key={index}
          /* No opacity here. The dashed border and muted fill already read as
             "not yet available", and dimming the whole card took the muted text
             from 5.88:1 to 3.11:1 against it - below AA at this size. The
             signal was redundant; the contrast failure was not. */
          className="bg-surface-dark/5 border border-border border-dashed rounded-card p-5"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-brand-navy/10 rounded-lg flex items-center justify-center">
              <feature.icon
                className="w-5 h-5 text-brand-navy"
                aria-hidden="true"
              />
            </div>
            <div>
              {/* h3, not h4: the section heading above is an h2, and pages that
                  render this after their own h3s made the jump a skipped level. */}
              <h3 className="text-text font-medium text-sm">{feature.title}</h3>
              <span className="text-xs text-text-muted">{feature.status}</span>
            </div>
          </div>
          <p className="text-text-muted text-xs leading-relaxed">
            {feature.description}
          </p>
        </div>
      ))}
    </div>
  </section>
);
