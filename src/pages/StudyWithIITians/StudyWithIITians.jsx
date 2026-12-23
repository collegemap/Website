import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Shirt, ArrowRight, ChevronDown, HelpCircle } from "lucide-react";
import Seo from "../../components/Seo/Seo";
import "./StudyWithIITians.css";
import thumbnailOne from "../../assets/Thumbnails/yt1.jpeg";
import thumbnailTwo from "../../assets/Thumbnails/yt2.jpeg";
import thumbnailThree from "../../assets/Thumbnails/yt3.jpeg";
import thumbnailFour from "../../assets/Thumbnails/yt4.jpeg";
import thumbnailFive from "../../assets/Thumbnails/yt5.jpeg";
import thumbnailSix from "../../assets/Thumbnails/yt6.jpeg";
import thumbnailSeven from "../../assets/Thumbnails/yt7.jpeg";
import testSeriesIllustration from "../../assets/test-series-illustration.png";

const EXTERNAL_LINKS = {
	youtube: "https://www.youtube.com/@CollegeMap-in?sub_confirmation=1",
	testSeriesVideo: "https://youtu.be/YbeXR66BTO4?si=EDVePfXKqxBGMklw",
	testSeriesWhatsApp: "https://walink.me/9053lu",
	community:
		"https://chat.whatsapp.com/Jv5KBBAeP62L9EzNqHHmwr?mode=ems_copy_t",
	availability: "https://wa.link/7dgukf",
	talkToIITian: "https://wa.link/1j0y0o",
};

const testSeriesPoints = [
	"Guaranteed improvement in marks",
	"All JEE Mains 2026 Tests practice in CBT mode",
	"Strategy discussions with IITians",
	"One-time fee of Rs. 199 only",
];

const dailyTargetPoints = [
	"Compete with JEE aspirants for leaderboard",
	"Get a FREE T-Shirt at a streak of 50 days*",
	"Build daily consistency",
];

const communityPoints = [
	"Get in touch with IITians",
	"Ask all your doubts",
	"Learn best techniques for JEE",
];

const faqs = [
	{
		q: "What is the fee for the JEE 2027 Test Series and what does it cover?",
		a: "Enrollment costs a one-time fee of ₹199. You get full access to all JEE Mains 2026 real shift papers in authentic NTA CBT mode, curated full-length mock tests, and post-test strategy discussions led by IITians until JEE Mains 2027 Session 1.",
	},
	{
		q: "What tests are included in the JEE 2027 Test Series?",
		a: "You get full access to all JEE Mains 2026 real shift papers and curated full-length mock tests. All tests follow the latest NTA pattern and syllabus with authentic CBT interface, question palette, and timers (+4 / -1 marking).",
	},
	{
		q: "How do I get my doubt solving and test analysis from IITians?",
		a: "There will be online discussion after each paper to find mistakes and improve attempt strategy, and track marks after every test.",
	},
	{
		q: "Can I take tests on mobile or do I need a computer?",
		a: "You can access and take tests on any device — laptops, desktops, tablets, or smartphones. For the most realistic exam simulation, we recommend taking full-length tests on a laptop or desktop computer.",
	},
	{
		q: "When does the test series start and how long is it valid?",
		a: "You receive instant access immediately upon joining. The test series remains active and accessible throughout your entire preparation until JEE Mains 2027 First Session.",
	},
];

const youtubeThumbnails = [
	{
		src: thumbnailOne,
		alt: "YouTube session thumbnail: Self study session",
	},
	{
		src: thumbnailTwo,
		alt: "YouTube session thumbnail: FAQ session",
	},
	{
		src: thumbnailThree,
		alt: "YouTube session thumbnail: Mocktest series",
	},
	{
		src: thumbnailFour,
		alt: "YouTube session thumbnail: Avoid these mistakes",
	},
	{
		src: thumbnailFive,
		alt: "YouTube session thumbnail: Life at IIT BOMBAY",
	},
	{
		src: thumbnailSix,
		alt: "YouTube session thumbnail: Here's my score",
	},
	{
		src: thumbnailSeven,
		alt: "YouTube session thumbnail: Comeback plan",
	}

];

