import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Target, ArrowRight, CheckCircle2 } from 'lucide-react';
import './PromoSidebar.css';

const PROMO_CARDS = [
  {
    id: 'mentorship',
    badge: '1-on-1 IITian Guidance',
    title: 'Get IITian mentorship',
    description:
      'Stay consistent with personalized daily study plans, weekly mock reviews, and 1-on-1 guidance from IIT mentors.',
    perks: [
      'Custom daily & weekly schedule',
      'Backlog & score-improvement plan',
    ],
    ctaLabel: 'Explore Mentorship',
    to: '/mentorship',
    variant: 'primary',
    Icon: GraduationCap,
  },
  {
    id: 'test-series',
    badge: '₹199 · Complete Access',
    title: 'Join IITian test attempt and strategy series',
    description:
      'Attempt JEE Main shift papers in real CBT mode with post-test strategy discussions led by IITians.',
    perks: [
      'All JEE Main 2026 papers in CBT mode',
      'Post-test IITian strategy & analysis sessions',
    ],
    ctaLabel: 'Join Test & Strategy Series',
    to: '/study-with-iitians',
    variant: 'accent',
    Icon: Target,
  },
];

export default function PromoSidebar({ className = '' }) {
  return (
    <aside className={`cm-promo-sidebar ${className}`.trim()} aria-label="Featured CollegeMap Programs">
      {PROMO_CARDS.map((card) => {
        const Icon = card.Icon;
        return (
          <div key={card.id} className={`cm-promo-card cm-promo-card--${card.variant}`}>
            <div className="cm-promo-top">
              <span className="cm-promo-badge">
                <Icon size={13} />
                {card.badge}
              </span>
            </div>
            <h3 className="cm-promo-title">{card.title}</h3>
            <p className="cm-promo-desc">{card.description}</p>
            <ul className="cm-promo-perks">
              {card.perks.map((perk) => (
                <li key={perk}>
                  <CheckCircle2 size={14} />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
            <Link to={card.to} className="cm-promo-cta">
              <span>{card.ctaLabel}</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        );
      })}
    </aside>
  );
}
