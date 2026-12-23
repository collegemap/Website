import React from 'react';
import { Helmet } from 'react-helmet-async';
import './Home.css';

import HomeBanner from './HomeBanner';
import TrustedPlatform from './TrustedPlatform';
import HomeHighlights from './HomeHighlights';
import JEEBatches from './JEEBatches';
import StudyResources from './StudyResources';
import JoinFamily from './JoinFamily';
import Team from '../../components/Team/Team';

const HomePage = () => {
  return (
    <div className="homepage-container">
      <Helmet>
        <title>CollegeMap | JEE Prep, College Counseling & Mentorship by IITians</title>
        <meta name="description" content="CollegeMap is your one-stop platform for JEE preparation and college counseling — built by IITians. Access mock tests, study material, PYQs, college predictor, and 1-on-1 IITian mentorship." />
        <link rel="canonical" href="https://collegemap.in/" />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://collegemap.in/" />
        <meta property="og:site_name" content="CollegeMap" />
        <meta property="og:title" content="CollegeMap | JEE Prep, College Counseling & Mentorship by IITians" />
        <meta property="og:description" content="CollegeMap is your one-stop platform for JEE preparation and college counseling — built by IITians. Access mock tests, study material, PYQs, college predictor, and 1-on-1 IITian mentorship." />
        <meta property="og:image" content="https://collegemap.in/main_banner.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="CollegeMap | JEE Prep, College Counseling & Mentorship by IITians" />
        <meta name="twitter:description" content="CollegeMap is your one-stop platform for JEE preparation and college counseling — built by IITians. Access mock tests, study material, PYQs, college predictor, and 1-on-1 IITian mentorship." />
        <meta name="twitter:image" content="https://collegemap.in/main_banner.png" />
      </Helmet>
      <HomeBanner />
      <elevenlabs-convai agent-id="agent_6001k906ndgzee69c8hjc31kv5fg"></elevenlabs-convai>
      <TrustedPlatform />
      <HomeHighlights />
      <JEEBatches />
      <JoinFamily />
      <StudyResources />
      <Team />
    </div>
  );
};

export default HomePage;