const marqueeSessions = [...youtubeThumbnails, ...youtubeThumbnails];

const WhatsAppIcon = () => (
	<svg
		className="swi-icon"
		viewBox="0 0 24 24"
		aria-hidden="true"
		focusable="false"
	>
		<path
			fill="currentColor"
			d="M19.05 4.91A9.82 9.82 0 0 0 12.03 2C6.6 2 2.18 6.42 2.18 11.85c0 1.74.45 3.43 1.31 4.93L2 22l5.39-1.41a9.84 9.84 0 0 0 4.64 1.18h.01c5.43 0 9.85-4.42 9.85-9.85A9.8 9.8 0 0 0 19.05 4.91zm-7.01 15.2h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.2.84.85-3.12-.2-.32a8.18 8.18 0 0 1-1.25-4.33c0-4.52 3.68-8.2 8.21-8.2 2.19 0 4.25.85 5.8 2.4a8.14 8.14 0 0 1 2.4 5.8c0 4.53-3.68 8.22-8.21 8.22zm4.5-6.15c-.25-.13-1.48-.73-1.71-.81-.23-.08-.4-.13-.56.13-.17.25-.65.81-.8.98-.15.17-.3.19-.56.06-.25-.13-1.08-.4-2.05-1.28-.76-.68-1.28-1.52-1.43-1.77-.15-.25-.02-.39.11-.52.12-.11.25-.3.38-.45.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.77-1.84-.2-.48-.41-.41-.56-.42l-.48-.01c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.43 1.03 2.6c.13.17 1.76 2.69 4.27 3.77.6.26 1.06.41 1.43.52.6.19 1.15.16 1.58.1.48-.07 1.48-.6 1.69-1.17.21-.58.21-1.07.15-1.17-.07-.09-.24-.15-.5-.29z"
		/>
	</svg>
);

const YouTubeIcon = () => (
	<svg
		className="swi-icon"
		viewBox="0 0 24 24"
		aria-hidden="true"
		focusable="false"
	>
		<path
			fill="currentColor"
			d="M23.5 7.2a3 3 0 0 0-2.1-2.12C19.54 4.57 12 4.57 12 4.57s-7.54 0-9.4.51A3 3 0 0 0 .5 7.2 31.58 31.58 0 0 0 0 12a31.58 31.58 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.12c1.86.5 9.4.5 9.4.5s7.54 0 9.4-.5a3 3 0 0 0 2.1-2.12A31.58 31.58 0 0 0 24 12a31.58 31.58 0 0 0-.5-4.8zM9.6 15.08V8.92L15.2 12z"
		/>
	</svg>
);

