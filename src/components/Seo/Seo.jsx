import React from 'react';
import { Helmet } from 'react-helmet-async';

/**
 * Universal SEO component as prescribed in CollegeMap SEO Fix Plan (Fix 2).
 * Ensures single canonical, single description, and single robots tag per route.
 */
export function Seo({
  title,
  description,
  path = '',
  canonical,
  ogImage = 'https://collegemap.in/main_banner.png',
  ogType = 'website',
  noindex = false,
  children
}) {
  const url = canonical || `https://collegemap.in${path}`;
  const fullTitle = title.includes('CollegeMap') ? title : `${title} | CollegeMap`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={url} />
      <meta
        name="robots"
        content={noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}
      />

      {/* Open Graph */}
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={url} />
      {ogImage && <meta property="og:image" content={ogImage} />}
      <meta property="og:site_name" content="CollegeMap" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      {description && <meta name="twitter:description" content={description} />}
      {ogImage && <meta name="twitter:image" content={ogImage} />}

      {children}
    </Helmet>
  );
}

export default Seo;

