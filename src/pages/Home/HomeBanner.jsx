import React from 'react';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';

const bannerSlides = [
  {
    id: 1,
    image: '/cm-banner-4.png',
    alt: 'Stop doomscrolling with the CollegeMap app',
    link: 'https://play.google.com/store/apps/details?id=com.anujpatel.reelcounter',
  },
  {
    id: 2,
    image: '/cm-banner-5.png',
    alt: 'CollegeMap live test series for JEE past year papers',
    link: '/study-with-iitians',
  },
  {
    id: 3,
    image: '/cm-banner-6.png',
    alt: 'Attempt the JEE question of the day',
    link: '/jee-daily-target',
  },
  {
    id: 4,
    image: '/cm-banner-7.png',
    alt: 'Practice JEE past year papers and chapterwise questions',
    link: '/jee-mock-tests',
  },
  {
    id: 5,
    image: '/cm-banner-8.png',
    alt: 'CollegeMap syllabus tracker short notes and resources',
    link: '/resources',
  },
  {
    id: 6,
    image: '/cm-banner-9.png',
    alt: 'Talk to an IITian before taking the final call',
    link: '/talk-to-iitians',
  },
];

const NextArrow = ({ onClick }) => (
  <button className="slider-arrow slider-next" onClick={onClick} aria-label="Next slide">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </button>
);

const PrevArrow = ({ onClick }) => (
  <button className="slider-arrow slider-prev" onClick={onClick} aria-label="Previous slide">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M15 19l-7-7 7-7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </button>
);

const HomeBanner = () => {
  const settings = {
    dots: true,
    infinite: true,
    speed: 300,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: true,
    autoplaySpeed: 3000,
    pauseOnHover: true,
    arrows: true,
    nextArrow: <NextArrow />,
    prevArrow: <PrevArrow />,
    fade: true,
    cssEase: 'linear',
    dotsClass: 'slick-dots banner-dots',
  };

  return (
    <section className="home-banner">
      <Slider {...settings}>
        {bannerSlides.map((slide) => (
          <div key={slide.id} className="banner-slide">
            <a href={slide.link} className="banner-slide-link">
              <img
                src={slide.image}
                alt={slide.alt}
                className="banner-image"
                loading="eager"
              />
            </a>
          </div>
        ))}
      </Slider>
    </section>
  );
};

export default HomeBanner;