const StudyWithIITian = () => {
	const [activeFaq, setActiveFaq] = useState(0);

	const faqSchema = {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: faqs.map((faq) => ({
			"@type": "Question",
			name: faq.q,
			acceptedAnswer: {
				"@type": "Answer",
				text: faq.a,
			},
		})),
	};

	return (
		<main className="study-with-iitians-page">
			<Seo
				title="JEE Community: Study With IITians and Fellow Aspirants | CollegeMap"
				description="Join CollegeMap's free JEE study community. Study alongside IITians through live YouTube sessions, WhatsApp study groups, daily targets, and authentic CBT mock test analysis."
				path="/study-with-iitians"
			>
				<script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
			</Seo>
			<section className="swi-layout">
				<p className="swi-page-label">Study With IITians</p>
				<div className="swi-panel">
					<h1 className="swi-title">Top Guidance from IITians</h1>

					{/* TOP FEATURED SECTION: JEE Mains 2027 Test Series */}
					<article className="swi-featured-card">
						<div className="swi-featured-body">
							<div className="swi-featured-info">
								<div className="swi-tag-group">
									<span className="swi-pill-tag"><Sparkles size={14} /> NEW LAUNCH</span>
								</div>
								<h2 className="swi-featured-title">JEE Mains 2027 Test Series</h2>
								<p className="swi-featured-subtitle">
									Authentic CBT practice designed to guarantee marks improvement.
								</p>

								<ul className="swi-list swi-featured-list">
									{testSeriesPoints.map((point) => (
										<li key={point}>{point}</li>
									))}
								</ul>

								<div className="swi-pricing-strip">
									<div className="swi-pricing-strip-main">
										<span className="swi-pricing-curr">₹</span>
										<span className="swi-pricing-amount">199</span>
										<span className="swi-pricing-tag">One-Time Fee</span>
									</div>
									<p className="swi-pricing-strip-desc">
										Full access to all JEE Main 2026 CBT shift papers &amp; IITian strategy discussions.
									</p>
								</div>
							</div>

							<div className="swi-featured-illustration-col">
								<img
									src={testSeriesIllustration}
									alt="JEE Mains Test Series Mentorship"
									className="swi-featured-illustration-img"
									loading="lazy"
								/>
							</div>
						</div>

						<div className="swi-featured-btns">
							<a
								href={EXTERNAL_LINKS.testSeriesVideo}
								target="_blank"
								rel="noopener noreferrer"
								className="swi-action-btn swi-btn-yt"
								aria-label="Watch Test Series Overview Video on YouTube"
							>
								<YouTubeIcon />
								<span>Explore Test Series</span>
							</a>
							<a
								href={EXTERNAL_LINKS.testSeriesWhatsApp}
								target="_blank"
								rel="noopener noreferrer"
								className="swi-action-btn swi-btn-wa"
								aria-label="Chat on WhatsApp"
							>
								<WhatsAppIcon />
								<span>JOIN NOW</span>
							</a>
						</div>
					</article>

					{/* FAQ SECTION */}
					<section className="swi-faq-section" aria-label="Frequently Asked Questions">
						<div className="swi-faq-header">
							<span className="swi-faq-tag">
								<HelpCircle size={14} />
								<span>COMMON QUESTIONS</span>
							</span>
							<h2 className="swi-faq-title">Frequently Asked Questions</h2>
							<p className="swi-faq-subtitle">
								Everything you need to know about the JEE 2027 Test Series &amp; Study Community.
							</p>
						</div>

						<div className="swi-faq-list">
							{faqs.map((faq, idx) => {
								const isOpen = activeFaq === idx;
								return (
									<div
										key={idx}
										className={`swi-faq-item ${isOpen ? "open" : ""}`}
									>
										<button
											type="button"
											className="swi-faq-question-btn"
											onClick={() => setActiveFaq(isOpen ? null : idx)}
											aria-expanded={isOpen}
										>
											<span className="swi-faq-q-text">{faq.q}</span>
											<span className={`swi-faq-chevron-wrap ${isOpen ? "rotated" : ""}`}>
												<ChevronDown size={18} />
											</span>
										</button>
										{isOpen && (
											<div className="swi-faq-answer">
												<p>{faq.a}</p>
											</div>
										)}
									</div>
								);
							})}
						</div>
					</section>

					{/* 2-COLUMN SECTION: Daily Target (Left) + Join Community (Right) */}
					<div className="swi-two-col-grid">
						<article className="swi-card swi-daily-target-card">
							<div className="swi-card-top-bar">
								<h2>JEE Daily Target</h2>
								<span className="swi-card-badge target">Consistency</span>
							</div>
							<ul className="swi-list">
								{dailyTargetPoints.map((point) => (
									<li key={point}>{point}</li>
								))}
							</ul>

							<div className="swi-perk-box">
								<div className="swi-perk-icon-wrapper">
									<Shirt size={22} className="swi-perk-shirt-icon" />
								</div>
								<div className="swi-perk-details">
									<strong>Get a FREE T-Shirt Reward!</strong>
									<span>Maintain a 50-day streak to claim your official CollegeMap T-Shirt.*</span>
								</div>
							</div>

							<p className="swi-footnote">*must join the community to receive the prize</p>

							<Link
								to="/jee-daily-target"
								className="swi-action-btn"
								aria-label="Open JEE Daily Target"
							>
								<span>Start today’s questions</span>
								<ArrowRight size={16} />
							</Link>
						</article>

						<article className="swi-card swi-community-card">
							<div className="swi-card-top-bar">
								<h2>Join Our Community</h2>
								<span className="swi-card-badge community">Free Access</span>
							</div>
							<ul className="swi-list">
								{communityPoints.map((point) => (
									<li key={point}>{point}</li>
								))}
							</ul>

							<div className="swi-perk-box community-perk">
								<div className="swi-perk-icon-wrapper community">
									<Sparkles size={22} className="swi-perk-sparkle-icon" />
								</div>
								<div className="swi-perk-details">
									<strong>Peer Learning Network</strong>
									<span>Connect with IITians &amp; thousands of serious JEE aspirants daily.</span>
								</div>
							</div>

							<p className="swi-footnote">*exclusive access to daily doubt solving &amp; sessions</p>

							<a
								className="swi-action-btn"
								href={EXTERNAL_LINKS.community}
								target="_blank"
								rel="noopener noreferrer"
								aria-label="Join CollegeMap community on WhatsApp"
							>
								<WhatsAppIcon />
								<span>Join for FREE</span>
							</a>
						</article>
					</div>

					<a
						className="swi-youtube-row"
						href={EXTERNAL_LINKS.youtube}
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Visit CollegeMap YouTube channel"
					>
						<YouTubeIcon />
						<span>Join us on YouTube for interactive live discussions</span>
					</a>

					<div className="swi-divider" />

					<section className="swi-marquee-section">
						<p className="swi-marquee-title">Live sessions and strategy videos from IITians</p>
						<p className="swi-marquee-subtitle">Click any card to open our YouTube channel</p>

						<div className="swi-marquee-mask" aria-label="Scrolling YouTube sessions">
							<div className="swi-marquee-track">
								{marqueeSessions.map((session, index) => (
									<a
										key={`${session.src}-${index}`}
										className="swi-thumbnail-card"
										href={EXTERNAL_LINKS.youtube}
										target="_blank"
										rel="noopener noreferrer"
									>
										<img
											className="swi-thumbnail-image"
											src={session.src}
											alt={session.alt}
											loading="lazy"
										/>
									</a>
								))}
							</div>
						</div>
					</section>

					<div className="swi-divider" />

					<section className="swi-talk-section">
						<div className="swi-talk-content">
							<h2>Connect with an IITian</h2>
							<p className="swi-talk-desc">
								Have questions about your JEE preparation, revision strategy, or college choices? Chat directly with an IITian for 1-on-1 guidance.
							</p>
						</div>
						<a
							className="swi-action-btn swi-talk-btn"
							href={EXTERNAL_LINKS.talkToIITian}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Talk to an IITian on WhatsApp"
						>
							<WhatsAppIcon />
							<span>Click here</span>
						</a>
					</section>

					{/* Crawlable Community Overview Block (Fix 8) */}
					<section style={{ marginTop: "28px", padding: "24px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", color: "#334155", lineHeight: 1.7 }}>
						<h2 style={{ fontSize: "1.25rem", color: "#0f172a", marginBottom: "10px" }}>
							Why Join the CollegeMap JEE Community?
						</h2>
						<p style={{ marginBottom: "10px" }}>
							Preparing for JEE Main and JEE Advanced can feel isolating without a structured peer group and experienced mentors. The <strong>Study With IITians</strong> community connects Class 11, Class 12, and dropper aspirants directly with rankers and current students at top IITs for daily accountability, concept doubt clearing, and realistic exam temperament.
						</p>
						<p style={{ marginBottom: "10px" }}>
							Members get free access to our WhatsApp peer learning groups, daily problem sets through <Link to="/jee-daily-target" style={{ color: "#005d63", fontWeight: 700, textDecoration: "underline" }}>JEE Daily Target</Link>, full-length Computer Based Testing on our <Link to="/jee-mock-tests" style={{ color: "#005d63", fontWeight: 700, textDecoration: "underline" }}>JEE Mock Tests Portal</Link>, and post-exam counselling resources like the <Link to="/college-predictor/tool" style={{ color: "#005d63", fontWeight: 700, textDecoration: "underline" }}>College Predictor</Link>.
						</p>
						<p style={{ margin: 0 }}>
							Whether you want quick strategy feedback on mock-test pacing, subject-wise revision plans for Physics, Chemistry, and Mathematics, or 1-on-1 clarity on branch selection, our community helps you stay consistent through exam day.
						</p>
					</section>
				</div>
			</section>
		</main>
	);
};

export default StudyWithIITian;
