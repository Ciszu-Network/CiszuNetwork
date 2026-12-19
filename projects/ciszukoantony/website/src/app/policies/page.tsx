'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { InfoHero, LegalCiszuLink, type InfoTheme } from '@ciszu/ui';
import { RichText, type RichPart } from '@/components/RichText';
import { usePageTitle } from '@/lib/usePageTitle';
import { useDict } from '@/components/providers/I18nProvider';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';

const NETWORK_LINK: RichPart = { link: 'Ciszu Network', href: 'https://ciszunetwork.ciszuko-antony.workers.dev' };

const THEME: InfoTheme = {
  accent: 'text-neon-blue',
  accentBg: 'bg-neon-blue/10',
  accentBorder: 'border-neon-blue/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-brand-dark to-brand',
};

const sections = [
  {
    id: 'terms', title: 'Terms & Conditions',
    content: [
      { text: 'By accessing and using this website, you agree to comply with these terms. If you do not agree, do not use this site. ' },
      NETWORK_LINK,
      { text: ' reserves the right to modify these terms at any time. Continued use of the site constitutes acceptance of any changes.' },
    ] as RichPart[],
  },
  {
    id: 'privacy', title: 'Privacy Policy',
    content: [
      { text: 'At ' },
      NETWORK_LINK,
      { text: ', the privacy of our visitors is important. We do not collect personal information without explicit consent. Collected information is used only to improve the user experience and is not shared with third parties without authorization.' },
    ] as RichPart[],
  },
  {
    id: 'cookies', title: 'Cookie Policy',
    content: [
      { text: 'This website may use cookies to enhance the user experience. Cookies are small text files stored on your device. You can configure your browser to reject all cookies or to indicate when a cookie is being sent.' },
    ] as RichPart[],
  },
  {
    id: 'anuncios', title: 'Ads & Advertising',
    content: [
      { text: 'This website shows its own ads (promotion of the Ciszu Network ecosystem) and, in the future, third-party ads. All ads are optional and closable, with a visible countdown timer and a link to these policies. Impressions, clicks and dismissals are measured in aggregate (Google Analytics 4) to improve relevance; we never link ads to sensitive data.' },
    ] as RichPart[],
  },
  {
    id: 'ads-data', title: 'Data for Ad Recommendations',
    content: [
      { text: 'To recommend better ads we may use aggregate browsing and audience signals (pages visited, browser language, approximate region) collected by Google Analytics 4. This data is processed in an aggregated and anonymous way and is never used to identify a specific person beyond what is strictly necessary for the service. You can block analytics cookies from your browser or the site preferences.' },
    ] as RichPart[],
  },
  {
    id: 'geolocation', title: 'Geolocation',
    content: [
      { text: 'We may estimate your approximate location (region/country) from your IP address to: (1) serve content and ads relevant to your region, (2) comply with local legal requirements and (3) improve security (suspicious access detection). Precise (GPS) geolocation is only used when a feature explicitly requires it and with your consent; it is never used for advertising.' },
    ] as RichPart[],
  },
  {
    id: 'accounts', title: 'Accounts & Registration',
    content: [
      { text: 'Creating an account (CISZU ID) is optional and serves to sync your progress, profile and preferences across the ecosystem services. By creating an account you accept these policies, are responsible for keeping your credentials confidential and for the activity performed with your account. You can delete your account by contacting us; associated data will be removed unless legally required to retain it.' },
    ] as RichPart[],
  },
  {
    id: 'legal', title: 'Legal Notice',
    content: [
      NETWORK_LINK,
      { text: '® is a registered trademark. The source code is MIT licensed and may be reused with its copyright notice. The editorial content, music and graphic assets remain the property of their respective owners; product names, logos and brands belong to their respective holders.' },
    ] as RichPart[],
  },
  {
    id: 'reviews', title: 'Reviews & Ratings',
    content: [
      { text: 'Public ratings for this site incorporate a ghost baseline review of 5.0 to reflect an objective quality standard. When no real user reviews exist, the displayed score is 5.0 and it is clearly indicated that there are no reviews to analyze. When real user reviews exist, the public rating is the arithmetic mean of the real reviews and the baseline 5.0. No reviews are fabricated: all visible reviews are real, or the site explicitly shows a "no reviews" state.' },
    ] as RichPart[],
  },
  {
    id: 'discounts', title: 'Discounts (Global & Particular)',
    content: [
      { text: 'Discounts: purchases across the Ciszu Network ecosystem (Premium plans and subscriptions, credit/Beatz packages, shop items, donations, products and services) may be subject to configurable percentage discounts with website scope, target type/ID, conditions (for example billing cycle), validity, limits and filters (country, accounts, tags). A discount may be GLOBAL (applies to all eligible users; staff can disable it for a specific account from their panel) or PARTICULAR (only accounts with an active grant from devcon, a redemption code or another authorized source); every discount displays a clarifying reason/message. The percentage is applied before converting to the displayed currency; conversion uses fixed exchange rates versioned in code and the preferred currency can be saved in account settings. Checkout processes the final converted amount in the selected currency. Discounts can be linked as rewards of PROMO/CC redemption codes; usages and management are audited and usage records are immutable (only soft-delete of the discount). Beta disclaimers, beta discounts and Beta Trial are independent coexisting systems: there is no single beta state per website. Abuse or multi-accounting may void benefits. Contact: ciszunetwork@outlook.com.' },
    ] as RichPart[],
  },
  {
    id: 'redemption-codes', title: 'Redemption Codes (PROMO / CC)',
    content: [
      { text: 'Ciszuko Antony and the Ciszu Network ecosystem allow redeeming virtual PROMO and CC codes from account settings, premium plan pages and the shop; CC (Creator Content) codes are redeemed exclusively in the MuzicMania store. Each code has a unique 2–20 character value (uppercase letters and digits only), recorded authorship (who created it, role, website and date) and immutable creation, usage and audit records (account, website, country, date, delivered reward and telemetry) that are never deleted even when the code is soft-deleted. PROMO codes can be redeemed once per account and cannot be reused or used as CC. CC (Creator Content) codes are a separate category: they can only be redeemed in the MuzicMania store (never as a PROMO elsewhere), require the account to be validated by support with the CC tag, and can be reused every 24 hours measured from the last redemption (rolling cooldown), in addition to any concurrent-use limits. A CC may grant any valid reward, including secrets; claimed secrets are stored as account rewards with their CC origin recorded. Creator-category codes allow only 1 active code per account, reset daily and can be added or removed manually in the shop; creator-code or CC-account requests are submitted from the Contact page. Each code has a website scope: a code restricted to another website fails even if its reward is delivered through a different channel (for example Beatz credited on MuzicMania). Upon redemption the reward (animated page secrets, Beatz, items, discounts, plans, creator codes or others) is claimed automatically with a notification; specific errors are shown if you already own the exact item, discount or plan, or if the code expired, reached its limit, was filtered by country/tag/account or was already redeemed. Codes may expire automatically or be expired by staff; an expired code can be reactivated with a new date, but a soft-deleted code can never be reactivated. Creation is restricted to supervised authorized staff: the owner has absolute control and administrators have a one-code-per-day creation limit with codes pending approval by a superior. Attempts and redemptions are rate-limited and audited; abuse, multi-accounting or fraud may void rewards or suspend the account. Seen-secret notices use browser local storage. Contact: ciszunetwork@outlook.com.' },
    ] as RichPart[],
  },
];

export default function PoliciesPage() {
  const dict = useDict();
  usePageTitle('POLICIES');
  return (
    <div className="relative min-h-screen pt-24 pb-20 px-4">
      <PageAmbience />
      <PageReveal className="relative mx-auto max-w-screen-xl">
        <InfoHero
          icon="policies"
          title="Policies"
          subtitle="Terms, Privacy & Legal Notice"
          theme={THEME}
        />

        <div className="space-y-8">
          {sections.map((s, i) => (
            <motion.div key={s.id} id={s.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              className="p-6 rounded-2xl bg-white/5 border border-white/10"
            >
              <h2 className="text-xl font-header font-bold text-white mb-4 flex items-center gap-3">
                <span className="w-2 h-2 rounded-full bg-brand" />
                {s.title}
              </h2>
              <RichText parts={s.content} className="text-gray-400 text-sm leading-relaxed" />
            </motion.div>
          ))}
        </div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
          className="mt-12 p-6 rounded-2xl bg-white/[0.02] border border-white/5 text-center"
        >
          <p className="text-gray-500 text-xs leading-relaxed">
            Last updated: December 6, 2026 · v2026.12. For more information, contact us on{' '}
            <a href="/contact" className="text-brand hover:text-brand-200 transition-colors">{dict.policies.contactLink}</a>.
          </p>
        </motion.div>

        <LegalCiszuLink />
      </PageReveal>

      <QuickDocks />
    </div>
  );
}
